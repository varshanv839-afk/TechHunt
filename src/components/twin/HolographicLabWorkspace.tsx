import React, { useMemo, useState } from 'react';
import {
  Activity,
  ArrowUpRight,
  Brain,
  HeartPulse,
  RefreshCw,
  RotateCcw,
  Sliders,
  Sparkles,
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
    label: 'Activity',
    systems: ['muscular', 'cardiovascular', 'respiratory'],
    summary: 'Activates skeletal muscles, deepens lung ventilation, and elevates cardiac output.',
  },
  {
    id: 'sleep',
    label: 'Sleep',
    systems: ['nervous', 'muscular', 'cardiovascular'],
    summary: 'Drives neural memory consolidation, tissue repair, and overnight autonomic reset.',
  },
  {
    id: 'nutrition',
    label: 'Nutrition',
    systems: ['digestive', 'muscular', 'cardiovascular'],
    summary: 'Fuels gastrointestinal processing, muscle synthesis, and vascular metabolic balance.',
  },
  {
    id: 'stress',
    label: 'Stress',
    systems: ['nervous', 'cardiovascular', 'digestive'],
    summary: 'Triggers sympathetic alertness, tightens vascular tone, and slows calm digestion.',
  },
  {
    id: 'hydration',
    label: 'Hydration',
    systems: ['cardiovascular', 'digestive', 'respiratory'],
    summary: 'Maintains plasma circulation, airway mucosal comfort, and smooth digestive motility.',
  },
];

