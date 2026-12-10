CREATE TABLE IF NOT EXISTS skill_library (
  id TEXT PRIMARY KEY,
  citizen_id TEXT NOT NULL,
  situation_tag TEXT NOT NULL,
  strategy_text TEXT NOT NULL,
  success_score REAL NOT NULL,
  times_used INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS family_tree (
  id TEXT PRIMARY KEY,
  child_id TEXT NOT NULL,
  parent1_id TEXT NOT NULL,
  parent2_id TEXT NOT NULL,
  born_day INTEGER NOT NULL
);

ALTER TABLE social_profiles ADD COLUMN affection INTEGER NOT NULL DEFAULT 30;
ALTER TABLE social_profiles ADD COLUMN relationship_status TEXT NOT NULL DEFAULT 'stranger';
