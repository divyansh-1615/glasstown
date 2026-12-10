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

export type EmployeeAction =
  | 'resting'
  | 'walking'
  | 'working'
  | 'working_late'
  | 'break'
  | 'talking';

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
  action: EmployeeAction;
  speech?: string;
  workingLate: boolean;
  burnoutDays: number;
  skill: number;
  money: number;
  dailyWage: number;
  dailyRent: number;
  savings: number;
  currentGoal?: string;
  ageDays: number;
  generation: number;
  parent1Id?: string;
  parent2Id?: string;
  partnerId?: string;
  loneliness: number;
  happiness: number;
}

export interface AgentMemory {
  id: string;
  employeeId: string;
  tick: number;
  day: number;
  importance: number;
  summary: string;
}

export interface AgentMetric {
  id: string;
  tick: number;
  agentId: string;
  provider: string;
  tokensUsed: number;
  latencyMs: number;
  rejectedCalls: number;
  fallbackUsed: boolean;
  createdAt?: string;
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
  | 'agent_decision'
  | 'rest'
  | 'policy_proposal'
  | 'policy_vote'
  | 'coalition'
  | 'strike'
  | 'economy';

export type PolicyRuleType =
  | 'wage_hike'
  | 'overtime_cap'
  | 'crunch_mandate'
  | 'housing_subsidy';

export interface Proposal {
  id: string;
  proposedBy: string;
  title: string;
  ruleType: PolicyRuleType;
  ruleValue: number;
  status: 'open' | 'passed' | 'rejected';
  votesFor: number;
  votesAgainst: number;
  voterIds: string[];
  createdDay: number;
}

export interface Faction {
  id: string;
  name: string;
  leaderId: string;
  memberIds: string[];
  goal: string;
}

export interface CultureNorms {
  overtimeNorm: number;
  trustIndex: number;
  fairnessIndex: number;
  strikeActive: boolean;
}

export interface EconomyState {
  companyTreasury: number;
  coffeePrice: number;
  wealthGap: number;
}

export type SocialRelationship = 'ally' | 'friend' | 'neutral' | 'rival';
export type RomanceStatus = 'stranger' | 'friend' | 'crush' | 'dating' | 'married' | 'ex';
export type SentimentType = 'warm' | 'annoyed' | 'suspicious' | 'respectful';

export interface SocialProfile {
  ownerId: string;
  targetId: string;
  relationship: SocialRelationship;
  trust: number;
  affection: number;
  relationshipStatus: RomanceStatus;
  perceivedGoal: string;
  lastSentiment: SentimentType;
}

export interface SkillEntry {
  id: string;
  citizenId: string;
  situationTag: string;
  strategyText: string;
  successScore: number;
  timesUsed: number;
}

export interface FamilyRecord {
  id: string;
  childId: string;
  parent1Id: string;
  parent2Id: string;
  bornDay: number;
}

export type ConstitutionRuleKey =
  | 'tax_rate'
  | 'work_hours'
  | 'pantry_access'
  | 'overtime_cap'
  | 'wage_hike'
  | 'housing_subsidy';

export interface ConstitutionLaw {
  id: string;
  ruleKey: ConstitutionRuleKey;
  ruleText: string;
  numericValue: number;
  passedDay: number;
  status: 'active' | 'repealed';
}

export interface Amendment {
  id: string;
  proposedBy: string;
  ruleKey: ConstitutionRuleKey;
  proposedText: string;
  proposedValue: number;
  votesFor: number;
  votesAgainst: number;
  voterIds: string[];
  status: 'voting' | 'passed' | 'rejected';
  createdDay: number;
}

export interface CulturalMeme {
  id: string;
  name: string;
  slogan: string;
  originAgentId: string;
  believers: string[];
  strength: number;
}

export interface DialogueTurn {
  speakerId: string;
  listenerId: string;
  text: string;
  relationship: SocialRelationship;
  turnIndex: number;
}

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
  economy: EconomyState;
  proposals: Proposal[];
  factions: Faction[];
  cultureNorms: CultureNorms;
  activePolicies: PolicyRuleType[];
  socialProfiles: SocialProfile[];
  constitution: ConstitutionLaw[];
  amendments: Amendment[];
  culturalMemes: CulturalMeme[];
  activeConversation?: DialogueTurn[];
  skillLibrary: SkillEntry[];
  familyTree: FamilyRecord[];
  breakingNews?: string;
}

export interface StepResult {
  state: WorldState;
  events: WorldEvent[];
  memories: AgentMemory[];
}
