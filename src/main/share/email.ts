import { shell, app } from 'electron';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

export interface EmailOptions {
  to: string;
  subject: string;
  body: string;
  imagePath?: string;
}

export interface EmailResult {
  success: boolean;
  method: 'mailto' | 'eml';
  filePath?: string;
  error?: string;
}

/**
 * Opens the default mail client with a mailto: link.
 * Note: mailto: cannot auto-attach files, so the image is saved to temp
 * and the user is instructed to attach it manually.
 */
export async function openDefaultMailClient(options: EmailOptions): Promise<EmailResult> {
  try {
    const { to, subject, body } = options;

    // Encode the mailto URL components
    const encodedSubject = encodeURIComponent(subject);
    const encodedBody = encodeURIComponent(body);

    const mailtoUrl = `mailto:${to}?subject=${encodedSubject}&body=${encodedBody}`;

    await shell.openExternal(mailtoUrl);

    return {
      success: true,
      method: 'mailto',
    };
  } catch (error) {
    return {
      success: false,
      method: 'mailto',
      error: String(error),
    };
  }
}

/**
 * Saves an image to a temp location and returns the path.
 * This allows users to easily attach the image to their email.
 */
export async function saveImageToTemp(imageData: string, filename?: string): Promise<string> {
  const tempDir = app.getPath('temp');
  const screenshotDir = path.join(tempDir, 'ScreenshotGuard');

  // Ensure the temp directory exists
  if (!fs.existsSync(screenshotDir)) {
    fs.mkdirSync(screenshotDir, { recursive: true });
  }

  const finalFilename = filename || `screenshot-${Date.now()}.png`;
  const filePath = path.join(screenshotDir, finalFilename);

  // Remove base64 prefix if present
  const base64Data = imageData.replace(/^data:image\/\w+;base64,/, '');
  const buffer = Buffer.from(base64Data, 'base64');

  fs.writeFileSync(filePath, buffer);

  return filePath;
}

/**
 * Creates an EML file with the image embedded and opens it.
 * This is the best approach for auto-attaching images since
 * EML files can include attachments and most email clients can open them.
 */
export async function createAndOpenEml(
  imageData: string,
  options: EmailOptions
): Promise<EmailResult> {
  try {
    const { to, subject, body } = options;
    const tempDir = app.getPath('temp');
    const screenshotDir = path.join(tempDir, 'ScreenshotGuard');

    // Ensure the temp directory exists
    if (!fs.existsSync(screenshotDir)) {
      fs.mkdirSync(screenshotDir, { recursive: true });
    }

    const emlPath = path.join(screenshotDir, `screenshot-email-${Date.now()}.eml`);

    // Remove base64 prefix if present
    const base64Data = imageData.replace(/^data:image\/\w+;base64,/, '');

    // Detect image type from data URL or default to png
    let imageType = 'png';
    if (imageData.includes('data:image/jpeg')) {
      imageType = 'jpeg';
    } else if (imageData.includes('data:image/webp')) {
      imageType = 'webp';
    }

    const filename = `screenshot.${imageType}`;
    const boundary = `----=_Part_${Date.now()}_${Math.random().toString(36).substr(2)}`;

    // Create EML content with MIME multipart format
    const emlContent = [
      `From: ScreenshotGuard`,
      `To: ${to}`,
      `Subject: ${subject}`,
      `MIME-Version: 1.0`,
      `Content-Type: multipart/mixed; boundary="${boundary}"`,
      ``,
      `--${boundary}`,
      `Content-Type: text/plain; charset="UTF-8"`,
      `Content-Transfer-Encoding: 7bit`,
      ``,
      body,
      ``,
      `--${boundary}`,
      `Content-Type: image/${imageType}; name="${filename}"`,
      `Content-Transfer-Encoding: base64`,
      `Content-Disposition: attachment; filename="${filename}"`,
      ``,
      // Split base64 into 76-character lines (standard for email)
      base64Data.match(/.{1,76}/g)?.join('\n') || base64Data,
      ``,
      `--${boundary}--`,
      ``,
    ].join('\r\n');

    fs.writeFileSync(emlPath, emlContent);

    // Open the EML file with the default mail application
    const result = await shell.openPath(emlPath);

    if (result) {
      // shell.openPath returns an error string if it fails, empty string on success
      return {
        success: false,
        method: 'eml',
        filePath: emlPath,
        error: result,
      };
    }

    return {
      success: true,
      method: 'eml',
      filePath: emlPath,
    };
  } catch (error) {
    return {
      success: false,
      method: 'eml',
      error: String(error),
    };
  }
}

/**
 * Opens the folder containing the saved image file.
 */
export async function revealInFolder(filePath: string): Promise<void> {
  await shell.showItemInFolder(filePath);
}

/**
 * Cleans up old temporary screenshot files (older than 24 hours).
 */
export function cleanupTempFiles(): void {
  try {
    const tempDir = app.getPath('temp');
    const screenshotDir = path.join(tempDir, 'ScreenshotGuard');

    if (!fs.existsSync(screenshotDir)) {
      return;
    }

    const files = fs.readdirSync(screenshotDir);
    const now = Date.now();
    const maxAge = 24 * 60 * 60 * 1000; // 24 hours in milliseconds

    for (const file of files) {
      const filePath = path.join(screenshotDir, file);
      const stats = fs.statSync(filePath);

      if (now - stats.mtimeMs > maxAge) {
        fs.unlinkSync(filePath);
      }
    }
  } catch (error) {
    console.error('Failed to cleanup temp files:', error);
  }
}
