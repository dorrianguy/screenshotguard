/**
 * OCR Engine for ScreenshotGuard
 * Uses tesseract.js with a worker pool for efficient OCR processing
 */

import Tesseract, { Worker, createWorker, PSM, OEM } from 'tesseract.js';
import {
  OCRResult,
  OCRWord,
  OCRLine,
  OCRParagraph,
  OCRBoundingBox,
  OCRProgress,
  OCRProgressCallback,
  OCREngineOptions,
  DEFAULT_OCR_OPTIONS,
} from './ocrTypes';

/**
 * Worker pool item
 */
interface PooledWorker {
  worker: Worker;
  busy: boolean;
  lastUsed: number;
  id: number;
}

/**
 * OCR Engine class with worker pool management
 */
class OCREngine {
  private workers: PooledWorker[] = [];
  private initialized: boolean = false;
  private initializing: Promise<void> | null = null;
  private options: OCREngineOptions;
  private workerIdCounter: number = 0;
  private idleCheckInterval: NodeJS.Timeout | null = null;

  constructor(options: Partial<OCREngineOptions> = {}) {
    this.options = { ...DEFAULT_OCR_OPTIONS, ...options };
  }

  /**
   * Initialize the worker pool
   */
  async initialize(): Promise<void> {
    if (this.initialized) return;

    if (this.initializing) {
      return this.initializing;
    }

    this.initializing = this._doInitialize();
    await this.initializing;
    this.initialized = true;
    this.initializing = null;
  }

  private async _doInitialize(): Promise<void> {
    const poolSize = this.options.workerPoolSize || 2;
    const languages = Array.isArray(this.options.languages)
      ? this.options.languages.join('+')
      : this.options.languages || 'eng';

    console.log(`[OCREngine] Initializing worker pool with ${poolSize} workers for language(s): ${languages}`);

    const workerPromises: Promise<void>[] = [];

    for (let i = 0; i < poolSize; i++) {
      workerPromises.push(this.createWorker(languages));
    }

    await Promise.all(workerPromises);

    // Start idle worker cleanup interval
    this.startIdleCleanup();

    console.log(`[OCREngine] Worker pool initialized with ${this.workers.length} workers`);
  }

  private async createWorker(languages: string): Promise<void> {
    try {
      const worker = await createWorker(languages, OEM.LSTM_ONLY, {
        logger: () => {}, // Silent logging for workers
      });

      // Set parameters for better accuracy
      await worker.setParameters({
        tessedit_pageseg_mode: PSM.AUTO,
        preserve_interword_spaces: '1',
      });

      this.workers.push({
        worker,
        busy: false,
        lastUsed: Date.now(),
        id: ++this.workerIdCounter,
      });
    } catch (error) {
      console.error('[OCREngine] Failed to create worker:', error);
      throw error;
    }
  }

  /**
   * Start periodic cleanup of idle workers
   */
  private startIdleCleanup(): void {
    if (this.idleCheckInterval) return;

    this.idleCheckInterval = setInterval(() => {
      this.cleanupIdleWorkers();
    }, 10000); // Check every 10 seconds
  }

  /**
   * Cleanup workers that have been idle too long (keep at least 1)
   */
  private async cleanupIdleWorkers(): Promise<void> {
    const now = Date.now();
    const timeout = this.options.workerIdleTimeout || 30000;

    // Keep at least 1 worker
    if (this.workers.length <= 1) return;

    const idleWorkers = this.workers.filter(
      (w) => !w.busy && now - w.lastUsed > timeout
    );

    // Don't remove all workers
    const toRemove = Math.min(idleWorkers.length, this.workers.length - 1);

    for (let i = 0; i < toRemove; i++) {
      const pooledWorker = idleWorkers[i];
      const index = this.workers.indexOf(pooledWorker);
      if (index > -1) {
        this.workers.splice(index, 1);
        try {
          await pooledWorker.worker.terminate();
          console.log(`[OCREngine] Terminated idle worker ${pooledWorker.id}`);
        } catch (e) {
          // Ignore termination errors
        }
      }
    }
  }

