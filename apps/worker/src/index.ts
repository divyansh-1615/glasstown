import {
  createInitialWorld,
  stepWorld,
  type AgentMemory,
  type AgentMetric,
  type WorldEvent,
  type WorldState,
} from '@glasstown/sim';
import { runSelectiveAgentBrain } from './brain';

export interface Env {
  DB: D1Database;
  GEMINI_API_KEY?: string;
}

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...CORS_HEADERS,
    },
  });
}

async function getLatestState(db: D1Database): Promise<WorldState> {
  const row = await db
    .prepare('SELECT state_json FROM world_snapshots ORDER BY tick DESC LIMIT 1')
    .first<{ state_json: string }>();

  if (row) {
    return JSON.parse(row.state_json) as WorldState;
  }

  const initial = createInitialWorld(42);
  await db
    .prepare(
      `INSERT INTO world_snapshots (tick, day, sim_time_minutes, phase, weather, state_json)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      initial.tick,
      initial.day,
      initial.simTimeMinutes,
      initial.phase,
      initial.weather,
      JSON.stringify(initial),
    )
    .run();

  return initial;
}

async function getRecentEvents(db: D1Database, limit = 50): Promise<WorldEvent[]> {
  const { results } = await db
    .prepare('SELECT event_json FROM world_events ORDER BY tick DESC, rowid DESC LIMIT ?')
    .bind(limit)
    .all<{ event_json: string }>();

  return results.map((r) => JSON.parse(r.event_json) as WorldEvent);
}

async function getRecentMemories(
  db: D1Database,
  employeeId?: string,
  limit = 20,
): Promise<AgentMemory[]> {
  const query = employeeId
    ? db
        .prepare(
          `SELECT id, employee_id as employeeId, tick, day, importance, summary
           FROM employee_memories WHERE employee_id = ?
           ORDER BY tick DESC, importance DESC LIMIT ?`,
        )
        .bind(employeeId, limit)
    : db
        .prepare(
          `SELECT id, employee_id as employeeId, tick, day, importance, summary
           FROM employee_memories ORDER BY tick DESC, importance DESC LIMIT ?`,
        )
        .bind(limit);

  const { results } = await query.all<AgentMemory>();
  return results;
}

async function getMetricsSummary(db: D1Database) {
  const summary = await db
    .prepare(
      `SELECT
         COUNT(*) as totalRuns,
         COALESCE(SUM(tokens_used), 0) as totalTokens,
         COALESCE(AVG(latency_ms), 0) as avgLatencyMs,
         COALESCE(SUM(rejected_calls), 0) as totalRejected,
         COALESCE(SUM(CASE WHEN provider != 'deterministic' AND fallback_used = 0 THEN 1 ELSE 0 END), 0) as llmCalls
       FROM agent_metrics`,
    )
    .first<{
      totalRuns: number;
      totalTokens: number;
      avgLatencyMs: number;
      totalRejected: number;
      llmCalls: number;
    }>();

  const { results: recent } = await db
    .prepare(
      `SELECT id, tick, agent_id as agentId, provider, tokens_used as tokensUsed,
              latency_ms as latencyMs, rejected_calls as rejectedCalls,
              fallback_used as fallbackUsed, created_at as createdAt
       FROM agent_metrics ORDER BY tick DESC LIMIT 15`,
    )
    .all<AgentMetric>();

  return {
    summary: summary ?? {
      totalRuns: 0,
      totalTokens: 0,
      avgLatencyMs: 0,
      totalRejected: 0,
      llmCalls: 0,
    },
    recent,
  };
}

async function advanceAndPersist(env: Env): Promise<{ state: WorldState; events: WorldEvent[] }> {
  const current = await getLatestState(env.DB);
  const stepRes = stepWorld(current, 15);
  const state = stepRes.state;
  const events = [...stepRes.events];
  const memories = [...stepRes.memories];

  const hasAnomaly = events.some((e) => e.isAnomaly);
  let metric: AgentMetric | null = null;

  if (hasAnomaly || state.tick % 4 === 0) {
    const recentMems = await getRecentMemories(env.DB, undefined, 25);
    const brainRes = await runSelectiveAgentBrain(state, recentMems, env.GEMINI_API_KEY);
    events.push(...brainRes.events);
    memories.push(...brainRes.memories);
    metric = brainRes.metric;
  }

  const stmts: D1PreparedStatement[] = [
    env.DB
      .prepare(
        `INSERT OR REPLACE INTO world_snapshots (tick, day, sim_time_minutes, phase, weather, state_json)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        state.tick,
        state.day,
        state.simTimeMinutes,
        state.phase,
        state.weather,
        JSON.stringify(state),
      ),
  ];

  for (const evt of events) {
    stmts.push(
      env.DB
        .prepare(
          `INSERT OR IGNORE INTO world_events
           (id, tick, day, sim_time_minutes, type, actor_id, target_id, zone, location, summary, is_anomaly, event_json)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          evt.id,
          evt.tick,
          evt.day,
          evt.simTimeMinutes,
          evt.type,
          evt.actorId,
          evt.targetId ?? null,
          evt.zone,
          evt.location,
          evt.summary,
          evt.isAnomaly ? 1 : 0,
          JSON.stringify(evt),
        ),
    );
  }

  for (const mem of memories) {
    stmts.push(
      env.DB
        .prepare(
          `INSERT OR IGNORE INTO employee_memories
           (id, employee_id, tick, day, importance, summary)
           VALUES (?, ?, ?, ?, ?, ?)`,
        )
        .bind(mem.id, mem.employeeId, mem.tick, mem.day, mem.importance, mem.summary),
    );
  }

  if (metric) {
    stmts.push(
      env.DB
        .prepare(
          `INSERT OR REPLACE INTO agent_metrics
           (id, tick, agent_id, provider, tokens_used, latency_ms, rejected_calls, fallback_used)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          metric.id,
          metric.tick,
          metric.agentId,
          metric.provider,
          metric.tokensUsed,
          metric.latencyMs,
          metric.rejectedCalls,
          metric.fallbackUsed ? 1 : 0,
        ),
    );
  }

  await env.DB.batch(stmts);
  return { state, events };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);

    if (url.pathname === '/health') {
      return json({ ok: true, service: 'glasstown-worker' });
    }

    if (url.pathname === '/api/world' && request.method === 'GET') {
      const [state, events, metrics] = await Promise.all([
        getLatestState(env.DB),
        getRecentEvents(env.DB, 40),
        getMetricsSummary(env.DB),
      ]);
      return json({ state, events, metrics: metrics.summary });
    }

    if (url.pathname.startsWith('/api/agent/') && request.method === 'GET') {
      const id = url.pathname.slice('/api/agent/'.length).trim();
      const [state, memories] = await Promise.all([
        getLatestState(env.DB),
        getRecentMemories(env.DB, id, 15),
      ]);
      const employee = state.employees.find((e) => e.id === id);
      if (!employee) {
        return json({ error: 'Employee not found' }, 404);
      }
      return json({ employee, memories });
    }

    if (url.pathname === '/api/metrics' && request.method === 'GET') {
      const metrics = await getMetricsSummary(env.DB);
      return json(metrics);
    }

    if (url.pathname === '/api/events' && request.method === 'GET') {
      const limit = Math.min(200, Number(url.searchParams.get('limit') ?? 50));
      const events = await getRecentEvents(env.DB, Number.isFinite(limit) ? limit : 50);
      return json({ events });
    }

    if (url.pathname === '/api/tick' && request.method === 'POST') {
      const result = await advanceAndPersist(env);
      return json(result);
    }

    return json({ error: 'Not found' }, 404);
  },

  async scheduled(_event: ScheduledEvent, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(advanceAndPersist(env));
  },
};