const ORGAN_INDICATORS: {
  id: string;
  label: string;
  systemId: BodySystemId;
  sublabel: string;
}[] = [
  { id: 'brain', label: 'Cerebrum & Nerves', systemId: 'nervous', sublabel: 'Brain · Spinal Cord' },
  { id: 'heart', label: 'Heart & Vessels', systemId: 'cardiovascular', sublabel: 'Myocardium · Aorta' },
  { id: 'lungs', label: 'Lungs & Airways', systemId: 'respiratory', sublabel: 'Lobes · Diaphragm' },
  { id: 'digestive', label: 'Liver, Stomach & Gut', systemId: 'digestive', sublabel: 'Hepatic · GI Tract' },
  { id: 'muscles', label: 'Muscle Groups', systemId: 'muscular', sublabel: 'Core · Limbs' },
  { id: 'skeleton', label: 'Skull, Spine & Ribs', systemId: 'skeletal', sublabel: 'Axial · Pelvis' },
];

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

  // Non-destructive inline lab What-If overrides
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

  const handleFactorClick = (factor: LabFactorTrigger) => {
    if (activeFactorId === factor.id) {
      setActiveFactorId(null);
      onHighlightSystems?.([], '');
    } else {
      setActiveFactorId(factor.id);
      setSelectedOrgan(null);
      onSelectSystem(null);
      onHighlightSystems?.(factor.systems, `${factor.label} Connection`);
    }
  };

  const lifestyleMetrics = [
    {
      label: 'Sleep',
      value: `${effectiveEntry.sleepHours}h`,
      pct: Math.min(100, Math.round((effectiveEntry.sleepHours / 8.5) * 100)),
      color: '#A78BFA',
    },
    {
      label: 'Nutrition',
      value: `${effectiveEntry.nutritionQuality}/10`,
      pct: effectiveEntry.nutritionQuality * 10,
      color: '#2DD4BF',
    },
    {
      label: 'Activity',
      value: `${effectiveEntry.activityDurationMin}m`,
      pct: Math.min(100, Math.round((effectiveEntry.activityDurationMin / 60) * 100)),
      color: '#38BDF8',
    },
    {
      label: 'Calm (Inv. Stress)',
      value: `${11 - effectiveEntry.stressLevel}/10`,
      pct: Math.max(10, (11 - effectiveEntry.stressLevel) * 10),
      color: effectiveEntry.stressLevel >= 7 ? '#EF4444' : '#34D399',
    },
  ];

  // Build crisp SVG neural & respiratory & cardiac telemetry paths
  const neuralPath = useMemo(() => {
    const amp = 6 + (nervousInfo.estimatedAlignment / 100) * 10;
    const pts: string[] = [];
    for (let x = 0; x <= 180; x += 6) {
      const y =
        18 +
        Math.sin(x * 0.14) * amp * 0.6 +
        Math.cos(x * 0.31) * amp * 0.35;
      pts.push(`${x === 0 ? 'M' : 'L'}${x},${y.toFixed(1)}`);
    }
    return pts.join(' ');
  }, [nervousInfo.estimatedAlignment]);

  const respPath = useMemo(() => {
    const amp = 7 + (respInfo.estimatedAlignment / 100) * 8;
    const pts: string[] = [];
    for (let x = 0; x <= 180; x += 6) {
      const y = 18 + Math.sin(x * 0.09) * amp;
      pts.push(`${x === 0 ? 'M' : 'L'}${x},${y.toFixed(1)}`);
    }
    return pts.join(' ');
  }, [respInfo.estimatedAlignment]);

  const ecgPath =
    'M0,20 L22,20 L28,16 L34,20 L42,20 L46,24 L52,5 L58,28 L63,20 L74,20 L82,14 L90,20 L118,20 L124,16 L130,20 L138,20 L142,24 L148,5 L154,28 L159,20 L170,20 L176,15 L180,20';

  const wrapperClass = isExpanded
    ? 'fixed inset-0 z-50 bg-[#030816] p-4 md:p-6 overflow-y-auto'
    : 'relative rounded-2xl border border-cyan-400/25 bg-[#030816] p-4 md:p-5 overflow-hidden';

  return (
    <div className={wrapperClass}>
      {/* Subtle laboratory radial floor ambient backdrop */}
      <div
        className="pointer-events-none absolute inset-0 opacity-75"
        style={{
          backgroundImage:
            'radial-gradient(ellipse 52% 48% at 50% 48%, rgba(14, 165, 233, 0.16), rgba(3, 8, 22, 0))',
        }}
        aria-hidden="true"
      />

      <div className="relative space-y-4">
        {/* Laboratory Chamber Header Strip */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-cyan-400/15">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-[11px] font-mono-tabular uppercase tracking-wider text-cyan-300 font-semibold">
              BODYVERSE HOLOGRAPHIC LABORATORY
            </span>
            <span className="text-slate-600">·</span>
            <span className="text-xs text-slate-300">
              Interactive 3D Human Digital Twin · 6 Anatomical Systems
            </span>
            {labOverride && (
              <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-[10px] font-semibold text-amber-200">
                Live Lab Simulation Active
              </span>
            )}
          </div>
          <div className="flex items-center gap-3 text-xs">
            <span className="text-slate-400">
              Est. Alignment:{' '}
              <strong className="font-mono-tabular text-cyan-300">
                {effectiveModel.overallBalanceEstimate}%
              </strong>
            </span>
            {labOverride && (
              <button
                type="button"
                onClick={() => setLabOverride(null)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#091632] border border-cyan-400/30 text-[11px] font-semibold text-cyan-200 hover:bg-[#10234E] cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                Reset Lab Sim
              </button>
            )}
          </div>
        </div>

        {/* 3-Column Holographic Laboratory: Left Floating HUD | Center 3D Hologram | Right Floating HUD */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
          {/* LEFT FLOATING MEDICAL DASHBOARD PANELS */}
          <div className="xl:col-span-3 order-2 xl:order-1 flex flex-col gap-3">
            {/* Panel L1: Brain & Nervous System Visualization */}
            <div
              role="button"
              tabIndex={0}
              onClick={() => {
                setActiveFactorId(null);
                onSelectSystem(selectedSystem === 'nervous' ? null : 'nervous');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectSystem(selectedSystem === 'nervous' ? null : 'nervous');
                }
              }}
              className={`rounded-xl border p-3.5 text-left transition-colors cursor-pointer bg-[#061128]/92 ${
                selectedSystem === 'nervous' || combinedHighlighted.includes('nervous')
                  ? 'border-violet-400 shadow-[0_0_22px_rgba(167,139,250,0.22)]'
                  : 'border-cyan-400/25 hover:border-cyan-300/60'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-2">
                  <Brain className="w-4 h-4 text-violet-300" />
                  <span className="text-xs font-bold text-white">Brain &amp; Nervous</span>
                </div>
                <span className="font-mono-tabular text-xs font-bold text-violet-300">
                  {nervousInfo.estimatedAlignment}%
                </span>
              </div>
              <svg viewBox="0 0 180 36" className="w-full h-9 mb-2" aria-hidden="true">
                <path d={neuralPath} fill="none" stroke="#A78BFA" strokeWidth="1.8" />
                <line x1="0" y1="18" x2="180" y2="18" stroke="rgba(167,139,250,0.18)" strokeDasharray="3 3" />
              </svg>
              <div className="flex items-center justify-between text-[11px] text-slate-300">
                <span>Sleep: {effectiveEntry.sleepHours}h</span>
                <span>Focus: {effectiveEntry.mentalFocus}/10</span>
              </div>
            </div>

            {/* Panel L2: Respiratory System Visualization */}
            <div
              role="button"
              tabIndex={0}
              onClick={() => {
                setActiveFactorId(null);
                onSelectSystem(selectedSystem === 'respiratory' ? null : 'respiratory');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectSystem(selectedSystem === 'respiratory' ? null : 'respiratory');
                }
              }}
              className={`rounded-xl border p-3.5 text-left transition-colors cursor-pointer bg-[#061128]/92 ${
                selectedSystem === 'respiratory' || combinedHighlighted.includes('respiratory')
                  ? 'border-sky-400 shadow-[0_0_22px_rgba(56,189,248,0.22)]'
                  : 'border-cyan-400/25 hover:border-cyan-300/60'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-2">
                  <Wind className="w-4 h-4 text-sky-300" />
                  <span className="text-xs font-bold text-white">Respiratory System</span>
                </div>
                <span className="font-mono-tabular text-xs font-bold text-sky-300">
                  {respInfo.estimatedAlignment}%
                </span>
              </div>
              <svg viewBox="0 0 180 36" className="w-full h-9 mb-2" aria-hidden="true">
                <path d={respPath} fill="none" stroke="#38BDF8" strokeWidth="1.8" />
                <line x1="0" y1="18" x2="180" y2="18" stroke="rgba(56,189,248,0.18)" strokeDasharray="3 3" />
              </svg>
              <div className="flex items-center justify-between text-[11px] text-slate-300">
                <span>Visual pace: ~{effectiveModel.estimatedBreathVisualRpm} rpm</span>
                <span>Hydration: {effectiveEntry.waterLiters}L</span>
              </div>
            </div>

            {/* Panel L3: Cardiovascular Info & Organ Health Indicators */}
            <div className="rounded-xl border border-cyan-400/25 bg-[#061128]/92 p-3.5 space-y-2.5 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-white">Organ &amp; System Indicators</span>
                <span className="text-[10px] text-cyan-300">Click to focus</span>
              </div>
              <div className="space-y-2">
                {ORGAN_INDICATORS.map((item) => {
                  const sys = effectiveModel.systems[item.systemId];
                  const sysHex = `#${ANATOMICAL_SYSTEM_COLORS[item.systemId]
                    .toString(16)
                    .padStart(6, '0')}`;
                  const active =
                    selectedSystem === item.systemId ||
                    (selectedSystem === null && combinedHighlighted.includes(item.systemId));

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveFactorId(null);
                        onSelectSystem(selectedSystem === item.systemId ? null : item.systemId);
                      }}
                      className={`w-full rounded-lg border px-2.5 py-2 text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#0E2049] border-cyan-300'
                          : 'bg-[#081533] border-slate-800 hover:border-cyan-400/45'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-semibold text-white truncate">{item.label}</span>
                        <span className="font-mono-tabular font-bold text-cyan-300 shrink-0">
                          {sys.estimatedAlignment}%
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${sys.estimatedAlignment}%`,
                            backgroundColor: sysHex,
                          }}
                        />
                      </div>
                      <div className="mt-1 flex items-center justify-between text-[10px] text-slate-400">
                        <span>{item.sublabel}</span>
                        <span style={{ color: STATE_VISUALS[sys.state].hex }}>
                          {sys.stateLabel}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* CENTER: FULL-BODY HOLOGRAPHIC HUMAN DIGITAL TWIN */}
          <div className="xl:col-span-6 order-1 xl:order-2 flex flex-col justify-between gap-3">
            <div className="relative rounded-2xl border border-cyan-400/35 bg-[#030816] shadow-[0_0_60px_rgba(14,165,233,0.2)] overflow-hidden">
              {/* Animated SVG Laboratory Connection Beams linking left/right flanks */}
              <svg
                viewBox="0 0 600 80"
                className="pointer-events-none absolute top-1/2 -translate-y-1/2 inset-x-0 w-full h-16 opacity-35 z-0"
                aria-hidden="true"
              >
                <line
                  x1="0"
                  y1="40"
                  x2="130"
                  y2="40"
                  stroke="#38BDF8"
                  strokeWidth="1.2"
                  strokeDasharray="6 6"
                  className="animate-dash-flow"
                />
                <line
                  x1="470"
                  y1="40"
                  x2="600"
                  y2="40"
                  stroke="#38BDF8"
                  strokeWidth="1.2"
                  strokeDasharray="6 6"
                  className="animate-dash-flow"
                />
              </svg>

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
                    : 'h-[600px] sm:h-[650px] xl:h-[700px]'
                }
              />
            </div>
          </div>

          {/* RIGHT FLOATING MEDICAL DASHBOARD PANELS */}
          <div className="xl:col-span-3 order-3 flex flex-col gap-3">
            {/* Panel R1: Heart Activity & Cardiovascular Telemetry */}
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
              className={`rounded-xl border p-3.5 text-left transition-colors cursor-pointer bg-[#061128]/92 ${
                selectedSystem === 'cardiovascular' || combinedHighlighted.includes('cardiovascular')
                  ? 'border-red-400 shadow-[0_0_22px_rgba(239,68,68,0.22)]'
                  : 'border-cyan-400/25 hover:border-cyan-300/60'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-2">
                  <HeartPulse className="w-4 h-4 text-red-400" />
                  <span className="text-xs font-bold text-white">Heart &amp; Vascular Pulse</span>
                </div>
                <span className="font-mono-tabular text-xs font-bold text-red-300">
                  {cardioInfo.estimatedAlignment}%
                </span>
              </div>
              <svg viewBox="0 0 180 36" className="w-full h-9 mb-2" aria-hidden="true">
                <path
                  d={ecgPath}
                  fill="none"
                  stroke="#EF4444"
                  strokeWidth="1.8"
                  strokeDasharray="6 2"
                  className="animate-dash-flow"
                />
                <line x1="0" y1="20" x2="180" y2="20" stroke="rgba(239,68,68,0.18)" strokeDasharray="3 3" />
              </svg>
              <div className="flex items-center justify-between text-[11px] text-slate-300">
                <span>Est. cadence: ~{effectiveModel.estimatedPulseVisualBpm} bpm</span>
                <span>Stress: {effectiveEntry.stressLevel}/10</span>
              </div>
            </div>

            {/* Panel R2: Lifestyle Connection Highlighter + Live Impact Bars + Inline Lab Sim */}
            <div className="rounded-xl border border-cyan-400/25 bg-[#061128]/92 p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5 text-cyan-300" />
                  Lifestyle-to-Organ Links
                </span>
                <span className="text-[10px] text-slate-400">Select factor</span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {LAB_FACTORS.map((f) => {
                  const active = activeFactorId === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => handleFactorClick(f)}
                      className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'bg-cyan-500 text-[#030816]'
                          : 'bg-[#0B1A3B] text-slate-200 border border-slate-700/80 hover:border-cyan-400/50'
                      }`}
                    >
                      {f.label}
                    </button>
                  );
                })}
              </div>

              {activeFactor && (
                <p className="text-[11px] text-cyan-200 bg-[#081533] border border-cyan-400/25 rounded-lg p-2 leading-relaxed">
                  {activeFactor.summary}
                </p>
              )}

              {/* Lifestyle Impact Graph */}
              <div className="space-y-2 pt-1">
                {lifestyleMetrics.map((m) => (
                  <div key={m.label} className="space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-300">{m.label}</span>
                      <span className="font-mono-tabular font-semibold text-white">{m.value}</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{ width: `${m.pct}%`, backgroundColor: m.color }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              {/* Compact What-If Quick Sliders right beside the 3D Hologram */}
              <div className="pt-2 border-t border-slate-800 space-y-2">
                <div className="flex items-center justify-between text-[11px] font-semibold text-cyan-300">
                  <span className="flex items-center gap-1">
                    <Sliders className="w-3 h-3" />
                    Quick Lab What-If
                  </span>
                  <span className="text-[10px] text-slate-400">Simulated</span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-[10px] text-slate-300">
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
                      className="w-full accent-violet-400 cursor-pointer"
                    />
                  </label>
                  <label className="space-y-0.5">
                    <span>Activity ({effectiveEntry.activityDurationMin}m)</span>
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
                      className="w-full accent-teal-400 cursor-pointer"
                    />
                  </label>
                </div>
              </div>
            </div>

            {/* Panel R3: AI-Generated Body Insights */}
            <div className="rounded-xl border border-violet-400/30 bg-[#061128]/92 p-3.5 space-y-2.5 flex-1 flex flex-col justify-between">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-violet-300" />
                    BODYVERSE AI Insights
                  </span>
                  {onRunAi && (
                    <button
                      type="button"
                      disabled={aiLoading}
                      onClick={onRunAi}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded bg-violet-500/20 border border-violet-400/40 text-[10px] font-semibold text-violet-200 hover:bg-violet-500/30 disabled:opacity-50 cursor-pointer"
                    >
                      <RefreshCw className={`w-2.5 h-2.5 ${aiLoading ? 'animate-spin' : ''}`} />
                      {aiLoading ? 'Analyzing...' : 'Refresh AI'}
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
                        : `Current ${effectiveEntry.sleepHours}h sleep and ${effectiveEntry.stressLevel}/10 stress pattern highlights ${Object.values(effectiveModel.systems).filter((s) => s.state === 'strained').length} strained and ${Object.values(effectiveModel.systems).filter((s) => s.state === 'supported').length} supported systems.`}
                </p>
              </div>
              <div className="text-[10px] text-slate-400 pt-1.5 border-t border-slate-800">
                Educational physiological estimates · Not medical measurements
              </div>
            </div>
          </div>
        </div>

        {/* Selected Organ & 4-Factor Lifestyle Connection Bar below Laboratory */}
        <div className="rounded-xl border border-cyan-400/25 bg-[#07122B] p-4 space-y-3">
          {activeSystemInfo ? (
            <>
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-display font-bold text-white">
                      {selectedOrgan
                        ? `${selectedOrgan.name} · ${activeSystemInfo.shortLabel}`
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
                    <strong className="text-cyan-300">What it does: </strong>
                    {selectedOrgan ? `${selectedOrgan.shortDesc} ` : ''}
                    {activeSystemInfo.anatomicalRole}
                  </p>
                  <div className="text-[11px] text-cyan-200">
                    <span className="text-slate-400">Influencing lifestyle factors: </span>
                    {activeSystemInfo.relevantFactors.join(' · ')}
                  </div>
                </div>
                {onExploreSystem && (
                  <button
                    type="button"
                    onClick={() => onExploreSystem(activeSystemInfo.systemId)}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors shrink-0 cursor-pointer whitespace-nowrap"
                  >
                    Inspect Full System
                    <ArrowUpRight className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-2 text-[11px] pt-2 border-t border-slate-800/90">
                <div className="rounded-lg bg-[#050D21] border border-slate-800 px-3 py-2 text-slate-300">
                  <span className="font-semibold text-teal-300 block mb-0.5">Nutrition</span>
                  {activeSystemInfo.lifestyleBreakdown.nutrition}
                </div>
                <div className="rounded-lg bg-[#050D21] border border-slate-800 px-3 py-2 text-slate-300">
                  <span className="font-semibold text-violet-300 block mb-0.5">Sleep</span>
                  {activeSystemInfo.lifestyleBreakdown.sleep}
                </div>
                <div className="rounded-lg bg-[#050D21] border border-slate-800 px-3 py-2 text-slate-300">
                  <span className="font-semibold text-amber-300 block mb-0.5">Physical Activity</span>
                  {activeSystemInfo.lifestyleBreakdown.activity}
                </div>
                <div className="rounded-lg bg-[#050D21] border border-slate-800 px-3 py-2 text-slate-300">
                  <span className="font-semibold text-red-300 block mb-0.5">Stress</span>
                  {activeSystemInfo.lifestyleBreakdown.stress}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px]">
                <div className="rounded-lg bg-[#050D21] border border-cyan-400/20 px-3 py-2 text-slate-300">
                  <span className="font-semibold text-cyan-300">Possible Short-Term Effects: </span>
                  {activeSystemInfo.shortTermEffect}
                </div>
                <div className="rounded-lg bg-[#050D21] border border-cyan-400/20 px-3 py-2 text-slate-300">
                  <span className="font-semibold text-emerald-300">Possible Long-Term Effects: </span>
                  {activeSystemInfo.longTermEffect}
                </div>
              </div>
            </>
          ) : (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="text-xs font-semibold text-white">
                  {activeFactor
                    ? `${activeFactor.label} Pathway Active (${activeFactor.systems.map((s) => SYSTEM_META[s].shortLabel).join(', ')})`
                    : 'Whole-Body Medical Hologram Ready'}
                </div>
                <p className="text-xs text-slate-300">
                  Rotate 360°, zoom in, click any organ directly on the hologram, or use the floating Brain, Respiratory, Cardiovascular, and Lifestyle panels on either side.
                </p>
              </div>
              <div className="text-[11px] text-slate-400 shrink-0">
                Illustrative digital twin · Not a diagnostic scan
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
