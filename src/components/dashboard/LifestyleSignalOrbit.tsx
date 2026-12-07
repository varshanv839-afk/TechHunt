import React, { useState } from 'react';
import {
  Activity,
  ArrowUpRight,
  Brain,
  Droplets,
  Flame,
  Moon,
  Utensils,
} from 'lucide-react';
import { STATE_VISUALS, SYSTEM_META } from '../../engine/physiologyEngine';
import type { BodySystemId, LifestyleEntry, SystemState, TwinModelOutput } from '../../types/bodyverse';

export type OrbitSignalId =
  | 'nutrition'
  | 'activity'
  | 'sleep'
  | 'hydration'
  | 'stress'
  | 'focus';

interface SignalNodeConfig {
  id: OrbitSignalId;
  label: string;
  shortLabel: string;
  angleDeg: number;
  accent: string;
  glowClass: string;
  relatedSystems: BodySystemId[];
  icon: React.ComponentType<{ className?: string }>;
  getValue: (e: LifestyleEntry) => string;
  getPercent: (e: LifestyleEntry) => number;
  getTone: (e: LifestyleEntry) => SystemState;
  getExplanation: (e: LifestyleEntry) => string;
}

const ORBIT_SIGNALS: SignalNodeConfig[] = [
  {
    id: 'nutrition',
    label: 'Nutrition',
    shortLabel: 'Nutrition',
    angleDeg: -90,
    accent: '#2DD4BF',
    glowClass: 'border-teal-400/50 bg-teal-500/10',
    relatedSystems: ['digestive', 'muscular'],
    icon: Utensils,
    getValue: (e) => `${e.nutritionQuality}/10`,
    getPercent: (e) => e.nutritionQuality * 10,
    getTone: (e) => (e.nutritionQuality >= 7 ? 'supported' : e.nutritionQuality >= 5 ? 'balanced' : 'strained'),
    getExplanation: (e) =>
      `Eating pattern (${e.eatingPattern.replace('_', ' ')}) and food quality (${e.nutritionQuality}/10) directly influence digestive enzyme demand, gut motility, and amino-acid availability for muscular tissue.`,
  },
  {
    id: 'activity',
    label: 'Physical Activity',
    shortLabel: 'Activity',
    angleDeg: -30,
    accent: '#F87171',
    glowClass: 'border-red-400/50 bg-red-500/10',
    relatedSystems: ['muscular', 'cardiovascular', 'respiratory'],
    icon: Activity,
    getValue: (e) => `${e.activityDurationMin} min`,
    getPercent: (e) => Math.min(100, Math.round((e.activityDurationMin / 60) * 100)),
    getTone: (e) => (e.activityDurationMin >= 30 ? 'supported' : e.activityDurationMin >= 15 ? 'balanced' : 'strained'),
    getExplanation: (e) =>
      `${e.activityDurationMin} minutes of ${e.activityIntensity} ${e.activityType.toLowerCase()} signals skeletal muscles to adapt while increasing heart-lung oxygen transport.`,
  },
  {
    id: 'sleep',
    label: 'Sleep & Recovery',
    shortLabel: 'Sleep',
    angleDeg: 30,
    accent: '#38BDF8',
    glowClass: 'border-sky-400/50 bg-sky-500/10',
    relatedSystems: ['nervous', 'muscular'],
    icon: Moon,
    getValue: (e) => `${e.sleepHours} hrs`,
    getPercent: (e) => Math.min(100, Math.round((e.sleepHours / 8.5) * 100)),
    getTone: (e) => (e.sleepHours >= 7 ? 'supported' : e.sleepHours >= 6 ? 'balanced' : 'strained'),
    getExplanation: (e) =>
      `${e.sleepHours}h of ${e.recoveryFeeling} sleep governs parasympathetic nervous reset and overnight muscular tissue repair. Short sleep delays both cognitive and physical recovery.`,
  },
  {
    id: 'hydration',
    label: 'Hydration',
    shortLabel: 'Hydration',
    angleDeg: 90,
    accent: '#06B6D4',
    glowClass: 'border-cyan-400/50 bg-cyan-500/10',
    relatedSystems: ['cardiovascular', 'digestive', 'respiratory'],
    icon: Droplets,
    getValue: (e) => `${e.waterLiters} L`,
    getPercent: (e) => Math.min(100, Math.round((e.waterLiters / 2.5) * 100)),
    getTone: (e) => (e.waterLiters >= 2.0 ? 'supported' : e.waterLiters >= 1.5 ? 'balanced' : 'strained'),
    getExplanation: (e) =>
      `${e.waterLiters} L daily fluid intake helps maintain blood plasma fluidity, airway moisture for smooth breathing, and comfortable digestive transit.`,
  },
  {
    id: 'stress',
    label: 'Stress Load',
    shortLabel: 'Stress',
    angleDeg: 150,
    accent: '#A78BFA',
    glowClass: 'border-violet-400/50 bg-violet-500/10',
    relatedSystems: ['nervous', 'cardiovascular', 'digestive'],
    icon: Flame,
    getValue: (e) => `${e.stressLevel}/10`,
    getPercent: (e) => e.stressLevel * 10,
    getTone: (e) => (e.stressLevel <= 4 ? 'supported' : e.stressLevel <= 6 ? 'balanced' : 'strained'),
    getExplanation: (e) =>
      `Stress level ${e.stressLevel}/10 (${e.dailyPressure} pressure) stimulates sympathetic nervous signaling, elevating resting vascular demand and slowing calm digestion.`,
  },
  {
    id: 'focus',
    label: 'Mental Focus',
    shortLabel: 'Focus',
    angleDeg: 210,
    accent: '#FBBF24',
    glowClass: 'border-amber-400/50 bg-amber-500/10',
    relatedSystems: ['nervous', 'skeletal'],
    icon: Brain,
    getValue: (e) => `${e.mentalFocus}/10`,
    getPercent: (e) => e.mentalFocus * 10,
    getTone: (e) => (e.mentalFocus >= 7 && e.screenTimeHours <= 7 ? 'supported' : e.mentalFocus >= 5 ? 'balanced' : 'strained'),
    getExplanation: (e) =>
      `Focus ${e.mentalFocus}/10 across ${e.screenTimeHours}h of screen exposure links neural attention stamina with cervical and upper-back skeletal posture.`,
  },
];

