import React, { useMemo, useState } from 'react';
import {
  Activity,
  ArrowUpRight,
  Brain,
  Droplets,
  HeartPulse,
  Moon,
  RefreshCw,
  RotateCcw,
  Sliders,
  Sparkles,
  Utensils,
  Wind,
} from 'lucide-react';
import { evaluateTwinModel, STATE_VISUALS, SYSTEM_META } from '../../engine/physiologyEngine';
import type {
  BodyAnalysisResponse,
  BodySystemId,
  DailyInsightResponse,
  LifestyleEntry,
  TwinModelOutput,
} from '../../types/bodyverse';
import { HumanDigitalTwin3D } from '../HumanDigitalTwin3D';
import { ANATOMICAL_SYSTEM_COLORS, type OrganMetadata } from './anatomyBuilder';

interface HolographicLabWorkspaceProps {
  currentEntry: LifestyleEntry;
  baseModel: TwinModelOutput;
  selectedSystem: BodySystemId | null;
  highlightedSystems?: BodySystemId[];
  activeConnectionLabel?: string | null;
  onSelectSystem: (systemId: BodySystemId | null) => void;
  onHighlightSystems?: (systems: BodySystemId[], label: string) => void;
  onExploreSystem?: (systemId: BodySystemId) => void;
  analysis?: BodyAnalysisResponse | null;
  dailyInsight?: DailyInsightResponse | null;
  aiLoading?: boolean;
  onRunAi?: () => void;
}

interface LabFactorTrigger {
  id: 'sleep' | 'nutrition' | 'activity' | 'stress' | 'hydration';
  label: string;
  systems: BodySystemId[];
  summary: string;
}

const LAB_FACTORS: LabFactorTrigger[] = [
  {
    id: 'activity',
    label: 'Exercise',
    systems: ['muscular', 'cardiovascular', 'respiratory'],
    summary: 'Engages muscle fibers, deepens lung oxygen exchange, and boosts cardiac circulation.',
  },
  {
    id: 'sleep',
    label: 'Sleep',
    systems: ['nervous', 'muscular', 'cardiovascular'],
    summary: 'Supports cortical restoration, muscular repair, and overnight vascular recovery.',
  },
  {
    id: 'nutrition',
    label: 'Nutrition',
    systems: ['digestive', 'muscular', 'cardiovascular'],
    summary: 'Supplies digestive substrates, cellular glycogen, and metabolic fuel delivery.',
  },
  {
    id: 'hydration',
    label: 'Hydration',
    systems: ['cardiovascular', 'digestive', 'respiratory'],
    summary: 'Maintains plasma volume, smooth intestinal transit, and hydrated airway membranes.',
  },
  {
    id: 'stress',
    label: 'Stress',
    systems: ['nervous', 'cardiovascular', 'digestive'],
    summary: 'Elevates sympathetic alertness, increases vascular load, and slows calm digestion.',
  },
];

const SYSTEM_ORDER: BodySystemId[] = [
  'cardiovascular',
  'respiratory',
  'nervous',
  'digestive',
  'muscular',
  'skeletal',
];

const CircularRing: React.FC<{
  pct: number;
  color: string;
  size?: number;
  strokeWidth?: number;
  label?: string;
}> = ({ pct, color, size = 48, strokeWidth = 4.5, label }) => {
  const clamped = Math.max(0, Math.min(100, pct));
  const r = (size - strokeWidth) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ - (clamped / 100) * circ;
  return (
    <div className="relative inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="rgba(56, 189, 248, 0.16)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 320ms ease-out' }}
        />
      </svg>
      {label !== undefined && (
        <span className="absolute font-mono-tabular text-[11px] font-bold text-white">
          {label}
        </span>
      )}
    </div>
  );
};

