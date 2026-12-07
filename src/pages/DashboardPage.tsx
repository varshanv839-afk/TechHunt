import React, { useCallback, useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  Brain,
  CheckCircle2,
  FileText,
  MessageSquare,
  Play,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Sliders,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { HumanDigitalTwin3D } from '../components/HumanDigitalTwin3D';
import type { OrganMetadata } from '../components/twin/anatomyBuilder';
import { AnatomicalMiniIcon } from '../components/dashboard/AnatomicalMiniIcon';
import { BodyConnectionMap } from '../components/dashboard/BodyConnectionMap';
import { BodyTimeMachine } from '../components/dashboard/BodyTimeMachine';
import { LifestyleSignalOrbit } from '../components/dashboard/LifestyleSignalOrbit';
import { LifestyleTimeline } from '../components/dashboard/LifestyleTimeline';
import { WhatIfBodySimulator } from '../components/dashboard/WhatIfBodySimulator';
import { STATE_VISUALS, SYSTEM_META } from '../engine/physiologyEngine';
import type {
  BodyAnalysisResponse,
  BodySystemId,
  DailyInsightResponse,
  LifestyleEntry,
  NavSection,
  TwinModelOutput,
} from '../types/bodyverse';

interface DashboardPageProps {
  userName: string;
  currentEntry: LifestyleEntry;
  entries: LifestyleEntry[];
  twinModel: TwinModelOutput;
  dailyInsight: DailyInsightResponse | null;
  insightLoading: boolean;
  insightError: string | null;
  onRefreshInsight: () => void;
  analysis: BodyAnalysisResponse | null;
  analysisLoading: boolean;
  analysisError: string | null;
  onRunAnalysis: () => void;
  demoModeActive: boolean;
  demoTriggerCount: number;
  onStartDemoMode: () => void;
  onResetDemoMode: () => void;
  onNavigate: (section: NavSection) => void;
  onExploreSystem: (systemId: BodySystemId) => void;
}

const LEFT_WING_SYSTEMS: BodySystemId[] = ['nervous', 'cardiovascular', 'respiratory'];
const RIGHT_WING_SYSTEMS: BodySystemId[] = ['muscular', 'skeletal', 'digestive'];

const SYSTEM_GLOW_STYLES: Record<
  BodySystemId,
  { accentHex: string; ringClass: string; badgeText: string }
> = {
  cardiovascular: {
    accentHex: '#EF4444',
    ringClass: 'border-red-400/45 shadow-[0_0_24px_rgba(239,68,68,0.18)]',
    badgeText: 'text-red-300',
  },
  respiratory: {
    accentHex: '#38BDF8',
    ringClass: 'border-sky-400/45 shadow-[0_0_24px_rgba(56,189,248,0.18)]',
    badgeText: 'text-sky-300',
  },
  muscular: {
    accentHex: '#F59E0B',
    ringClass: 'border-amber-400/45 shadow-[0_0_24px_rgba(245,158,11,0.18)]',
    badgeText: 'text-amber-300',
  },
  skeletal: {
    accentHex: '#94A3B8',
    ringClass: 'border-slate-300/40 shadow-[0_0_24px_rgba(148,163,184,0.14)]',
    badgeText: 'text-slate-200',
  },
  digestive: {
    accentHex: '#2DD4BF',
    ringClass: 'border-teal-400/45 shadow-[0_0_24px_rgba(45,212,191,0.18)]',
    badgeText: 'text-teal-300',
  },
  nervous: {
    accentHex: '#A78BFA',
    ringClass: 'border-violet-400/45 shadow-[0_0_24px_rgba(139,92,246,0.2)]',
    badgeText: 'text-violet-300',
  },
};

export const DashboardPage: React.FC<DashboardPageProps> = ({
  userName,
  currentEntry,
  entries,
  twinModel,
  dailyInsight,
  insightLoading,
  insightError,
  onRefreshInsight,
  analysis,
  analysisLoading,
  analysisError,
  onRunAnalysis,
  demoModeActive,
  demoTriggerCount,
  onStartDemoMode,
  onResetDemoMode,
  onNavigate,
  onExploreSystem,
}) => {
  const [heroSelectedSystem, setHeroSelectedSystem] = useState<BodySystemId | null>(null);
  const [heroSelectedOrgan, setHeroSelectedOrgan] = useState<OrganMetadata | null>(null);
  const [orbitHighlighted, setOrbitHighlighted] = useState<BodySystemId[]>([]);
  const [orbitLabel, setOrbitLabel] = useState<string | null>(null);
  const [simulatedEntry, setSimulatedEntry] = useState<LifestyleEntry>(currentEntry);

  const formattedDate = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  const isDemoData = currentEntry.dataSource === 'sample_demo';
  const hasAnyUserData = entries.some((e) => e.dataSource === 'user_entered');

  const weeklyChartData = useMemo(
    () =>
      [...entries]
        .slice(0, 7)
        .reverse()
        .map((e) => ({
          day: e.date.slice(5),
          sleepHours: e.sleepHours,
          stressLevel: e.stressLevel,
          activityMin: e.activityDurationMin,
          nutritionQuality: e.nutritionQuality,
        })),
    [entries]
  );

  const activeHeroSystem = heroSelectedSystem ? twinModel.systems[heroSelectedSystem] : null;
  const activeHeroHighlighted = heroSelectedSystem
    ? twinModel.systems[heroSelectedSystem].interconnectedSystems
    : orbitHighlighted;

  const positiveObservations = useMemo(
    () => (analysis?.observations ?? []).filter((o) => o.patternType === 'positive'),
    [analysis]
  );
  const attentionObservations = useMemo(
    () => (analysis?.observations ?? []).filter((o) => o.patternType === 'negative'),
    [analysis]
  );

  const handleSelectWingSystem = useCallback((sysId: BodySystemId | null) => {
    setOrbitHighlighted([]);
    setOrbitLabel(null);
    if (sysId === null) setHeroSelectedOrgan(null);
    setHeroSelectedSystem((prev) => (prev === sysId ? null : sysId));
  }, []);

  const handleOrbitHighlight = useCallback((systems: BodySystemId[], label: string) => {
    setHeroSelectedSystem(null);
    setHeroSelectedOrgan(null);
    setOrbitHighlighted(systems);
    setOrbitLabel(label);
  }, []);

  const handleActivateDemo = () => {
    setHeroSelectedSystem('cardiovascular');
    setHeroSelectedOrgan(null);
    setOrbitHighlighted([]);
    setOrbitLabel(null);
    onStartDemoMode();
  };

  const handleResetDemo = () => {
    setHeroSelectedSystem(null);
    setOrbitHighlighted([]);
    setOrbitLabel(null);
    onResetDemoMode();
  };

  const scrollToSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const strainedCount = Object.values(twinModel.systems).filter((s) => s.state === 'strained').length;
  const supportedCount = Object.values(twinModel.systems).filter((s) => s.state === 'supported').length;

  const renderSystemIndicatorCard = (sysId: BodySystemId, side: 'left' | 'right') => {
    const sys = twinModel.systems[sysId];
    const vis = STATE_VISUALS[sys.state];
    const glow = SYSTEM_GLOW_STYLES[sysId];
    const isSelected =
      heroSelectedSystem === sysId ||
      (heroSelectedSystem === null && orbitHighlighted.includes(sysId));

    return (
      <div key={sysId} className="relative flex items-center gap-2">
        {side === 'right' && (
          <svg
            viewBox="0 0 42 20"
            className="hidden xl:block w-10 h-5 shrink-0 pointer-events-none"
            aria-hidden="true"
          >
            <line
              x1="0"
              y1="10"
              x2="42"
              y2="10"
              stroke={isSelected ? glow.accentHex : 'rgba(56,189,248,0.28)'}
              strokeWidth={isSelected ? 2 : 1.2}
              strokeDasharray="5 5"
              className={isSelected ? 'animate-dash-flow' : ''}
            />
            <circle cx="4" cy="10" r="2.5" fill={glow.accentHex} />
          </svg>
        )}

        <button
          type="button"
          onClick={() => handleSelectWingSystem(sysId)}
          className={`w-full rounded-xl border p-3.5 text-left transition-all duration-200 cursor-pointer backdrop-blur-md ${
            isSelected
              ? `bg-[#0F2147]/95 ${glow.ringClass}`
              : 'bg-[#081229]/80 border-slate-700/80 hover:border-cyan-400/50 hover:bg-[#0B1836]'
          }`}
        >
          <div className="flex items-center gap-3">
            <AnatomicalMiniIcon systemId={sysId} className="w-10 h-10 shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-sm font-bold text-white truncate">
                  {sys.shortLabel}
                </span>
                <span className="font-mono-tabular text-xs font-bold text-cyan-300 shrink-0">
                  {sys.estimatedAlignment}%
                </span>
              </div>
              <div className="text-[11px] font-semibold mt-0.5" style={{ color: vis.hex }}>
                {sys.stateLabel}
              </div>
              <div className="text-[11px] text-slate-400 truncate mt-0.5">
                {sys.relevantFactors[0]}
              </div>
            </div>
          </div>
        </button>

        {side === 'left' && (
          <svg
            viewBox="0 0 42 20"
            className="hidden xl:block w-10 h-5 shrink-0 pointer-events-none"
            aria-hidden="true"
          >
            <line
              x1="0"
              y1="10"
              x2="42"
              y2="10"
              stroke={isSelected ? glow.accentHex : 'rgba(56,189,248,0.28)'}
              strokeWidth={isSelected ? 2 : 1.2}
              strokeDasharray="5 5"
              className={isSelected ? 'animate-dash-flow' : ''}
            />
            <circle cx="38" cy="10" r="2.5" fill={glow.accentHex} />
          </svg>
        )}
      </div>
    );
  };

  return (
    <div
      className="min-h-full w-full px-5 py-6 md:px-8 md:py-7 space-y-7"
      style={{
        backgroundImage:
          'radial-gradient(ellipse 75% 42% at 50% 10%, rgba(37, 99, 235, 0.18), rgba(5, 10, 23, 0))',
      }}
    >
      <div className="max-w-[1360px] mx-auto space-y-7">
        {/* Command Center Header */}
        <header className="rounded-2xl border border-cyan-400/20 bg-[#081229]/85 backdrop-blur-md p-5 md:p-6 flex flex-col xl:flex-row xl:items-center justify-between gap-5">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-cyan-300 font-medium">
              <span>{formattedDate}</span>
              <span className="text-slate-500">·</span>
              <span>Human Digital Twin Command Center</span>
              <span className="text-slate-500">·</span>
              <span className={demoModeActive || isDemoData ? 'text-amber-300' : 'text-emerald-300'}>
                {demoModeActive
                  ? 'Judge Demo Profile Active'
                  : isDemoData
                    ? 'Demo Baseline Data'
                    : 'Saved User Data'}
              </span>
            </div>
            <h1 className="font-display text-2xl md:text-3xl font-bold text-white tracking-tight">
              Welcome back, {userName}
            </h1>
            <p className="text-xs md:text-sm text-slate-300 max-w-2xl leading-relaxed">
              Not another fitness tracker — BODYVERSE explains the human body through your lifestyle. Today’s habits show{' '}
              <span className="font-mono-tabular font-semibold text-emerald-300">
                {supportedCount} positive
              </span>{' '}
              and{' '}
              <span className="font-mono-tabular font-semibold text-red-300">
                {strainedCount} attention-needed
              </span>{' '}
              estimated patterns.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div className="rounded-xl border border-slate-700/80 bg-[#0B1633] px-3.5 py-2">
              <div className="text-[11px] text-slate-400">Est. Twin Alignment</div>
              <div className="font-mono-tabular text-lg font-bold text-cyan-300">
                {twinModel.overallBalanceEstimate}%
              </div>
            </div>
            <div className="rounded-xl border border-slate-700/80 bg-[#0B1633] px-3.5 py-2">
              <div className="text-[11px] text-slate-400">Activity Readiness</div>
              <div className="font-mono-tabular text-lg font-bold text-amber-300">
                {twinModel.activityScoreEstimate}%
              </div>
            </div>

            {!demoModeActive ? (
              <button
                type="button"
                onClick={handleActivateDemo}
                className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-amber-500/20 border border-amber-400/50 text-amber-200 hover:bg-amber-500/30 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5" />
                DEMO MODE
              </button>
            ) : (
              <button
                type="button"
                onClick={handleResetDemo}
                className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-red-500/20 border border-red-400/50 text-red-200 hover:bg-red-500/30 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                RESET DEMO
              </button>
            )}

            <button
              type="button"
              onClick={() => onNavigate('twin')}
              className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 text-white text-xs font-semibold hover:from-blue-500 hover:to-cyan-400 transition-all cursor-pointer whitespace-nowrap shadow-[0_0_24px_rgba(6,182,212,0.28)]"
            >
              Open Complete 3D Twin
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Judge Demonstration Mode Walkthrough Strip */}
        {demoModeActive && (
          <div className="rounded-2xl border border-amber-400/40 bg-amber-950/25 backdrop-blur-md px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs font-bold text-amber-300">
                Judge Demonstration Mode Active · Sample Profile: Alex Rivera (45m Exercise, 5.5h Sleep, Stress 8/10, 2.1L Water)
              </div>
              <p className="text-xs text-slate-200">
                Your saved data is untouched. Walk through each live feature below in 2–3 minutes or click RESET DEMO anytime.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {[
                { label: '1. 3D Body', target: 'living-3d-body' },
                { label: '2. What-If Simulator', target: 'what-if-simulator' },
                { label: '3. Connection Network', target: 'body-connection-network' },
                { label: '4. AI Intelligence', target: 'ai-body-intelligence' },
                { label: '5. Time Machine', target: 'body-time-machine' },
                { label: '6. Live Replay', target: 'live-body-replay' },
              ].map((step) => (
                <button
                  key={step.target}
                  type="button"
                  onClick={() => scrollToSection(step.target)}
                  className="px-2.5 py-1.5 rounded-lg bg-[#0A1633] border border-amber-400/35 text-[11px] font-semibold text-amber-200 hover:border-amber-300 cursor-pointer whitespace-nowrap"
                >
                  {step.label}
                </button>
              ))}
              <button
                type="button"
                onClick={handleResetDemo}
                className="px-3 py-1.5 rounded-lg bg-red-500/20 border border-red-400/45 text-[11px] font-bold text-red-200 hover:bg-red-500/30 cursor-pointer whitespace-nowrap"
              >
                RESET DEMO
              </button>
            </div>
          </div>
        )}

        {/* 1. LIVING 3D HUMAN BODY CENTERPIECE */}
        <section
          id="living-3d-body"
          className="rounded-2xl border border-cyan-400/20 bg-[#071024]/85 backdrop-blur-md p-5 md:p-6 space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <div className="text-xs font-medium text-cyan-300">
                Living 3D Human Body
              </div>
              <h2 className="font-display text-lg md:text-xl font-bold text-white">
                3D Anatomical Twin &amp; Six Interconnected Systems
              </h2>
            </div>
            <div className="text-xs text-slate-400">
              Rotate, zoom, or click any system indicator to inspect internal connections
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-center">
            {/* Left Wing: 3 Systems */}
            <div className="xl:col-span-3 space-y-3 order-2 xl:order-1">
              {LEFT_WING_SYSTEMS.map((sysId) => renderSystemIndicatorCard(sysId, 'left'))}
            </div>

            {/* Centerpiece: Large Prominent 3D Human Anatomical Model */}
            <div className="xl:col-span-6 order-1 xl:order-2 space-y-3">
              <div className="relative rounded-2xl p-1.5 border border-cyan-400/35 bg-[#040916] shadow-[0_0_52px_rgba(37,99,235,0.26)] overflow-hidden">
                <HumanDigitalTwin3D
                  model={twinModel}
                  selectedSystem={heroSelectedSystem}
                  highlightedSystems={activeHeroHighlighted}
                  activeConnectionLabel={
                    activeHeroSystem ? activeHeroSystem.name : orbitLabel
                  }
                  onSelectSystem={handleSelectWingSystem}
                  onSelectOrgan={setHeroSelectedOrgan}
                  heightClass="h-[580px] sm:h-[620px] xl:h-[660px]"
                />
              </div>

              {/* Selected System & Lifestyle Connection Readout Bar below 3D Twin */}
              <div className="rounded-xl border border-slate-700/80 bg-[#0A1633]/95 p-4 space-y-3">
                {activeHeroSystem ? (
                  <>
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-display font-bold text-white">
                            {heroSelectedOrgan ? `${heroSelectedOrgan.name} · ${activeHeroSystem.shortLabel}` : activeHeroSystem.name}
                          </span>
                          <span className="text-slate-500">·</span>
                          <span
                            className="font-semibold"
                            style={{ color: STATE_VISUALS[activeHeroSystem.state].hex }}
                          >
                            {activeHeroSystem.stateLabel} ({activeHeroSystem.estimatedAlignment}%)
                          </span>
                        </div>
                        <p className="text-xs text-slate-300 leading-relaxed">
                          <strong className="text-cyan-300">What it does: </strong>
                          {activeHeroSystem.anatomicalRole}
                        </p>
                        <div className="text-[11px] text-cyan-200">
                          <span className="text-slate-400">Influencing habits: </span>
                          {activeHeroSystem.relevantFactors.join(' · ')}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onExploreSystem(activeHeroSystem.systemId)}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors shrink-0 cursor-pointer whitespace-nowrap"
                      >
                        Open in Full Twin
                        <ArrowUpRight className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px] pt-2 border-t border-slate-800/90">
                      <div className="rounded-lg bg-[#081129] border border-slate-800 px-3 py-2 text-slate-300">
                        <span className="font-semibold text-teal-300">Nutrition: </span>
                        {activeHeroSystem.lifestyleBreakdown.nutrition}
                      </div>
                      <div className="rounded-lg bg-[#081129] border border-slate-800 px-3 py-2 text-slate-300">
                        <span className="font-semibold text-violet-300">Sleep: </span>
                        {activeHeroSystem.lifestyleBreakdown.sleep}
                      </div>
                      <div className="rounded-lg bg-[#081129] border border-slate-800 px-3 py-2 text-slate-300">
                        <span className="font-semibold text-amber-300">Physical Activity: </span>
                        {activeHeroSystem.lifestyleBreakdown.activity}
                      </div>
                      <div className="rounded-lg bg-[#081129] border border-slate-800 px-3 py-2 text-slate-300">
                        <span className="font-semibold text-red-300">Stress: </span>
                        {activeHeroSystem.lifestyleBreakdown.stress}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px]">
                      <div className="rounded-lg bg-[#071024] border border-cyan-400/20 px-3 py-2 text-slate-300">
                        <span className="font-semibold text-cyan-300">Short-Term Possibility: </span>
                        {activeHeroSystem.shortTermEffect}
                      </div>
                      <div className="rounded-lg bg-[#071024] border border-cyan-400/20 px-3 py-2 text-slate-300">
                        <span className="font-semibold text-emerald-300">Long-Term Possibility: </span>
                        {activeHeroSystem.longTermEffect}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-400">
                      <span>
                        Connected systems:{' '}
                        {activeHeroSystem.interconnectedSystems
                          .map((id) => SYSTEM_META[id].shortLabel)
                          .join(' · ')}
                      </span>
                      <span>
                        Illustrative anatomy &amp; educational lifestyle estimate — not a diagnostic model
                      </span>
                    </div>
                  </>
                ) : (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="text-xs font-semibold text-white">
                        {orbitLabel
                          ? `Synced Highlight: ${orbitLabel} (${activeHeroHighlighted.map((id) => SYSTEM_META[id].shortLabel).join(', ')})`
                          : 'Whole-Body Holographic Digital Twin Active'}
                      </div>
                      <p className="text-xs text-slate-300">
                        Rotate 360°, zoom in, or click any internal organ or system card to inspect nutrition, sleep, activity, and stress connections.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate('twin')}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-cyan-400/30 text-cyan-200 text-xs font-semibold transition-colors shrink-0 cursor-pointer whitespace-nowrap"
                    >
                      Full Digital Twin Page
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Right Wing: 3 Systems */}
            <div className="xl:col-span-3 space-y-3 order-3">
              {RIGHT_WING_SYSTEMS.map((sysId) => renderSystemIndicatorCard(sysId, 'right'))}
            </div>
          </div>
        </section>

        {/* 2. WHAT-IF BODY SIMULATOR */}
        <WhatIfBodySimulator
          currentEntry={currentEntry}
          currentModel={twinModel}
          demoTriggerCount={demoTriggerCount}
          onHighlightSystems={handleOrbitHighlight}
          onExploreSystem={onExploreSystem}
          onModifiedEntryChange={setSimulatedEntry}
        />

        {/* 3. LIFESTYLE SIGNAL ORBIT */}
        <LifestyleSignalOrbit
          currentEntry={currentEntry}
          twinModel={twinModel}
          onHighlightSystems={handleOrbitHighlight}
          onExploreSystem={onExploreSystem}
        />

        {/* 4. BODY CONNECTION NETWORK */}
        <BodyConnectionMap
          currentEntry={currentEntry}
          onHighlightSystems={handleOrbitHighlight}
          onExploreSystem={onExploreSystem}
          onOpenFullConnections={() => onNavigate('connections')}
        />

        {/* 5. AI BODY INTELLIGENCE PANEL */}
        <section
          id="ai-body-intelligence"
          className="rounded-2xl border border-violet-400/25 bg-[#081229]/85 backdrop-blur-md p-6 space-y-5"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800 pb-5">
            <div className="space-y-1.5">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-violet-500/15 border border-violet-400/40 flex items-center justify-center text-violet-300">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="font-display text-xl font-bold text-white tracking-tight">
                    BODYVERSE INTELLIGENCE
                  </h2>
                  <div className="flex items-center gap-2 text-xs text-slate-300 mt-0.5">
                    <svg
                      viewBox="0 0 16 16"
                      className={`w-3.5 h-3.5 shrink-0 ${
                        analysisLoading || insightLoading ? 'animate-spin text-cyan-300' : 'animate-orbit-slow text-violet-300'
                      }`}
                      fill="none"
                      aria-hidden="true"
                    >
                      <circle cx="8" cy="8" r="6" stroke="currentColor" strokeWidth="1.5" strokeDasharray="10 6" />
                      <circle cx="8" cy="8" r="2" fill="currentColor" />
                    </svg>
                    <span>
                      {analysisLoading || insightLoading
                        ? 'Gemini AI analyzing saved lifestyle patterns...'
                        : analysis
                          ? `Gemini Body Analysis active for ${currentEntry.date}`
                          : 'Gemini physiological insight engine ready'}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={insightLoading}
                onClick={onRefreshInsight}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0C1B3D] border border-cyan-400/35 text-xs font-semibold text-cyan-200 hover:bg-[#122654] disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${insightLoading ? 'animate-spin' : ''}`} />
                {insightLoading ? 'Refreshing...' : 'Daily Insight'}
              </button>

              <button
                type="button"
                disabled={analysisLoading}
                onClick={onRunAnalysis}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 text-white text-xs font-semibold disabled:opacity-55 cursor-pointer whitespace-nowrap shadow-[0_0_24px_rgba(139,92,246,0.28)]"
              >
                <Sparkles className={`w-4 h-4 ${analysisLoading ? 'animate-spin' : ''}`} />
                {analysisLoading ? 'Analyzing Body Systems...' : 'Generate Body Analysis'}
              </button>
            </div>
          </div>

          {(analysisError || insightError) && (
            <div className="rounded-xl border border-red-400/40 bg-red-950/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-red-200">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold">Unable to complete Gemini request</div>
                  <p className="text-red-300 mt-0.5">{analysisError ?? insightError}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={analysisError ? onRunAnalysis : onRefreshInsight}
                className="px-3.5 py-2 rounded-lg bg-red-500/20 border border-red-400/40 text-xs font-semibold text-white hover:bg-red-500/30 shrink-0 cursor-pointer"
              >
                Retry Gemini Analysis
              </button>
            </div>
          )}

          {analysisLoading && !analysis ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 py-2">
              <div className="h-32 rounded-xl bg-slate-800/70 animate-pulse" />
              <div className="h-32 rounded-xl bg-slate-800/70 animate-pulse" />
              <div className="h-32 rounded-xl bg-slate-800/70 animate-pulse" />
            </div>
          ) : analysis ? (
            <div className="space-y-5">
              {/* Summary + Highlighted Connections */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-8 rounded-xl border border-slate-700/80 bg-[#0A1633] p-5 space-y-2.5">
                  <div className="text-xs font-semibold text-cyan-300">
                    Personalized Physiological Analysis
                  </div>
                  <h3 className="font-display text-lg font-bold text-white">
                    {analysis.headline}
                  </h3>
                  <p className="text-xs text-slate-200 leading-relaxed">
                    {analysis.summary}
                  </p>
                </div>

                <div className="lg:col-span-4 rounded-xl border border-slate-700/80 bg-[#0A1633] p-5 space-y-3">
                  <div className="text-xs font-semibold text-violet-300">
                    Relevant Body Systems
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {(analysis.highlightedSystems ?? []).map((sysId) => (
                      <button
                        key={sysId}
                        type="button"
                        onClick={() => onExploreSystem(sysId)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#0F2147] border border-cyan-400/35 text-xs font-semibold text-white hover:border-cyan-300 cursor-pointer"
                      >
                        {SYSTEM_META[sysId]?.shortLabel ?? sysId}
                        <ArrowUpRight className="w-3.5 h-3.5 text-cyan-300" />
                      </button>
                    ))}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Click any linked system to inspect it in the 3D Human Digital Twin.
                  </div>
                </div>
              </div>

              {/* Positive Patterns, Negative Patterns, Recommendations */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="rounded-xl border border-emerald-400/25 bg-emerald-950/20 p-4 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-emerald-300">
                    <CheckCircle2 className="w-4 h-4" />
                    Positive Patterns &amp; Responses
                  </div>
                  <ul className="space-y-2 text-xs text-slate-200">
                    {positiveObservations.length > 0 ? (
                      positiveObservations.map((obs, idx) => (
                        <li key={idx} className="leading-relaxed">
                          <span className="font-semibold text-white">
                            {SYSTEM_META[obs.relatedSystem]?.shortLabel ?? obs.relatedSystem}:
                          </span>{' '}
                          {obs.lifestyleObservation} — <span className="text-emerald-200">{obs.possibleRelationship}</span>
                        </li>
                      ))
                    ) : (
                      <li className="text-slate-400">
                        Consistency in hydration and movement creates your baseline support.
                      </li>
                    )}
                  </ul>
                </div>

                <div className="rounded-xl border border-red-400/25 bg-red-950/20 p-4 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-red-300">
                    <AlertCircle className="w-4 h-4" />
                    Negative / Attention Patterns
                  </div>
                  <ul className="space-y-2 text-xs text-slate-200">
                    {attentionObservations.length > 0 ? (
                      attentionObservations.map((obs, idx) => (
                        <li key={idx} className="leading-relaxed">
                          <span className="font-semibold text-white">
                            {SYSTEM_META[obs.relatedSystem]?.shortLabel ?? obs.relatedSystem}:
                          </span>{' '}
                          {obs.lifestyleObservation} — <span className="text-red-200">{obs.possibleRelationship}</span>
                        </li>
                      ))
                    ) : (
                      <li className="text-slate-400">
                        No acute straining patterns flagged in this saved entry.
                      </li>
                    )}
                  </ul>
                </div>

                <div className="rounded-xl border border-amber-400/25 bg-amber-950/20 p-4 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
                    <Brain className="w-4 h-4" />
                    Personalized Recommendations
                  </div>
                  <ul className="space-y-2 text-xs text-slate-200">
                    {(analysis.observations ?? []).slice(0, 4).map((obs, idx) => (
                      <li key={idx} className="leading-relaxed">
                        <span className="font-mono-tabular text-amber-300 mr-1.5">0{idx + 1}.</span>
                        {obs.improvementSuggestion}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Explicit Explanation of Uncertainty */}
              <div className="rounded-xl border border-slate-700/80 bg-[#0A1633] p-4 flex items-start gap-3 text-xs text-slate-300">
                <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-white">Explanation of Uncertainty: </span>
                  {analysis.epistemicDisclaimer} Because BODYVERSE analyzes self-reported lifestyle patterns without clinical biomarkers or biometric sensors, physiological links are expressed as possibilities rather than measurements or diagnoses.
                </div>
              </div>
            </div>
          ) : dailyInsight ? (
            <div className="rounded-xl border border-slate-700/80 bg-[#0A1633] p-5 space-y-3">
              <div className="text-xs font-semibold text-cyan-300">Gemini Daily Insight</div>
              <h3 className="font-display text-lg font-bold text-white">{dailyInsight.headline}</h3>
              <p className="text-xs text-slate-200 leading-relaxed">{dailyInsight.explanation}</p>
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800">
                <div className="text-xs text-amber-300">
                  <strong>Focus Habit:</strong> {dailyInsight.focusHabit}
                </div>
                <div className="flex flex-wrap gap-2">
                  {(dailyInsight.highlightedSystems ?? []).map((sysId) => (
                    <button
                      key={sysId}
                      type="button"
                      onClick={() => onExploreSystem(sysId)}
                      className="px-3 py-1.5 rounded-lg bg-cyan-500/15 border border-cyan-400/35 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25 cursor-pointer"
                    >
                      {SYSTEM_META[sysId]?.shortLabel ?? sysId}
                    </button>
                  ))}
                </div>
              </div>
              <p className="text-[11px] text-slate-400">{dailyInsight.epistemicNote}</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
              <div className="lg:col-span-8 space-y-2">
                <div className="text-sm font-semibold text-white">
                  Ready to synthesize your {currentEntry.date} habits ({currentEntry.sleepHours}h sleep · {currentEntry.activityDurationMin}m movement · stress {currentEntry.stressLevel}/10)
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Click <strong className="text-white">Generate Body Analysis</strong> to run Gemini AI on your saved lifestyle profile and reveal personalized observations, positive &amp; negative patterns, system connections, recommendations, and an explanation of uncertainty.
                </p>
              </div>
              <div className="lg:col-span-4 flex flex-wrap lg:justify-end gap-2">
                <button
                  type="button"
                  onClick={onRunAnalysis}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  Generate Body Analysis
                </button>
              </div>
            </div>
          )}
        </section>

        {/* 6. BODY SYSTEM STATUS – SIX DISTINCT CARDS */}
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <div className="text-xs font-medium text-cyan-300 mb-1">
                Body System Status
              </div>
              <h2 className="font-display text-xl font-bold text-white tracking-tight">
                Six Physiological System Monitors
              </h2>
            </div>
            <span className="text-xs text-slate-400">
              Educational lifestyle alignment estimates · Click any card to explore in 3D
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {Object.values(twinModel.systems).map((sys) => {
              const vis = STATE_VISUALS[sys.state];
              const glow = SYSTEM_GLOW_STYLES[sys.systemId];
              const geminiObs = analysis?.observations?.find(
                (o) => o.relatedSystem === sys.systemId
              );

              return (
                <div
                  key={sys.systemId}
                  role="button"
                  tabIndex={0}
                  onClick={() => onExploreSystem(sys.systemId)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onExploreSystem(sys.systemId);
                    }
                  }}
                  className="group rounded-2xl border bg-[#081229]/85 backdrop-blur-md p-5 flex flex-col justify-between gap-4 transition-all duration-200 cursor-pointer border-slate-700/80 hover:border-cyan-400/55 hover:bg-[#0B1734]"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <AnatomicalMiniIcon systemId={sys.systemId} className="w-11 h-11 shrink-0" />
                        <div className="min-w-0">
                          <h3 className="font-display text-base font-bold text-white truncate">
                            {sys.name}
                          </h3>
                          <div className="text-[11px] font-semibold mt-0.5" style={{ color: vis.hex }}>
                            {sys.stateLabel}
                          </div>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-mono-tabular text-lg font-bold text-white">
                          {sys.estimatedAlignment}%
                        </div>
                        <div className="text-[10px] text-slate-400">Est. Alignment</div>
                      </div>
                    </div>

                    <div className="rounded-xl bg-[#0A1633] border border-slate-800 px-3 py-2 text-[11px] text-slate-300">
                      <span className={`font-semibold ${glow.badgeText}`}>Lifestyle inputs: </span>
                      {sys.relevantFactors.join(' · ')}
                    </div>

                    <div className="text-xs text-slate-200 leading-relaxed">
                      <span className="font-semibold text-cyan-300">
                        {geminiObs ? 'Gemini AI Insight: ' : 'System Insight: '}
                      </span>
                      {geminiObs ? geminiObs.possibleRelationship : sys.internalResponse}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-800 flex items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-400">
                      Links: {sys.interconnectedSystems.map((id) => SYSTEM_META[id].shortLabel).join(', ')}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onExploreSystem(sys.systemId);
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-cyan-500/15 border border-cyan-400/35 text-xs font-semibold text-cyan-200 group-hover:bg-cyan-500/25 transition-colors shrink-0 cursor-pointer"
                    >
                      Explore
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* 7. BODY TIME MACHINE */}
        <BodyTimeMachine
          entries={entries}
          currentEntry={currentEntry}
          currentModel={twinModel}
          simulatedEntry={simulatedEntry}
          onExploreSystem={onExploreSystem}
          onOpenFullEvolution={() => onNavigate('evolution')}
        />

        {/* 8. LIVE BODY REPLAY – YOUR BODY THROUGH THE DAY */}
        <LifestyleTimeline
          currentEntry={currentEntry}
          onHighlightSystems={handleOrbitHighlight}
          onExploreSystem={onExploreSystem}
        />

        {/* 9. WEEKLY STORED HABIT CHARTS + QUICK ACTIONS */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <section className="xl:col-span-8 rounded-2xl border border-cyan-400/20 bg-[#081229]/80 backdrop-blur-md p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="text-xs font-medium text-cyan-300 mb-1">
                  7-Day Lifestyle Telemetry
                </div>
                <h2 className="font-display text-lg font-bold text-white">
                  Weekly Habit &amp; Recovery Patterns
                </h2>
              </div>
              <span className="text-[11px] text-slate-400">
                Source: {demoModeActive ? 'Judge Demo Profile' : hasAnyUserData ? 'Saved Entries & Baseline History' : 'Interactive Demo Profile'}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <div className="text-xs font-semibold text-slate-200 mb-2">
                  Sleep Hours vs. Stress Level
                </div>
                <div className="h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={weeklyChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.14)" />
                      <XAxis dataKey="day" tick={{ fontSize: 10, fill: '#94A3B8' }} />
                      <YAxis domain={[0, 10]} tick={{ fontSize: 10, fill: '#94A3B8' }} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#0A1633',
                          borderColor: 'rgba(56,189,248,0.3)',
                          borderRadius: '12px',
                          fontSize: '12px',
                          color: '#F8FAFC',
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="sleepHours"
                        name="Sleep (hrs)"
                        stroke="#38BDF8"
                        fill="#38BDF8"
                        fillOpacity={0.18}
                        strokeWidth={2}
                      />
                      <Area
                        type="monotone"
                        dataKey="stressLevel"
                        name="Stress (1-10)"
                        stroke="#EF4444"
                        fill="#EF4444"
                        fillOpacity={0.14}
                        strokeWidth={2}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold text-slate-200 mb-2">
                  Physical Activity (min) &amp; Nutrition (/10)
                </div>
                <div className="h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={weeklyChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.14)" />
                      <XAxis dataKey="day" tick={{ fontSize: 10, fill: '#94A3B8' }} />
                      <YAxis tick={{ fontSize: 10, fill: '#94A3B8' }} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#0A1633',
                          borderColor: 'rgba(56,189,248,0.3)',
                          borderRadius: '12px',
                          fontSize: '12px',
                          color: '#F8FAFC',
                        }}
                      />
                      <Bar
                        dataKey="activityMin"
                        name="Activity (min)"
                        fill="#3B82F6"
                        radius={[4, 4, 0, 0]}
                      />
                      <Bar
                        dataKey="nutritionQuality"
                        name="Nutrition (1-10)"
                        fill="#F59E0B"
                        radius={[4, 4, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </section>

          {/* Quick Actions */}
          <section className="xl:col-span-4 rounded-2xl border border-cyan-400/20 bg-[#081229]/80 backdrop-blur-md p-6 flex flex-col justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs font-medium text-cyan-300">
                Command Center Navigation
              </div>
              <h2 className="font-display text-lg font-bold text-white">
                Quick Actions
              </h2>
              <p className="text-xs text-slate-300">
                Jump directly into any BODYVERSE module with your live lifestyle state.
              </p>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => onNavigate('input')}
                className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-[#0C1B3D] border border-cyan-400/30 hover:border-cyan-300 text-xs font-semibold text-white transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-2.5">
                  <Sliders className="w-4 h-4 text-cyan-300" />
                  Update Lifestyle
                </span>
                <ArrowRight className="w-4 h-4 text-slate-400" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('twin')}
                className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-[#0C1B3D] border border-blue-400/30 hover:border-blue-300 text-xs font-semibold text-white transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-2.5">
                  <Activity className="w-4 h-4 text-blue-300" />
                  Explore Digital Twin
                </span>
                <ArrowRight className="w-4 h-4 text-slate-400" />
              </button>

              <button
                type="button"
                onClick={() => {
                  onRunAnalysis();
                  onNavigate('analysis');
                }}
                className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-[#0C1B3D] border border-violet-400/30 hover:border-violet-300 text-xs font-semibold text-white transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-2.5">
                  <Sparkles className="w-4 h-4 text-violet-300" />
                  Generate AI Analysis
                </span>
                <ArrowRight className="w-4 h-4 text-slate-400" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('evolution')}
                className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-[#0C1B3D] border border-amber-400/30 hover:border-amber-300 text-xs font-semibold text-white transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-2.5">
                  <TrendingUp className="w-4 h-4 text-amber-300" />
                  View Body Evolution
                </span>
                <ArrowRight className="w-4 h-4 text-slate-400" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('assistant')}
                className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-[#0C1B3D] border border-teal-400/30 hover:border-teal-300 text-xs font-semibold text-white transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-2.5">
                  <MessageSquare className="w-4 h-4 text-teal-300" />
                  Ask BODYVERSE AI
                </span>
                <ArrowRight className="w-4 h-4 text-slate-400" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-700/80 text-xs font-medium text-slate-300 hover:text-white hover:border-slate-500 transition-colors cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5 text-red-300" />
              Export Weekly PDF Report
            </button>
          </section>
        </div>
      </div>
    </div>
  );
};