interface LifestyleSignalOrbitProps {
  currentEntry: LifestyleEntry;
  twinModel: TwinModelOutput;
  onHighlightSystems: (systems: BodySystemId[], label: string) => void;
  onExploreSystem: (systemId: BodySystemId) => void;
}

export const LifestyleSignalOrbit: React.FC<LifestyleSignalOrbitProps> = ({
  currentEntry,
  twinModel,
  onHighlightSystems,
  onExploreSystem,
}) => {
  const [activeId, setActiveId] = useState<OrbitSignalId>('sleep');

  const activeSignal = ORBIT_SIGNALS.find((s) => s.id === activeId) ?? ORBIT_SIGNALS[0];
  const ActiveIcon = activeSignal.icon;
  const activeTone = activeSignal.getTone(currentEntry);
  const activeToneMeta = STATE_VISUALS[activeTone];

  const handleSelectSignal = (sig: SignalNodeConfig) => {
    setActiveId(sig.id);
    onHighlightSystems(sig.relatedSystems, `${sig.label} Signal`);
  };

  return (
    <section className="rounded-2xl border border-cyan-400/20 bg-[#081229]/80 backdrop-blur-md p-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 mb-6">
        <div>
          <div className="text-xs font-medium text-cyan-300 mb-1">
            Lifestyle Signal Orbit
          </div>
          <h2 className="font-display text-xl font-bold text-white tracking-tight">
            Orbital Habit-to-System Influence Ring
          </h2>
          <p className="text-xs text-slate-300 mt-1 max-w-2xl">
            Select any orbiting lifestyle signal to inspect its live value, connected body systems, and sync its pathway onto the 3D Twin above.
          </p>
        </div>
        <div className="text-xs font-mono-tabular text-slate-400">
          Entry date: {currentEntry.date}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        {/* Circular SVG + Positioned Signal Nodes */}
        <div className="lg:col-span-7 flex justify-center">
          <div className="relative w-full max-w-[460px] aspect-square">
            {/* Orbital SVG Rings & Animated Connector Beams */}
            <svg
              viewBox="0 0 400 400"
              className="absolute inset-0 w-full h-full pointer-events-none"
              aria-hidden="true"
            >
              <defs>
                <radialGradient id="orbitCoreGlow" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="rgba(56,189,248,0.28)" />
                  <stop offset="65%" stopColor="rgba(139,92,246,0.08)" />
                  <stop offset="100%" stopColor="rgba(5,10,23,0)" />
                </radialGradient>
              </defs>

              <circle cx="200" cy="200" r="148" fill="url(#orbitCoreGlow)" />

              {/* Outer rotating ring */}
              <g style={{ transformOrigin: '200px 200px' }} className="animate-orbit-slow">
                <circle
                  cx="200"
                  cy="200"
                  r="146"
                  fill="none"
                  stroke="rgba(56,189,248,0.24)"
                  strokeWidth="1.2"
                  strokeDasharray="6 8"
                />
              </g>

              {/* Inner counter-rotating ring */}
              <g style={{ transformOrigin: '200px 200px' }} className="animate-orbit-reverse">
                <circle
                  cx="200"
                  cy="200"
                  r="96"
                  fill="none"
                  stroke="rgba(139,92,246,0.28)"
                  strokeWidth="1.2"
                  strokeDasharray="4 6"
                />
              </g>

              {/* Signal lines from each of the 6 nodes to the central core */}
              {ORBIT_SIGNALS.map((sig) => {
                const rad = (sig.angleDeg * Math.PI) / 180;
                const x = 200 + Math.cos(rad) * 142;
                const y = 200 + Math.sin(rad) * 142;
                const isSelected = sig.id === activeId;
                return (
                  <g key={sig.id}>
                    <line
                      x1={x}
                      y1={y}
                      x2="200"
                      y2="200"
                      stroke={isSelected ? sig.accent : 'rgba(148,163,184,0.2)'}
                      strokeWidth={isSelected ? 2.2 : 1}
                    />
                    {isSelected && (
                      <line
                        x1={x}
                        y1={y}
                        x2="200"
                        y2="200"
                        stroke="#FFFFFF"
                        strokeWidth="2"
                        strokeDasharray="6 10"
                        className="animate-dash-flow"
                      />
                    )}
                  </g>
                );
              })}
            </svg>

            {/* Central Twin Alignment Core */}
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-24 h-24 sm:w-36 sm:h-36 rounded-full border border-cyan-400/40 bg-[#0A1633]/95 flex flex-col items-center justify-center text-center p-2 sm:p-3 shadow-[0_0_32px_rgba(6,182,212,0.18)]">
              <div className="text-[10px] sm:text-[11px] font-medium text-cyan-300">Digital Twin</div>
              <div className="font-mono-tabular text-xl sm:text-3xl font-bold text-white">
                {twinModel.overallBalanceEstimate}%
              </div>
              <div className="text-[10px] sm:text-[11px] text-slate-300 truncate max-w-[84px] sm:max-w-[110px]">
                {activeSignal.relatedSystems.map((s) => SYSTEM_META[s].shortLabel).join(' · ')}
              </div>
            </div>

            {/* 6 Interactive Orbiting Lifestyle Nodes */}
            {ORBIT_SIGNALS.map((sig) => {
              const Icon = sig.icon;
              const rad = (sig.angleDeg * Math.PI) / 180;
              const leftPct = 50 + Math.cos(rad) * 37;
              const topPct = 50 + Math.sin(rad) * 37;
              const isSelected = sig.id === activeId;
              const val = sig.getValue(currentEntry);
              const pct = sig.getPercent(currentEntry);
              const primarySys = SYSTEM_META[sig.relatedSystems[0]].shortLabel;

              return (
                <button
                  key={sig.id}
                  type="button"
                  onClick={() => handleSelectSignal(sig)}
                  style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 w-[96px] sm:w-[126px] rounded-xl border p-2 sm:p-2.5 text-left transition-all duration-200 cursor-pointer backdrop-blur-md ${
                    isSelected
                      ? 'bg-[#0F2147] border-cyan-300 shadow-[0_0_24px_rgba(56,189,248,0.3)] scale-105 z-10'
                      : 'bg-[#09152E]/90 border-slate-700/80 hover:border-cyan-400/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5 mb-1">
                    <span
                      className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0"
                      style={{ backgroundColor: `${sig.accent}22`, color: sig.accent }}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </span>
                    <span className="font-mono-tabular text-xs font-bold text-white">
                      {val}
                    </span>
                  </div>
                  <div className="text-[11px] font-semibold text-slate-100 truncate">
                    {sig.shortLabel}
                  </div>
                  <div className="text-[10px] text-slate-400 truncate">
                    {primarySys}
                  </div>
                  <div className="mt-1.5 h-1 w-full rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${pct}%`, backgroundColor: sig.accent }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Interactive Detail Panel */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-700/70 bg-[#0A1530]/90 p-5 space-y-4">
          <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-4">
            <div className="flex items-center gap-3">
              <div
                className="w-11 h-11 rounded-xl flex items-center justify-center border border-white/10"
                style={{ backgroundColor: `${activeSignal.accent}20`, color: activeSignal.accent }}
              >
                <ActiveIcon className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs font-medium text-cyan-300">Selected Lifestyle Signal</div>
                <h3 className="font-display text-lg font-bold text-white">{activeSignal.label}</h3>
              </div>
            </div>
            <div className="text-right">
              <div className="font-mono-tabular text-2xl font-bold text-white">
                {activeSignal.getValue(currentEntry)}
              </div>
              <div className="text-[11px] font-semibold" style={{ color: activeToneMeta.hex }}>
                {activeToneMeta.label}
              </div>
            </div>
          </div>

          <p className="text-xs text-slate-200 leading-relaxed">
            {activeSignal.getExplanation(currentEntry)}
          </p>

          <div className="space-y-2">
            <div className="text-xs font-semibold text-slate-300">
              Connected Body Systems
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {activeSignal.relatedSystems.map((sysId) => {
                const sys = twinModel.systems[sysId];
                const vis = STATE_VISUALS[sys.state];
                return (
                  <button
                    key={sysId}
                    type="button"
                    onClick={() => onExploreSystem(sysId)}
                    className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border border-slate-700/80 bg-[#0D1B3B] hover:border-cyan-400/60 text-left transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white truncate">{sys.shortLabel}</div>
                      <div className="font-mono-tabular text-[11px]" style={{ color: vis.hex }}>
                        Est. {sys.estimatedAlignment}%
                      </div>
                    </div>
                    <ArrowUpRight className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-2 border-t border-slate-800 flex items-center justify-between gap-3">
            <span className="text-[11px] text-slate-400">
              Visual indicator synced with 3D Human Digital Twin
            </span>
            <button
              type="button"
              onClick={() => onHighlightSystems(activeSignal.relatedSystems, `${activeSignal.label} Signal`)}
              className="px-3.5 py-2 rounded-xl bg-cyan-500/15 border border-cyan-400/40 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Highlight on 3D Twin
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
