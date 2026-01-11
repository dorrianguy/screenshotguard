import { app } from 'electron';
import * as path from 'path';
import * as fs from 'fs';
import { HistoryCapture, HistoryFilter, HistoryStats } from '../../shared/types';

// Optional better-sqlite3 import - history features disabled if unavailable
let Database: any = null;
let dbLoadError: string | null = null;

try {
  Database = require('better-sqlite3');
} catch (err: any) {
  dbLoadError = err.message || 'Failed to load better-sqlite3';
  console.warn('History database unavailable:', dbLoadError);
}

const DEFAULT_MAX_HISTORY = 500;

let db: any = null;

// Check if database is available
export function isDatabaseAvailable(): boolean {
  return Database !== null && dbLoadError === null;
}

// Get database load error (for UI feedback)
export function getDatabaseError(): string | null {
  return dbLoadError;
}

// Initialize the database
export function initHistoryDatabase(): void {
  if (!isDatabaseAvailable()) {
    console.warn('Skipping database initialization - better-sqlite3 not available');
    return;
  }

  const userDataPath = app.getPath('userData');
  const dbPath = path.join(userDataPath, 'captures.db');

  db = new Database(dbPath);
  db.pragma('journal_mode = WAL');

  // Create tables
  db.exec(`
    CREATE TABLE IF NOT EXISTS captures (
      id TEXT PRIMARY KEY,
      filepath TEXT NOT NULL,
      thumbnail TEXT NOT NULL,
      timestamp INTEGER NOT NULL,
      width INTEGER NOT NULL,
      height INTEGER NOT NULL,
      filesize INTEGER DEFAULT 0,
      redacted INTEGER DEFAULT 0,
      redaction_count INTEGER DEFAULT 0,
      patterns_used TEXT DEFAULT '[]',
      shared_to TEXT DEFAULT '[]',
      favorite INTEGER DEFAULT 0,
      created_at INTEGER DEFAULT (strftime('%s', 'now') * 1000)
    );

    CREATE INDEX IF NOT EXISTS idx_captures_timestamp ON captures(timestamp DESC);
    CREATE INDEX IF NOT EXISTS idx_captures_redacted ON captures(redacted);
    CREATE INDEX IF NOT EXISTS idx_captures_favorite ON captures(favorite);
  `);
}

// Get database instance (returns null if unavailable)
function getDb(): any {
  if (!isDatabaseAvailable()) {
    return null;
  }
  if (!db) {
    initHistoryDatabase();
  }
  return db;
}

