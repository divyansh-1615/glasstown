import type { Employee, WorldEvent, WorldState } from './types.js';

export interface RlvrStepRecord {
  id: string;
  tick: number;
  day: number;
  agentId: string;
  action: string;
  workReward: number;
  emotionReward: number;
  totalReward: number;
  verdict: string;
  stateSummary: {
    phase: string;
    weather: string;
    location: string;
    energy: number;
    stress: number;
    morale: number;
  };
}

export interface EmployeePlaybook {
  employeeId: string;
  ruleText: string;
  avgWorkReward: number;
  avgEmotionReward: number;
  updatedTick: number;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function meanTrust(emp: Employee): number {
  const vals = Object.values(emp.trust);
  if (vals.length === 0) return 50;
  return vals.reduce((a, b) => a + b, 0) / vals.length;
}

/**
 * Deterministic RLVR Work Verifier (0.0 - 1.0):
 * Rewards productive work/commute without exhausting energy (<15) or spiking stress (>90).
 */
export function verifyWorkAction(before: Employee, after: Employee): number {
  let score = 0.6;
  if (after.action === 'working' || after.action === 'working_late') {
    score += 0.25;
  } else if (after.action === 'break' || after.action === 'resting') {
    score += after.stats.energy > before.stats.energy ? 0.2 : 0.05;
  }
  if (after.stats.energy < 15) score -= 0.35;
  if (after.stats.stress > 90) score -= 0.3;
  if (after.skill > before.skill) score += 0.15;
  return round2(Math.max(0, Math.min(1, score)));
}

/**
 * Deterministic RLVER Emotion/Social Verifier (0.0 - 1.0):
 * Rewards raising morale/trust and avoiding anomaly penalties (credit_steal, burnout).
 */
export function verifyEmotionSocialAction(
  beforeWorld: WorldState,
  afterWorld: WorldState,
  actorId: string,
  events: WorldEvent[],
): number {
  const bEmp = beforeWorld.employees.find((e) => e.id === actorId);
  const aEmp = afterWorld.employees.find((e) => e.id === actorId);
  if (!bEmp || !aEmp) return 0.5;

  let score = 0.55;
  const moraleDelta = aEmp.stats.morale - bEmp.stats.morale;
  const stressDelta = aEmp.stats.stress - bEmp.stats.stress;
  const trustDelta = meanTrust(aEmp) - meanTrust(bEmp);

  score += moraleDelta * 0.03;
  score -= stressDelta * 0.025;
  score += trustDelta * 0.05;

  const actorBadEvents = events.filter(
    (e) => e.actorId === actorId && (e.type === 'credit_steal' || e.type === 'burnout_warning'),
  );
  if (actorBadEvents.length > 0) score -= 0.4;

  const actorGoodEvents = events.filter(
    (e) => e.actorId === actorId && (e.type === 'mentorship' || e.type === 'gossip'),
  );
  if (actorGoodEvents.length > 0) score += 0.2;

  return round2(Math.max(0, Math.min(1, score)));
}

export function computeStepRewards(
  before: WorldState,
  after: WorldState,
  events: WorldEvent[],
): RlvrStepRecord[] {
  const records: RlvrStepRecord[] = [];
  for (const aEmp of after.employees) {
    const bEmp = before.employees.find((e) => e.id === aEmp.id);
    if (!bEmp) continue;
    const workReward = verifyWorkAction(bEmp, aEmp);
    const emotionReward = verifyEmotionSocialAction(before, after, aEmp.id, events);
    const totalReward = round2(workReward * 0.5 + emotionReward * 0.5);
    const verdict =
      totalReward >= 0.75
        ? 'optimal'
        : totalReward >= 0.45
          ? 'balanced'
          : 'overstrained';

    records.push({
      id: `rlvr_${after.tick}_${aEmp.id}`,
      tick: after.tick,
      day: after.day,
      agentId: aEmp.id,
      action: aEmp.action,
      workReward,
      emotionReward,
      totalReward,
      verdict,
      stateSummary: {
        phase: after.phase,
        weather: after.weather,
        location: aEmp.location,
        energy: aEmp.stats.energy,
        stress: aEmp.stats.stress,
        morale: aEmp.stats.morale,
      },
    });
  }
  return records;
}

/**
 * Nightly Self-Training (10:00 PM sim time):
 * Converts verifiable RLVR/RLVER scores into concrete personal playbook rules.
 */
export function runNightlySelfTraining(
  state: WorldState,
  dayRecords: RlvrStepRecord[],
): EmployeePlaybook[] {
  return state.employees.map((emp) => {
    const mine = dayRecords.filter((r) => r.agentId === emp.id);
    const avgWork =
      mine.length > 0
        ? round2(mine.reduce((s, r) => s + r.workReward, 0) / mine.length)
        : 0.65;
    const avgEmo =
      mine.length > 0
        ? round2(mine.reduce((s, r) => s + r.emotionReward, 0) / mine.length)
        : 0.6;

    let ruleText = `Work ${avgWork.toFixed(2)} · Emotion ${avgEmo.toFixed(2)}: Maintain steady pace and midday breaks.`;
    if (emp.stats.stress > 70 || avgEmo < 0.5) {
      ruleText = `Work ${avgWork.toFixed(2)} · Emotion ${avgEmo.toFixed(2)}: Stress too high—skip late crunch and take Coffee Stall breaks.`;
    } else if (avgWork < 0.55) {
      ruleText = `Work ${avgWork.toFixed(2)} · Emotion ${avgEmo.toFixed(2)}: Protect deep-work blocks and rest earlier at night.`;
    } else if (emp.id === 'julian' && avgEmo < 0.6) {
      ruleText = `Work ${avgWork.toFixed(2)} · Emotion ${avgEmo.toFixed(2)}: Credit engineers publicly to stop trust erosion.`;
    }

    return {
      employeeId: emp.id,
      ruleText,
      avgWorkReward: avgWork,
      avgEmotionReward: avgEmo,
      updatedTick: state.tick,
    };
  });
}
