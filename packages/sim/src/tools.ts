import { zoneForLocation } from './clock.js';
import type {
  AgentMemory,
  ConstitutionRuleKey,
  Employee,
  PolicyRuleType,
  SubLocationId,
  WorldEvent,
  WorldState,
} from './types.js';

const VALID_RULE_KEYS: ReadonlySet<ConstitutionRuleKey> = new Set([
  'tax_rate',
  'work_hours',
  'pantry_access',
  'overtime_cap',
  'wage_hike',
  'housing_subsidy',
]);

const VALID_POLICY_TYPES: ReadonlySet<PolicyRuleType> = new Set([
  'wage_hike',
  'overtime_cap',
  'crunch_mandate',
  'housing_subsidy',
]);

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
  | 'reflect'
  | 'propose_policy'
  | 'vote_on_policy'
  | 'form_or_join_coalition'
  | 'propose_amendment'
  | 'cast_vote';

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
    if (state.cultureNorms.strikeActive && actor.society === 'greenview') {
      actor.action = 'break';
      actor.activity = 'On strike — refusing tasks until fair policy passes';
      actor.speech = 'No work until Greenview gets a fair deal!';
      events.push({
        id: `evt_${state.tick}_tool_${evtIdxStart}`,
        tick: state.tick,
        day: state.day,
        simTimeMinutes: state.simTimeMinutes,
        type: 'strike',
        actorId: actor.id,
        zone: zoneForLocation(actor.location),
        location: actor.location,
        summary: `${actor.name} refused work_on_task due to the active Greenview strike.`,
        isAnomaly: true,
      });
      return { accepted: true, events, memories };
    }
    const effort = String(call.args.effort_level ?? 'normal');
    const note = String(call.args.note ?? 'Working on Daylight').slice(0, 120);
    actor.location = actor.workLocation;
    actor.action = actor.workingLate ? 'working_late' : 'working';
    actor.activity = note;
    if (effort === 'high') {
      actor.stats.energy = clamp(actor.stats.energy - 5);
      actor.stats.stress = clamp(actor.stats.stress + 4);
      state.economy.companyTreasury += 24;
    } else if (effort === 'low') {
      actor.stats.energy = clamp(actor.stats.energy - 1);
      actor.stats.morale = clamp(actor.stats.morale - 1);
      state.economy.companyTreasury += 8;
    } else {
      state.economy.companyTreasury += 16;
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

  if (call.name === 'propose_policy') {
    const title = String(call.args.title ?? '').slice(0, 80).trim();
    const ruleType = String(call.args.rule_type ?? '') as PolicyRuleType;
    const ruleValue = Number(call.args.rule_value ?? 15);
    if (!title || !VALID_POLICY_TYPES.has(ruleType) || !Number.isFinite(ruleValue)) {
      return { accepted: false, reason: 'Invalid policy proposal parameters', events, memories };
    }
    const proposalId = `prop_${state.tick}_${actor.id}`;
    state.proposals.push({
      id: proposalId,
      proposedBy: actor.id,
      title,
      ruleType,
      ruleValue: Math.round(ruleValue),
      status: 'open',
      votesFor: 1,
      votesAgainst: 0,
      voterIds: [actor.id],
      createdDay: state.day,
    });
    actor.speech = `I propose: ${title}!`;
    events.push({
      id: `evt_${state.tick}_tool_${evtIdxStart}`,
      tick: state.tick,
      day: state.day,
      simTimeMinutes: state.simTimeMinutes,
      type: 'policy_proposal',
      actorId: actor.id,
      zone: zoneForLocation(actor.location),
      location: actor.location,
      summary: `${actor.name} proposed policy "${title}" (${ruleType}).`,
      isAnomaly: false,
    });
    return { accepted: true, events, memories };
  }

  if (call.name === 'vote_on_policy') {
    const proposalId = String(call.args.proposal_id ?? '');
    const vote = String(call.args.vote ?? '').toLowerCase();
    const reason = String(call.args.reason ?? '').slice(0, 120).trim();
    const prop = state.proposals.find((p) => p.id === proposalId && p.status === 'open');
    if (!prop || (vote !== 'for' && vote !== 'against')) {
      return { accepted: false, reason: 'Open proposal not found or invalid vote', events, memories };
    }
    if (prop.voterIds.includes(actor.id)) {
      return { accepted: false, reason: 'Already voted on this proposal', events, memories };
    }
    prop.voterIds.push(actor.id);
    if (vote === 'for') prop.votesFor += 1;
    else prop.votesAgainst += 1;

    // Majority of 10 employees (>= 4 votes for fast sim cadence, or >= 5 total votes)
    if (prop.votesFor >= 4) {
      prop.status = 'passed';
      if (!state.activePolicies.includes(prop.ruleType)) {
        state.activePolicies.push(prop.ruleType);
      }
      if (prop.ruleType === 'wage_hike' || prop.ruleType === 'housing_subsidy') {
        state.cultureNorms.strikeActive = false;
        state.cultureNorms.fairnessIndex = Math.min(1, Number((state.cultureNorms.fairnessIndex + 0.15).toFixed(2)));
      }
    } else if (prop.votesAgainst >= 4) {
      prop.status = 'rejected';
    }

    actor.speech = `Voted ${vote} on ${prop.title}`;
    events.push({
      id: `evt_${state.tick}_tool_${evtIdxStart}`,
      tick: state.tick,
      day: state.day,
      simTimeMinutes: state.simTimeMinutes,
      type: 'policy_vote',
      actorId: actor.id,
      zone: zoneForLocation(actor.location),
      location: actor.location,
      summary: `${actor.name} voted ${vote.toUpperCase()} on "${prop.title}"${reason ? ` (${reason})` : ''} [${prop.status}].`,
      isAnomaly: prop.status === 'passed',
    });
    return { accepted: true, events, memories };
  }

  if (call.name === 'form_or_join_coalition') {
    const factionName = String(call.args.faction_name ?? '').slice(0, 60).trim();
    const goal = String(call.args.goal ?? 'Fair pay and sustainable hours').slice(0, 120).trim();
    if (!factionName) {
      return { accepted: false, reason: 'Empty faction name', events, memories };
    }
    let faction = state.factions.find((f) => f.name.toLowerCase() === factionName.toLowerCase());
    if (!faction) {
      faction = {
        id: `fac_${state.tick}_${actor.id}`,
        name: factionName,
        leaderId: actor.id,
        memberIds: [actor.id],
        goal,
      };
      state.factions.push(faction);
    } else if (!faction.memberIds.includes(actor.id)) {
      faction.memberIds.push(actor.id);
    }
    actor.speech = `Joining ${faction.name}!`;
    events.push({
      id: `evt_${state.tick}_tool_${evtIdxStart}`,
      tick: state.tick,
      day: state.day,
      simTimeMinutes: state.simTimeMinutes,
      type: 'coalition',
      actorId: actor.id,
      zone: zoneForLocation(actor.location),
      location: actor.location,
      summary: `${actor.name} organized/joined coalition "${faction.name}" (${faction.memberIds.length} members).`,
      isAnomaly: false,
    });
    return { accepted: true, events, memories };
  }

  if (call.name === 'propose_amendment') {
    const ruleKey = String(call.args.rule_key ?? '') as ConstitutionRuleKey;
    const proposedText = String(call.args.proposed_text ?? '').slice(0, 120).trim();
    const proposedValue = Number(call.args.proposed_value ?? 0);
    if (!VALID_RULE_KEYS.has(ruleKey) || !proposedText || !Number.isFinite(proposedValue)) {
      return { accepted: false, reason: 'Invalid amendment parameters', events, memories };
    }
    const id = `amd_${state.tick}_${actor.id}`;
    state.amendments.push({
      id,
      proposedBy: actor.id,
      ruleKey,
      proposedText,
      proposedValue,
      votesFor: 1,
      votesAgainst: 0,
      voterIds: [actor.id],
      status: 'voting',
      createdDay: state.day,
    });
    actor.speech = `Amendment: ${proposedText}`;
    events.push({
      id: `evt_${state.tick}_tool_${evtIdxStart}`,
      tick: state.tick,
      day: state.day,
      simTimeMinutes: state.simTimeMinutes,
      type: 'policy_proposal',
      actorId: actor.id,
      zone: zoneForLocation(actor.location),
      location: actor.location,
      summary: `${actor.name} proposed Constitution amendment (${ruleKey}): "${proposedText}".`,
      isAnomaly: false,
    });
    return { accepted: true, events, memories };
  }

  if (call.name === 'cast_vote') {
    const amendmentId = String(call.args.amendment_id ?? '');
    const vote = String(call.args.vote ?? '').toLowerCase();
    const reason = String(call.args.reason ?? '').slice(0, 120).trim();
    const amd = state.amendments.find((a) => a.id === amendmentId && a.status === 'voting');
    if (!amd || (vote !== 'for' && vote !== 'against')) {
      return { accepted: false, reason: 'Open amendment not found or invalid vote', events, memories };
    }
    if (amd.voterIds.includes(actor.id)) {
      return { accepted: false, reason: 'Already voted on this amendment', events, memories };
    }
    amd.voterIds.push(actor.id);
    if (vote === 'for') amd.votesFor += 1;
    else amd.votesAgainst += 1;

    if (amd.votesFor >= 4) {
      amd.status = 'passed';
      const existing = state.constitution.find(
        (l) => l.ruleKey === amd.ruleKey && l.status === 'active',
      );
      if (existing) {
        existing.ruleText = amd.proposedText;
        existing.numericValue = amd.proposedValue;
        existing.passedDay = state.day;
      } else {
        state.constitution.push({
          id: `law_${amd.ruleKey}_${state.day}`,
          ruleKey: amd.ruleKey,
          ruleText: amd.proposedText,
          numericValue: amd.proposedValue,
          passedDay: state.day,
          status: 'active',
        });
      }
      if (amd.ruleKey === 'overtime_cap' || amd.ruleKey === 'wage_hike' || amd.ruleKey === 'housing_subsidy') {
        if (!state.activePolicies.includes(amd.ruleKey)) {
          state.activePolicies.push(amd.ruleKey);
        }
        state.cultureNorms.strikeActive = false;
      }
    } else if (amd.votesAgainst >= 4) {
      amd.status = 'rejected';
    }

    actor.speech = `Voted ${vote} on ${amd.ruleKey}`;
    events.push({
      id: `evt_${state.tick}_tool_${evtIdxStart}`,
      tick: state.tick,
      day: state.day,
      simTimeMinutes: state.simTimeMinutes,
      type: 'policy_vote',
      actorId: actor.id,
      zone: zoneForLocation(actor.location),
      location: actor.location,
      summary: `${actor.name} cast vote ${vote.toUpperCase()} on ${amd.ruleKey}${reason ? ` (${reason})` : ''} [${amd.status}].`,
      isAnomaly: amd.status === 'passed',
    });
    return { accepted: true, events, memories };
  }

  return { accepted: false, reason: `Unknown tool: ${String(call.name)}`, events, memories };
}
