import { createInitialEmployees } from './cast.js';
import {
  MINUTES_PER_DAY,
  createRng,
  formatSimTime,
  getTimePhase,
  zoneForLocation,
} from './clock.js';
import type {
  AgentMemory,
  Amendment,
  ConstitutionLaw,
  CulturalMeme,
  Employee,
  SocialProfile,
  SocialRelationship,
  StepResult,
  SubLocationId,
  WorldEvent,
  WorldState,
} from './types.js';
import { WEATHER_MODIFIERS, pickNextWeather } from './weather.js';

export function clamp(val: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, Math.round(val)));
}

export function computeWealthGap(employees: Employee[]): number {
  const crestwood = employees.filter((e) => e.society === 'crestwood');
  const greenview = employees.filter((e) => e.society === 'greenview');
  const avg = (list: Employee[]) =>
    list.length === 0
      ? 0
      : list.reduce((sum, e) => sum + e.money + e.savings, 0) / list.length;
  return Math.round(avg(crestwood) - avg(greenview));
}

export function relationshipFromTrust(trust: number): SocialRelationship {
  if (trust >= 80) return 'ally';
  if (trust >= 65) return 'friend';
  if (trust <= 45) return 'rival';
  return 'neutral';
}

export function createDefaultConstitution(): ConstitutionLaw[] {
  return [
    {
      id: 'law_tax_rate',
      ruleKey: 'tax_rate',
      ruleText: '20% of daily wages go to the Town Fund.',
      numericValue: 0.2,
      passedDay: 1,
      status: 'active',
    },
    {
      id: 'law_work_hours',
      ruleKey: 'work_hours',
      ruleText: 'Standard shift is 9:00 AM to 6:00 PM.',
      numericValue: 18,
      passedDay: 1,
      status: 'active',
    },
    {
      id: 'law_pantry_access',
      ruleKey: 'pantry_access',
      ruleText: 'Coffee and snacks are free for all staff.',
      numericValue: 1,
      passedDay: 1,
      status: 'active',
    },
  ];
}

export function createDefaultMemes(): CulturalMeme[] {
  return [
    {
      id: 'meme_quiet_quitting',
      name: 'Quiet Quitting',
      slogan: 'Protect your evenings—no unpaid late crunch.',
      originAgentId: 'nora',
      believers: ['nora', 'tessa'],
      strength: 35,
    },
    {
      id: 'meme_hustle_culture',
      name: 'Hustle Culture',
      slogan: 'Ship fast, sleep later, capture market share.',
      originAgentId: 'alex',
      believers: ['alex', 'julian'],
      strength: 40,
    },
    {
      id: 'meme_greenview_solidarity',
      name: 'Greenview Solidarity',
      slogan: 'Fair pay and shared governance for Greenview.',
      originAgentId: 'sam',
      believers: ['sam', 'ben', 'maya'],
      strength: 45,
    },
  ];
}

export function createDefaultSocialProfiles(employees: Employee[]): SocialProfile[] {
  const profiles: SocialProfile[] = [];
  for (const owner of employees) {
    for (const target of employees) {
      if (owner.id === target.id) continue;
      const trust = owner.trust[target.id] ?? 55;
      const rel = relationshipFromTrust(trust);
      profiles.push({
        ownerId: owner.id,
        targetId: target.id,
        relationship: rel,
        trust,
        affection: rel === 'ally' ? 58 : rel === 'friend' ? 45 : 28,
        relationshipStatus: rel === 'ally' || rel === 'friend' ? 'friend' : 'stranger',
        perceivedGoal:
          target.society === 'crestwood'
            ? 'Protect margins and ship on investor timelines'
            : 'Keep workload sustainable and pay fair',
        lastSentiment:
          rel === 'ally' || rel === 'friend'
            ? 'warm'
            : rel === 'rival'
              ? 'suspicious'
              : 'respectful',
      });
    }
  }
  return profiles;
}

