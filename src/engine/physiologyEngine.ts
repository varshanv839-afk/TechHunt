import type {
  BodyConnectionItem,
  BodySystemId,
  LifestyleEntry,
  SystemInsight,
  SystemState,
  TwinModelOutput,
} from '../types/bodyverse';

export const SYSTEM_META: Record<
  BodySystemId,
  {
    name: string;
    shortLabel: string;
    anatomicalRole: string;
    accentHex: string;
    cameraFocusY: number;
    cameraDistance: number;
    interconnectedSystems: BodySystemId[];
  }
> = {
  cardiovascular: {
    name: 'Cardiovascular System',
    shortLabel: 'Cardiovascular',
    anatomicalRole:
      'Circulates blood, nutrients, and oxygen throughout the body while dynamically adjusting vascular tone to physical exertion, hydration, and emotional stress.',
    accentHex: '#DC2626',
    cameraFocusY: 1.24,
    cameraDistance: 1.55,
    interconnectedSystems: ['respiratory', 'nervous', 'muscular'],
  },
  respiratory: {
    name: 'Respiratory System',
    shortLabel: 'Respiratory',
    anatomicalRole:
      'Draws oxygen into the lungs and clears carbon dioxide, shifting breathing depth and cadence in response to aerobic movement and nervous system arousal.',
    accentHex: '#2563EB',
    cameraFocusY: 1.26,
    cameraDistance: 1.6,
    interconnectedSystems: ['cardiovascular', 'muscular', 'nervous'],
  },
  muscular: {
    name: 'Muscular System',
    shortLabel: 'Muscular',
    anatomicalRole:
      'Generates movement and upright posture, stores energy substrates, and adapts structurally to physical loading, nutrition quality, and sleep recovery.',
    accentHex: '#D97706',
    cameraFocusY: 1.02,
    cameraDistance: 2.3,
    interconnectedSystems: ['skeletal', 'cardiovascular', 'digestive'],
  },
  skeletal: {
    name: 'Skeletal System',
    shortLabel: 'Skeletal',
    anatomicalRole:
      'Provides structural posture support, protects vital organs, anchors muscle attachments, and responds to weight-bearing movement and seated habits.',
    accentHex: '#475569',
    cameraFocusY: 1.0,
    cameraDistance: 2.45,
    interconnectedSystems: ['muscular', 'nervous'],
  },
  digestive: {
    name: 'Digestive System',
    shortLabel: 'Digestive',
    anatomicalRole:
      'Processes meals into usable nutrients, supports gut microbial balance, depends on hydration for motility, and responds closely to autonomic stress signals.',
    accentHex: '#0D9488',
    cameraFocusY: 0.96,
    cameraDistance: 1.55,
    interconnectedSystems: ['nervous', 'muscular', 'cardiovascular'],
  },
  nervous: {
    name: 'Nervous System',
    shortLabel: 'Nervous',
    anatomicalRole:
      'Coordinates attention, perception, stress reactivity (sympathetic alertness vs. parasympathetic rest), and restorative sleep-wake cycles.',
    accentHex: '#C28A14',
    cameraFocusY: 1.56,
    cameraDistance: 1.5,
    interconnectedSystems: ['cardiovascular', 'digestive', 'muscular'],
  },
};

export const STATE_VISUALS: Record<
  SystemState,
  { hex: string; label: string; textClass: string; bgClass: string; borderClass: string }
> = {
  supported: {
    hex: '#16A34A',
    label: 'Positive Pattern',
    textClass: 'text-emerald-700',
    bgClass: 'bg-emerald-50',
    borderClass: 'border-emerald-200',
  },
  balanced: {
    hex: '#2563EB',
    label: 'Normal Baseline',
    textClass: 'text-blue-700',
    bgClass: 'bg-blue-50',
    borderClass: 'border-blue-200',
  },
  strained: {
    hex: '#DC2626',
    label: 'Attention Needed',
    textClass: 'text-red-700',
    bgClass: 'bg-red-50',
    borderClass: 'border-red-200',
  },
};

export const FOOD_CATEGORY_OPTIONS = [
  'Whole Grains',
  'Leafy Vegetables',
  'Fruit & Fiber',
  'Lean Protein',
  'Healthy Fats',
  'Fermented Foods',
  'Refined Sugars',
  'Processed Snacks',
];

export function formatIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayIso(): string {
  return formatIsoDate(new Date());
}

