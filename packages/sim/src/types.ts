export type SocietyId = 'crestwood' | 'greenview';

export type ZoneId =
  | 'greenview'
  | 'daylight_hq'
  | 'crestwood'
  | 'coffee_stall'
  | 'park';

export type SubLocationId =
  | 'greenview_apt'
  | 'crestwood_villa'
  | 'hq_corner_office'
  | 'hq_open_floor'
  | 'hq_meeting_room'
  | 'hq_pantry'
  | 'coffee_stall'
  | 'park_bench';

export type TimePhase = 'morning' | 'midday' | 'evening' | 'night';

export type WeatherType = 'sunny' | 'cloudy' | 'light_rain' | 'heavy_storm';

export interface EmployeeStats {
  energy: number;
  stress: number;
  morale: number;
  ambition: number;
}

export interface Employee {
  id: string;
  name: string;
  role: string;
  society: SocietyId;
  homeLocation: SubLocationId;
  workLocation: SubLocationId;
  color: string;
  bio: string;
  stats: EmployeeStats;
  trust: Record<string, number>;
  location: SubLocationId;
  activity: string;
  workingLate: boolean;
  burnoutDays: number;
  skill: number;
}

export type WorldEventType =
  | 'commute'
  | 'work'
  | 'break'
  | 'gossip'
  | 'deadline_crunch'
  | 'credit_steal'
  | 'mentorship'
  | 'burnout_warning'
  | 'weather_shift'
  | 'rest';

export interface StatDelta {
  energy?: number;
  stress?: number;
  morale?: number;
  ambition?: number;
  trust?: Record<string, number>;
}

export interface WorldEvent {
  id: string;
  tick: number;
  day: number;
  simTimeMinutes: number;
  type: WorldEventType;
  actorId: string;
  targetId?: string;
  zone: ZoneId;
  location: SubLocationId;
  summary: string;
  deltas?: StatDelta;
  isAnomaly: boolean;
}

export interface WorldState {
  tick: number;
  day: number;
  /** Minutes since midnight, 0..1439 */
  simTimeMinutes: number;
  phase: TimePhase;
  weather: WeatherType;
  weatherTicksRemaining: number;
  seed: number;
  employees: Employee[];
}

export interface StepResult {
  state: WorldState;
  events: WorldEvent[];
}
