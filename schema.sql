CREATE TABLE IF NOT EXISTS interactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  occurred_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  event_type TEXT NOT NULL,
  space_id TEXT,
  session_id TEXT,
  visitor_id TEXT,
  device TEXT NOT NULL DEFAULT 'unknown',
  country TEXT,
  referrer_host TEXT
);

CREATE INDEX IF NOT EXISTS interactions_time ON interactions(occurred_at);
CREATE INDEX IF NOT EXISTS interactions_event ON interactions(event_type, occurred_at);
CREATE INDEX IF NOT EXISTS interactions_space ON interactions(space_id, occurred_at);
CREATE INDEX IF NOT EXISTS interactions_visitor ON interactions(visitor_id, occurred_at);

CREATE TABLE IF NOT EXISTS indexer_state (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  state_json TEXT NOT NULL DEFAULT '{}',
  lock_until INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT OR IGNORE INTO indexer_state (id) VALUES (1);