export function createDefaultEntry(dateStr = getTodayIso()): LifestyleEntry {
  return {
    id: dateStr,
    userId: 'demo',
    date: dateStr,
    mealsConsumed: 'Oatmeal with berries, grilled chicken & greens bowl, late afternoon coffee, light pasta dinner',
    foodCategories: ['Whole Grains', 'Leafy Vegetables', 'Lean Protein'],
    nutritionQuality: 7,
    eatingPattern: 'regular_balanced',
    activityType: 'Brisk Walk & Mobility',
    activityDurationMin: 30,
    activityIntensity: 'moderate',
    physicalExertion: 6,
    sleepHours: 5.5,
    sleepQuality: 5,
    recoveryFeeling: 'fragmented',
    stressLevel: 8,
    mood: 'Focused but tense',
    dailyPressure: 'high',
    mentalFocus: 6,
    screenTimeHours: 7.5,
    concentrationBlocks: 4,
    waterLiters: 2.0,
    notes: 'Busy sprint day with 5.5h sleep, 30m movement break, high pressure, and 2L hydration.',
    dataSource: 'sample_demo',
  };
}

export const PRESET_LIFESTYLE_SCENARIOS: {
  id: string;
  label: string;
  caption: string;
  patch: Partial<LifestyleEntry>;
}[] = [
  {
    id: 'prompt-case',
    label: '5h Sleep · 30m Exercise · High Stress · 2L Water',
    caption: 'Illustrates how short sleep and high pressure strain nervous recovery despite movement.',
    patch: {
      sleepHours: 5,
      sleepQuality: 4,
      recoveryFeeling: 'fatigued',
      activityType: '30m Brisk Exercise',
      activityDurationMin: 30,
      activityIntensity: 'moderate',
      physicalExertion: 6,
      stressLevel: 8,
      dailyPressure: 'high',
      mood: 'Pressured & alert',
      waterLiters: 2.0,
      screenTimeHours: 8,
      mentalFocus: 5,
      nutritionQuality: 7,
      eatingPattern: 'rushed_irregular',
      notes: 'Simulated scenario: 5 hours sleep, 30 min exercise, high daily stress, 2L water.',
    },
  },
  {
    id: 'optimal-recovery',
    label: '8h Restorative Sleep · Balanced Meals · Calm Pace',
    caption: 'Demonstrates synchronized support across all six physiological systems.',
    patch: {
      sleepHours: 8,
      sleepQuality: 9,
      recoveryFeeling: 'restorative',
      activityType: 'Strength & Zone-2 Cardio',
      activityDurationMin: 45,
      activityIntensity: 'moderate',
      physicalExertion: 7,
      stressLevel: 3,
      dailyPressure: 'low',
      mood: 'Calm & clear',
      waterLiters: 2.6,
      screenTimeHours: 4.5,
      mentalFocus: 9,
      concentrationBlocks: 6,
      nutritionQuality: 9,
      eatingPattern: 'regular_balanced',
      foodCategories: ['Whole Grains', 'Leafy Vegetables', 'Lean Protein', 'Healthy Fats'],
      notes: 'Simulated scenario: restorative 8h sleep, whole-food meals, steady movement, calm workload.',
    },
  },
  {
    id: 'sedentary-screen',
    label: 'Long Screen Day · Low Hydration · Minimal Movement',
    caption: 'Highlights postural skeletal strain, sluggish digestion, and cognitive fatigue.',
    patch: {
      sleepHours: 6.5,
      sleepQuality: 6,
      recoveryFeeling: 'moderate',
      activityType: 'Desk Seated Day',
      activityDurationMin: 10,
      activityIntensity: 'sedentary',
      physicalExertion: 2,
      stressLevel: 7,
      dailyPressure: 'high',
      mood: 'Mentally drained',
      waterLiters: 1.1,
      screenTimeHours: 11,
      mentalFocus: 4,
      concentrationBlocks: 2,
      nutritionQuality: 4,
      eatingPattern: 'late_heavy',
      foodCategories: ['Processed Snacks', 'Refined Sugars'],
      notes: 'Simulated scenario: 11h screen time, low water intake, sedentary routine, late heavy meal.',
    },
  },
];

