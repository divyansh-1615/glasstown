CREATE TABLE IF NOT EXISTS rlvr_trajectories (
  id TEXT PRIMARY KEY,
  tick INTEGER NOT NULL,
  day INTEGER NOT NULL,
  agent_id TEXT NOT NULL,
  action TEXT NOT NULL,
  work_reward REAL NOT NULL,
  emotion_reward REAL NOT NULL,
  total_reward REAL NOT NULL,
  verdict TEXT NOT NULL,
  state_json TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_rlvr_tick ON rlvr_trajectories(tick DESC);
CREATE INDEX IF NOT EXISTS idx_rlvr_agent ON rlvr_trajectories(agent_id, tick DESC);

CREATE TABLE IF NOT EXISTS employee_playbooks (
  employee_id TEXT PRIMARY KEY,
  rule_text TEXT NOT NULL,
  avg_work_reward REAL NOT NULL,
  avg_emotion_reward REAL NOT NULL,
  updated_tick INTEGER NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
