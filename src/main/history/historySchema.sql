-- ScreenshotGuard Capture History Schema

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

-- Index for fast date-based queries
CREATE INDEX IF NOT EXISTS idx_captures_timestamp ON captures(timestamp DESC);

-- Index for filtering by redacted status
CREATE INDEX IF NOT EXISTS idx_captures_redacted ON captures(redacted);

-- Index for favorites
CREATE INDEX IF NOT EXISTS idx_captures_favorite ON captures(favorite);
