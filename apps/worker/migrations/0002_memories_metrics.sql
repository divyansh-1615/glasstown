CREATE TABLE IF NOT EXISTS employee_memories (
  id TEXT PRIMARY KEY,
  employee_id TEXT NOT NULL,
  tick INTEGER NOT NULL,
  day INTEGER NOT NULL,
  importance INTEGER NOT NULL DEFAULT 5,
  summary TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_employee_memories_emp ON employee_memories(employee_id, tick DESC);

CREATE TABLE IF NOT EXISTS agent_metrics (
  id TEXT PRIMARY KEY,
  tick INTEGER NOT NULL,
  agent_id TEXT NOT NULL,
  provider TEXT NOT NULL,
  tokens_used INTEGER NOT NULL DEFAULT 0,
  latency_ms INTEGER NOT NULL DEFAULT 0,
  rejected_calls INTEGER NOT NULL DEFAULT 0,
  fallback_used INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_agent_metrics_tick ON agent_metrics(tick DESC);
