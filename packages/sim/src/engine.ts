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
  Employee,
  StepResult,
  SubLocationId,
  WorldEvent,
  WorldState,
} from './types.js';
import { WEATHER_MODIFIERS, pickNextWeather } from './weather.js';

export function clamp(val: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, Math.round(val)));
}

export function createInitialWorld(seed = 42): WorldState {
  return {
    tick: 0,
    day: 1,
    simTimeMinutes: 360, // 6:00 AM
    phase: 'morning',
    weather: 'sunny',
    weatherTicksRemaining: 16,
    seed,
    employees: createInitialEmployees(),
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
  const employees = cloneEmployees(state.employees);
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
        if (breakSpot !== 'hq_pantry') {
          emp.stats.morale = clamp(emp.stats.morale + wMod.outdoorMoraleDelta);
        }
      } else {
        emp.location = emp.workLocation;
        emp.action = 'working';
        emp.activity = emp.id === 'ben' ? 'Running pantry & deliveries' : 'Shipping Daylight features';
        emp.stats.energy = clamp(emp.stats.energy - 3);
        emp.stats.stress = clamp(emp.stats.stress + (emp.stats.energy < 30 ? 3 : 1));
      }
    } else if (phase === 'evening') {
      const wantsCrunch =
        (emp.id === 'daniel' || emp.id === 'nora' || emp.id === 'alex') &&
        (emp.stats.ambition >= 75 || emp.stats.stress >= 65) &&
        rng() < 0.35;

      if (emp.workingLate || (isWrapUpWindow && wantsCrunch)) {
        emp.workingLate = true;
        emp.location = emp.workLocation;
        emp.action = 'working_late';
        emp.activity = 'Working late on release crunch';
        emp.stats.energy = clamp(emp.stats.energy - 4);
        emp.stats.stress = clamp(emp.stats.stress + 3);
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

    // Midnight burnout check
    if (simTimeMinutes === 0) {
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