export function createSampleHistory(days = 30): LifestyleEntry[] {
  const entries: LifestyleEntry[] = [];
  const today = new Date();

  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const dateStr = formatIsoDate(d);

    // Deterministic gentle progression over the past 30 days with realistic weekday/weekend rhythm
    const dayIdx = days - 1 - i; // 0 (oldest) -> 29 (today)
    const wave = Math.sin(dayIdx * 0.65);
    const isWeekend = d.getDay() === 0 || d.getDay() === 6;

    if (i === 0) {
      entries.push(createDefaultEntry(dateStr));
      continue;
    }

    const sleepHours = Number((6.2 + (dayIdx / days) * 0.9 + (isWeekend ? 0.7 : 0) + wave * 0.4).toFixed(1));
    const sleepQuality = Math.round(clamp(5.5 + (dayIdx / days) * 2 + wave * 1.2, 3, 9));
    const activityDurationMin = Math.round(clamp(22 + (dayIdx / days) * 18 + (isWeekend ? 15 : 0) + wave * 10, 10, 75));
    const physicalExertion = Math.round(clamp(4 + (activityDurationMin / 12), 2, 9));
    const stressLevel = Math.round(clamp(6.8 - (dayIdx / days) * 1.4 - (isWeekend ? 1.5 : 0) - wave * 0.9, 2, 9));
    const nutritionQuality = Math.round(clamp(5.8 + (dayIdx / days) * 1.8 + wave * 0.9, 4, 9));
    const waterLiters = Number(clamp(1.6 + (dayIdx / days) * 0.7 + wave * 0.25, 1.0, 3.0).toFixed(1));
    const screenTimeHours = Number(clamp(8.5 - (dayIdx / days) * 1.5 - (isWeekend ? 1.8 : 0), 3.5, 10.5).toFixed(1));
    const mentalFocus = Math.round(clamp(5.5 + (sleepQuality - 5) * 0.5 - (stressLevel - 5) * 0.35, 3, 9));

    entries.push({
      id: dateStr,
      userId: 'demo',
      date: dateStr,
      mealsConsumed: nutritionQuality >= 7 ? 'Whole grain breakfast, vegetable & protein lunch, balanced dinner' : 'Quick sandwich, coffee, takeout dinner',
      foodCategories: nutritionQuality >= 7 ? ['Whole Grains', 'Leafy Vegetables', 'Lean Protein'] : ['Whole Grains', 'Processed Snacks'],
      nutritionQuality,
      eatingPattern: nutritionQuality >= 7 ? 'regular_balanced' : 'rushed_irregular',
      activityType: activityDurationMin >= 40 ? 'Running & Mobility' : 'Brisk Walk',
      activityDurationMin,
      activityIntensity: activityDurationMin >= 40 ? 'moderate' : 'light',
      physicalExertion,
      sleepHours,
      sleepQuality,
      recoveryFeeling: sleepQuality >= 7 ? 'restorative' : sleepQuality >= 5 ? 'moderate' : 'fragmented',
      stressLevel,
      mood: stressLevel >= 7 ? 'Pressured' : 'Steady',
      dailyPressure: stressLevel >= 7 ? 'high' : stressLevel >= 5 ? 'moderate' : 'low',
      mentalFocus,
      screenTimeHours,
      concentrationBlocks: Math.max(2, Math.round(mentalFocus * 0.65)),
      waterLiters,
      notes: `Daily lifestyle record for ${dateStr}`,
      dataSource: 'sample_demo',
    });
  }

  return entries.sort((a, b) => b.date.localeCompare(a.date));
}

