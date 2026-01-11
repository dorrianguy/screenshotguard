/**
 * Job queue for processing detected images
 * Processes one image at a time to avoid overwhelming the system
 */

import { EventEmitter } from 'events';
import { v4 as uuidv4 } from 'uuid';
import {
  ProcessingJob,
  ProcessingResult,
  JobStatus,
  WatcherActivity,
} from './watcherTypes';

const MAX_RETRY_ATTEMPTS = 3;
const RETRY_DELAY_MS = 2000;

export class ProcessQueue extends EventEmitter {
  private queue: ProcessingJob[] = [];
  private isProcessing: boolean = false;
  private activityLog: WatcherActivity[] = [];
  private maxActivityLogSize: number = 100;

  // Callback for processing images (set by the watcher)
  private processCallback:
    | ((filePath: string) => Promise<ProcessingResult>)
    | null = null;

  constructor() {
    super();
  }

  /**
   * Set the callback function for processing images
   */
  setProcessCallback(
    callback: (filePath: string) => Promise<ProcessingResult>
  ): void {
    this.processCallback = callback;
  }

  /**
   * Add a new job to the queue
   */
  enqueue(filePath: string): ProcessingJob {
    // Check if this file is already in the queue
    const existingJob = this.queue.find(
      (job) => job.filePath === filePath && job.status !== 'completed' && job.status !== 'failed'
    );

    if (existingJob) {
      return existingJob;
    }

    const job: ProcessingJob = {
      id: uuidv4(),
      filePath,
      status: 'pending',
      attempts: 0,
      createdAt: Date.now(),
    };

    this.queue.push(job);
    this.logActivity('processing-started', `Queued: ${this.getFileName(filePath)}`, filePath);
    this.emit('job-added', job);

    // Start processing if not already running
    if (!this.isProcessing) {
      this.processNext();
    }

    return job;
  }

  /**
   * Process the next job in the queue
   */
  private async processNext(): Promise<void> {
    if (this.isProcessing) {
      return;
    }

    const nextJob = this.queue.find((job) => job.status === 'pending');
    if (!nextJob) {
      this.isProcessing = false;
      return;
    }

    if (!this.processCallback) {
      console.error('No process callback set for queue');
      return;
    }

    this.isProcessing = true;
    nextJob.status = 'processing';
    nextJob.startedAt = Date.now();
    nextJob.attempts++;

    this.emit('job-started', nextJob);
    this.emit('status-change', this.getStatus());

    try {
      const result = await this.processCallback(nextJob.filePath);
      nextJob.status = 'completed';
      nextJob.completedAt = Date.now();
      nextJob.result = result;

      this.logActivity(
        'processing-complete',
        `Processed: ${this.getFileName(nextJob.filePath)} (${result.detectionCount} detections)`,
        nextJob.filePath,
        true
      );

      this.emit('job-completed', nextJob);
    } catch (error: any) {
      console.error(`Failed to process ${nextJob.filePath}:`, error);

      if (nextJob.attempts < MAX_RETRY_ATTEMPTS) {
        // Retry the job
        nextJob.status = 'pending';
        nextJob.error = error.message || 'Processing failed';

        this.logActivity(
          'processing-failed',
          `Retry ${nextJob.attempts}/${MAX_RETRY_ATTEMPTS}: ${this.getFileName(nextJob.filePath)}`,
          nextJob.filePath,
          false
        );

        // Delay before retry
        await this.delay(RETRY_DELAY_MS);
      } else {
        // Max retries reached, mark as failed
        nextJob.status = 'failed';
        nextJob.completedAt = Date.now();
        nextJob.error = error.message || 'Processing failed after max retries';

        this.logActivity(
          'processing-failed',
          `Failed: ${this.getFileName(nextJob.filePath)} - ${nextJob.error}`,
          nextJob.filePath,
          false
        );

        this.emit('job-failed', nextJob);
      }
    }

    this.isProcessing = false;
    this.emit('status-change', this.getStatus());

    // Process next job
    this.processNext();
  }

  /**
   * Get a job by ID
   */
  getJob(id: string): ProcessingJob | undefined {
    return this.queue.find((job) => job.id === id);
  }

  /**
   * Get all jobs with a specific status
   */
  getJobsByStatus(status: JobStatus): ProcessingJob[] {
    return this.queue.filter((job) => job.status === status);
  }

  /**
   * Get queue status summary
   */
  getStatus(): {
    isProcessing: boolean;
    pendingCount: number;
    processingJob: string | undefined;
    completedCount: number;
    failedCount: number;
  } {
    const processingJob = this.queue.find((job) => job.status === 'processing');
    return {
      isProcessing: this.isProcessing,
      pendingCount: this.queue.filter((job) => job.status === 'pending').length,
      processingJob: processingJob?.filePath,
      completedCount: this.queue.filter((job) => job.status === 'completed')
        .length,
      failedCount: this.queue.filter((job) => job.status === 'failed').length,
    };
  }

  /**
   * Cancel a pending job
   */
  cancelJob(id: string): boolean {
    const job = this.queue.find(
      (job) => job.id === id && job.status === 'pending'
    );
    if (job) {
      const index = this.queue.indexOf(job);
      this.queue.splice(index, 1);
      this.emit('job-cancelled', job);
      return true;
    }
    return false;
  }

  /**
   * Clear completed and failed jobs from the queue
   */
  clearCompleted(): void {
    this.queue = this.queue.filter(
      (job) => job.status === 'pending' || job.status === 'processing'
    );
    this.emit('queue-cleared');
  }

  /**
   * Get recent activity log
   */
  getActivityLog(limit: number = 50): WatcherActivity[] {
    return this.activityLog.slice(-limit);
  }

  /**
   * Clear activity log
   */
  clearActivityLog(): void {
    this.activityLog = [];
    this.emit('activity-cleared');
  }

  /**
   * Log an activity event
   */
  private logActivity(
    type: WatcherActivity['type'],
    message: string,
    filePath?: string,
    success?: boolean
  ): void {
    const activity: WatcherActivity = {
      id: uuidv4(),
      type,
      message,
      timestamp: Date.now(),
      filePath,
      success,
    };

    this.activityLog.push(activity);

    // Trim log if too large
    if (this.activityLog.length > this.maxActivityLogSize) {
      this.activityLog = this.activityLog.slice(-this.maxActivityLogSize);
    }

    this.emit('activity', activity);
  }

  /**
   * Add external activity to the log
   */
  addActivity(
    type: WatcherActivity['type'],
    message: string,
    filePath?: string,
    success?: boolean
  ): void {
    this.logActivity(type, message, filePath, success);
  }

  /**
   * Get just the filename from a path
   */
  private getFileName(filePath: string): string {
    return filePath.split(/[/\\]/).pop() || filePath;
  }

  /**
   * Delay helper
   */
  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Stop processing and clear the queue
   */
  shutdown(): void {
    this.queue = this.queue.filter((job) => job.status === 'processing');
    this.isProcessing = false;
    this.emit('shutdown');
  }
}

// Singleton instance
let processQueueInstance: ProcessQueue | null = null;

export function getProcessQueue(): ProcessQueue {
  if (!processQueueInstance) {
    processQueueInstance = new ProcessQueue();
  }
  return processQueueInstance;
}

export function resetProcessQueue(): void {
  if (processQueueInstance) {
    processQueueInstance.shutdown();
  }
  processQueueInstance = new ProcessQueue();
}