// Add a new capture to history
export function addCapture(capture: Omit<HistoryCapture, 'createdAt'>): HistoryCapture {
  const database = getDb();
  const createdAt = Date.now();

  if (!database) {
    console.warn('Cannot add capture - database unavailable');
    return { ...capture, createdAt };
  }

  const stmt = database.prepare(`
    INSERT INTO captures (id, filepath, thumbnail, timestamp, width, height, filesize, redacted, redaction_count, patterns_used, shared_to, favorite, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  stmt.run(
    capture.id,
    capture.filepath,
    capture.thumbnail,
    capture.timestamp,
    capture.width,
    capture.height,
    capture.filesize || 0,
    capture.redacted ? 1 : 0,
    capture.redactionCount || 0,
    JSON.stringify(capture.patternsUsed || []),
    JSON.stringify(capture.sharedTo || []),
    capture.favorite ? 1 : 0,
    createdAt
  );

  // Enforce max history limit
  enforceMaxHistory();

  return { ...capture, createdAt };
}

// Get all captures with optional filtering
export function getCaptures(filter?: HistoryFilter): HistoryCapture[] {
  const database = getDb();
  if (!database) {
    return [];
  }

  let query = 'SELECT * FROM captures';
  const conditions: string[] = [];
  const params: any[] = [];

  if (filter) {
    if (filter.redactedOnly) {
      conditions.push('redacted = 1');
    }

    if (filter.sharedOnly) {
      conditions.push("shared_to != '[]'");
    }

    if (filter.favoritesOnly) {
      conditions.push('favorite = 1');
    }

    if (filter.search) {
      conditions.push('filepath LIKE ?');
      params.push(`%${filter.search}%`);
    }

    if (filter.startDate) {
      conditions.push('timestamp >= ?');
      params.push(filter.startDate);
    }

    if (filter.endDate) {
      conditions.push('timestamp <= ?');
      params.push(filter.endDate);
    }
  }

  if (conditions.length > 0) {
    query += ' WHERE ' + conditions.join(' AND ');
  }

  query += ' ORDER BY timestamp DESC';

  if (filter?.limit) {
    query += ' LIMIT ?';
    params.push(filter.limit);
  }

  if (filter?.offset) {
    query += ' OFFSET ?';
    params.push(filter.offset);
  }

  const stmt = database.prepare(query);
  const rows = stmt.all(...params) as any[];

  return rows.map(row => ({
    id: row.id,
    filepath: row.filepath,
    thumbnail: row.thumbnail,
    timestamp: row.timestamp,
    width: row.width,
    height: row.height,
    filesize: row.filesize,
    redacted: Boolean(row.redacted),
    redactionCount: row.redaction_count,
    patternsUsed: JSON.parse(row.patterns_used || '[]'),
    sharedTo: JSON.parse(row.shared_to || '[]'),
    favorite: Boolean(row.favorite),
    createdAt: row.created_at,
  }));
}

// Get a single capture by ID
export function getCaptureById(id: string): HistoryCapture | null {
  const database = getDb();
  if (!database) {
    return null;
  }

  const stmt = database.prepare('SELECT * FROM captures WHERE id = ?');
  const row = stmt.get(id) as any;

  if (!row) return null;

  return {
    id: row.id,
    filepath: row.filepath,
    thumbnail: row.thumbnail,
    timestamp: row.timestamp,
    width: row.width,
    height: row.height,
    filesize: row.filesize,
    redacted: Boolean(row.redacted),
    redactionCount: row.redaction_count,
    patternsUsed: JSON.parse(row.patterns_used || '[]'),
    sharedTo: JSON.parse(row.shared_to || '[]'),
    favorite: Boolean(row.favorite),
    createdAt: row.created_at,
  };
}

// Update a capture
export function updateCapture(id: string, updates: Partial<HistoryCapture>): boolean {
  const database = getDb();
  if (!database) {
    return false;
  }

  const setClauses: string[] = [];
  const params: any[] = [];

  if (updates.filepath !== undefined) {
    setClauses.push('filepath = ?');
    params.push(updates.filepath);
  }

  if (updates.thumbnail !== undefined) {
    setClauses.push('thumbnail = ?');
    params.push(updates.thumbnail);
  }

  if (updates.redacted !== undefined) {
    setClauses.push('redacted = ?');
    params.push(updates.redacted ? 1 : 0);
  }

  if (updates.redactionCount !== undefined) {
    setClauses.push('redaction_count = ?');
    params.push(updates.redactionCount);
  }

  if (updates.patternsUsed !== undefined) {
    setClauses.push('patterns_used = ?');
    params.push(JSON.stringify(updates.patternsUsed));
  }

  if (updates.sharedTo !== undefined) {
    setClauses.push('shared_to = ?');
    params.push(JSON.stringify(updates.sharedTo));
  }

  if (updates.favorite !== undefined) {
    setClauses.push('favorite = ?');
    params.push(updates.favorite ? 1 : 0);
  }

  if (setClauses.length === 0) return false;

  params.push(id);

  const stmt = database.prepare(`UPDATE captures SET ${setClauses.join(', ')} WHERE id = ?`);
  const result = stmt.run(...params);

  return result.changes > 0;
}

// Delete a capture by ID
export function deleteCapture(id: string, deleteFile: boolean = false): boolean {
  const database = getDb();
  if (!database) {
    return false;
  }

  if (deleteFile) {
    const capture = getCaptureById(id);
    if (capture && capture.filepath) {
      try {
        if (fs.existsSync(capture.filepath)) {
          fs.unlinkSync(capture.filepath);
        }
      } catch (e) {
        console.error('Failed to delete capture file:', e);
      }
    }
  }

  const stmt = database.prepare('DELETE FROM captures WHERE id = ?');
  const result = stmt.run(id);

  return result.changes > 0;
}

// Delete multiple captures
export function deleteCaptures(ids: string[], deleteFiles: boolean = false): number {
  const database = getDb();
  if (!database) {
    return 0;
  }

  if (deleteFiles) {
    for (const id of ids) {
      const capture = getCaptureById(id);
      if (capture && capture.filepath) {
        try {
          if (fs.existsSync(capture.filepath)) {
            fs.unlinkSync(capture.filepath);
          }
        } catch (e) {
          console.error('Failed to delete capture file:', e);
        }
      }
    }
  }

  const placeholders = ids.map(() => '?').join(',');
  const stmt = database.prepare(`DELETE FROM captures WHERE id IN (${placeholders})`);
  const result = stmt.run(...ids);

  return result.changes;
}

// Toggle favorite status
export function toggleFavorite(id: string): boolean {
  const database = getDb();
  if (!database) {
    return false;
  }

  const stmt = database.prepare('UPDATE captures SET favorite = NOT favorite WHERE id = ?');
  const result = stmt.run(id);

  return result.changes > 0;
}

// Add share record
export function addShareRecord(id: string, platform: string): boolean {
  const capture = getCaptureById(id);
  if (!capture) return false;

  const sharedTo = capture.sharedTo || [];
  sharedTo.push({
    platform,
    timestamp: Date.now(),
  });

  return updateCapture(id, { sharedTo });
}

// Get history statistics
export function getHistoryStats(): HistoryStats {
  const database = getDb();
  if (!database) {
    return {
      totalCaptures: 0,
      redactedCaptures: 0,
      sharedCaptures: 0,
      favoriteCaptures: 0,
      totalSize: 0,
    };
  }

  const totalStmt = database.prepare('SELECT COUNT(*) as count FROM captures');
  const totalRow = totalStmt.get() as any;

  const redactedStmt = database.prepare('SELECT COUNT(*) as count FROM captures WHERE redacted = 1');
  const redactedRow = redactedStmt.get() as any;

  const sharedStmt = database.prepare("SELECT COUNT(*) as count FROM captures WHERE shared_to != '[]'");
  const sharedRow = sharedStmt.get() as any;

  const favoritesStmt = database.prepare('SELECT COUNT(*) as count FROM captures WHERE favorite = 1');
  const favoritesRow = favoritesStmt.get() as any;

  const sizeStmt = database.prepare('SELECT SUM(filesize) as total FROM captures');
  const sizeRow = sizeStmt.get() as any;

  return {
    totalCaptures: totalRow.count,
    redactedCaptures: redactedRow.count,
    sharedCaptures: sharedRow.count,
    favoriteCaptures: favoritesRow.count,
    totalSize: sizeRow.total || 0,
  };
}

// Enforce maximum history limit
function enforceMaxHistory(maxHistory: number = DEFAULT_MAX_HISTORY): void {
  const database = getDb();
  if (!database) {
    return;
  }

  const countStmt = database.prepare('SELECT COUNT(*) as count FROM captures');
  const { count } = countStmt.get() as any;

  if (count > maxHistory) {
    const deleteCount = count - maxHistory;

    // Delete oldest non-favorite captures first
    const stmt = database.prepare(`
      DELETE FROM captures
      WHERE id IN (
        SELECT id FROM captures
        WHERE favorite = 0
        ORDER BY timestamp ASC
        LIMIT ?
      )
    `);
    stmt.run(deleteCount);
  }
}

// Clear all history
export function clearHistory(deleteFiles: boolean = false): void {
  const database = getDb();
  if (!database) {
    return;
  }

  if (deleteFiles) {
    const captures = getCaptures();
    for (const capture of captures) {
      if (capture.filepath) {
        try {
          if (fs.existsSync(capture.filepath)) {
            fs.unlinkSync(capture.filepath);
          }
        } catch (e) {
          console.error('Failed to delete capture file:', e);
        }
      }
    }
  }

  database.exec('DELETE FROM captures');
}

// Get captures grouped by date
export function getCapturesGroupedByDate(): Record<string, HistoryCapture[]> {
  const captures = getCaptures();
  const groups: Record<string, HistoryCapture[]> = {};

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const yesterday = today - 24 * 60 * 60 * 1000;
  const thisWeekStart = today - (now.getDay() * 24 * 60 * 60 * 1000);
  const thisMonthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

  for (const capture of captures) {
    const captureDate = capture.timestamp;
    let group: string;

    if (captureDate >= today) {
      group = 'Today';
    } else if (captureDate >= yesterday) {
      group = 'Yesterday';
    } else if (captureDate >= thisWeekStart) {
      group = 'This Week';
    } else if (captureDate >= thisMonthStart) {
      group = 'This Month';
    } else {
      const date = new Date(captureDate);
      group = date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    }

    if (!groups[group]) {
      groups[group] = [];
    }
    groups[group].push(capture);
  }

  return groups;
}

// Close database connection
export function closeHistoryDatabase(): void {
  if (db) {
    db.close();
    db = null;
  }
}
