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

const TOOL_DECLARATIONS = [
  {
    name: 'move_to',
    description: 'Move to a valid zone sublocation',
    parameters: {
      type: 'OBJECT',
      properties: {
        location: {
          type: 'STRING',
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
  {
    name: 'talk_to',
    description: 'Say something to another Daylight employee',
    parameters: {
      type: 'OBJECT',
      properties: {
        target_id: { type: 'STRING' },
        message: { type: 'STRING' },
      },
      required: ['target_id', 'message'],
    },
  },
  {
    name: 'work_on_task',
    description: 'Work on a Daylight product task',
    parameters: {
      type: 'OBJECT',
      properties: {
        effort_level: { type: 'STRING', enum: ['low', 'normal', 'high'] },
        note: { type: 'STRING' },
      },
      required: ['effort_level', 'note'],
    },
  },
  {
    name: 'update_relationship',
    description: 'Adjust trust in another employee (-15 to +15)',
    parameters: {
      type: 'OBJECT',
      properties: {
        target_id: { type: 'STRING' },
        trust_delta: { type: 'NUMBER' },
        reason: { type: 'STRING' },
      },
      required: ['target_id', 'trust_delta', 'reason'],
    },
  },
  {
    name: 'reflect',
    description: 'Store a short memory note for later days',
    parameters: {
      type: 'OBJECT',
      properties: {
        memory_note: { type: 'STRING' },
      },
      required: ['memory_note'],
    },
  },
];

/**
 * Runs selective AI agent reasoning on an employee during active hours,
 * using Gemini 2.0 Flash function-calling with strict validation and deterministic fallback.
 */
export async function runSelectiveAgentBrain(
  state: WorldState,
  recentMemories: AgentMemory[],
  geminiApiKey?: string,
  playbookRule?: string,
): Promise<BrainResult> {
  const start = Date.now();
  const candidate: Employee =
    [...state.employees].sort((a, b) => b.stats.stress - a.stats.stress)[0] ??
    state.employees[0];

  if (!geminiApiKey || state.phase === 'night') {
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
        fallbackUsed: !geminiApiKey,
      },
    };
  }

  const events: WorldEvent[] = [];
  const memories: AgentMemory[] = [];
  let rejectedCalls = 0;

  const memLines = recentMemories
    .filter((m) => m.employeeId === candidate.id)
    .slice(0, 5)
    .map((m) => `- Day ${m.day}: ${m.summary}`)
    .join('\n');

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(geminiApiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(4500),
        body: JSON.stringify({
          systemInstruction: {
            parts: [
              {
                text: `You are ${candidate.name}, ${candidate.role} at Daylight (living in ${candidate.society}).
Bio: ${candidate.bio}
Stats: Energy=${candidate.stats.energy}, Stress=${candidate.stats.stress}, Morale=${candidate.stats.morale}, Ambition=${candidate.stats.ambition}.
Recent memories:\n${memLines || '(none yet)'}
Learned RLVR Playbook:\n${playbookRule || '(none yet)'}
Call 1-2 tools to react naturally to the current moment.`,
              },
            ],
          },
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: `Day ${state.day}, ${formatSimTime(state.simTimeMinutes)} (${state.phase}), Weather: ${state.weather}. Location: ${candidate.location}. Current activity: ${candidate.activity}.`,
                },
              ],
            },
          ],
          tools: [{ functionDeclarations: TOOL_DECLARATIONS }],
        }),
      },
    );

    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ functionCall?: { name: string; args: Record<string, unknown> } }> };
      }>;
      usageMetadata?: { totalTokenCount?: number };
    };

    const parts = data.candidates?.[0]?.content?.parts ?? [];
    for (const part of parts) {
      if (!part.functionCall) continue;
      const exec = applyValidatedToolCall(
        state,
        candidate,
        { name: part.functionCall.name as AgentToolName, args: part.functionCall.args ?? {} },
        events.length,
      );
      if (!exec.accepted) {
        rejectedCalls += 1;
      } else {
        events.push(...exec.events);
        memories.push(...exec.memories);
      }
    }

    return {
      events,
      memories,
      metric: {
        id: `met_${state.tick}_${candidate.id}`,
        tick: state.tick,
        agentId: candidate.id,
        provider: 'gemini-2.0-flash',
        tokensUsed: data.usageMetadata?.totalTokenCount ?? 0,
        latencyMs: Date.now() - start,
        rejectedCalls,
        fallbackUsed: false,
      },
    };
  } catch {
    return {
      events,
      memories,
      metric: {
        id: `met_${state.tick}_${candidate.id}`,
        tick: state.tick,
        agentId: candidate.id,
        provider: 'deterministic-fallback',
        tokensUsed: 0,
        latencyMs: Date.now() - start,
        rejectedCalls,
        fallbackUsed: true,
      },
    };
  }
}
