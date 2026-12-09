import type { WeatherType } from './types.js';

export interface WeatherModifiers {
  label: string;
  commuteEnergyDelta: number;
  commuteStressDelta: number;
  outdoorMoraleDelta: number;
  prefersIndoors: boolean;
  /** Extra stress/energy hit on Greenview walkers during storms */
  greenviewStormPenalty: number;
}

export const WEATHER_MODIFIERS: Record<WeatherType, WeatherModifiers> = {
  sunny: {
    label: 'Sunny',
    commuteEnergyDelta: 0,
    commuteStressDelta: -1,
    outdoorMoraleDelta: 3,
    prefersIndoors: false,
    greenviewStormPenalty: 0,
  },
  cloudy: {
    label: 'Cloudy',
    commuteEnergyDelta: 0,
    commuteStressDelta: 0,
    outdoorMoraleDelta: 0,
    prefersIndoors: false,
    greenviewStormPenalty: 0,
  },
  light_rain: {
    label: 'Light Rain',
    commuteEnergyDelta: -3,
    commuteStressDelta: 2,
    outdoorMoraleDelta: -2,
    prefersIndoors: true,
    greenviewStormPenalty: 1,
  },
  heavy_storm: {
    label: 'Heavy Storm',
    commuteEnergyDelta: -6,
    commuteStressDelta: 6,
    outdoorMoraleDelta: -5,
    prefersIndoors: true,
    greenviewStormPenalty: 5,
  },
};

const TRANSITIONS: Record<WeatherType, Array<{ next: WeatherType; weight: number }>> = {
  sunny: [
    { next: 'sunny', weight: 0.45 },
    { next: 'cloudy', weight: 0.4 },
    { next: 'light_rain', weight: 0.15 },
  ],
  cloudy: [
    { next: 'sunny', weight: 0.35 },
    { next: 'cloudy', weight: 0.25 },
    { next: 'light_rain', weight: 0.3 },
    { next: 'heavy_storm', weight: 0.1 },
  ],
  light_rain: [
    { next: 'cloudy', weight: 0.4 },
    { next: 'light_rain', weight: 0.25 },
    { next: 'heavy_storm', weight: 0.2 },
    { next: 'sunny', weight: 0.15 },
  ],
  heavy_storm: [
    { next: 'light_rain', weight: 0.55 },
    { next: 'cloudy', weight: 0.35 },
    { next: 'sunny', weight: 0.1 },
  ],
};

export function pickNextWeather(
  current: WeatherType,
  rng: () => number,
): { weather: WeatherType; durationTicks: number } {
  const options = TRANSITIONS[current];
  const roll = rng();
  let acc = 0;
  let chosen: WeatherType = options[0].next;
  for (const opt of options) {
    acc += opt.weight;
    if (roll <= acc) {
      chosen = opt.next;
      break;
    }
  }
  // 8..24 ticks (2..6 simulated hours at 15 min/tick)
  const durationTicks = 8 + Math.floor(rng() * 17);
  return { weather: chosen, durationTicks };
}
