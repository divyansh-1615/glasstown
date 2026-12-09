import {
  createInitialWorld,
  stepWorld,
  type WorldEvent,
  type WorldState,
} from '@glasstown/sim';

export interface Env {
  DB: D1Database;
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

async function advanceAndPersist(db: D1Database): Promise<{ state: WorldState; events: WorldEvent[] }> {
  const current = await getLatestState(db);
  const { state, events } = stepWorld(current, 15);

  const stmts: D1PreparedStatement[] = [
    db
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
      db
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

  await db.batch(stmts);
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
      const [state, events] = await Promise.all([
        getLatestState(env.DB),
        getRecentEvents(env.DB, 40),
      ]);
      return json({ state, events });
    }

    if (url.pathname === '/api/events' && request.method === 'GET') {
      const limit = Math.min(200, Number(url.searchParams.get('limit') ?? 50));
      const events = await getRecentEvents(env.DB, Number.isFinite(limit) ? limit : 50);
      return json({ events });
    }

    if (url.pathname === '/api/tick' && request.method === 'POST') {
      const result = await advanceAndPersist(env.DB);
      return json(result);
    }

    return json({ error: 'Not found' }, 404);
  },

  async scheduled(_event: ScheduledEvent, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(advanceAndPersist(env.DB));
  },
};
