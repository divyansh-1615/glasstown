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
  | 'cast_vote'
  | 'perform_action'
  | 'procreate';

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

  if (call.name === 'perform_action') {
    const actionType = String(call.args.action_type ?? 'explore').slice(0, 40).trim();
    const targetZone = String(call.args.target_zone ?? actor.location) as SubLocationId;
    const targetCitizenId = call.args.target_citizen_id ? String(call.args.target_citizen_id) : undefined;
    const description = String(call.args.description ?? 'Pursuing a personal goal').slice(0, 120).trim();
    const spokenLine = call.args.spoken_line ? String(call.args.spoken_line).slice(0, 140).trim() : undefined;

    if (VALID_LOCATIONS.has(targetZone)) {
      actor.location = targetZone;
    }
    actor.activity = description;
    if (spokenLine) actor.speech = spokenLine;

    const lower = `${actionType} ${description}`.toLowerCase();
    if (lower.includes('flirt') || lower.includes('date') || lower.includes('compliment')) {
      actor.action = 'talking';
      actor.loneliness = clamp(actor.loneliness - 12);
      actor.happiness = clamp(actor.happiness + 6);
      if (targetCitizenId) {
        const prof = state.socialProfiles.find(
          (p) => p.ownerId === actor.id && p.targetId === targetCitizenId,
        );
        if (prof) {
          prof.affection = clamp(prof.affection + 8);
          if (prof.affection > 70 && prof.relationshipStatus !== 'married') {
            prof.relationshipStatus = 'dating';
          } else if (prof.affection > 55 && prof.relationshipStatus === 'friend') {
            prof.relationshipStatus = 'crush';
          }
        }
      }
    } else if (lower.includes('build') || lower.includes('hustle') || lower.includes('deal')) {
      actor.action = 'working';
      actor.money += 18;
      actor.happiness = clamp(actor.happiness + 3);
      state.economy.companyTreasury += 14;
    } else if (lower.includes('rest') || lower.includes('relax') || lower.includes('coffee')) {
      actor.action = 'break';
      actor.stats.energy = clamp(actor.stats.energy + 6);
      actor.stats.stress = clamp(actor.stats.stress - 6);
      actor.happiness = clamp(actor.happiness + 4);
    } else {
      actor.action = 'talking';
      actor.loneliness = clamp(actor.loneliness - 6);
      actor.happiness = clamp(actor.happiness + 3);
    }

    events.push({
      id: `evt_${state.tick}_tool_${evtIdxStart}`,
      tick: state.tick,
      day: state.day,
      simTimeMinutes: state.simTimeMinutes,
      type: 'agent_decision',
      actorId: actor.id,
      targetId: targetCitizenId,
      zone: zoneForLocation(actor.location),
      location: actor.location,
      summary: `${actor.name} (${actionType}): ${description}`,
      isAnomaly: false,
    });
    return { accepted: true, events, memories };
  }

  if (call.name === 'procreate') {
    if (state.employees.length >= 20) {
      return { accepted: false, reason: 'Town population cap (20) reached', events, memories };
    }
    const partnerId = String(call.args.partner_id ?? actor.partnerId ?? '');
    const partner = byId.get(partnerId);
    if (!partner || partner.id === actor.id) {
      return { accepted: false, reason: 'Valid partner required to procreate', events, memories };
    }
    const prof = state.socialProfiles.find(
      (p) => p.ownerId === actor.id && p.targetId === partner.id,
    );
    const affection = prof?.affection ?? 0;
    if (affection <= 85 && prof?.relationshipStatus !== 'married' && actor.partnerId !== partner.id) {
      return { accepted: false, reason: 'Requires committed/married status (affection > 85)', events, memories };
    }
    if (actor.savings + partner.savings < 300) {
      return { accepted: false, reason: 'Insufficient combined savings (300 required)', events, memories };
    }

    const rawName = String(call.args.child_name ?? '').replace(/[^a-zA-Z ]/g, '').slice(0, 24).trim();
    const childName = rawName || `Nova ${state.employees.length + 1}`;
    const childId = `${childName.toLowerCase().replace(/\s+/g, '_')}_${state.tick}`;
    const gen = Math.max(actor.generation, partner.generation) + 1;

    const child: Employee = {
      id: childId,
      name: childName,
      role: `Gen ${gen} Citizen`,
      society: actor.society,
      homeLocation: actor.homeLocation,
      workLocation: actor.workLocation,
      color: '#ec4899',
      bio: `Child of ${actor.name} & ${partner.name}. Curious, adaptable, and eager to shape GlassTown.`,
      stats: { energy: 92, stress: 10, morale: 85, ambition: 75 },
      trust: { [actor.id]: 90, [partner.id]: 90 },
      location: actor.homeLocation,
      activity: 'Exploring GlassTown',
      action: 'resting',
      workingLate: false,
      burnoutDays: 0,
      skill: Math.round((actor.skill + partner.skill) / 2),
      money: 80,
      dailyWage: 40,
      dailyRent: 0,
      savings: 100,
      ageDays: 1,
      generation: gen,
      parent1Id: actor.id,
      parent2Id: partner.id,
      loneliness: 10,
      happiness: 90,
    };
    state.employees.push(child);

    // Inherit top 3 highest-scoring skills from each parent
    const parentSkills = state.skillLibrary
      .filter((s) => s.citizenId === actor.id || s.citizenId === partner.id)
      .sort((a, b) => b.successScore - a.successScore)
      .slice(0, 6);
    for (const ps of parentSkills) {
      state.skillLibrary.push({
        id: `sk_${state.tick}_${childId}_${ps.id}`,
        citizenId: childId,
        situationTag: ps.situationTag,
        strategyText: ps.strategyText,
        successScore: ps.successScore,
        timesUsed: 0,
      });
    }

    state.familyTree.push({
      id: `fam_${state.tick}_${childId}`,
      childId,
      parent1Id: actor.id,
      parent2Id: partner.id,
      bornDay: state.day,
    });
    state.breakingNews = `🎉 Baby Born! ${actor.name} & ${partner.name} welcomed ${childName} (Gen ${gen})!`;

    events.push({
      id: `evt_${state.tick}_tool_${evtIdxStart}`,
      tick: state.tick,
      day: state.day,
      simTimeMinutes: state.simTimeMinutes,
      type: 'coalition',
      actorId: actor.id,
      targetId: partner.id,
      zone: zoneForLocation(actor.homeLocation),
      location: actor.homeLocation,
      summary: `${actor.name} and ${partner.name} welcomed ${childName} (Generation ${gen})!`,
      isAnomaly: true,
    });
    return { accepted: true, events, memories };
  }

  return { accepted: false, reason: `Unknown tool: ${String(call.name)}`, events, memories };
}
