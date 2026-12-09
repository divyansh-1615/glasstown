import { zoneForLocation } from './clock.js';
import type {
  AgentMemory,
  Employee,
  SubLocationId,
  WorldEvent,
  WorldState,
} from './types.js';

const VALID_LOCATIONS: ReadonlySet<SubLocationId> = new Set([
  'greenview_apt',
  'crestwood_villa',
  'hq_corner_office',
  'hq_open_floor',
  'hq_meeting_room',
  'hq_pantry',
  'coffee_stall',
  'park_bench',
]);

export type AgentToolName =
  | 'move_to'
  | 'talk_to'
  | 'work_on_task'
  | 'update_relationship'
  | 'reflect';

export interface AgentToolCall {
  name: AgentToolName;
  args: Record<string, unknown>;
}

export interface ToolExecutionResult {
  accepted: boolean;
  reason?: string;
  events: WorldEvent[];
  memories: AgentMemory[];
}

function clamp(val: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, Math.round(val)));
}

/**
 * Validates and applies an AI agent tool call against the authoritative WorldState.
 * Rejects invalid locations, unknown employee IDs, or out-of-range mutations.
 */
export function applyValidatedToolCall(
  state: WorldState,
  actor: Employee,
  call: AgentToolCall,
  evtIdxStart: number,
): ToolExecutionResult {
  const events: WorldEvent[] = [];
  const memories: AgentMemory[] = [];
  const byId = new Map(state.employees.map((e) => [e.id, e]));

  if (call.name === 'move_to') {
    const loc = call.args.location as SubLocationId;
    if (!VALID_LOCATIONS.has(loc)) {
      return { accepted: false, reason: `Invalid location: ${String(loc)}`, events, memories };
    }
    actor.location = loc;
    actor.action = 'walking';
    actor.activity = `Walking to ${loc.replace('_', ' ')}`;
    events.push({
      id: `evt_${state.tick}_tool_${evtIdxStart}`,
      tick: state.tick,
      day: state.day,
      simTimeMinutes: state.simTimeMinutes,
      type: 'agent_decision',
      actorId: actor.id,
      zone: zoneForLocation(loc),
      location: loc,
      summary: `${actor.name} decided to move to ${loc.replace(/_/g, ' ')}.`,
      isAnomaly: false,
    });
    return { accepted: true, events, memories };
  }

  if (call.name === 'talk_to') {
    const targetId = String(call.args.target_id ?? '');
    const message = String(call.args.message ?? '').slice(0, 140).trim();
    const target = byId.get(targetId);
    if (!target || target.id === actor.id || !message) {
      return { accepted: false, reason: 'Invalid talk_to target or empty message', events, memories };
    }
    actor.action = 'talking';
    actor.speech = message;
    actor.activity = `Talking to ${target.name}`;
    events.push({
      id: `evt_${state.tick}_tool_${evtIdxStart}`,
      tick: state.tick,
      day: state.day,
      simTimeMinutes: state.simTimeMinutes,
      type: 'agent_decision',
      actorId: actor.id,
      targetId: target.id,
      zone: zoneForLocation(actor.location),
      location: actor.location,
      summary: `${actor.name} to ${target.name}: "${message}"`,
      isAnomaly: false,
    });
    return { accepted: true, events, memories };
  }

  if (call.name === 'work_on_task') {
    const effort = String(call.args.effort_level ?? 'normal');
    const note = String(call.args.note ?? 'Working on Daylight').slice(0, 120);
    actor.location = actor.workLocation;
    actor.action = actor.workingLate ? 'working_late' : 'working';
    actor.activity = note;
    if (effort === 'high') {
      actor.stats.energy = clamp(actor.stats.energy - 5);
      actor.stats.stress = clamp(actor.stats.stress + 4);
    } else if (effort === 'low') {
      actor.stats.energy = clamp(actor.stats.energy - 1);
      actor.stats.morale = clamp(actor.stats.morale - 1);
    }
    return { accepted: true, events, memories };
  }

  if (call.name === 'update_relationship') {
    const targetId = String(call.args.target_id ?? '');
    const delta = Number(call.args.trust_delta ?? 0);
    const reason = String(call.args.reason ?? '').slice(0, 140);
    const target = byId.get(targetId);
    if (!target || target.id === actor.id || !Number.isFinite(delta) || Math.abs(delta) > 15) {
      return { accepted: false, reason: 'Invalid relationship update or delta > 15', events, memories };
    }
    actor.trust[target.id] = clamp((actor.trust[target.id] ?? 50) + delta);
    if (reason) {
      memories.push({
        id: `mem_${state.tick}_${actor.id}_${evtIdxStart}`,
        employeeId: actor.id,
        tick: state.tick,
        day: state.day,
        importance: Math.min(10, Math.max(1, Math.abs(Math.round(delta)))),
        summary: `${reason} (trust in ${target.name} ${delta >= 0 ? '+' : ''}${delta})`,
      });
    }
    return { accepted: true, events, memories };
  }

  if (call.name === 'reflect') {
    const note = String(call.args.memory_note ?? '').slice(0, 160).trim();
    if (!note) {
      return { accepted: false, reason: 'Empty reflection note', events, memories };
    }
    memories.push({
      id: `mem_${state.tick}_${actor.id}_${evtIdxStart}`,
      employeeId: actor.id,
      tick: state.tick,
      day: state.day,
      importance: 6,
      summary: note,
    });
    return { accepted: true, events, memories };
  }

  return { accepted: false, reason: `Unknown tool: ${String(call.name)}`, events, memories };
}