export const HolographicLabWorkspace: React.FC<HolographicLabWorkspaceProps> = ({
  currentEntry,
  baseModel,
  selectedSystem,
  highlightedSystems = [],
  activeConnectionLabel,
  onSelectSystem,
  onHighlightSystems,
  onExploreSystem,
  analysis,
  dailyInsight,
  aiLoading = false,
  onRunAi,
}) => {
  const [selectedOrgan, setSelectedOrgan] = useState<OrganMetadata | null>(null);
  const [activeFactorId, setActiveFactorId] = useState<LabFactorTrigger['id'] | null>(null);
  const [isExpanded, setIsExpanded] = useState(false);

  const [labOverride, setLabOverride] = useState<{
    sleepHours: number;
    activityDurationMin: number;
    stressLevel: number;
    nutritionQuality: number;
  } | null>(null);

  const effectiveEntry = useMemo<LifestyleEntry>(() => {
    if (!labOverride) return currentEntry;
    return {
      ...currentEntry,
      sleepHours: labOverride.sleepHours,
      activityDurationMin: labOverride.activityDurationMin,
      stressLevel: labOverride.stressLevel,
      nutritionQuality: labOverride.nutritionQuality,
    };
  }, [currentEntry, labOverride]);

  const effectiveModel = useMemo(
    () => (labOverride ? evaluateTwinModel(effectiveEntry) : baseModel),
    [labOverride, effectiveEntry, baseModel]
  );

  const activeFactor = activeFactorId
    ? LAB_FACTORS.find((f) => f.id === activeFactorId) ?? null
    : null;

  const combinedHighlighted = useMemo(() => {
    if (selectedSystem) return effectiveModel.systems[selectedSystem].interconnectedSystems;
    if (activeFactor) return activeFactor.systems;
    return highlightedSystems;
  }, [selectedSystem, effectiveModel, activeFactor, highlightedSystems]);

  const activeSystemInfo = selectedSystem ? effectiveModel.systems[selectedSystem] : null;
  const nervousInfo = effectiveModel.systems.nervous;
  const respInfo = effectiveModel.systems.respiratory;
  const cardioInfo = effectiveModel.systems.cardiovascular;
  const digestiveInfo = effectiveModel.systems.digestive;

  const isDemoSource = currentEntry.dataSource === 'sample_demo';
  const dataBadgeLabel = labOverride
    ? 'SIMULATED ESTIMATE'
    : isDemoSource
      ? 'DEMO DATA'
      : 'USER LOGGED DATA';

  const sleepPct = Math.min(100, Math.round((effectiveEntry.sleepHours / 8.5) * 100));
  const activityPct = Math.min(100, Math.round((effectiveEntry.activityDurationMin / 60) * 100));
  const hydrationPct = Math.min(100, Math.round((effectiveEntry.waterLiters / 3.0) * 100));
  const nutritionPct = Math.min(100, effectiveEntry.nutritionQuality * 10);
  const stressPct = Math.min(100, effectiveEntry.stressLevel * 10);

  const handleFactorClick = (factor: LabFactorTrigger) => {
    if (activeFactorId === factor.id) {
      setActiveFactorId(null);
      onHighlightSystems?.([], '');
    } else {
      setActiveFactorId(factor.id);
      setSelectedOrgan(null);
      onSelectSystem(null);
      onHighlightSystems?.(factor.systems, `${factor.label} Pathway`);
    }
  };

  const ecgPath =
    'M0,18 L18,18 L24,14 L30,18 L38,18 L42,22 L48,4 L54,26 L59,18 L70,18 L78,13 L86,18 L110,18 L116,14 L122,18 L130,18 L134,22 L140,4 L146,26 L151,18 L162,18 L170,13 L180,18';

  const wrapperClass = isExpanded
    ? 'fixed inset-0 z-50 bg-[#020614] p-4 md:p-5 overflow-y-auto'
    : 'relative rounded-2xl border border-cyan-400/35 bg-[#020614] p-3.5 md:p-4 overflow-hidden shadow-[0_0_60px_rgba(14,165,233,0.18)]';

  return (
    <div className={wrapperClass}>
      {/* Ambient holographic laboratory depth gradient */}
      <div
        className="pointer-events-none absolute inset-0 opacity-80"
        style={{
          backgroundImage:
            'radial-gradient(ellipse 56% 52% at 50% 48%, rgba(14, 165, 233, 0.18), rgba(2, 6, 20, 0))',
        }}
        aria-hidden="true"
      />

      <div className="relative space-y-4">
        {/* Top Lab Ribbon */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-cyan-400/20">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-display text-xs uppercase tracking-wider text-cyan-300 font-bold">
              AI Digital Twin
            </span>
            <span className="text-slate-600" aria-hidden="true">·</span>
            <span className="text-xs text-slate-300">
              Interactive Holographic Physiology Lab
            </span>
            <span className="text-slate-600" aria-hidden="true">·</span>
            <span
              className={`text-[11px] font-mono-tabular font-bold ${
                labOverride
                  ? 'text-cyan-300'
                  : isDemoSource
                    ? 'text-amber-300'
                    : 'text-emerald-300'
              }`}
            >
              {dataBadgeLabel}
            </span>
          </div>

          <div className="flex items-center gap-3 text-xs">
            <span className="text-slate-400">
              Estimated responses are non-diagnostic
            </span>
            {labOverride && (
              <button
                type="button"
                onClick={() => setLabOverride(null)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#08193d] border border-cyan-400/40 text-[11px] font-semibold text-cyan-200 hover:bg-[#0e2659] cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3 h-3" />
                Reset Lab Sim
              </button>
            )}
          </div>
        </div>

        {/* 3-COLUMN ARRANGEMENT: LEFT (23%) | CENTRE 3D TWIN (54%) | RIGHT (23%) */}
        <div className="grid grid-cols-1 xl:grid-cols-[23%_minmax(0,1fr)_23%] gap-3.5 items-stretch">
          {/* LEFT-SIDE VERTICAL GLASS HEALTH DASHBOARD */}
          <aside className="order-2 xl:order-1 rounded-2xl border border-cyan-400/35 bg-[#051029]/90 p-3.5 flex flex-col justify-between gap-3 shadow-[0_0_28px_rgba(14,165,233,0.14)]">
            <div className="space-y-3">
              <div className="flex items-center justify-between border-b border-cyan-400/20 pb-2">
                <div>
                  <div className="text-[10px] font-mono-tabular uppercase tracking-wider text-cyan-300">
                    Health &amp; Lifestyle Status
                  </div>
                  <h3 className="font-display text-sm font-bold text-white">
                    Daily Input Telemetry
                  </h3>
                </div>
                <span className="text-[10px] font-mono-tabular text-slate-400">
                  {isDemoSource && !labOverride ? 'DEMO DATA' : labOverride ? 'SIMULATED' : 'LIVE'}
                </span>
              </div>

              {/* 1. Body Intelligence Score */}
              <div className="rounded-xl border border-cyan-400/30 bg-[#071636] p-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold text-cyan-200">
                    Body Intelligence Score
                  </div>
                  <div className="font-mono-tabular text-xl font-bold text-white mt-0.5">
                    {effectiveModel.overallBalanceEstimate}%
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5">
                    Lifestyle alignment estimate
                  </div>
                </div>
                <CircularRing
                  pct={effectiveModel.overallBalanceEstimate}
                  color="#38BDF8"
                  size={56}
                  strokeWidth={5}
                  label={`${effectiveModel.overallBalanceEstimate}%`}
                />
              </div>

              {/* 2. Heart & Cardiovascular Information */}
              <div
                role="button"
                tabIndex={0}
                onClick={() => {
                  setActiveFactorId(null);
                  onSelectSystem(selectedSystem === 'cardiovascular' ? null : 'cardiovascular');
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectSystem(selectedSystem === 'cardiovascular' ? null : 'cardiovascular');
                  }
                }}
                className={`rounded-xl border p-3 transition-colors cursor-pointer ${
                  selectedSystem === 'cardiovascular' || combinedHighlighted.includes('cardiovascular')
                    ? 'border-red-400 bg-[#141738]'
                    : 'border-cyan-400/25 bg-[#071636] hover:border-cyan-300/60'
                }`}
              >
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-semibold text-white flex items-center gap-1.5">
                    <HeartPulse className="w-3.5 h-3.5 text-red-400" />
                    Cardiovascular
                  </span>
                  <span className="font-mono-tabular font-bold text-red-300">
                    ~{effectiveModel.estimatedPulseVisualBpm} bpm est.
                  </span>
                </div>
                <svg viewBox="0 0 180 32" className="w-full h-7 mb-1" aria-hidden="true">
                  <path
                    d={ecgPath}
                    fill="none"
                    stroke="#FF2A4B"
                    strokeWidth="1.8"
                    strokeDasharray="6 2"
                    className="animate-dash-flow"
                  />
                </svg>
                <div className="flex items-center justify-between text-[10px] text-slate-300">
                  <span>Alignment: {cardioInfo.estimatedAlignment}%</span>
                  <span style={{ color: STATE_VISUALS[cardioInfo.state].hex }}>
                    {cardioInfo.stateLabel}
                  </span>
                </div>
              </div>

              {/* 3. Sleep Quality & Physical Activity Circular Indicators */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-xl border border-cyan-400/25 bg-[#071636] p-2.5 flex flex-col items-center text-center gap-1.5">
                  <div className="flex items-center gap-1 text-[11px] font-semibold text-slate-200">
                    <Moon className="w-3 h-3 text-rose-300" />
                    Sleep
                  </div>
                  <CircularRing
                    pct={sleepPct}
                    color="#FB7185"
                    size={46}
                    strokeWidth={4}
                    label={`${effectiveEntry.sleepHours}h`}
                  />
                  <span className="text-[10px] text-slate-400">
                    {effectiveEntry.sleepHours >= 7 ? 'Restorative' : 'Short sleep'}
                  </span>
                </div>

                <div className="rounded-xl border border-cyan-400/25 bg-[#071636] p-2.5 flex flex-col items-center text-center gap-1.5">
                  <div className="flex items-center gap-1 text-[11px] font-semibold text-slate-200">
                    <Activity className="w-3 h-3 text-cyan-300" />
                    Activity
                  </div>
                  <CircularRing
                    pct={activityPct}
                    color="#38BDF8"
                    size={46}
                    strokeWidth={4}
                    label={`${effectiveEntry.activityDurationMin}m`}
                  />
                  <span className="text-[10px] text-slate-400">
                    Readiness {effectiveModel.activityScoreEstimate}%
                  </span>
                </div>
              </div>

              {/* 4. Stress Level Visualization */}
              <div className="rounded-xl border border-cyan-400/25 bg-[#071636] p-2.5 space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-slate-200">Stress Load</span>
                  <span
                    className={`font-mono-tabular font-bold ${
                      effectiveEntry.stressLevel >= 7 ? 'text-red-300' : 'text-cyan-300'
                    }`}
                  >
                    {effectiveEntry.stressLevel}/10
                  </span>
                </div>
                <div className="grid grid-cols-10 gap-1 h-2">
                  {Array.from({ length: 10 }).map((_, idx) => {
                    const active = idx < effectiveEntry.stressLevel;
                    const barColor =
                      idx >= 7 ? 'bg-red-400' : idx >= 4 ? 'bg-amber-400' : 'bg-cyan-400';
                    return (
                      <div
                        key={idx}
                        className={`rounded-sm ${active ? barColor : 'bg-slate-800'}`}
                      />
                    );
                  })}
                </div>
                <div className="text-[10px] text-slate-400">
                  {stressPct >= 70
                    ? 'Elevated sympathetic alerting signal'
                    : 'Balanced autonomic pacing'}
                </div>
              </div>

              {/* 5. Nutrition & Hydration Insights */}
              <div className="rounded-xl border border-cyan-400/25 bg-[#071636] p-2.5 space-y-2.5">
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-slate-200 flex items-center gap-1">
                      <Utensils className="w-3 h-3 text-orange-400" />
                      Nutrition Quality
                    </span>
                    <span className="font-mono-tabular font-bold text-orange-300">
                      {effectiveEntry.nutritionQuality}/10
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-orange-400 transition-all duration-300"
                      style={{ width: `${nutritionPct}%` }}
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-slate-200 flex items-center gap-1">
                      <Droplets className="w-3 h-3 text-sky-300" />
                      Hydration Intake
                    </span>
                    <span className="font-mono-tabular font-bold text-sky-300">
                      {effectiveEntry.waterLiters} L
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-sky-400 transition-all duration-300"
                      style={{ width: `${hydrationPct}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="text-[10px] text-slate-400 pt-1 border-t border-cyan-400/15">
              {isDemoSource
                ? 'DEMO DATA profile shown until personal habits are saved.'
                : `Active logged date: ${currentEntry.date}`}
            </div>
          </aside>

          {/* CENTRE: LARGE GLOWING BLUE FULL-BODY HUMAN DIGITAL TWIN (54% WIDTH) */}
          <div className="order-1 xl:order-2 flex flex-col">
            <HumanDigitalTwin3D
              model={effectiveModel}
              selectedSystem={selectedSystem}
              highlightedSystems={combinedHighlighted}
              activeConnectionLabel={
                activeSystemInfo
                  ? activeSystemInfo.name
                  : activeFactor
                    ? `${activeFactor.label} Pathway`
                    : activeConnectionLabel
              }
              onSelectSystem={(sys) => {
                setActiveFactorId(null);
                if (!sys) setSelectedOrgan(null);
                onSelectSystem(sys);
              }}
              onSelectOrgan={setSelectedOrgan}
              onToggleExpand={() => setIsExpanded((e) => !e)}
              isExpanded={isExpanded}
              heightClass={
                isExpanded
                  ? 'h-[720px] xl:h-[780px]'
                  : 'h-[620px] sm:h-[680px] xl:h-[740px]'
              }
            />
          </div>

          {/* RIGHT-SIDE VERTICAL GLASS AI ANALYSIS & ORGAN VISUALIZATIONS DASHBOARD */}
          <aside className="order-3 rounded-2xl border border-cyan-400/35 bg-[#051029]/90 p-3.5 flex flex-col justify-between gap-3 shadow-[0_0_28px_rgba(14,165,233,0.14)]">
            <div className="space-y-2.5">
              {/* 1. AI Body Analysis Header & Insight */}
              <div className="rounded-xl border border-cyan-400/30 bg-[#071636] p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-cyan-300" />
                    AI Body Analysis
                  </span>
                  {onRunAi && (
                    <button
                      type="button"
                      disabled={aiLoading}
                      onClick={onRunAi}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-cyan-500/20 border border-cyan-400/45 text-[10px] font-semibold text-cyan-100 hover:bg-cyan-500/30 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                    >
                      <RefreshCw className={`w-2.5 h-2.5 ${aiLoading ? 'animate-spin' : ''}`} />
                      {aiLoading ? 'Analyzing...' : 'Gemini AI'}
                    </button>
                  )}
                </div>
                <p className="text-[11px] text-slate-200 leading-relaxed">
                  {activeSystemInfo
                    ? activeSystemInfo.internalResponse
                    : analysis?.summary
                      ? analysis.summary
                      : dailyInsight?.explanation
                        ? dailyInsight.explanation
                        : `Pattern shows ${Object.values(effectiveModel.systems).filter((s) => s.state === 'supported').length} supported and ${Object.values(effectiveModel.systems).filter((s) => s.state === 'strained').length} attention-needed systems based on today's lifestyle profile.`}
                </p>
              </div>

              {/* 2. Four Visual Organ Panels (Brain, Heart, Lungs, Digestive) */}
              <div className="space-y-2">
                <div className="text-[10px] font-mono-tabular uppercase tracking-wider text-cyan-300">
                  Organ Visualizations (Click to Inspect)
                </div>

                {/* Brain & Nervous */}
                <button
                  type="button"
                  onClick={() => {
                    setActiveFactorId(null);
                    onSelectSystem(selectedSystem === 'nervous' ? null : 'nervous');
                  }}
                  className={`w-full rounded-xl border p-2.5 text-left transition-colors cursor-pointer flex items-center gap-2.5 ${
                    selectedSystem === 'nervous' || combinedHighlighted.includes('nervous')
                      ? 'border-rose-400 bg-[#181332]'
                      : 'border-cyan-400/25 bg-[#071636] hover:border-rose-300/60'
                  }`}
                >
                  <svg viewBox="0 0 40 40" className="w-9 h-9 shrink-0" aria-hidden="true">
                    <circle cx="20" cy="20" r="18" fill="rgba(244, 63, 94, 0.14)" stroke="rgba(251, 113, 133, 0.45)" strokeWidth="1.2" />
                    <path d="M13 21c0-5 3-9 7-9s7 4 7 9c0 3-2 6-7 6s-7-3-7-6z" fill="rgba(251, 113, 133, 0.35)" stroke="#FB7185" strokeWidth="1.5" />
                    <path d="M20 12v15M15 17c2 1 3 1 5 0M20 20c2 1 3 1 5 0" stroke="#FFE4E6" strokeWidth="1.2" strokeLinecap="round" />
                  </svg>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-white flex items-center gap-1">
                        <Brain className="w-3 h-3 text-rose-400" />
                        Brain &amp; Nerves
                      </span>
                      <span className="font-mono-tabular font-bold text-rose-300">
                        {nervousInfo.estimatedAlignment}%
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-300 truncate mt-0.5">
                      {effectiveEntry.sleepHours}h sleep &amp; focus {effectiveEntry.mentalFocus}/10 shape neural clarity
                    </p>
                  </div>
                </button>

                {/* Heart */}
                <button
                  type="button"
                  onClick={() => {
                    setActiveFactorId(null);
                    onSelectSystem(selectedSystem === 'cardiovascular' ? null : 'cardiovascular');
                  }}
                  className={`w-full rounded-xl border p-2.5 text-left transition-colors cursor-pointer flex items-center gap-2.5 ${
                    selectedSystem === 'cardiovascular' || combinedHighlighted.includes('cardiovascular')
                      ? 'border-red-400 bg-[#1c122e]'
                      : 'border-cyan-400/25 bg-[#071636] hover:border-red-400/60'
                  }`}
                >
                  <svg viewBox="0 0 40 40" className="w-9 h-9 shrink-0" aria-hidden="true">
                    <circle cx="20" cy="20" r="18" fill="rgba(239, 68, 68, 0.14)" stroke="rgba(248, 113, 113, 0.45)" strokeWidth="1.2" />
                    <path d="M20 30s-8.5-5.3-8.5-11.5a4.8 4.8 0 0 1 8.5-3 4.8 4.8 0 0 1 8.5 3C28.5 24.7 20 30 20 30z" fill="#EF4444" stroke="#FCA5A5" strokeWidth="1.2" />
                  </svg>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-white">Heart &amp; Vascular</span>
                      <span className="font-mono-tabular font-bold text-red-300">
                        {cardioInfo.estimatedAlignment}%
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-300 truncate mt-0.5">
                      Est. ~{effectiveModel.estimatedPulseVisualBpm} bpm visual cadence under {effectiveEntry.activityDurationMin}m load
                    </p>
                  </div>
                </button>

                {/* Lungs */}
                <button
                  type="button"
                  onClick={() => {
                    setActiveFactorId(null);
                    onSelectSystem(selectedSystem === 'respiratory' ? null : 'respiratory');
                  }}
                  className={`w-full rounded-xl border p-2.5 text-left transition-colors cursor-pointer flex items-center gap-2.5 ${
                    selectedSystem === 'respiratory' || combinedHighlighted.includes('respiratory')
                      ? 'border-sky-400 bg-[#0d2045]'
                      : 'border-cyan-400/25 bg-[#071636] hover:border-sky-300/60'
                  }`}
                >
                  <svg viewBox="0 0 40 40" className="w-9 h-9 shrink-0" aria-hidden="true">
                    <circle cx="20" cy="20" r="18" fill="rgba(56, 189, 248, 0.14)" stroke="rgba(103, 232, 249, 0.45)" strokeWidth="1.2" />
                    <path d="M20 9v9M17 15c-4 1-6 6-6 11 0 2 1.5 3 4 3 2 0 3-1.5 3-4V16zM23 15c4 1 6 6 6 11 0 2-1.5 3-4 3-2 0-3-1.5-3-4V16z" fill="rgba(244, 114, 182, 0.48)" stroke="#38BDF8" strokeWidth="1.4" strokeLinecap="round" />
                  </svg>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-white flex items-center gap-1">
                        <Wind className="w-3 h-3 text-sky-300" />
                        Lungs &amp; Airways
                      </span>
                      <span className="font-mono-tabular font-bold text-sky-300">
                        {respInfo.estimatedAlignment}%
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-300 truncate mt-0.5">
                      ~{effectiveModel.estimatedBreathVisualRpm} rpm tidal rhythm · {effectiveEntry.waterLiters}L hydration
                    </p>
                  </div>
                </button>

                {/* Digestive */}
                <button
                  type="button"
                  onClick={() => {
                    setActiveFactorId(null);
                    onSelectSystem(selectedSystem === 'digestive' ? null : 'digestive');
                  }}
                  className={`w-full rounded-xl border p-2.5 text-left transition-colors cursor-pointer flex items-center gap-2.5 ${
                    selectedSystem === 'digestive' || combinedHighlighted.includes('digestive')
                      ? 'border-orange-400 bg-[#1e1932]'
                      : 'border-cyan-400/25 bg-[#071636] hover:border-orange-300/60'
                  }`}
                >
                  <svg viewBox="0 0 40 40" className="w-9 h-9 shrink-0" aria-hidden="true">
                    <circle cx="20" cy="20" r="18" fill="rgba(249, 115, 22, 0.14)" stroke="rgba(251, 146, 60, 0.45)" strokeWidth="1.2" />
                    <path d="M14 14c3-2 8-1 10 2 2 3-1 6-5 6s-5 3-3 5c2 2 8 1 9 4" fill="none" stroke="#FBBF24" strokeWidth="2.2" strokeLinecap="round" />
                    <ellipse cx="16" cy="14" rx="4.5" ry="3" fill="#EA580C" />
                  </svg>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-white">Digestive Tract</span>
                      <span className="font-mono-tabular font-bold text-orange-300">
                        {digestiveInfo.estimatedAlignment}%
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-300 truncate mt-0.5">
                      Nutrition {effectiveEntry.nutritionQuality}/10 fuels liver &amp; gut transit
                    </p>
                  </div>
                </button>
              </div>

              {/* 3. Lifestyle Impact & Interactive System Connections */}
              <div className="rounded-xl border border-cyan-400/25 bg-[#071636] p-3 space-y-2">
                <div className="flex items-center justify-between text-[11px] font-bold text-white">
                  <span className="flex items-center gap-1.5">
                    <Sliders className="w-3.5 h-3.5 text-cyan-300" />
                    Lifestyle Impact Links
                  </span>
                  <span className="text-[10px] text-cyan-300">Tap to highlight</span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {LAB_FACTORS.map((f) => {
                    const active = activeFactorId === f.id;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => handleFactorClick(f)}
                        className={`px-2 py-1 rounded-md text-[10px] font-semibold transition-colors cursor-pointer ${
                          active
                            ? 'bg-cyan-500 text-[#020614]'
                            : 'bg-[#0b1f4a] text-slate-200 border border-slate-700/80 hover:border-cyan-400/55'
                        }`}
                      >
                        {f.label}
                      </button>
                    );
                  })}
                </div>

                {activeFactor && (
                  <p className="text-[10px] text-cyan-200 bg-[#051029] border border-cyan-400/25 rounded-lg p-2 leading-relaxed">
                    {activeFactor.summary}
                  </p>
                )}

                <div className="grid grid-cols-2 gap-1.5 pt-1 text-[10px] text-slate-300">
                  <label className="space-y-0.5">
                    <span>Sleep ({effectiveEntry.sleepHours}h)</span>
                    <input
                      type="range"
                      min={4}
                      max={9.5}
                      step={0.5}
                      value={effectiveEntry.sleepHours}
                      onChange={(e) =>
                        setLabOverride((prev) => ({
                          sleepHours: Number(e.target.value),
                          activityDurationMin: prev?.activityDurationMin ?? currentEntry.activityDurationMin,
                          stressLevel: prev?.stressLevel ?? currentEntry.stressLevel,
                          nutritionQuality: prev?.nutritionQuality ?? currentEntry.nutritionQuality,
                        }))
                      }
                      className="w-full accent-rose-400 cursor-pointer"
                    />
                  </label>
                  <label className="space-y-0.5">
                    <span>Exercise ({effectiveEntry.activityDurationMin}m)</span>
                    <input
                      type="range"
                      min={0}
                      max={90}
                      step={5}
                      value={effectiveEntry.activityDurationMin}
                      onChange={(e) =>
                        setLabOverride((prev) => ({
                          sleepHours: prev?.sleepHours ?? currentEntry.sleepHours,
                          activityDurationMin: Number(e.target.value),
                          stressLevel: prev?.stressLevel ?? currentEntry.stressLevel,
                          nutritionQuality: prev?.nutritionQuality ?? currentEntry.nutritionQuality,
                        }))
                      }
                      className="w-full accent-cyan-400 cursor-pointer"
                    />
                  </label>
                  <label className="space-y-0.5">
                    <span>Stress ({effectiveEntry.stressLevel}/10)</span>
                    <input
                      type="range"
                      min={1}
                      max={10}
                      step={1}
                      value={effectiveEntry.stressLevel}
                      onChange={(e) =>
                        setLabOverride((prev) => ({
                          sleepHours: prev?.sleepHours ?? currentEntry.sleepHours,
                          activityDurationMin: prev?.activityDurationMin ?? currentEntry.activityDurationMin,
                          stressLevel: Number(e.target.value),
                          nutritionQuality: prev?.nutritionQuality ?? currentEntry.nutritionQuality,
                        }))
                      }
                      className="w-full accent-red-400 cursor-pointer"
                    />
                  </label>
                  <label className="space-y-0.5">
                    <span>Nutrition ({effectiveEntry.nutritionQuality}/10)</span>
                    <input
                      type="range"
                      min={1}
                      max={10}
                      step={1}
                      value={effectiveEntry.nutritionQuality}
                      onChange={(e) =>
                        setLabOverride((prev) => ({
                          sleepHours: prev?.sleepHours ?? currentEntry.sleepHours,
                          activityDurationMin: prev?.activityDurationMin ?? currentEntry.activityDurationMin,
                          stressLevel: prev?.stressLevel ?? currentEntry.stressLevel,
                          nutritionQuality: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-orange-400 cursor-pointer"
                    />
                  </label>
                </div>
              </div>
            </div>

            <div className="text-[10px] text-slate-400 pt-1 border-t border-cyan-400/15">
              Estimated lifestyle effects shown separately from clinical biomarkers
            </div>
          </aside>
        </div>

        {/* BOTTOM: SIX BODY SYSTEM SELECTION BAR + ORGAN / SYSTEM DETAILS */}
        <div className="rounded-2xl border border-cyan-400/30 bg-[#051029]/95 p-4 space-y-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setActiveFactorId(null);
                setSelectedOrgan(null);
                onSelectSystem(null);
              }}
              className={`px-3 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                selectedSystem === null && combinedHighlighted.length === 0
                  ? 'bg-cyan-500 text-[#020614]'
                  : 'bg-[#08193d] text-slate-200 border border-slate-700/80 hover:border-cyan-400/50'
              }`}
            >
              All 6 Systems
            </button>

            {SYSTEM_ORDER.map((sysId) => {
              const sys = effectiveModel.systems[sysId];
              const active =
                selectedSystem === sysId ||
                (selectedSystem === null && combinedHighlighted.includes(sysId));
              const sysHex = `#${ANATOMICAL_SYSTEM_COLORS[sysId].toString(16).padStart(6, '0')}`;
              return (
                <button
                  key={sysId}
                  type="button"
                  onClick={() => {
                    setActiveFactorId(null);
                    setSelectedOrgan(null);
                    onSelectSystem(selectedSystem === sysId ? null : sysId);
                  }}
                  className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#0d2457] text-white border-cyan-300 shadow-[0_0_16px_rgba(56,189,248,0.22)]'
                      : 'bg-[#071636] text-slate-300 border-slate-700/70 hover:border-cyan-400/50'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: sysHex }}
                  />
                  <span>{sys.shortLabel}</span>
                  <span className="font-mono-tabular text-[11px] text-cyan-300">
                    {sys.estimatedAlignment}%
                  </span>
                </button>
              );
            })}
          </div>

          {activeSystemInfo ? (
            <div className="pt-3 border-t border-cyan-400/15 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-display font-bold text-white">
                      {selectedOrgan
                        ? `${selectedOrgan.name.split(' (')[0]} · ${activeSystemInfo.shortLabel}`
                        : activeSystemInfo.name}
                    </span>
                    <span className="text-slate-500">·</span>
                    <span
                      className="font-semibold"
                      style={{ color: STATE_VISUALS[activeSystemInfo.state].hex }}
                    >
                      {activeSystemInfo.stateLabel} ({activeSystemInfo.estimatedAlignment}%)
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    <strong className="text-cyan-300">Physiological Role: </strong>
                    {selectedOrgan ? `${selectedOrgan.shortDesc} ` : ''}
                    {activeSystemInfo.anatomicalRole}
                  </p>
                </div>

                {onExploreSystem && (
                  <button
                    type="button"
                    onClick={() => onExploreSystem(activeSystemInfo.systemId)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors shrink-0 cursor-pointer whitespace-nowrap"
                  >
                    Open Full Twin View
                    <ArrowUpRight className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-2 text-[11px]">
                <div className="rounded-lg bg-[#040c22] border border-slate-800 px-3 py-2 text-slate-300">
                  <span className="font-semibold text-orange-300 block mb-0.5">Nutrition</span>
                  {activeSystemInfo.lifestyleBreakdown.nutrition}
                </div>
                <div className="rounded-lg bg-[#040c22] border border-slate-800 px-3 py-2 text-slate-300">
                  <span className="font-semibold text-rose-300 block mb-0.5">Sleep</span>
                  {activeSystemInfo.lifestyleBreakdown.sleep}
                </div>
                <div className="rounded-lg bg-[#040c22] border border-slate-800 px-3 py-2 text-slate-300">
                  <span className="font-semibold text-cyan-300 block mb-0.5">Physical Activity</span>
                  {activeSystemInfo.lifestyleBreakdown.activity}
                </div>
                <div className="rounded-lg bg-[#040c22] border border-slate-800 px-3 py-2 text-slate-300">
                  <span className="font-semibold text-red-300 block mb-0.5">Stress</span>
                  {activeSystemInfo.lifestyleBreakdown.stress}
                </div>
              </div>
            </div>
          ) : (
            <div className="pt-2 border-t border-cyan-400/15 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <span className="text-slate-300">
                {activeFactor
                  ? `${activeFactor.label} Pathway active across ${activeFactor.systems.map((s) => SYSTEM_META[s].shortLabel).join(', ')}.`
                  : 'Select any glowing organ inside the blue human body or choose one of the 6 body systems above to inspect its lifestyle relationships.'}
              </span>
              <span className="text-[11px] text-slate-400 shrink-0">
                Educational lifestyle twin · Not a medical device
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
