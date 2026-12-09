import type { SubLocationId, TimePhase, ZoneId } from './types.js';

export const MINUTES_PER_DAY = 1440;

/**
 * Deterministic PRNG (Mulberry32) so every simulation run is reproducible
 * and forkable from any tick.
 */
export function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getTimePhase(simTimeMinutes: number): TimePhase {
  if (simTimeMinutes >= 360 && simTimeMinutes < 600) return 'morning';
  if (simTimeMinutes >= 600 && simTimeMinutes < 960) return 'midday';
  if (simTimeMinutes >= 960 && simTimeMinutes < 1200) return 'evening';
  return 'night';
}

export function formatSimTime(simTimeMinutes: number): string {
  const mins = ((simTimeMinutes % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  const h24 = Math.floor(mins / 60);
  const m = mins % 60;
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${m.toString().padStart(2, '0')} ${period}`;
}

export function zoneForLocation(location: SubLocationId): ZoneId {
  switch (location) {
    case 'greenview_apt':
      return 'greenview';
    case 'crestwood_villa':
      return 'crestwood';
    case 'coffee_stall':
      return 'coffee_stall';
    case 'park_bench':
      return 'park';
    case 'hq_corner_office':
    case 'hq_open_floor':
    case 'hq_meeting_room':
    case 'hq_pantry':
      return 'daylight_hq';
  }
}
