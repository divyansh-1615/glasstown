import type { Employee, SubLocationId } from '@glasstown/sim';
import { LOCATION_ANCHORS, getEmployeeTargetPosition } from '../scene/coordinates';

export type LocalNpcAction = 'walking' | 'working_desk' | 'talking' | 'drinking_coffee';

export interface NpcMotionState {
  waypointQueue: Array<[number, number]>;
  activityTimer: number;
  localAction: LocalNpcAction;
  lastBackendLocation: SubLocationId;
  stepCounter: number;
}

export function buildSidewalkPath(
  fromX: number,
  fromZ: number,
  toX: number,
  toZ: number,
): Array<[number, number]> {
  const dist = Math.hypot(toX - fromX, toZ - fromZ);
  if (dist < 6) {
    return [[toX, toZ]];
  }
  const fromSidewalkZ = fromZ >= 0 ? 6.1 : -6.1;
  const toSidewalkZ = toZ >= 0 ? 6.1 : -6.1;
  const path: Array<[number, number]> = [[fromX, fromSidewalkZ]];
  if (fromSidewalkZ !== toSidewalkZ) {
    const crossX = Math.max(-24, Math.min(24, (fromX + toX) * 0.5));
    path.push([crossX, fromSidewalkZ], [crossX, toSidewalkZ]);
  }
  path.push([toX, toSidewalkZ], [toX, toZ]);
  return path;
}

export function createInitialMotionState(employee: Employee, index: number): NpcMotionState {
  const [tx, , tz] = getEmployeeTargetPosition(employee.location, index);
  return {
    waypointQueue: [[tx, tz]],
    activityTimer: 1.0 + (index % 3) * 0.4,
    localAction:
      employee.action === 'working' || employee.action === 'working_late'
        ? 'working_desk'
        : employee.action === 'talking'
          ? 'talking'
          : employee.location === 'coffee_stall' || employee.location === 'hq_pantry'
            ? 'drinking_coffee'
            : 'walking',
    lastBackendLocation: employee.location,
    stepCounter: index,
  };
}

export function pickNextMicroAction(
  employee: Employee,
  index: number,
  currentX: number,
  currentZ: number,
  state: NpcMotionState,
): void {
  state.stepCounter += 1;
  const seed = state.stepCounter * 17 + index * 31;

  // Pick a nearby micro-destination within or near current zone so NPCs stay lively
  let targetLoc: SubLocationId = employee.location;
  let nextAction: LocalNpcAction = 'working_desk';

  if (employee.stats.stress > 70 && seed % 3 === 0) {
    // Stressed pacing between HQ and Coffee Stall / Park
    targetLoc = seed % 2 === 0 ? 'coffee_stall' : 'park_bench';
    nextAction = targetLoc === 'coffee_stall' ? 'drinking_coffee' : 'walking';
  } else if (
    employee.location === 'hq_open_floor' ||
    employee.location === 'hq_corner_office' ||
    employee.location === 'hq_meeting_room'
  ) {
    const roll = seed % 4;
    if (roll === 0) {
      targetLoc = 'hq_pantry';
      nextAction = 'drinking_coffee';
    } else if (roll === 1) {
      targetLoc = 'hq_meeting_room';
      nextAction = 'talking';
    } else {
      targetLoc = employee.workLocation;
      nextAction = 'working_desk';
    }
  } else if (employee.location === 'coffee_stall' || employee.location === 'hq_pantry') {
    targetLoc = seed % 2 === 0 ? employee.workLocation : 'park_bench';
    nextAction = targetLoc === 'park_bench' ? 'talking' : 'working_desk';
  } else {
    targetLoc = seed % 2 === 0 ? 'coffee_stall' : employee.location;
    nextAction = targetLoc === 'coffee_stall' ? 'drinking_coffee' : 'walking';
  }

  const [ax, , az] = LOCATION_ANCHORS[targetLoc];
  const jitterX = ((seed % 7) - 3) * 0.75;
  const jitterZ = (((seed >> 2) % 5) - 2) * 0.65;
  const destX = ax + jitterX;
  const destZ = az + jitterZ;

  state.waypointQueue = buildSidewalkPath(currentX, currentZ, destX, destZ);
  state.localAction = nextAction;
  // Never stay idle longer than 2 seconds
  state.activityTimer = 1.4 + (seed % 3) * 0.25;
}
