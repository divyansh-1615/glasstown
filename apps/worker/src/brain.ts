import {
  applyValidatedToolCall,
  formatSimTime,
  type AgentMemory,
  type AgentMetric,
  type AgentToolName,
  type Employee,
  type WorldEvent,
  type WorldState,
} from '@glasstown/sim';

export interface BrainResult {
  events: WorldEvent[];
  memories: AgentMemory[];
  metric: AgentMetric;
}

const GROQ_MODELS = ['openai/gpt-oss-20b', 'llama-3.1-8b-instant'] as const;

const GROQ_TOOLS = [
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
      name: 'talk_to',
      description: 'Say something to another Daylight employee',
      parameters: {
        type: 'object',
        properties: {
          target_id: { type: 'string' },
          message: { type: 'string' },
        },
        required: ['target_id', 'message'],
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
      name: 'update_relationship',
      description: 'Adjust trust in another employee (-15 to +15)',
      parameters: {
        type: 'object',
        properties: {
          target_id: { type: 'string' },
          trust_delta: { type: 'number' },
          reason: { type: 'string' },
        },
        required: ['target_id', 'trust_delta', 'reason'],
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
        properties: {
          memory_note: { type: 'string' },
        },
        required: ['memory_note'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'propose_policy',
      description: 'Propose a town or company policy for employees to vote on',
      parameters: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          rule_type: {
            type: 'string',
            enum: ['wage_hike', 'overtime_cap', 'crunch_mandate', 'housing_subsidy'],
          },
          rule_value: { type: 'number' },
        },
        required: ['title', 'rule_type', 'rule_value'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'vote_on_policy',
      description: 'Vote for or against an open policy proposal',
      parameters: {
        type: 'object',
        properties: {
          proposal_id: { type: 'string' },
          vote: { type: 'string', enum: ['for', 'against'] },
          reason: { type: 'string' },
        },
        required: ['proposal_id', 'vote', 'reason'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'form_or_join_coalition',
      description: 'Form or join a worker/executive coalition faction',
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
];

async function callGroqModel(
  model: string,
  apiKey: string,
  systemPrompt: string,
  userPrompt: string,
): Promise<{
  toolCalls: Array<{ name: string; args: Record<string, unknown> }>;
  tokensUsed: number;
  status: number;
}> {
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
      max_tokens: 350,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      tools: GROQ_TOOLS,
      tool_choice: 'auto',
    }),
  });

  if (!res.ok) {
    return { toolCalls: [], tokensUsed: 0, status: res.status };
  }

  const data = (await res.json()) as {
    choices?: Array<{
      message?: {
        tool_calls?: Array<{
          function?: { name: string; arguments?: string };
        }>;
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
    toolCalls,
    tokensUsed: data.usage?.total_tokens ?? 0,
    status: res.status,
  };
}

/**
 * Runs selective AI agent reasoning on an employee during active hours,
 * using Groq's rate-limit-proof model router (openai/gpt-oss-20b -> llama-3.1-8b-instant -> deterministic).
 */
export async function runSelectiveAgentBrain(
  state: WorldState,
  recentMemories: AgentMemory[],
  groqApiKey?: string,
  playbookRule?: string,
): Promise<BrainResult> {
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

  const memLines = recentMemories
    .filter((m) => m.employeeId === candidate.id)
    .slice(0, 3)
    .map((m) => `- D${m.day}: ${m.summary}`)
    .join('\n');

  const openProposals = (state.proposals ?? [])
    .filter((p) => p.status === 'open')
    .slice(0, 2)
    .map((p) => `${p.id}:"${p.title}"(${p.votesFor}Y/${p.votesAgainst}N)`)
    .join('; ');

  const systemPrompt = `You are ${candidate.name}, ${candidate.role} (${candidate.society}).
Stats: E=${candidate.stats.energy} S=${candidate.stats.stress} M=${candidate.stats.morale} Money=$${candidate.money} Rent=$${candidate.dailyRent}.
Economy: Treasury=$${state.economy.companyTreasury}, WealthGap=$${state.economy.wealthGap}, Strike=${state.cultureNorms.strikeActive}.
Culture: Overtime=${state.cultureNorms.overtimeNorm}, Trust=${state.cultureNorms.trustIndex}, Fairness=${state.cultureNorms.fairnessIndex}.
OpenProposals: ${openProposals || 'none'}.
Playbook: ${playbookRule || 'Stay balanced.'}
Memories:\n${memLines || 'none'}
Call 1-2 tools to act naturally.`;

  const userPrompt = `Day ${state.day} ${formatSimTime(state.simTimeMinutes)} (${state.phase}), ${state.weather}, at ${candidate.location}. Activity: ${candidate.activity}.`;

  let usedProvider = 'deterministic';
  let tokensUsed = 0;
  let rateLimited = false;

  for (const model of GROQ_MODELS) {
    try {
      const resp = await callGroqModel(model, groqApiKey, systemPrompt, userPrompt);
      if (resp.status === 429 || resp.status >= 500) {
        rateLimited = true;
        continue;
      }
      if (resp.status >= 400) {
        continue;
      }
      usedProvider = `groq:${model}`;
      tokensUsed = resp.tokensUsed;
      for (const tc of resp.toolCalls.slice(0, 2)) {
        const exec = applyValidatedToolCall(
          state,
          candidate,
          { name: tc.name as AgentToolName, args: tc.args },
          events.length,
        );
        if (!exec.accepted) {
          rejectedCalls += 1;
        } else {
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
      summary: `Groq rate limit reached (rate_limited: true); deterministic policy kept ${candidate.name} moving.`,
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
      tokensUsed,
      latencyMs: Date.now() - start,
      rejectedCalls,
      fallbackUsed: usedProvider === 'deterministic',
    },
  };
}
