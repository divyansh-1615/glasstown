CREATE TABLE IF NOT EXISTS social_profiles (
  owner_id TEXT NOT NULL,
  target_id TEXT NOT NULL,
  relationship TEXT NOT NULL,
  trust INTEGER NOT NULL,
  perceived_goal TEXT NOT NULL,
  last_sentiment TEXT NOT NULL,
  PRIMARY KEY (owner_id, target_id)
);

CREATE TABLE IF NOT EXISTS constitution (
  id TEXT PRIMARY KEY,
  rule_key TEXT NOT NULL,
  rule_text TEXT NOT NULL,
  numeric_value REAL NOT NULL,
  passed_day INTEGER NOT NULL,
  status TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS amendments (
  id TEXT PRIMARY KEY,
  proposed_by TEXT NOT NULL,
  rule_key TEXT NOT NULL,
  proposed_text TEXT NOT NULL,
  proposed_value REAL NOT NULL,
  votes_for INTEGER NOT NULL,
  votes_against INTEGER NOT NULL,
  status TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS cultural_memes (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  slogan TEXT NOT NULL,
  origin_agent_id TEXT NOT NULL,
  believers_json TEXT NOT NULL,
  strength INTEGER NOT NULL
);
