import type { SubLocationId } from '@glasstown/sim';

export const LOCATION_ANCHORS: Record<SubLocationId, [number, number, number]> = {
  greenview_apt: [-12, 0, -1],
  crestwood_villa: [12, 0, -1],
  hq_corner_office: [1.8, 0, -2.2],
  hq_meeting_room: [-1.8, 0, -2.2],
  hq_open_floor: [0, 0, 0.2],
  hq_pantry: [2.2, 0, 1.8],
  coffee_stall: [-5.8, 0, 5.8],
  park_bench: [5.5, 0, 5.8],
};

export function getEmployeeTargetPosition(
  location: SubLocationId,
  index: number,
): [number, number, number] {
  const [bx, by, bz] = LOCATION_ANCHORS[location];
  const angle = (index / 10) * Math.PI * 2;
  const radius = 0.85 + (index % 2) * 0.35;
  return [
    bx + Math.cos(angle) * radius,
    by,
    bz + Math.sin(angle) * radius,
  ];
}