  /**
   * Get an available worker from the pool, creating a new one if needed
   */
  private async getWorker(): Promise<PooledWorker> {
    await this.initialize();

    // Find an available worker
    let pooledWorker = this.workers.find((w) => !w.busy);

    if (!pooledWorker) {
      // All workers busy, create a new one if under max
      const maxWorkers = (this.options.workerPoolSize || 2) * 2; // Allow up to 2x pool size
      if (this.workers.length < maxWorkers) {
        const languages = Array.isArray(this.options.languages)
          ? this.options.languages.join('+')
          : this.options.languages || 'eng';
        await this.createWorker(languages);
        pooledWorker = this.workers[this.workers.length - 1];
        console.log(`[OCREngine] Created additional worker, pool size: ${this.workers.length}`);
      } else {
        // Wait for a worker to become available
        pooledWorker = await this.waitForWorker();
      }
    }

    pooledWorker.busy = true;
    return pooledWorker;
  }

  /**
   * Wait for a worker to become available
   */
  private waitForWorker(): Promise<PooledWorker> {
    return new Promise((resolve) => {
      const check = () => {
        const available = this.workers.find((w) => !w.busy);
        if (available) {
          resolve(available);
        } else {
          setTimeout(check, 50);
        }
      };
      check();
    });
  }

  /**
   * Release a worker back to the pool
   */
  private releaseWorker(pooledWorker: PooledWorker): void {
    pooledWorker.busy = false;
    pooledWorker.lastUsed = Date.now();
  }

  /**
   * Extract text from an image using OCR
   * @param imageData Base64 encoded image data or image path
   * @param progressCallback Optional callback for progress updates
   */
  async extractText(
    imageData: string,
    progressCallback?: OCRProgressCallback
  ): Promise<OCRResult> {
    const startTime = Date.now();

    progressCallback?.({
      status: 'loading',
      progress: 0,
      message: 'Preparing OCR engine...',
    });

    const pooledWorker = await this.getWorker();

    try {
      // Clean base64 data if needed
      const cleanImageData = imageData.replace(/^data:image\/\w+;base64,/, '');
      const imageBuffer = Buffer.from(cleanImageData, 'base64');

      progressCallback?.({
        status: 'recognizing',
        progress: 10,
        message: 'Extracting text...',
      });

      // Perform OCR
      const result = await pooledWorker.worker.recognize(imageBuffer, {
        // Progress is handled internally by tesseract
      });

      progressCallback?.({
        status: 'recognizing',
        progress: 90,
        message: 'Processing results...',
      });

      // Transform tesseract output to our format
      const ocrResult = this.transformResult(result.data, startTime);

      progressCallback?.({
        status: 'complete',
        progress: 100,
        message: 'OCR complete',
      });

      return ocrResult;
    } finally {
      this.releaseWorker(pooledWorker);
    }
  }