export const BODY_CONNECTIONS: BodyConnectionItem[] = [
  {
    id: 'nutrition-digestive',
    activityLabel: 'Nutrition & Meal Patterns',
    lifestyleDomain: 'Nutrition',
    highlightedSystems: ['digestive', 'muscular'],
    primaryOutcome: 'Nutrient processing & energy availability',
    pathwaySteps: ['Meal Composition & Timing', 'Digestive Processing', 'Steady Nutrient Delivery'],
    causeEffectExplanation:
      'Whole foods rich in fiber and protein support smooth digestive transit and gut comfort, supplying amino acids and fuel for muscular maintenance.',
    computeTone: (e) => (e.nutritionQuality >= 7 && e.eatingPattern === 'regular_balanced' ? 'supported' : e.nutritionQuality >= 5 ? 'balanced' : 'strained'),
  },
  {
    id: 'exercise-muscular',
    activityLabel: 'Strength & Physical Exertion',
    lifestyleDomain: 'Physical Activity',
    highlightedSystems: ['muscular', 'skeletal'],
    primaryOutcome: 'Muscle adaptation & structural resilience',
    pathwaySteps: ['Physical Resistance & Load', 'Muscular & Skeletal Signaling', 'Tissue Adaptation'],
    causeEffectExplanation:
      'Regular physical exertion signals skeletal muscle fibers to adapt and places healthy mechanical load on bones and joints, reinforcing upright posture.',
    computeTone: (e) => (e.activityDurationMin >= 30 && e.physicalExertion >= 5 ? 'supported' : e.activityDurationMin >= 15 ? 'balanced' : 'strained'),
  },
  {
    id: 'activity-cardiovascular',
    activityLabel: 'Aerobic Movement & Stamina',
    lifestyleDomain: 'Physical Activity',
    highlightedSystems: ['cardiovascular', 'respiratory'],
    primaryOutcome: 'Circulatory fitness & oxygen delivery',
    pathwaySteps: ['Sustained Movement', 'Cardiovascular & Lung Response', 'Efficient Circulation'],
    causeEffectExplanation:
      'Consistent aerobic movement encourages deeper lung ventilation and supports heart-pumping efficiency, helping blood circulate nutrients smoothly.',
    computeTone: (e) => (e.activityDurationMin >= 25 && e.stressLevel <= 6 ? 'supported' : e.activityDurationMin >= 15 ? 'balanced' : 'strained'),
  },
  {
    id: 'sleep-nervous',
    activityLabel: 'Sleep Duration & Architecture',
    lifestyleDomain: 'Sleep & Recovery',
    highlightedSystems: ['nervous', 'cardiovascular'],
    primaryOutcome: 'Cognitive clarity & autonomic reset',
    pathwaySteps: ['7–9h Quality Sleep', 'Nervous System Reset', 'Focus & Calm Alertness'],
    causeEffectExplanation:
      'Restorative sleep gives the brain and nervous system time to consolidate memory, clear metabolic byproducts, and rebalance daytime alertness.',
    computeTone: (e) => (e.sleepHours >= 7 && e.sleepQuality >= 7 ? 'supported' : e.sleepHours >= 6 ? 'balanced' : 'strained'),
  },
  {
    id: 'recovery-muscular',
    activityLabel: 'Post-Activity Recovery',
    lifestyleDomain: 'Sleep & Recovery',
    highlightedSystems: ['muscular', 'nervous'],
    primaryOutcome: 'Overnight muscle repair & reduced stiffness',
    pathwaySteps: ['Restorative Sleep + Hydration', 'Muscular Recovery Window', 'Readiness for Next Exertion'],
    causeEffectExplanation:
      'Muscles rebuild during rest rather than during exertion itself. Fragmented sleep slows tissue recovery and increases next-day physical fatigue.',
    computeTone: (e) => (e.recoveryFeeling === 'restorative' && e.sleepHours >= 7 ? 'supported' : e.recoveryFeeling === 'moderate' ? 'balanced' : 'strained'),
  },
  {
    id: 'stress-nervous-cardio',
    activityLabel: 'High Stress & Mental Pressure',
    lifestyleDomain: 'Stress',
    highlightedSystems: ['nervous', 'cardiovascular', 'digestive'],
    primaryOutcome: 'Sympathetic stress arousal & digestive slowdown',
    pathwaySteps: ['Sustained Mental Pressure', 'Sympathetic Nervous Activation', 'Vascular & Gut Tension'],
    causeEffectExplanation:
      'Ongoing stress keeps the nervous system in alert mode, elevating estimated circulatory workload and temporarily diverting energy away from calm digestion.',
    computeTone: (e) => (e.stressLevel <= 4 ? 'supported' : e.stressLevel <= 6 ? 'balanced' : 'strained'),
  },
  {
    id: 'breathing-respiratory',
    activityLabel: 'Breathing Rhythm & Hydration',
    lifestyleDomain: 'Hydration & Breathing',
    highlightedSystems: ['respiratory', 'cardiovascular', 'digestive'],
    primaryOutcome: 'Oxygen exchange & cellular hydration',
    pathwaySteps: ['2L+ Water & Active Breathing', 'Respiratory & Circulatory Flow', 'Smooth Tissue Hydration'],
    causeEffectExplanation:
      'Adequate hydration keeps blood plasma volume and mucous membranes well hydrated, assisting smooth oxygen exchange in the lungs and digestive comfort.',
    computeTone: (e) => (e.waterLiters >= 2.0 && e.activityDurationMin >= 20 ? 'supported' : e.waterLiters >= 1.5 ? 'balanced' : 'strained'),
  },
  {
    id: 'cognition-posture',
    activityLabel: 'Screen Time & Focus Habits',
    lifestyleDomain: 'Cognitive Habits',
    highlightedSystems: ['nervous', 'skeletal'],
    primaryOutcome: 'Attention sustainability & spinal posture',
    pathwaySteps: ['Prolonged Screen Blocks', 'Neural Focus Load & Seated Spine', 'Eye/Mental Fatigue or Alignment'],
    causeEffectExplanation:
      'Long uninterrupted screen hours increase cognitive fatigue in the nervous system and encourage forward-head, rounded-shoulder posture across the upper spine.',
    computeTone: (e) => (e.screenTimeHours <= 6 && e.mentalFocus >= 7 ? 'supported' : e.screenTimeHours <= 8.5 ? 'balanced' : 'strained'),
  },
];

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function classify(score: number): { state: SystemState; stateLabel: string } {
  if (score >= 74) return { state: 'supported', stateLabel: 'Positive Pattern' };
  if (score >= 54) return { state: 'balanced', stateLabel: 'Normal Baseline' };
  return { state: 'strained', stateLabel: 'Attention Needed' };
}

