CREATE TABLE IF NOT EXISTS proposals (
  id TEXT PRIMARY KEY,
  proposed_by TEXT NOT NULL,
  title TEXT NOT NULL,
  rule_type TEXT NOT NULL,
  rule_value INTEGER NOT NULL,
  status TEXT NOT NULL,
  votes_for INTEGER NOT NULL,
  votes_against INTEGER NOT NULL,
  created_day INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS factions (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  leader_id TEXT NOT NULL,
  member_ids_json TEXT NOT NULL,
  goal TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS culture_norms (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  overtime_norm REAL NOT NULL,
  trust_index REAL NOT NULL,
  fairness_index REAL NOT NULL,
  strike_active INTEGER NOT NULL,
  updated_tick INTEGER NOT NULL
);
