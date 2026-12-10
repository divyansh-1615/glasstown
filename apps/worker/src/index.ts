import {
  computeStepRewards,
  createInitialWorld,
  runNightlySelfTraining,
  stepWorld,
  type AgentMemory,
  type AgentMetric,
  type EmployeePlaybook,
  type RlvrStepRecord,
  type WorldEvent,
  type WorldState,
} from '@glasstown/sim';
import {
  generateObserverReport,
  getMiroFishGraph,
  injectSeedEvent,
  interviewEmployee,
  propagateRumors,
} from './mirofish';
import { runPianoBrain } from './piano';

export interface Env {
  DB: D1Database;
  GROQ_API_KEY?: string;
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

async function getPlaybook(db: D1Database, employeeId: string): Promise<EmployeePlaybook | null> {
  return db
    .prepare(
      `SELECT employee_id as employeeId, rule_text as ruleText,
              avg_work_reward as avgWorkReward, avg_emotion_reward as avgEmotionReward,
              updated_tick as updatedTick
       FROM employee_playbooks WHERE employee_id = ?`,
    )
    .bind(employeeId)
    .first<EmployeePlaybook>();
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

  const rlvr = await db
    .prepare(
      `SELECT
         COUNT(*) as totalSteps,
         COALESCE(ROUND(AVG(work_reward), 2), 0) as avgWorkReward,
         COALESCE(ROUND(AVG(emotion_reward), 2), 0) as avgEmotionReward
       FROM rlvr_trajectories`,
    )
    .first<{ totalSteps: number; avgWorkReward: number; avgEmotionReward: number }>();

  const { results: recent } = await db
    .prepare(
      `SELECT id, tick, agent_id as agentId, provider, tokens_used as tokensUsed,
              latency_ms as latencyMs, rejected_calls as rejectedCalls,
              fallback_used as fallbackUsed, created_at as createdAt
       FROM agent_metrics ORDER BY tick DESC LIMIT 15`,
    )
    .all<AgentMetric>();

  return {
    summary: {
      ...(summary ?? {
        totalRuns: 0,
        totalTokens: 0,
        avgLatencyMs: 0,
        totalRejected: 0,
        llmCalls: 0,
      }),
      avgWorkReward: rlvr?.avgWorkReward ?? 0,
      avgEmotionReward: rlvr?.avgEmotionReward ?? 0,
      rlvrSteps: rlvr?.totalSteps ?? 0,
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
    const candidate = [...state.employees].sort((a, b) => b.stats.stress - a.stats.stress)[0];
    const pb = candidate ? await getPlaybook(env.DB, candidate.id) : null;
    const brainRes = await runPianoBrain(
      state,
      recentMems,
      env.GROQ_API_KEY,
      pb?.ruleText,
    );
    events.push(...brainRes.events);
    memories.push(...brainRes.memories);
    metric = brainRes.metric;
  }

  const rlvrRecords = computeStepRewards(current, state, events);
  let playbooks: EmployeePlaybook[] = [];

  // Nightly Self-Training at 10:00 PM (1320 mins)
  if (state.simTimeMinutes === 1320) {
    const { results: dayRows } = await env.DB
      .prepare(
        `SELECT id, tick, day, agent_id as agentId, action,
                work_reward as workReward, emotion_reward as emotionReward,
                total_reward as totalReward, verdict, state_json as stateJson
         FROM rlvr_trajectories WHERE day = ?`,
      )
      .bind(state.day)
      .all<RlvrStepRecord & { stateJson: string }>();

    const parsedDay: RlvrStepRecord[] = [
      ...dayRows.map((r) => ({
        ...r,
        stateSummary: JSON.parse(r.stateJson) as RlvrStepRecord['stateSummary'],
      })),
      ...rlvrRecords,
    ];
    playbooks = runNightlySelfTraining(state, parsedDay);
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

  for (const rec of rlvrRecords) {
    stmts.push(
      env.DB
        .prepare(
          `INSERT OR IGNORE INTO rlvr_trajectories
           (id, tick, day, agent_id, action, work_reward, emotion_reward, total_reward, verdict, state_json)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          rec.id,
          rec.tick,
          rec.day,
          rec.agentId,
          rec.action,
          rec.workReward,
          rec.emotionReward,
          rec.totalReward,
          rec.verdict,
          JSON.stringify(rec.stateSummary),
        ),
    );
  }

  for (const pb of playbooks) {
    stmts.push(
      env.DB
        .prepare(
          `INSERT OR REPLACE INTO employee_playbooks
           (employee_id, rule_text, avg_work_reward, avg_emotion_reward, updated_tick)
           VALUES (?, ?, ?, ?, ?)`,
        )
        .bind(pb.employeeId, pb.ruleText, pb.avgWorkReward, pb.avgEmotionReward, pb.updatedTick),
    );
  }

  for (const prop of state.proposals) {
    stmts.push(
      env.DB
        .prepare(
          `INSERT OR REPLACE INTO proposals
           (id, proposed_by, title, rule_type, rule_value, status, votes_for, votes_against, created_day)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          prop.id,
          prop.proposedBy,
          prop.title,
          prop.ruleType,
          prop.ruleValue,
          prop.status,
          prop.votesFor,
          prop.votesAgainst,
          prop.createdDay,
        ),
    );
  }

  for (const fac of state.factions) {
    stmts.push(
      env.DB
        .prepare(
          `INSERT OR REPLACE INTO factions (id, name, leader_id, member_ids_json, goal)
           VALUES (?, ?, ?, ?, ?)`,
        )
        .bind(fac.id, fac.name, fac.leaderId, JSON.stringify(fac.memberIds), fac.goal),
    );
  }

  stmts.push(
    env.DB
      .prepare(
        `INSERT OR REPLACE INTO culture_norms
         (id, overtime_norm, trust_index, fairness_index, strike_active, updated_tick)
         VALUES (1, ?, ?, ?, ?, ?)`,
      )
      .bind(
        state.cultureNorms.overtimeNorm,
        state.cultureNorms.trustIndex,
        state.cultureNorms.fairnessIndex,
        state.cultureNorms.strikeActive ? 1 : 0,
        state.tick,
      ),
  );

  for (const law of state.constitution) {
    stmts.push(
      env.DB
        .prepare(
          `INSERT OR REPLACE INTO constitution
           (id, rule_key, rule_text, numeric_value, passed_day, status)
           VALUES (?, ?, ?, ?, ?, ?)`,
        )
        .bind(law.id, law.ruleKey, law.ruleText, law.numericValue, law.passedDay, law.status),
    );
  }

  for (const amd of state.amendments) {
    stmts.push(
      env.DB
        .prepare(
          `INSERT OR REPLACE INTO amendments
           (id, proposed_by, rule_key, proposed_text, proposed_value, votes_for, votes_against, status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          amd.id,
          amd.proposedBy,
          amd.ruleKey,
          amd.proposedText,
          amd.proposedValue,
          amd.votesFor,
          amd.votesAgainst,
          amd.status,
        ),
    );
  }

  for (const meme of state.culturalMemes) {
    stmts.push(
      env.DB
        .prepare(
          `INSERT OR REPLACE INTO cultural_memes
           (id, name, slogan, origin_agent_id, believers_json, strength)
           VALUES (?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          meme.id,
          meme.name,
          meme.slogan,
          meme.originAgentId,
          JSON.stringify(meme.believers),
          meme.strength,
        ),
    );
  }

  for (const prof of state.socialProfiles.slice(0, 30)) {
    stmts.push(
      env.DB
        .prepare(
          `INSERT OR REPLACE INTO social_profiles
           (owner_id, target_id, relationship, trust, perceived_goal, last_sentiment, affection, relationship_status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          prof.ownerId,
          prof.targetId,
          prof.relationship,
          prof.trust,
          prof.perceivedGoal,
          prof.lastSentiment,
          prof.affection ?? 30,
          prof.relationshipStatus ?? 'stranger',
        ),
    );
  }

  for (const sk of state.skillLibrary.slice(-30)) {
    stmts.push(
      env.DB
        .prepare(
          `INSERT OR REPLACE INTO skill_library
           (id, citizen_id, situation_tag, strategy_text, success_score, times_used)
           VALUES (?, ?, ?, ?, ?, ?)`,
        )
        .bind(sk.id, sk.citizenId, sk.situationTag, sk.strategyText, sk.successScore, sk.timesUsed),
    );
  }

  for (const fam of state.familyTree) {
    stmts.push(
      env.DB
        .prepare(
          `INSERT OR IGNORE INTO family_tree (id, child_id, parent1_id, parent2_id, born_day)
           VALUES (?, ?, ?, ?, ?)`,
        )
        .bind(fam.id, fam.childId, fam.parent1Id, fam.parent2Id, fam.bornDay),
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
  await propagateRumors(env.DB, state);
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

    if (url.pathname === '/api/health' && request.method === 'GET') {
      return json({ ok: true, provider: 'groq', hasKey: Boolean(env.GROQ_API_KEY) });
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
      const [state, memories, playbook] = await Promise.all([
        getLatestState(env.DB),
        getRecentMemories(env.DB, id, 15),
        getPlaybook(env.DB, id),
      ]);
      const employee = state.employees.find((e) => e.id === id);
      if (!employee) {
        return json({ error: 'Employee not found' }, 404);
      }
      return json({ employee, memories, playbook });
    }

    if (url.pathname === '/api/metrics' && request.method === 'GET') {
      const metrics = await getMetricsSummary(env.DB);
      return json(metrics);
    }

    if (url.pathname === '/api/rlvr/dataset' && request.method === 'GET') {
      const { results } = await env.DB
        .prepare(
          `SELECT tick, day, agent_id, action, work_reward, emotion_reward, total_reward, verdict, state_json
           FROM rlvr_trajectories ORDER BY tick DESC LIMIT 1000`,
        )
        .all<{
          tick: number;
          day: number;
          agent_id: string;
          action: string;
          work_reward: number;
          emotion_reward: number;
          total_reward: number;
          verdict: string;
          state_json: string;
        }>();

      const lines = results
        .map((r) =>
          JSON.stringify({
            tick: r.tick,
            day: r.day,
            agent_id: r.agent_id,
            state: JSON.parse(r.state_json),
            action: r.action,
            rewards: {
              work: r.work_reward,
              emotion: r.emotion_reward,
              total: r.total_reward,
            },
            verdict: r.verdict,
          }),
        )
        .join('\n');

      return new Response(lines, {
        status: 200,
        headers: {
          'Content-Type': 'application/x-ndjson',
          'Content-Disposition': 'attachment; filename="glasstown-rlvr-dataset.jsonl"',
          ...CORS_HEADERS,
        },
      });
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

    if (url.pathname === '/api/mirofish/inject' && request.method === 'POST') {
      const body = (await request.json().catch(() => ({}))) as { title?: string };
      const state = await getLatestState(env.DB);
      const res = await injectSeedEvent(env.DB, state, body.title ?? '20% Pay Cut');
      return json(res);
    }

    if (url.pathname === '/api/mirofish/graph' && request.method === 'GET') {
      const state = await getLatestState(env.DB);
      const graph = await getMiroFishGraph(env.DB, state);
      return json(graph);
    }

    if (url.pathname === '/api/mirofish/report' && request.method === 'POST') {
      const state = await getLatestState(env.DB);
      const report = await generateObserverReport(env.DB, state, env.GROQ_API_KEY);
      return json(report);
    }

    if (url.pathname === '/api/mirofish/interview' && request.method === 'POST') {
      const body = (await request.json().catch(() => ({}))) as {
        employeeId?: string;
        question?: string;
      };
      const state = await getLatestState(env.DB);
      const res = await interviewEmployee(
        env.DB,
        state,
        body.employeeId ?? 'nora',
        body.question ?? 'How are you feeling about work today?',
        env.GROQ_API_KEY,
      );
      return json(res);
    }

    return json({ error: 'Not found' }, 404);
  },

  async scheduled(_event: ScheduledEvent, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(advanceAndPersist(env));
  },
};