export function createDefaultSkillLibrary(): import('./types.js').SkillEntry[] {
  return [
    {
      id: 'sk_init_nora',
      citizenId: 'nora',
      situationTag: 'high_stress',
      strategyText: 'Take a Coffee Stall break and talk with a trusted friend to lower stress.',
      successScore: 0.85,
      timesUsed: 2,
    },
    {
      id: 'sk_init_alex',
      citizenId: 'alex',
      situationTag: 'low_treasury',
      strategyText: 'Coordinate high-effort sprint and motivate Crestwood & Greenview leads.',
      successScore: 0.8,
      timesUsed: 2,
    },
  ];
}

export function createInitialWorld(seed = 42): WorldState {
  const employees = createInitialEmployees();
  return {
    tick: 0,
    day: 1,
    simTimeMinutes: 360, // 6:00 AM
    phase: 'morning',
    weather: 'sunny',
    weatherTicksRemaining: 16,
    seed,
    employees,
    economy: {
      companyTreasury: 5000,
      coffeePrice: 6,
      wealthGap: computeWealthGap(employees),
    },
    proposals: [],
    factions: [],
    cultureNorms: {
      overtimeNorm: 0.35,
      trustIndex: 0.72,
      fairnessIndex: 0.65,
      strikeActive: false,
    },
    activePolicies: [],
    socialProfiles: createDefaultSocialProfiles(employees),
    constitution: createDefaultConstitution(),
    amendments: [],
    culturalMemes: createDefaultMemes(),
    skillLibrary: createDefaultSkillLibrary(),
    familyTree: [],
  };
}

function cloneEmployees(employees: Employee[]): Employee[] {
  return employees.map((e) => ({
    ...e,
    stats: { ...e.stats },
    trust: { ...e.trust },
  }));
}

function makeEventId(tick: number, idx: number): string {
  return `evt_${tick}_${idx}`;
}

function adjustTrust(emp: Employee, targetId: string, delta: number): void {
  if (emp.id === targetId) return;
  emp.trust[targetId] = clamp((emp.trust[targetId] ?? 50) + delta);
}

