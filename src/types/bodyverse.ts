export type NavSection =
  | 'dashboard'
  | 'twin'
  | 'input'
  | 'analysis'
  | 'connections'
  | 'evolution'
  | 'assistant'
  | 'reports';

export type BodySystemId =
  | 'cardiovascular'
  | 'respiratory'
  | 'muscular'
  | 'skeletal'
  | 'digestive'
  | 'nervous';

export type SystemState = 'supported' | 'balanced' | 'strained';

export type EatingPattern =
  | 'regular_balanced'
  | 'rushed_irregular'
  | 'late_heavy'
  | 'light_skipped';

export type ActivityIntensity = 'sedentary' | 'light' | 'moderate' | 'vigorous';

export type RecoveryFeeling = 'restorative' | 'moderate' | 'fragmented' | 'fatigued';

export type DailyPressure = 'low' | 'moderate' | 'high';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  primaryGoal: string;
  sleepTargetHours: number;
  waterTargetLiters: number;
}

export interface LifestyleEntry {
  id: string;
  userId: string;
  date: string; // YYYY-MM-DD
  // Nutrition
  mealsConsumed: string;
  foodCategories: string[];
  nutritionQuality: number; // 1-10
  eatingPattern: EatingPattern;
  // Physical Activity
  activityType: string;
  activityDurationMin: number;
  activityIntensity: ActivityIntensity;
  physicalExertion: number; // 1-10
  // Sleep & Recovery
  sleepHours: number;
  sleepQuality: number; // 1-10
  recoveryFeeling: RecoveryFeeling;
  // Stress
  stressLevel: number; // 1-10 (higher = more stress)
  mood: string;
  dailyPressure: DailyPressure;
  // Cognitive Habits
  mentalFocus: number; // 1-10
  screenTimeHours: number;
  concentrationBlocks: number;
  // Hydration
  waterLiters: number;
  // Context
  notes: string;
  dataSource: 'user_entered' | 'sample_demo';
}

export interface SystemInsight {
  systemId: BodySystemId;
  name: string;
  shortLabel: string;
  anatomicalRole: string;
  state: SystemState;
  stateLabel: string;
  estimatedAlignment: number; // 0-100 estimated alignment (non-diagnostic)
  relevantFactors: string[];
  howLifestyleRelates: string;
  internalResponse: string;
  overTimeOutlook: string;
  lifestyleBreakdown: {
    nutrition: string;
    sleep: string;
    activity: string;
    stress: string;
  };
  shortTermEffect: string;
  longTermEffect: string;
  interconnectedSystems: BodySystemId[];
}

export interface TwinModelOutput {
  overallBalanceEstimate: number;
  activityScoreEstimate: number;
  estimatedPulseVisualBpm: number; // 3D visual animation pacing only
  estimatedBreathVisualRpm: number; // 3D visual animation pacing only
  systems: Record<BodySystemId, SystemInsight>;
}

export interface BodyConnectionItem {
  id: string;
  activityLabel: string;
  lifestyleDomain: 'Nutrition' | 'Physical Activity' | 'Sleep & Recovery' | 'Stress' | 'Hydration & Breathing' | 'Cognitive Habits';
  highlightedSystems: BodySystemId[];
  primaryOutcome: string;
  pathwaySteps: [string, string, string];
  causeEffectExplanation: string;
  computeTone: (entry: LifestyleEntry) => SystemState;
}

export interface DailyInsightResponse {
  headline: string;
  explanation: string;
  highlightedSystems: BodySystemId[];
  focusHabit: string;
  epistemicNote: string;
}

export interface BodyAnalysisObservation {
  lifestyleObservation: string;
  relatedSystem: BodySystemId;
  possibleRelationship: string;
  patternType: 'positive' | 'negative';
  improvementSuggestion: string;
}

export interface BodyAnalysisResponse {
  headline: string;
  summary: string;
  epistemicDisclaimer: string;
  highlightedSystems: BodySystemId[];
  observations: BodyAnalysisObservation[];
  externalEvolutionStages: {
    timeframe: string;
    internalTrajectory: string;
    externalPhysicalChanges: string;
  }[];
}

export interface SystemExplainResponse {
  systemExplanation: string;
  lifestyleConnection: string;
  interSystemLink: string;
  supportiveHabit: string;
}

export interface WeeklyReportResponse {
  reportTitle: string;
  lifestyleSummary: string;
  aiAnalysisSummary: string;
  bodySystemInsights: {
    systemName: string;
    statusSummary: string;
    lifestyleDriver: string;
  }[];
  positivePatterns: string[];
  areasForImprovement: string[];
  personalizedRecommendations: string[];
  epistemicNotice: string;
}

export interface ChatTurn {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAtIso: string;
}

export interface ScenarioCompareResponse {
  comparisonHeadline: string;
  physiologicalSummary: string;
  mostImpactedSystems: BodySystemId[];
  systemShifts: {
    systemId: BodySystemId;
    estimatedDirection: 'improved' | 'strained' | 'steady';
    explanation: string;
  }[];
  practicalTakeaway: string;
  uncertaintyNote: string;
}
