import type { SubLocationId } from '@glasstown/sim';

export const LOCATION_ANCHORS: Record<SubLocationId, [number, number, number]> = {
  greenview_apt: [-33, 0, -11],
  crestwood_villa: [34, 0, -11],
  hq_corner_office: [6.5, 0, -11.5],
  hq_meeting_room: [-6.5, 0, -11.5],
  hq_open_floor: [0, 0, -11.5],
  hq_pantry: [0, 0, -8.2],
  coffee_stall: [-16, 0, 9.2],
  park_bench: [13, 0, 10.5],
};

export function getEmployeeTargetPosition(
  location: SubLocationId,
  index: number,
): [number, number, number] {
  const [bx, by, bz] = LOCATION_ANCHORS[location];
  const angle = (index / 10) * Math.PI * 2;
  const radius = 1.4 + (index % 2) * 0.7;
  return [
    bx + Math.cos(angle) * radius,
    by,
    bz + Math.sin(angle) * radius,
  ];
}