  /**
   * Transform tesseract.js output to our OCRResult format
   */
  private transformResult(data: Tesseract.Page, startTime: number): OCRResult {
    const words: OCRWord[] = [];
    const lines: OCRLine[] = [];
    const paragraphs: OCRParagraph[] = [];
    let totalConfidence = 0;
    let wordCount = 0;

    // Process paragraphs -> lines -> words
    for (const paragraph of data.paragraphs || []) {
      const paragraphLines: OCRLine[] = [];

      for (const line of paragraph.lines || []) {
        const lineWords: OCRWord[] = [];

        for (const word of line.words || []) {
          const ocrWord: OCRWord = {
            text: word.text,
            bbox: {
              x: word.bbox.x0,
              y: word.bbox.y0,
              width: word.bbox.x1 - word.bbox.x0,
              height: word.bbox.y1 - word.bbox.y0,
            },
            confidence: word.confidence,
            baseline: word.baseline
              ? {
                  x0: word.baseline.x0,
                  y0: word.baseline.y0,
                  x1: word.baseline.x1,
                  y1: word.baseline.y1,
                }
              : undefined,
          };
          lineWords.push(ocrWord);
          words.push(ocrWord);
          totalConfidence += word.confidence;
          wordCount++;
        }

        const ocrLine: OCRLine = {
          text: line.text,
          words: lineWords,
          bbox: {
            x: line.bbox.x0,
            y: line.bbox.y0,
            width: line.bbox.x1 - line.bbox.x0,
            height: line.bbox.y1 - line.bbox.y0,
          },
          confidence: line.confidence,
        };
        lines.push(ocrLine);
        paragraphLines.push(ocrLine);
      }

      paragraphs.push({
        text: paragraph.text,
        lines: paragraphLines,
        bbox: {
          x: paragraph.bbox.x0,
          y: paragraph.bbox.y0,
          width: paragraph.bbox.x1 - paragraph.bbox.x0,
          height: paragraph.bbox.y1 - paragraph.bbox.y0,
        },
        confidence: paragraph.confidence,
      });
    }

    return {
      text: data.text,
      lines,
      words,
      paragraphs,
      processingTime: Date.now() - startTime,
      averageConfidence: wordCount > 0 ? totalConfidence / wordCount : 0,
      imageDimensions: data.blocks?.[0]
        ? {
            width: data.blocks[0].bbox.x1,
            height: data.blocks[data.blocks.length - 1].bbox.y1,
          }
        : undefined,
    };
  }

  /**
   * Perform OCR on multiple images in parallel using the worker pool
   */
  async extractTextBatch(
    images: string[],
    progressCallback?: (index: number, progress: OCRProgress) => void
  ): Promise<OCRResult[]> {
    const results: OCRResult[] = [];

    await Promise.all(
      images.map(async (image, index) => {
        const result = await this.extractText(image, (progress) => {
          progressCallback?.(index, progress);
        });
        results[index] = result;
      })
    );

    return results;
  }

  /**
   * Terminate all workers and cleanup
   */
  async terminate(): Promise<void> {
    console.log('[OCREngine] Terminating all workers...');

    if (this.idleCheckInterval) {
      clearInterval(this.idleCheckInterval);
      this.idleCheckInterval = null;
    }

    const terminatePromises = this.workers.map(async (pooledWorker) => {
      try {
        await pooledWorker.worker.terminate();
      } catch (e) {
        // Ignore termination errors
      }
    });

    await Promise.all(terminatePromises);
    this.workers = [];
    this.initialized = false;
    console.log('[OCREngine] All workers terminated');
  }

  /**
   * Get current pool status
   */
  getPoolStatus(): {
    total: number;
    busy: number;
    available: number;
    initialized: boolean;
  } {
    return {
      total: this.workers.length,
      busy: this.workers.filter((w) => w.busy).length,
      available: this.workers.filter((w) => !w.busy).length,
      initialized: this.initialized,
    };
  }
}

// Singleton instance for the application
let engineInstance: OCREngine | null = null;

/**
 * Get the singleton OCR engine instance
 */
export function getOCREngine(options?: Partial<OCREngineOptions>): OCREngine {
  if (!engineInstance) {
    engineInstance = new OCREngine(options);
  }
  return engineInstance;
}

/**
 * Extract text from an image (convenience function)
 */
export async function extractText(
  imageData: string,
  progressCallback?: OCRProgressCallback
): Promise<OCRResult> {
  const engine = getOCREngine();
  return engine.extractText(imageData, progressCallback);
}

/**
 * Terminate the OCR engine (call on app quit)
 */
export async function terminateOCREngine(): Promise<void> {
  if (engineInstance) {
    await engineInstance.terminate();
    engineInstance = null;
  }
}

export { OCREngine };
export default getOCREngine;