export function evaluateTwinModel(entry: LifestyleEntry): TwinModelOutput {
  const sleepFactor = clamp((entry.sleepHours / 8) * 6 + entry.sleepQuality * 0.4, 1, 10);
  const activityFactor = clamp((entry.activityDurationMin / 45) * 5 + entry.physicalExertion * 0.5, 1, 10);
  const nutritionFactor = clamp(
    entry.nutritionQuality - (entry.eatingPattern === 'late_heavy' || entry.eatingPattern === 'rushed_irregular' ? 1 : 0),
    1,
    10
  );
  const hydrationFactor = clamp((entry.waterLiters / 2.5) * 10, 1, 10);
  const stressFactor = entry.stressLevel; // 1-10 (higher = worse)
  const screenPenalty = entry.screenTimeHours > 7 ? (entry.screenTimeHours - 7) * 0.8 : 0;
  const cognitiveFactor = clamp(entry.mentalFocus - screenPenalty, 1, 10);

  // Compute 6 System Alignments (non-diagnostic estimates)
  const cardioScore = Math.round(clamp(44 + activityFactor * 3.5 + sleepFactor * 1.8 + hydrationFactor * 1.1 - stressFactor * 2.9, 24, 96));
  const respScore = Math.round(clamp(48 + activityFactor * 3.4 + hydrationFactor * 1.4 + sleepFactor * 1.0 - stressFactor * 2.0, 26, 96));
  const muscularScore = Math.round(clamp(32 + activityFactor * 3.7 + nutritionFactor * 2.6 + sleepFactor * 2.6 - stressFactor * 0.9, 22, 96));
  const skeletalScore = Math.round(
    clamp(42 + activityFactor * 3.1 + nutritionFactor * 2.1 + hydrationFactor * 1.0 - screenPenalty * 2.5 - (entry.activityIntensity === 'sedentary' ? 10 : 0), 26, 95)
  );
  const digestScore = Math.round(clamp(36 + nutritionFactor * 4.1 + hydrationFactor * 2.0 + activityFactor * 1.0 - stressFactor * 2.2, 24, 96));
  const nervousScore = Math.round(clamp(42 + sleepFactor * 3.6 + cognitiveFactor * 2.3 - stressFactor * 3.4, 18, 96));

  const cardioCls = classify(cardioScore);
  const respCls = classify(respScore);
  const muscularCls = classify(muscularScore);
  const skeletalCls = classify(skeletalScore);
  const digestCls = classify(digestScore);
  const nervousCls = classify(nervousScore);

  const systems: Record<BodySystemId, SystemInsight> = {
    cardiovascular: {
      systemId: 'cardiovascular',
      name: SYSTEM_META.cardiovascular.name,
      shortLabel: SYSTEM_META.cardiovascular.shortLabel,
      anatomicalRole: SYSTEM_META.cardiovascular.anatomicalRole,
      estimatedAlignment: cardioScore,
      ...cardioCls,
      relevantFactors: [
        `${entry.activityDurationMin}m ${entry.activityType}`,
        `Stress ${entry.stressLevel}/10`,
        `${entry.waterLiters}L Hydration`,
      ],
      howLifestyleRelates:
        'Aerobic exertion trains circulatory efficiency, adequate water supports blood plasma flow, while chronic stress elevates sympathetic vascular tone.',
      internalResponse:
        stressFactor >= 7
          ? 'High daily stress keeps alertness signaling active, increasing estimated circulatory workload even when resting.'
          : cardioCls.state === 'supported'
            ? 'Movement, hydration, and calm stress balance favor smooth circulation and steady autonomic recovery.'
            : 'Circulatory pattern sits near baseline; adding short movement breaks or lowering stress supports calmer balance.',
      overTimeOutlook:
        cardioScore >= 72
          ? 'Consistent aerobic movement and recovery support enduring stamina and calmer resting circulation.'
          : 'Repeated high stress with short sleep may keep cardiovascular recovery fatigued over time.',
      lifestyleBreakdown: {
        nutrition: `Nutrition (${entry.nutritionQuality}/10): Balanced electrolytes, fiber, and healthy fats support vascular comfort and steady energy delivery.`,
        sleep: `Sleep (${entry.sleepHours}h): Deep sleep provides the nocturnal parasympathetic dip that lets heart workload recover.`,
        activity: `Activity (${entry.activityDurationMin}m): Rhythmic movement improves stroke efficiency and peripheral blood circulation.`,
        stress: `Stress (${entry.stressLevel}/10): Elevated pressure raises sympathetic alertness signals, tightening vascular tone.`,
      },
      shortTermEffect:
        stressFactor >= 7 || entry.sleepHours < 6
          ? 'Possible short-term elevated resting alertness, faster visual pulse cadence, and afternoon energy dips.'
          : 'Possible calmer resting heart rhythm, steady peripheral warmth, and responsive endurance.',
      longTermEffect:
        cardioScore >= 72
          ? 'May gradually support stronger aerobic stamina, vascular flexibility, and resilient autonomic recovery.'
          : 'Sustained stress and low movement over months may leave baseline circulatory recovery feeling taxed.',
      interconnectedSystems: SYSTEM_META.cardiovascular.interconnectedSystems,
    },
    respiratory: {
      systemId: 'respiratory',
      name: SYSTEM_META.respiratory.name,
      shortLabel: SYSTEM_META.respiratory.shortLabel,
      anatomicalRole: SYSTEM_META.respiratory.anatomicalRole,
      estimatedAlignment: respScore,
      ...respCls,
      relevantFactors: [
        `${entry.activityIntensity} exertion`,
        `Stress ${entry.stressLevel}/10`,
        `${entry.waterLiters}L Water`,
      ],
      howLifestyleRelates:
        'Physical exertion deepens tidal breathing and oxygen uptake, whereas elevated stress shifts breathing toward faster, shallower chest patterns.',
      internalResponse:
        stressFactor >= 7
          ? 'Mental pressure tends to encourage shallow upper-chest breathing; paced nasal breathing or light exercise restores deeper airflow.'
          : 'Regular exertion and hydration keep airway tissues comfortable and oxygen exchange responsive.',
      overTimeOutlook:
        respScore >= 72
          ? 'Supports comfortable breath depth during activity and unhurried resting cadence.'
          : 'Low movement paired with prolonged seated posture can gradually restrict deep ribcage expansion.',
      lifestyleBreakdown: {
        nutrition: `Nutrition & Hydration (${entry.waterLiters}L): Hydration keeps airway mucosal linings lubricated for smooth gas exchange.`,
        sleep: `Sleep (${entry.sleepHours}h): Restorative rest regulates overnight breathing rhythm and ventilatory drive.`,
        activity: `Activity (${entry.activityDurationMin}m): Aerobic effort trains diaphragm excursion and alveolar oxygen uptake.`,
        stress: `Stress (${entry.stressLevel}/10): High tension often triggers rapid upper-chest breathing instead of calm diaphragmatic breaths.`,
      },
      shortTermEffect:
        stressFactor >= 7
          ? 'Possible shallower chest breathing and tighter diaphragm rhythm during high-pressure hours.'
          : 'Possible fuller diaphragmatic rib expansion and smooth oxygen delivery during exertion.',
      longTermEffect:
        respScore >= 72
          ? 'May reinforce efficient lung capacity usage, calmer baseline breath rate, and movement stamina.'
          : 'Prolonged sedentary desk posture and chronic tension can reinforce shallow breathing habits.',
      interconnectedSystems: SYSTEM_META.respiratory.interconnectedSystems,
    },
    muscular: {
      systemId: 'muscular',
      name: SYSTEM_META.muscular.name,
      shortLabel: SYSTEM_META.muscular.shortLabel,
      anatomicalRole: SYSTEM_META.muscular.anatomicalRole,
      estimatedAlignment: muscularScore,
      ...muscularCls,
      relevantFactors: [
        `${entry.activityDurationMin}m activity`,
        `${entry.sleepHours}h sleep (${entry.recoveryFeeling})`,
        `Nutrition ${entry.nutritionQuality}/10`,
      ],
      howLifestyleRelates:
        'Exertion provides the stimulus for muscle adaptation, nutrition delivers protein and fuel, and sleep provides the recovery window for tissue repair.',
      internalResponse:
        entry.sleepHours < 6.5
          ? 'Short sleep limits overnight muscular recovery despite daytime movement; prioritizing rest helps prevent lingering soreness.'
          : muscularCls.state === 'supported'
            ? 'Movement, balanced nutrition, and sleep duration align well to support muscle tone and recovery.'
            : 'Moderate muscle engagement; pairing resistance movement with restorative sleep can lift recovery support.',
      overTimeOutlook:
        muscularScore >= 72
          ? 'Gradual improvements in functional strength, posture endurance, and lean physical tone.'
          : 'Under-recovered exertion or prolonged sitting can contribute to muscular stiffness and slower stamina.',
      lifestyleBreakdown: {
        nutrition: `Nutrition (${entry.nutritionQuality}/10): Protein and complex carbohydrates supply amino acids and glycogen for muscle repair.`,
        sleep: `Sleep (${entry.sleepHours}h): Deep sleep stages drive protein synthesis and neuromuscular tissue restoration.`,
        activity: `Activity (${entry.activityDurationMin}m): Mechanical load signals muscle fibers to maintain tone and endurance.`,
        stress: `Stress (${entry.stressLevel}/10): Persistent tension increases baseline neck/shoulder guarding and slows tissue recovery.`,
      },
      shortTermEffect:
        entry.sleepHours < 6.5
          ? 'Possible lingering post-activity soreness, neck/shoulder tightness, and earlier muscular fatigue.'
          : 'Possible responsive muscle readiness, comfortable mobility, and steady postural endurance.',
      longTermEffect:
        muscularScore >= 72
          ? 'May promote balanced lean muscle resilience, joint stability, and sustainable physical energy.'
          : 'Repeated under-recovery or low movement can contribute to deconditioning and postural stiffness.',
      interconnectedSystems: SYSTEM_META.muscular.interconnectedSystems,
    },
    skeletal: {
      systemId: 'skeletal',
      name: SYSTEM_META.skeletal.name,
      shortLabel: SYSTEM_META.skeletal.shortLabel,
      anatomicalRole: SYSTEM_META.skeletal.anatomicalRole,
      estimatedAlignment: skeletalScore,
      ...skeletalCls,
      relevantFactors: [
        `${entry.screenTimeHours}h screen posture`,
        `${entry.activityDurationMin}m upright load`,
        `Nutrition ${entry.nutritionQuality}/10`,
      ],
      howLifestyleRelates:
        'Weight-bearing movement stimulates bone remodeling and joint lubrication, while long uninterrupted screen hours increase static spinal compression.',
      internalResponse:
        entry.screenTimeHours >= 8 || entry.activityIntensity === 'sedentary'
          ? 'Extended screen hours place sustained static load on the cervical and lumbar spine; hourly standing breaks relieve joint compression.'
          : 'Balanced upright movement helps keep joints lubricated and spinal posture supported.',
      overTimeOutlook:
        skeletalScore >= 72
          ? 'Reinforces upright posture alignment, joint mobility, and structural resilience.'
          : 'Months of heavy screen posture without movement breaks may promote neck stiffness and shoulder rounding.',
      lifestyleBreakdown: {
        nutrition: `Nutrition (${entry.nutritionQuality}/10): Mineral-rich whole foods and hydration support bone matrix and joint cartilage comfort.`,
        sleep: `Sleep (${entry.sleepHours}h): Horizontal rest decompresses spinal discs after a full day of upright gravity load.`,
        activity: `Activity (${entry.activityDurationMin}m): Impact and resistance loading encourage bone density maintenance and joint lubrication.`,
        stress: `Stress & Screen (${entry.screenTimeHours}h): High stress + prolonged desk focus often locks the upper spine into forward slump.`,
      },
      shortTermEffect:
        entry.screenTimeHours >= 8
          ? 'Possible end-of-day cervical/lumbar stiffness and compressed thoracic posture.'
          : 'Possible smoother joint range of motion and comfortable upright spinal alignment.',
      longTermEffect:
        skeletalScore >= 72
          ? 'May support enduring bone resilience, mobile hips/shoulders, and balanced posture.'
          : 'Chronic sedentary posture over time may encourage rounded shoulders and lower-back rigidity.',
      interconnectedSystems: SYSTEM_META.skeletal.interconnectedSystems,
    },
    digestive: {
      systemId: 'digestive',
      name: SYSTEM_META.digestive.name,
      shortLabel: SYSTEM_META.digestive.shortLabel,
      anatomicalRole: SYSTEM_META.digestive.anatomicalRole,
      estimatedAlignment: digestScore,
      ...digestCls,
      relevantFactors: [
        `Nutrition ${entry.nutritionQuality}/10`,
        `${entry.eatingPattern.replace('_', ' ')}`,
        `${entry.waterLiters}L water`,
      ],
      howLifestyleRelates:
        'Whole-food fiber, steady meal timing, and hydration keep digestive motility smooth, while high stress slows gut transit via the gut-brain axis.',
      internalResponse:
        digestCls.state === 'supported'
          ? 'Regular balanced meals and solid hydration support comfortable digestion and even daytime energy.'
          : 'Rushed or late meals combined with stress or low water intake can slow digestive rhythm and cause post-meal sluggishness.',
      overTimeOutlook:
        digestScore >= 72
          ? 'Supports steady metabolic comfort, gut balance, and reliable nutrient absorption.'
          : 'Repeated rushed eating under stress may lead to uneven energy dips and digestive sensitivity.',
      lifestyleBreakdown: {
        nutrition: `Nutrition (${entry.nutritionQuality}/10, ${entry.eatingPattern.replace('_', ' ')}): Fiber diversity and unhurried meal timing support enzyme flow and microbiome balance.`,
        sleep: `Sleep (${entry.sleepHours}h): Consistent sleep anchors circadian gut motility and overnight metabolic repair.`,
        activity: `Activity (${entry.activityDurationMin}m): Gentle upright movement stimulates natural intestinal peristalsis.`,
        stress: `Stress (${entry.stressLevel}/10): Alertness hormones divert blood flow away from calm gut processing via the vagal axis.`,
      },
      shortTermEffect:
        digestCls.state === 'strained'
          ? 'Possible post-meal heaviness, slower gastric transit, or uneven afternoon energy.'
          : 'Possible steady nutrient absorption, light digestive comfort, and even energy release.',
      longTermEffect:
        digestScore >= 72
          ? 'May cultivate resilient gut microbiome harmony and dependable metabolic rhythm.'
          : 'Repeated late, rushed meals under stress may increase digestive sensitivity over months.',
      interconnectedSystems: SYSTEM_META.digestive.interconnectedSystems,
    },
    nervous: {
      systemId: 'nervous',
      name: SYSTEM_META.nervous.name,
      shortLabel: SYSTEM_META.nervous.shortLabel,
      anatomicalRole: SYSTEM_META.nervous.anatomicalRole,
      estimatedAlignment: nervousScore,
      ...nervousCls,
      relevantFactors: [
        `${entry.sleepHours}h sleep`,
        `Stress ${entry.stressLevel}/10`,
        `Focus ${entry.mentalFocus}/10 · ${entry.screenTimeHours}h screens`,
      ],
      howLifestyleRelates:
        'Sleep restores neural clarity, focused work blocks protect cognitive stamina, and chronic stress over-activates sympathetic alertness.',
      internalResponse:
        nervousCls.state === 'strained'
          ? 'Short sleep paired with high stress and screen demand keeps the nervous system over-stimulated, making sustained focus harder.'
          : 'Restorative sleep and balanced pacing support calm parasympathetic tone and sharp mental clarity.',
      overTimeOutlook:
        nervousScore >= 72
          ? 'Builds steadier emotional resilience, sharper concentration, and consistent sleep quality.'
          : 'Accumulated sleep debt and digital overload can appear externally as mental fatigue and facial/jaw tension.',
      lifestyleBreakdown: {
        nutrition: `Nutrition (${entry.nutritionQuality}/10) & Hydration (${entry.waterLiters}L): Steady glucose and hydration keep neural signaling crisp without brain fog.`,
        sleep: `Sleep (${entry.sleepHours}h): Consolidates memory, clears neural metabolic byproducts, and resets emotional regulation.`,
        activity: `Activity (${entry.activityDurationMin}m): Boosts cerebral circulation and helps discharge sympathetic stress tension.`,
        stress: `Stress (${entry.stressLevel}/10) & Screens (${entry.screenTimeHours}h): Sustained cognitive overload keeps alertness circuits firing late into the evening.`,
      },
      shortTermEffect:
        nervousCls.state === 'strained'
          ? 'Possible scattered attention, sensory fatigue, and difficulty winding down before sleep.'
          : 'Possible clear cognitive focus, balanced mood reactivity, and smooth parasympathetic recovery.',
      longTermEffect:
        nervousScore >= 72
          ? 'May strengthen stress resilience, restorative sleep depth, and sustained mental stamina.'
          : 'Chronic sleep restriction and digital strain may build persistent cognitive fatigue over time.',
      interconnectedSystems: SYSTEM_META.nervous.interconnectedSystems,
    },
  };

  const values = Object.values(systems);
  const overallBalanceEstimate = Math.round(
    values.reduce((acc, s) => acc + s.estimatedAlignment, 0) / values.length
  );
  const activityScoreEstimate = Math.round(clamp(activityFactor * 10, 15, 98));

  const estimatedPulseVisualBpm = Math.round(
    clamp(62 + (stressFactor - 4) * 2.4 + (7.5 - entry.sleepHours) * 1.4 - activityFactor * 0.5, 54, 92)
  );
  const estimatedBreathVisualRpm = Math.round(clamp(13 + (stressFactor - 4) * 0.7, 11, 20));

  return {
    overallBalanceEstimate,
    activityScoreEstimate,
    estimatedPulseVisualBpm,
    estimatedBreathVisualRpm,
    systems,
  };
}
