import type { AgentMemory, WorldEvent, WorldState } from '@glasstown/sim';

export interface MiroFishRumor {
  id: string;
  title: string;
  witnessIds: string[];
  spreadLog: string[];
  createdTick: number;
}

const OBSERVER_MODELS = ['openai/gpt-oss-20b', 'llama-3.1-8b-instant'] as const;

async function callGroqText(
  apiKey: string | undefined,
  systemPrompt: string,
  userPrompt: string,
): Promise<{ text: string; model: string } | null> {
  if (!apiKey) return null;
  for (const model of OBSERVER_MODELS) {
    try {
      const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        signal: AbortSignal.timeout(4500),
        body: JSON.stringify({
          model,
          temperature: 0.5,
          max_tokens: 240,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        }),
      });
      if (res.status === 429 || res.status >= 500) continue;
      if (!res.ok) continue;
      const data = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const text = data.choices?.[0]?.message?.content?.trim();
      if (text) return { text, model };
    } catch {
      // try next model
    }
  }
  return null;
}

export async function injectSeedEvent(
  db: D1Database,
  state: WorldState,
  title: string,
): Promise<{ rumor: MiroFishRumor; event: WorldEvent; state: WorldState }> {
  const cleanTitle = title.trim().slice(0, 100) || 'Surprise Policy Shock';
  const witnesses = state.employees.filter((e) => e.society === 'greenview').slice(0, 3);
  const witnessIds = witnesses.map((w) => w.id);

  for (const emp of state.employees) {
    if (witnessIds.includes(emp.id)) {
      emp.stats.stress = Math.min(100, emp.stats.stress + 14);
      emp.stats.morale = Math.max(0, emp.stats.morale - 12);
      emp.speech = `Wait—did you hear about "${cleanTitle}"?!`;
    }
  }

  const event: WorldEvent = {
    id: `evt_mf_${Date.now()}`,
    tick: state.tick,
    day: state.day,
    simTimeMinutes: state.simTimeMinutes,
    type: 'deadline_crunch',
    actorId: witnessIds[0] ?? 'alex',
    zone: 'daylight_hq',
    location: 'hq_open_floor',
    summary: `[MiroFish Shock] "${cleanTitle}" announced! ${witnesses.map((w) => w.name).join(', ')} heard first.`,
    isAnomaly: true,
  };

  const rumor: MiroFishRumor = {
    id: `rumor_${Date.now()}`,
    title: cleanTitle,
    witnessIds,
    spreadLog: [`Initial leak to ${witnesses.map((w) => w.name).join(', ')}`],
    createdTick: state.tick,
  };

  const stmts: D1PreparedStatement[] = [
    db
      .prepare(
        `INSERT OR REPLACE INTO world_snapshots (tick, day, sim_time_minutes, phase, weather, state_json)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .bind(state.tick, state.day, state.simTimeMinutes, state.phase, state.weather, JSON.stringify(state)),
    db
      .prepare(
        `INSERT OR IGNORE INTO world_events
         (id, tick, day, sim_time_minutes, type, actor_id, target_id, zone, location, summary, is_anomaly, event_json)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        event.id,
        event.tick,
        event.day,
        event.simTimeMinutes,
        event.type,
        event.actorId,
        null,
        event.zone,
        event.location,
        event.summary,
        1,
        JSON.stringify(event),
      ),
    db
      .prepare(
        `INSERT INTO mirofish_rumors (id, title, witness_ids_json, spread_log_json, created_tick)
         VALUES (?, ?, ?, ?, ?)`,
      )
      .bind(
        rumor.id,
        rumor.title,
        JSON.stringify(rumor.witnessIds),
        JSON.stringify(rumor.spreadLog),
        rumor.createdTick,
      ),
  ];

  for (const w of witnesses) {
    stmts.push(
      db
        .prepare(
          `INSERT OR IGNORE INTO employee_memories (id, employee_id, tick, day, importance, summary)
           VALUES (?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          `mem_mf_${Date.now()}_${w.id}`,
          w.id,
          state.tick,
          state.day,
          9,
          `Heard shocking rumor/news: "${cleanTitle}".`,
        ),
    );
  }

  await db.batch(stmts);
  return { rumor, event, state };
}

export async function propagateRumors(
  db: D1Database,
  state: WorldState,
): Promise<void> {
  const conv = state.activeConversation;
  if (!conv || conv.length === 0) return;
  const speakerId = conv[0].speakerId;
  const listenerId = conv[0].listenerId;
  const byId = new Map(state.employees.map((e) => [e.id, e]));

  const { results } = await db
    .prepare('SELECT id, title, witness_ids_json, spread_log_json, created_tick FROM mirofish_rumors ORDER BY created_tick DESC LIMIT 5')
    .all<{
      id: string;
      title: string;
      witness_ids_json: string;
      spread_log_json: string;
      created_tick: number;
    }>();

  for (const row of results) {
    const witnesses = JSON.parse(row.witness_ids_json) as string[];
    const spreadLog = JSON.parse(row.spread_log_json) as string[];
    if (witnesses.includes(speakerId) && !witnesses.includes(listenerId)) {
      witnesses.push(listenerId);
      spreadLog.push(
        `${byId.get(speakerId)?.name ?? speakerId} told ${byId.get(listenerId)?.name ?? listenerId}`,
      );
      await db
        .prepare('UPDATE mirofish_rumors SET witness_ids_json = ?, spread_log_json = ? WHERE id = ?')
        .bind(JSON.stringify(witnesses), JSON.stringify(spreadLog), row.id)
        .run();
    }
  }
}

export async function getMiroFishGraph(db: D1Database, state: WorldState) {
  const { results } = await db
    .prepare('SELECT id, title, witness_ids_json, spread_log_json, created_tick FROM mirofish_rumors ORDER BY created_tick DESC LIMIT 6')
    .all<{
      id: string;
      title: string;
      witness_ids_json: string;
      spread_log_json: string;
      created_tick: number;
    }>();

  const rumors: MiroFishRumor[] = results.map((r) => ({
    id: r.id,
    title: r.title,
    witnessIds: JSON.parse(r.witness_ids_json) as string[],
    spreadLog: JSON.parse(r.spread_log_json) as string[],
    createdTick: r.created_tick,
  }));

  const profiles = state.socialProfiles ?? [];
  const allies = profiles
    .filter((p) => p.relationship === 'ally')
    .slice(0, 8)
    .map((p) => ({ from: p.ownerId, to: p.targetId, trust: p.trust }));
  const rivals = profiles
    .filter((p) => p.relationship === 'rival')
    .slice(0, 8)
    .map((p) => ({ from: p.ownerId, to: p.targetId, trust: p.trust }));

  return { rumors, allies, rivals };
}

export async function generateObserverReport(
  db: D1Database,
  state: WorldState,
  groqApiKey?: string,
): Promise<{ report: string; model: string }> {
  const { results: evtRows } = await db
    .prepare('SELECT event_json FROM world_events ORDER BY tick DESC, rowid DESC LIMIT 30')
    .all<{ event_json: string }>();
  const recentSummaries = evtRows
    .map((r) => (JSON.parse(r.event_json) as WorldEvent).summary)
    .slice(0, 15)
    .join('\n- ');

  const greenview = state.employees.filter((e) => e.society === 'greenview');
  const avgGvMorale = Math.round(
    greenview.reduce((s, e) => s + e.stats.morale, 0) / Math.max(1, greenview.length),
  );
  const avgGvStress = Math.round(
    greenview.reduce((s, e) => s + e.stats.stress, 0) / Math.max(1, greenview.length),
  );

  const systemPrompt =
    'You are the MiroFish Observer AI analyzing GlassTown (Daylight). Output a crisp 3-sentence forecast covering strike risk, coalition dynamics, and economic tension.';
  const userPrompt = `Day ${state.day}, Treasury=$${state.economy.companyTreasury}, WealthGap=$${state.economy.wealthGap}, Strike=${state.cultureNorms.strikeActive}, Greenview Avg Morale=${avgGvMorale}, Stress=${avgGvStress}.\nRecent events:\n- ${recentSummaries}`;

  const aiRes = await callGroqText(groqApiKey, systemPrompt, userPrompt);
  if (aiRes) return { report: aiRes.text, model: aiRes.model };

  const strikePct = state.cultureNorms.strikeActive
    ? 100
    : Math.min(95, Math.max(15, Math.round((100 - avgGvMorale) * 0.8 + avgGvStress * 0.4)));
  return {
    report: `Likelihood of Greenview Strike: ${strikePct}% (avg morale ${avgGvMorale}, stress ${avgGvStress}). Crestwood–Greenview wealth gap sits at $${state.economy.wealthGap} with $${state.economy.companyTreasury} in company treasury. Watch ${greenview[0]?.name ?? 'Nora'} and ${greenview[1]?.name ?? 'Sam'} for coalition lobbying.`,
    model: 'deterministic-observer',
  };
}

export async function interviewEmployee(
  db: D1Database,
  state: WorldState,
  employeeId: string,
  question: string,
  groqApiKey?: string,
): Promise<{ answer: string; model: string }> {
  const emp = state.employees.find((e) => e.id === employeeId);
  if (!emp) {
    return { answer: 'Employee not found.', model: 'none' };
  }
  const { results: memRows } = await db
    .prepare(
      `SELECT id, employee_id as employeeId, tick, day, importance, summary
       FROM employee_memories WHERE employee_id = ? ORDER BY tick DESC LIMIT 5`,
    )
    .bind(employeeId)
    .all<AgentMemory>();

  const memText = memRows.map((m) => `- Day ${m.day}: ${m.summary}`).join('\n') || '(none)';
  const systemPrompt = `You are ${emp.name}, ${emp.role} at Daylight (${emp.society}). Bio: ${emp.bio}. Stats: Energy=${emp.stats.energy}, Stress=${emp.stats.stress}, Morale=${emp.stats.morale}, Money=$${emp.money}. Memories:\n${memText}\nAnswer the interviewer's question in character in 2-3 crisp sentences.`;

  const aiRes = await callGroqText(groqApiKey, systemPrompt, question);
  if (aiRes) return { answer: aiRes.text, model: aiRes.model };

  return {
    answer: `Honestly, my stress is at ${emp.stats.stress} and morale is ${emp.stats.morale}. With $${emp.money} on hand and everything happening at ${emp.location.replace(/_/g, ' ')}, I'm just trying to stay afloat.`,
    model: 'deterministic-fallback',
  };
}
