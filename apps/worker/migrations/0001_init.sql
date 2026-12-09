CREATE TABLE IF NOT EXISTS world_snapshots (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tick INTEGER NOT NULL UNIQUE,
  day INTEGER NOT NULL,
  sim_time_minutes INTEGER NOT NULL,
  phase TEXT NOT NULL,
  weather TEXT NOT NULL,
  state_json TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS world_events (
  id TEXT PRIMARY KEY,
  tick INTEGER NOT NULL,
  day INTEGER NOT NULL,
  sim_time_minutes INTEGER NOT NULL,
  type TEXT NOT NULL,
  actor_id TEXT NOT NULL,
  target_id TEXT,
  zone TEXT NOT NULL,
  location TEXT NOT NULL,
  summary TEXT NOT NULL,
  is_anomaly INTEGER NOT NULL DEFAULT 0,
  event_json TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_world_events_tick ON world_events(tick DESC);
