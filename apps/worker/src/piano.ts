import {
  applyValidatedToolCall,
  formatSimTime,
  relationshipFromTrust,
  type AgentMemory,
  type AgentMetric,
  type AgentToolName,
  type DialogueTurn,
  type Employee,
  type WorldEvent,
  type WorldState,
} from '@glasstown/sim';

export interface PianoResult {
  events: WorldEvent[];
  memories: AgentMemory[];
  metric: AgentMetric;
}

const COGNITIVE_MODELS = ['openai/gpt-oss-20b', 'llama-3.1-8b-instant'] as const;
const FAST_SPEECH_MODEL = 'llama-3.1-8b-instant';

const PIANO_TOOLS = [
  {
    type: 'function',
    function: {
      name: 'move_to',
      description: 'Move to a valid zone sublocation',
      parameters: {
        type: 'object',
        properties: {
          location: {
            type: 'string',
            enum: [
              'greenview_apt',
              'crestwood_villa',
              'hq_corner_office',
              'hq_open_floor',
              'hq_meeting_room',
              'hq_pantry',
              'coffee_stall',
              'park_bench',
            ],
          },
        },
        required: ['location'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'work_on_task',
      description: 'Work on a Daylight product task',
      parameters: {
        type: 'object',
        properties: {
          effort_level: { type: 'string', enum: ['low', 'normal', 'high'] },
          note: { type: 'string' },
        },
        required: ['effort_level', 'note'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'propose_amendment',
      description: 'Propose an amendment to rewrite the Town Constitution',
      parameters: {
        type: 'object',
        properties: {
          rule_key: {
            type: 'string',
            enum: ['tax_rate', 'work_hours', 'pantry_access', 'overtime_cap', 'wage_hike', 'housing_subsidy'],
          },
          proposed_text: { type: 'string' },
          proposed_value: { type: 'number' },
        },
        required: ['rule_key', 'proposed_text', 'proposed_value'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'cast_vote',
      description: 'Vote for or against an open Constitution amendment',
      parameters: {
        type: 'object',
        properties: {
          amendment_id: { type: 'string' },
          vote: { type: 'string', enum: ['for', 'against'] },
          reason: { type: 'string' },
        },
        required: ['amendment_id', 'vote', 'reason'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'form_or_join_coalition',
      description: 'Form or join a worker or executive coalition faction',
      parameters: {
        type: 'object',
        properties: {
          faction_name: { type: 'string' },
          goal: { type: 'string' },
        },
        required: ['faction_name', 'goal'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'reflect',
      description: 'Store a short memory note for later days',
      parameters: {
        type: 'object',
        properties: { memory_note: { type: 'string' } },
        required: ['memory_note'],
      },
    },
  },
];

async function callGroqChat(
  model: string,
  apiKey: string,
  systemPrompt: string,
  userPrompt: string,
  withTools: boolean,
): Promise<{
  content: string;
  toolCalls: Array<{ name: string; args: Record<string, unknown> }>;
  tokensUsed: number;
  status: number;
}> {
  const body: Record<string, unknown> = {
    model,
    temperature: 0.55,
    max_tokens: withTools ? 320 : 220,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
  };
  if (withTools) {
    body.tools = PIANO_TOOLS;
    body.tool_choice = 'auto';
  }
  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    signal: AbortSignal.timeout(4500),
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    return { content: '', toolCalls: [], tokensUsed: 0, status: res.status };
  }
  const data = (await res.json()) as {
    choices?: Array<{
      message?: {
        content?: string;
        tool_calls?: Array<{ function?: { name: string; arguments?: string } }>;
      };
    }>;
    usage?: { total_tokens?: number };
  };
  const rawCalls = data.choices?.[0]?.message?.tool_calls ?? [];
  const toolCalls = rawCalls
    .filter((tc) => tc.function?.name)
    .map((tc) => {
      let args: Record<string, unknown> = {};
      try {
        args = tc.function?.arguments ? (JSON.parse(tc.function.arguments) as Record<string, unknown>) : {};
      } catch {
        args = {};
      }
      return { name: tc.function!.name, args };
    });
  return {
    content: data.choices?.[0]?.message?.content ?? '',
    toolCalls,
    tokensUsed: data.usage?.total_tokens ?? 0,
    status: res.status,
  };
}

/**
 * Generates a 3-turn back-and-forth conversation between two nearby employees,
 * propagates cultural memes when trust > 60, and updates Theory-of-Mind social_profiles.
 */
async function runConversationAndTheoryOfMind(
  state: WorldState,
  groqApiKey: string,
  events: WorldEvent[],
): Promise<{ tokensUsed: number }> {
  const zoneGroups = new Map<string, Employee[]>();
  for (const emp of state.employees) {
    const arr = zoneGroups.get(emp.location) ?? [];
    arr.push(emp);
    zoneGroups.set(emp.location, arr);
  }
  const pairGroup = [...zoneGroups.values()].find((g) => g.length >= 2);
  if (!pairGroup) return { tokensUsed: 0 };

  const a = pairGroup[0];
  const b = pairGroup[1];
  const profAB = state.socialProfiles.find((p) => p.ownerId === a.id && p.targetId === b.id);
  const profBA = state.socialProfiles.find((p) => p.ownerId === b.id && p.targetId === a.id);
  const relAB = profAB?.relationship ?? relationshipFromTrust(a.trust[b.id] ?? 55);

  const aMeme = state.culturalMemes.find((m) => m.believers.includes(a.id));
  const openAmd = state.amendments.find((amd) => amd.status === 'voting');

  const convSystem = `Write a realistic 3-line dialogue between ${a.name} (${a.role}, ${a.society}, stress=${a.stats.stress}) and ${b.name} (${b.role}, ${b.society}, stress=${b.stats.stress}) at ${a.location}.
Relationship: ${relAB}. ${aMeme ? `${a.name} believes in "${aMeme.name}" (${aMeme.slogan}).` : ''} ${openAmd ? `Open vote: "${openAmd.proposedText}".` : ''}
Return ONLY 3 JSON lines: [{"speaker":"${a.id}","text":"..."},{"speaker":"${b.id}","text":"..."},{"speaker":"${a.id}","text":"..."}]. Each line < 16 words.`;

  let turns: DialogueTurn[] = [];
  let tokensUsed = 0;

  try {
    const resp = await callGroqChat(
      FAST_SPEECH_MODEL,
      groqApiKey,
      convSystem,
      `Time: ${formatSimTime(state.simTimeMinutes)}, Weather: ${state.weather}.`,
      false,
    );
    tokensUsed = resp.tokensUsed;
    const match = resp.content.match(/\[[\s\S]*\]/);
    if (match) {
      const parsed = JSON.parse(match[0]) as Array<{ speaker?: string; text?: string }>;
      turns = parsed.slice(0, 3).map((item, idx) => {
        const speakerId = item.speaker === b.id ? b.id : a.id;
        return {
          speakerId,
          listenerId: speakerId === a.id ? b.id : a.id,
          text: String(item.text ?? '').slice(0, 120),
          relationship: relAB,
          turnIndex: idx,
        };
      });
    }
  } catch {
    // Fallback below
  }

  if (turns.length === 0) {
    turns = [
      {
        speakerId: a.id,
        listenerId: b.id,
        text: aMeme
          ? `${b.name}, have you thought about ${aMeme.name}?`
          : `Busy shift today at ${a.location.replace(/_/g, ' ')}, ${b.name}.`,
        relationship: relAB,
        turnIndex: 0,
      },
      {
        speakerId: b.id,
        listenerId: a.id,
        text: `Yeah, stress is at ${b.stats.stress}. Trying to keep pace.`,
        relationship: relAB,
        turnIndex: 1,
      },
      {
        speakerId: a.id,
        listenerId: b.id,
        text: `Hang in there—let's check in after the next sprint.`,
        relationship: relAB,
        turnIndex: 2,
      },
    ];
  }

  state.activeConversation = turns;
  a.action = 'talking';
  b.action = 'talking';
  a.speech = turns[0]?.text;
  b.speech = turns[1]?.text;

  // Cultural meme spreading when trust > 60
  const bTrustInA = b.trust[a.id] ?? 55;
  if (aMeme && bTrustInA > 60 && !aMeme.believers.includes(b.id)) {
    aMeme.believers.push(b.id);
    aMeme.strength = Math.min(100, aMeme.strength + 8);
    events.push({
      id: `evt_${state.tick}_meme_${b.id}`,
      tick: state.tick,
      day: state.day,
      simTimeMinutes: state.simTimeMinutes,
      type: 'coalition',
      actorId: b.id,
      targetId: a.id,
      zone: 'daylight_hq',
      location: b.location,
      summary: `${b.name} adopted "${aMeme.name}" after talking with ${a.name}.`,
      isAnomaly: false,
    });
  }

  // Theory-of-Mind update on socialProfiles
  const delta = relAB === 'rival' ? -2 : 2;
  if (profAB) {
    profAB.trust = Math.max(0, Math.min(100, profAB.trust + delta));
    profAB.relationship = relationshipFromTrust(profAB.trust);
    profAB.lastSentiment = relAB === 'rival' ? 'annoyed' : 'warm';
    profAB.perceivedGoal = b.currentGoal || profAB.perceivedGoal;
  }
  if (profBA) {
    profBA.trust = Math.max(0, Math.min(100, profBA.trust + delta));
    profBA.relationship = relationshipFromTrust(profBA.trust);
    profBA.lastSentiment = relAB === 'rival' ? 'suspicious' : 'warm';
    profBA.perceivedGoal = a.currentGoal || profBA.perceivedGoal;
  }

  events.push({
    id: `evt_${state.tick}_conv_${a.id}_${b.id}`,
    tick: state.tick,
    day: state.day,
    simTimeMinutes: state.simTimeMinutes,
    type: 'gossip',
    actorId: a.id,
    targetId: b.id,
    zone: 'daylight_hq',
    location: a.location,
    summary: `${a.name} & ${b.name}: "${turns[0]?.text}" → "${turns[1]?.text}"`,
    isAnomaly: false,
  });

  return { tokensUsed };
}

/**
 * Split-Speed PIANO Cognitive Controller + Fast Motor/Speech + Theory of Mind.
 */
export async function runPianoBrain(
  state: WorldState,
  recentMemories: AgentMemory[],
  groqApiKey?: string,
  playbookRule?: string,
): Promise<PianoResult> {
  const start = Date.now();
  const candidate: Employee =
    [...state.employees].sort((a, b) => b.stats.stress - a.stats.stress)[0] ??
    state.employees[0];

  if (!groqApiKey || state.phase === 'night') {
    return {
      events: [],
      memories: [],
      metric: {
        id: `met_${state.tick}_${candidate.id}`,
        tick: state.tick,
        agentId: candidate.id,
        provider: 'deterministic',
        tokensUsed: 0,
        latencyMs: Date.now() - start,
        rejectedCalls: 0,
        fallbackUsed: !groqApiKey,
      },
    };
  }

  const events: WorldEvent[] = [];
  const memories: AgentMemory[] = [];
  let rejectedCalls = 0;
  let totalTokens = 0;

  // 1. Real 3-turn Conversation & Cultural Transmission
  const convRes = await runConversationAndTheoryOfMind(state, groqApiKey, events);
  totalTokens += convRes.tokensUsed;

  // 2. Cognitive Controller & Goal Module
  const memLines = recentMemories
    .filter((m) => m.employeeId === candidate.id)
    .slice(0, 3)
    .map((m) => `- D${m.day}: ${m.summary}`)
    .join('\n');
  const laws = state.constitution.map((l) => `${l.ruleKey}=${l.numericValue}`).join(', ');
  const openAmds = state.amendments
    .filter((a) => a.status === 'voting')
    .slice(0, 2)
    .map((a) => `${a.id}:${a.ruleKey}(${a.votesFor}Y/${a.votesAgainst}N)`)
    .join('; ');
  const memes = state.culturalMemes
    .map((m) => `${m.name}(${m.believers.length})`)
    .join(', ');

  const systemPrompt = `You are ${candidate.name}, ${candidate.role} (${candidate.society}).
Stats: E=${candidate.stats.energy} S=${candidate.stats.stress} M=${candidate.stats.morale} Money=$${candidate.money}.
Constitution: ${laws}. OpenAmendments: ${openAmds || 'none'}. Memes: ${memes}.
Playbook: ${playbookRule || 'Stay balanced.'}
Memories:\n${memLines || 'none'}
Pick a coherent goal and call 1-2 tools.`;

  const userPrompt = `Day ${state.day} ${formatSimTime(state.simTimeMinutes)} (${state.phase}), ${state.weather}, at ${candidate.location}.`;

  let usedProvider = 'deterministic';
  let rateLimited = false;

  for (const model of COGNITIVE_MODELS) {
    try {
      const resp = await callGroqChat(model, groqApiKey, systemPrompt, userPrompt, true);
      if (resp.status === 429 || resp.status >= 500) {
        rateLimited = true;
        continue;
      }
      if (resp.status >= 400) continue;
      usedProvider = `groq:${model}`;
      totalTokens += resp.tokensUsed;
      if (resp.content) {
        candidate.currentGoal = resp.content.slice(0, 90);
      }
      for (const tc of resp.toolCalls.slice(0, 2)) {
        const exec = applyValidatedToolCall(
          state,
          candidate,
          { name: tc.name as AgentToolName, args: tc.args },
          events.length,
        );
        if (!exec.accepted) rejectedCalls += 1;
        else {
          events.push(...exec.events);
          memories.push(...exec.memories);
        }
      }
      break;
    } catch {
      rateLimited = true;
    }
  }

  if (usedProvider === 'deterministic' && rateLimited) {
    events.push({
      id: `evt_${state.tick}_ratelimit`,
      tick: state.tick,
      day: state.day,
      simTimeMinutes: state.simTimeMinutes,
      type: 'economy',
      actorId: candidate.id,
      zone: 'daylight_hq',
      location: candidate.location,
      summary: `Groq rate limit reached (rate_limited: true); PIANO fallback kept ${candidate.name} active.`,
      isAnomaly: false,
    });
  }

  return {
    events,
    memories,
    metric: {
      id: `met_${state.tick}_${candidate.id}`,
      tick: state.tick,
      agentId: candidate.id,
      provider: usedProvider,
      tokensUsed: totalTokens,
      latencyMs: Date.now() - start,
      rejectedCalls,
      fallbackUsed: usedProvider === 'deterministic',
    },
  };
}