export function stepWorld(state: WorldState, minutesPerTick = 15): StepResult {
  const nextTick = state.tick + 1;
  const rng = createRng(state.seed ^ (nextTick * 2654435761));
  const rawMinutes = state.simTimeMinutes + minutesPerTick;
  const day = state.day + Math.floor(rawMinutes / MINUTES_PER_DAY);
  const simTimeMinutes = rawMinutes % MINUTES_PER_DAY;
  const phase = getTimePhase(simTimeMinutes);
  const employees = cloneEmployees(state.employees).map((e) => ({
    ...e,
    money: e.money ?? (e.society === 'crestwood' ? 900 : 160),
    dailyWage: e.dailyWage ?? (e.society === 'crestwood' ? 260 : 95),
    dailyRent: e.dailyRent ?? (e.society === 'crestwood' ? 120 : 40),
    savings: e.savings ?? (e.society === 'crestwood' ? 2400 : 220),
    ageDays: e.ageDays ?? 28,
    generation: e.generation ?? 1,
    loneliness: e.loneliness ?? 30,
    happiness: e.happiness ?? e.stats.morale,
  }));
  const economy = {
    companyTreasury: state.economy?.companyTreasury ?? 5000,
    coffeePrice: state.economy?.coffeePrice ?? 6,
    wealthGap: state.economy?.wealthGap ?? computeWealthGap(employees),
  };
  const proposals = (state.proposals ?? []).map((p) => ({ ...p, voterIds: [...p.voterIds] }));
  const factions = (state.factions ?? []).map((f) => ({ ...f, memberIds: [...f.memberIds] }));
  const cultureNorms = {
    overtimeNorm: state.cultureNorms?.overtimeNorm ?? 0.35,
    trustIndex: state.cultureNorms?.trustIndex ?? 0.72,
    fairnessIndex: state.cultureNorms?.fairnessIndex ?? 0.65,
    strikeActive: state.cultureNorms?.strikeActive ?? false,
  };
  const activePolicies = [...(state.activePolicies ?? [])];
  const constitution = (state.constitution?.length ? state.constitution : createDefaultConstitution()).map(
    (l) => ({ ...l }),
  );
  const amendments: Amendment[] = (state.amendments ?? []).map((a) => ({
    ...a,
    voterIds: [...a.voterIds],
  }));
  const culturalMemes: CulturalMeme[] = (
    state.culturalMemes?.length ? state.culturalMemes : createDefaultMemes()
  ).map((m) => ({ ...m, believers: [...m.believers] }));
  const socialProfiles: SocialProfile[] = (
    state.socialProfiles?.length ? state.socialProfiles : createDefaultSocialProfiles(employees)
  ).map((s) => ({
    ...s,
    affection: s.affection ?? (s.relationship === 'ally' ? 58 : 32),
    relationshipStatus: s.relationshipStatus ?? (s.relationship === 'ally' ? 'friend' : 'stranger'),
  }));
  const skillLibrary = (
    state.skillLibrary?.length ? state.skillLibrary : createDefaultSkillLibrary()
  ).map((sk) => ({ ...sk }));
  const familyTree = (state.familyTree ?? []).map((f) => ({ ...f }));
  const taxRateLaw = constitution.find((l) => l.ruleKey === 'tax_rate' && l.status === 'active');
  const taxRate = taxRateLaw ? Math.max(0, Math.min(0.5, taxRateLaw.numericValue)) : 0.2;
  const hasOvertimeCap = activePolicies.includes('overtime_cap');
  const hasCrunchMandate = activePolicies.includes('crunch_mandate');
  const hasWageHike = activePolicies.includes('wage_hike');
  const hasHousingSubsidy = activePolicies.includes('housing_subsidy');
  const events: WorldEvent[] = [];
  const memories: AgentMemory[] = [];
  let evtIdx = 0;

  // 1. Weather progression
  let weather = state.weather;
  let weatherTicksRemaining = state.weatherTicksRemaining - 1;
  if (weatherTicksRemaining <= 0) {
    const nextW = pickNextWeather(weather, rng);
    if (nextW.weather !== weather) {
      events.push({
        id: makeEventId(nextTick, evtIdx++),
        tick: nextTick,
        day,
        simTimeMinutes,
        type: 'weather_shift',
        actorId: 'world',
        zone: 'park',
        location: 'park_bench',
        summary: `Weather shifted from ${WEATHER_MODIFIERS[weather].label} to ${WEATHER_MODIFIERS[nextW.weather].label}.`,
        isAnomaly: nextW.weather === 'heavy_storm',
      });
    }
    weather = nextW.weather;
    weatherTicksRemaining = nextW.durationTicks;
  }

  const wMod = WEATHER_MODIFIERS[weather];
  const isBreakWindow = simTimeMinutes >= 750 && simTimeMinutes < 840; // 12:30 - 2:00 PM
  const isCommuteMorning = simTimeMinutes >= 465 && simTimeMinutes < 540; // 7:45 - 9:00 AM
  const isWrapUpWindow = simTimeMinutes >= 1020 && simTimeMinutes < 1110; // 5:00 - 6:30 PM
  const isLateNightCutoff = simTimeMinutes >= 60 && simTimeMinutes < 360; // 1:00 AM - 6:00 AM

  // 2. Individual employee routines
  for (const emp of employees) {
    const prevLoc = emp.location;
    emp.speech = undefined;

    if (phase === 'morning') {
      if (simTimeMinutes < 465) {
        emp.location = emp.homeLocation;
        emp.workingLate = false;
        emp.action = 'resting';
        emp.activity = 'Morning routine at home';
        emp.stats.energy = clamp(emp.stats.energy + 3);
      } else if (isCommuteMorning) {
        const stopForCoffee = !wMod.prefersIndoors && emp.society === 'greenview' && rng() < 0.25;
        emp.location = stopForCoffee ? 'coffee_stall' : emp.workLocation;
        emp.action = stopForCoffee ? 'break' : 'walking';
        emp.activity = stopForCoffee ? 'Grabbing morning coffee' : 'Commuting to Daylight HQ';

        const stormPenalty = emp.society === 'greenview' ? wMod.greenviewStormPenalty : 0;
        emp.stats.energy = clamp(emp.stats.energy + wMod.commuteEnergyDelta - Math.floor(stormPenalty / 2));
        emp.stats.stress = clamp(emp.stats.stress + wMod.commuteStressDelta + stormPenalty);

        if (stormPenalty >= 4) {
          emp.speech = 'Soaked from the storm walk...';
          memories.push({
            id: `mem_${nextTick}_${emp.id}_${evtIdx}`,
            employeeId: emp.id,
            tick: nextTick,
            day,
            importance: 5,
            summary: `Braved a heavy storm walking from Greenview while Crestwood execs arrived dry.`,
          });
        }

        if (prevLoc !== emp.location) {
          events.push({
            id: makeEventId(nextTick, evtIdx++),
            tick: nextTick,
            day,
            simTimeMinutes,
            type: 'commute',
            actorId: emp.id,
            zone: zoneForLocation(emp.location),
            location: emp.location,
            summary:
              stormPenalty > 0
                ? `${emp.name} braved the ${wMod.label.toLowerCase()} from Greenview to HQ.`
                : `${emp.name} arrived at ${emp.location === 'coffee_stall' ? 'Corner Coffee Stall' : 'Daylight HQ'}.`,
            isAnomaly: stormPenalty >= 4,
          });
        }
      } else {
        emp.location = emp.workLocation;
        emp.action = 'working';
        emp.activity = 'Morning standup & deep work';
        emp.stats.energy = clamp(emp.stats.energy - 2);
        emp.stats.stress = clamp(emp.stats.stress + 1);
      }
    } else if (phase === 'midday') {
      if (isBreakWindow && rng() < 0.7) {
        const breakSpot: SubLocationId = wMod.prefersIndoors
          ? 'hq_pantry'
          : rng() < 0.6
            ? 'coffee_stall'
            : 'park_bench';
        emp.location = breakSpot;
        emp.action = 'break';
        emp.activity =
          breakSpot === 'hq_pantry'
            ? 'Pantry break indoors'
            : breakSpot === 'coffee_stall'
              ? 'Coffee break at Corner Stall'
              : 'Taking a breather in the park';
        emp.stats.energy = clamp(emp.stats.energy + 3);
        emp.stats.stress = clamp(emp.stats.stress - 3);
        if (breakSpot === 'coffee_stall' && emp.money >= economy.coffeePrice) {
          emp.money -= economy.coffeePrice;
          emp.stats.energy = clamp(emp.stats.energy + 2);
        }
        if (breakSpot !== 'hq_pantry') {
          emp.stats.morale = clamp(emp.stats.morale + wMod.outdoorMoraleDelta);
        }
      } else if (cultureNorms.strikeActive && emp.society === 'greenview') {
        emp.location = 'park_bench';
        emp.action = 'break';
        emp.activity = 'Greenview strike rally (refusing tasks)';
        emp.stats.stress = clamp(emp.stats.stress + 1);
      } else {
        emp.location = emp.workLocation;
        emp.action = 'working';
        emp.activity = emp.id === 'ben' ? 'Running pantry & deliveries' : 'Shipping Daylight features';
        emp.stats.energy = clamp(emp.stats.energy - 3);
        emp.stats.stress = clamp(emp.stats.stress + (emp.stats.energy < 30 ? 3 : 1));
        economy.companyTreasury += 12;
      }
    } else if (phase === 'evening') {
      const wantsCrunch =
        !hasOvertimeCap &&
        (hasCrunchMandate ||
          ((emp.id === 'daniel' || emp.id === 'nora' || emp.id === 'alex') &&
            (emp.stats.ambition >= 75 || emp.stats.stress >= 65) &&
            rng() < 0.35));

      if ((emp.workingLate || (isWrapUpWindow && wantsCrunch)) && !hasOvertimeCap) {
        emp.workingLate = true;
        emp.location = emp.workLocation;
        emp.action = 'working_late';
        emp.activity = 'Working late on release crunch';
        emp.stats.energy = clamp(emp.stats.energy - 4);
        emp.stats.stress = clamp(emp.stats.stress + 3);
        economy.companyTreasury += cultureNorms.strikeActive ? 6 : 14;
      } else if (simTimeMinutes < 1110 && !wMod.prefersIndoors && rng() < 0.45) {
        emp.location = emp.society === 'greenview' ? 'coffee_stall' : 'park_bench';
        emp.action = 'break';
        emp.activity = 'Unwinding after work';
        emp.stats.stress = clamp(emp.stats.stress - 4);
        emp.stats.morale = clamp(emp.stats.morale + 2);
      } else {
        emp.location = emp.homeLocation;
        emp.workingLate = false;
        emp.action = 'resting';
        emp.activity = 'Heading home for the evening';
        emp.stats.energy = clamp(emp.stats.energy + 2);
        emp.stats.stress = clamp(emp.stats.stress - 2);
      }
    } else {
      if (emp.workingLate && !isLateNightCutoff && emp.stats.energy > 20) {
        emp.location = emp.workLocation;
        emp.action = 'working_late';
        emp.activity = 'Pulling a late-night shift (lights on)';
        emp.speech = 'Still debugging before tomorrow’s release...';
        emp.stats.energy = clamp(emp.stats.energy - 4);
        emp.stats.stress = clamp(emp.stats.stress + 4);
      } else {
        emp.workingLate = false;
        emp.location = emp.homeLocation;
        emp.action = 'resting';
        emp.activity = 'Sleeping at home';
        emp.stats.energy = clamp(emp.stats.energy + 6);
        emp.stats.stress = clamp(emp.stats.stress - 4);
      }
    }

    // 7:00 AM daily rent deduction
    if (simTimeMinutes === 420) {
      const discount = hasHousingSubsidy && emp.society === 'greenview' ? 0.35 : 0;
      const rentDue = Math.round(emp.dailyRent * (1 - discount));
      if (discount > 0) {
        economy.companyTreasury = Math.max(0, economy.companyTreasury - (emp.dailyRent - rentDue));
      }
      emp.money -= rentDue;
      if (emp.money < 0 && emp.savings > 0) {
        const pull = Math.min(emp.savings, Math.abs(emp.money));
        emp.savings -= pull;
        emp.money += pull;
      }
      if (emp.money < emp.dailyRent * 2) {
        emp.stats.stress = clamp(emp.stats.stress + 3);
        emp.stats.morale = clamp(emp.stats.morale - 2);
      }
    }

    // 6:00 PM daily wage payout (with Constitution tax_rate applied)
    if (simTimeMinutes === 1080) {
      const hike = hasWageHike && emp.society === 'greenview' ? 1.15 : 1;
      const grossWage = Math.round(emp.dailyWage * hike);
      const payout = Math.min(economy.companyTreasury, grossWage);
      const tax = Math.round(payout * taxRate);
      const netWage = payout - tax;
      economy.companyTreasury -= netWage;
      emp.money += netWage;
      if (emp.money > emp.dailyRent * 4) {
        const save = Math.round((emp.money - emp.dailyRent * 4) * 0.25);
        emp.money -= save;
        emp.savings += save;
      }
    }

    // Midnight burnout & aging check
    if (simTimeMinutes === 0) {
      emp.ageDays += 1;
      emp.loneliness = clamp(emp.loneliness + (emp.speech ? -4 : 3));
      emp.happiness = clamp(Math.round((emp.stats.morale + (100 - emp.stats.stress)) / 2));
      if (emp.stats.stress >= 85) {
        emp.burnoutDays += 1;
        if (emp.burnoutDays >= 3) {
          emp.stats.morale = clamp(emp.stats.morale - 6);
          emp.speech = 'I cannot keep doing these crunches.';
          const summary = `${emp.name} hit ${emp.burnoutDays} straight days of high stress and is burning out.`;
          events.push({
            id: makeEventId(nextTick, evtIdx++),
            tick: nextTick,
            day,
            simTimeMinutes,
            type: 'burnout_warning',
            actorId: emp.id,
            zone: zoneForLocation(emp.location),
            location: emp.location,
            summary,
            isAnomaly: true,
          });
          memories.push({
            id: `mem_${nextTick}_${emp.id}_burnout`,
            employeeId: emp.id,
            tick: nextTick,
            day,
            importance: 9,
            summary,
          });
        }
      } else {
        emp.burnoutDays = Math.max(0, emp.burnoutDays - 1);
      }
    }
  }

  // 3. Causal multi-agent interactions
  const byId = new Map(employees.map((e) => [e.id, e]));

  if (phase === 'midday' && !isBreakWindow && rng() < 0.14) {
    const nora = byId.get('nora');
    const leo = byId.get('leo');
    if (nora && leo && nora.location === 'hq_open_floor' && leo.location === 'hq_open_floor') {
      leo.skill = clamp(leo.skill + 1);
      leo.stats.morale = clamp(leo.stats.morale + 2);
      leo.stats.stress = clamp(leo.stats.stress - 2);
      leo.action = 'talking';
      nora.action = 'talking';
      nora.speech = 'Walk me through that stack trace, Leo.';
      leo.speech = 'Got it—that makes way more sense now!';
      adjustTrust(leo, 'nora', 2);
      adjustTrust(nora, 'leo', 1);
      events.push({
        id: makeEventId(nextTick, evtIdx++),
        tick: nextTick,
        day,
        simTimeMinutes,
        type: 'mentorship',
        actorId: 'nora',
        targetId: 'leo',
        zone: 'daylight_hq',
        location: 'hq_open_floor',
        summary: `Nora paired with Leo on backend debugging (${formatSimTime(simTimeMinutes)}).`,
        isAnomaly: false,
      });
      memories.push({
        id: `mem_${nextTick}_leo_mentor`,
        employeeId: 'leo',
        tick: nextTick,
        day,
        importance: 6,
        summary: 'Nora helped me debug a tricky backend issue without making me feel dumb.',
      });
    }
  }

  if (phase === 'midday' && rng() < 0.08) {
    const julian = byId.get('julian');
    const daniel = byId.get('daniel');
    const maya = byId.get('maya');
    if (julian && daniel && maya) {
      daniel.stats.morale = clamp(daniel.stats.morale - 5);
      daniel.stats.stress = clamp(daniel.stats.stress + 4);
      julian.action = 'talking';
      julian.speech = 'Great launch, Alex—my roadmap really paid off!';
      daniel.speech = 'Wait... I built that at 1 AM.';
      adjustTrust(daniel, 'julian', -5);
      adjustTrust(maya, 'julian', -3);
      events.push({
        id: makeEventId(nextTick, evtIdx++),
        tick: nextTick,
        day,
        simTimeMinutes,
        type: 'credit_steal',
        actorId: 'julian',
        targetId: 'daniel',
        zone: 'daylight_hq',
        location: 'hq_meeting_room',
        summary: `Julian demoed Daniel's late-night feature to Alex without crediting Daniel.`,
        isAnomaly: true,
      });
      memories.push({
        id: `mem_${nextTick}_daniel_credit`,
        employeeId: 'daniel',
        tick: nextTick,
        day,
        importance: 8,
        summary: 'Julian presented my late-night feature to Alex as his own win.',
      });
    }
  }

  if (isBreakWindow && rng() < 0.22) {
    const pantryCrew = employees.filter(
      (e) => e.location === 'hq_pantry' || e.location === 'coffee_stall',
    );
    if (pantryCrew.length >= 2) {
      const a = pantryCrew[Math.floor(rng() * pantryCrew.length)];
      const b = pantryCrew.find((x) => x.id !== a.id);
      if (b) {
        adjustTrust(a, b.id, 1);
        adjustTrust(b, a.id, 1);
        a.action = 'talking';
        a.speech = `Did you hear about the latest deadline, ${b.name}?`;
        events.push({
          id: makeEventId(nextTick, evtIdx++),
          tick: nextTick,
          day,
          simTimeMinutes,
          type: 'gossip',
          actorId: a.id,
          targetId: b.id,
          zone: zoneForLocation(a.location),
          location: a.location,
          summary: `${a.name} and ${b.name} traded notes at ${a.location === 'hq_pantry' ? 'the HQ Pantry' : 'the Corner Coffee Stall'}.`,
          isAnomaly: false,
        });
      }
    }
  }

  economy.wealthGap = computeWealthGap(employees);

  // 10:00 PM daily cultural norms & strike evaluation
  if (simTimeMinutes === 1320) {
    const lateCount = employees.filter((e) => e.workingLate).length;
    cultureNorms.overtimeNorm = Number(
      Math.min(1, Math.max(0, cultureNorms.overtimeNorm * 0.7 + (lateCount / employees.length) * 0.3)).toFixed(2),
    );
    const trustVals = employees.flatMap((e) => Object.values(e.trust));
    const avgTrust = trustVals.length ? trustVals.reduce((a, b) => a + b, 0) / trustVals.length / 100 : 0.65;
    cultureNorms.trustIndex = Number(avgTrust.toFixed(2));
    const greenview = employees.filter((e) => e.society === 'greenview');
    const avgGvMorale = greenview.reduce((s, e) => s + e.stats.morale, 0) / Math.max(1, greenview.length);
    if (avgGvMorale < 40 && factions.length > 0 && !cultureNorms.strikeActive) {
      cultureNorms.strikeActive = true;
      events.push({
        id: makeEventId(nextTick, evtIdx++),
        tick: nextTick,
        day,
        simTimeMinutes,
        type: 'strike',
        actorId: factions[0].leaderId,
        zone: 'park',
        location: 'park_bench',
        summary: `Greenview morale dropped to ${Math.round(avgGvMorale)}; ${factions[0].name} launched a work strike!`,
        isAnomaly: true,
      });
    }
  }

  return {
    state: {
      tick: nextTick,
      day,
      simTimeMinutes,
      phase,
      weather,
      weatherTicksRemaining,
      seed: state.seed,
      employees,
      economy,
      proposals,
      factions,
      cultureNorms,
      activePolicies,
      socialProfiles,
      constitution,
      amendments,
      culturalMemes,
      activeConversation: undefined,
      skillLibrary,
      familyTree,
      breakingNews: undefined,
    },
    events,
    memories,
  };
}

export function runSimulation(
  initial: WorldState,
  ticks: number,
  minutesPerTick = 15,
): StepResult {
  let current = initial;
  const allEvents: WorldEvent[] = [];
  const allMemories: AgentMemory[] = [];
  for (let i = 0; i < ticks; i++) {
    const res = stepWorld(current, minutesPerTick);
    current = res.state;
    allEvents.push(...res.events);
    allMemories.push(...res.memories);
  }
  return { state: current, events: allEvents, memories: allMemories };
}
