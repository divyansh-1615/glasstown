CREATE TABLE IF NOT EXISTS mirofish_rumors (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  witness_ids_json TEXT NOT NULL,
  spread_log_json TEXT NOT NULL,
  created_tick INTEGER NOT NULL
);
