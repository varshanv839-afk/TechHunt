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
import type { BodySystemId, LifestyleEntry, SystemState } from '../../types/bodyverse';

interface TimelinePhase {
  id: string;
  windowLabel: string;
  title: string;
  accent: string;
  icon: React.ComponentType<{ className?: string }>;
  linkedSystems: BodySystemId[];
  getMetric: (e: LifestyleEntry) => string;
  getTone: (e: LifestyleEntry) => SystemState;
  getConnectionText: (e: LifestyleEntry) => string;
}

const TIMELINE_PHASES: TimelinePhase[] = [
  {
    id: 'morning-nutrition',
    windowLabel: 'Morning · Fuel',
    title: 'Morning Nutrition',
    accent: '#2DD4BF',
    icon: Utensils,
    linkedSystems: ['digestive', 'muscular'],
    getMetric: (e) => `${e.nutritionQuality}/10 · ${e.eatingPattern.replace('_', ' ')}`,
    getTone: (e) => (e.nutritionQuality >= 7 ? 'supported' : e.nutritionQuality >= 5 ? 'balanced' : 'strained'),
    getConnectionText: (e) =>
      `Meals (${e.mealsConsumed.slice(0, 90)}${e.mealsConsumed.length > 90 ? '...' : ''}) initiate digestive processing, supplying carbohydrates, fiber, and amino acids that may support steady muscular energy through the morning.`,
  },
  {
    id: 'physical-activity',
    windowLabel: 'Midday · Movement',
    title: 'Physical Activity',
    accent: '#F87171',
    icon: Activity,
    linkedSystems: ['muscular', 'cardiovascular', 'respiratory', 'skeletal'],
    getMetric: (e) => `${e.activityDurationMin} min · ${e.activityIntensity}`,
    getTone: (e) => (e.activityDurationMin >= 30 ? 'supported' : e.activityDurationMin >= 15 ? 'balanced' : 'strained'),
    getConnectionText: (e) =>
      `${e.activityDurationMin} minutes of ${e.activityType.toLowerCase()} (exertion ${e.physicalExertion}/10) engages skeletal muscles and bones while prompting the heart and lungs to raise oxygen circulation.`,
  },
  {
    id: 'hydration',
    windowLabel: 'Throughout Day · Flow',
    title: 'Hydration',
    accent: '#06B6D4',
    icon: Droplets,
    linkedSystems: ['cardiovascular', 'digestive', 'respiratory'],
    getMetric: (e) => `${e.waterLiters} L intake`,
    getTone: (e) => (e.waterLiters >= 2.0 ? 'supported' : e.waterLiters >= 1.5 ? 'balanced' : 'strained'),
    getConnectionText: (e) =>
      `Consuming ${e.waterLiters} L of water across the day supports blood volume fluidity for circulation, keeps airway membranes moist, and assists smooth digestive transit.`,
  },
  {
    id: 'mental-focus',
    windowLabel: 'Afternoon · Cognition',
    title: 'Mental Focus',
    accent: '#FBBF24',
    icon: Brain,
    linkedSystems: ['nervous', 'skeletal'],
    getMetric: (e) => `${e.mentalFocus}/10 · ${e.concentrationBlocks} blocks`,
    getTone: (e) => (e.mentalFocus >= 7 && e.screenTimeHours <= 7 ? 'supported' : e.mentalFocus >= 5 ? 'balanced' : 'strained'),
    getConnectionText: (e) =>
      `${e.concentrationBlocks} deep concentration blocks and ${e.screenTimeHours}h of screen time shape nervous system cognitive endurance and static posture load along the neck and upper spine.`,
  },
  {
    id: 'stress-patterns',
    windowLabel: 'Evening · Arousal',
    title: 'Stress Patterns',
    accent: '#A78BFA',
    icon: Flame,
    linkedSystems: ['nervous', 'cardiovascular', 'digestive'],
    getMetric: (e) => `Stress ${e.stressLevel}/10 · ${e.dailyPressure}`,
    getTone: (e) => (e.stressLevel <= 4 ? 'supported' : e.stressLevel <= 6 ? 'balanced' : 'strained'),
    getConnectionText: (e) =>
      `Perceived ${e.dailyPressure} pressure (${e.mood}) can keep sympathetic nervous signals heightened into the evening, adding vascular tension and slowing calm gut motility.`,
  },
  {
    id: 'sleep-recovery',
    windowLabel: 'Night · Reset',
    title: 'Sleep & Recovery',
    accent: '#38BDF8',
    icon: Moon,
    linkedSystems: ['nervous', 'muscular', 'cardiovascular'],
    getMetric: (e) => `${e.sleepHours} hrs · ${e.recoveryFeeling}`,
    getTone: (e) => (e.sleepHours >= 7 && e.sleepQuality >= 7 ? 'supported' : e.sleepHours >= 6 ? 'balanced' : 'strained'),
    getConnectionText: (e) =>
      `${e.sleepHours}h of sleep (quality ${e.sleepQuality}/10, ${e.recoveryFeeling} recovery) serves as the primary overnight window for neural consolidation, autonomic settling, and muscular tissue repair.`,
  },
];

interface LifestyleTimelineProps {
  currentEntry: LifestyleEntry;
  onExploreSystem: (systemId: BodySystemId) => void;
}

export const LifestyleTimeline: React.FC<LifestyleTimelineProps> = ({
  currentEntry,
  onExploreSystem,
}) => {
  const [selectedId, setSelectedId] = useState<string>(TIMELINE_PHASES[0].id);

  const activePhase = TIMELINE_PHASES.find((p) => p.id === selectedId) ?? TIMELINE_PHASES[0];
  const activeTone = STATE_VISUALS[activePhase.getTone(currentEntry)];

  return (
    <section className="rounded-2xl border border-cyan-400/20 bg-[#081229]/80 backdrop-blur-md p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <div className="text-xs font-medium text-cyan-300 mb-1">
            Chronological Habit Flow
          </div>
          <h2 className="font-display text-xl font-bold text-white tracking-tight">
            YOUR BODY THROUGH THE DAY
          </h2>
          <p className="text-xs text-slate-300 mt-0.5">
            Click any stage of your day to inspect its possible physiological connection across your body systems.
          </p>
        </div>
        <span className="text-xs font-mono-tabular text-slate-400">
          {currentEntry.date}
        </span>
      </div>

      {/* Horizontal Timeline Track */}
      <div className="relative overflow-x-auto pb-2">
        <div className="min-w-[760px] relative">
          <div
            className="hidden sm:block absolute left-8 right-8 top-6 h-[2px] bg-gradient-to-r from-teal-400/40 via-cyan-400/50 to-violet-400/40"
            aria-hidden="true"
          />

          <div className="grid grid-cols-6 gap-3 relative">
            {TIMELINE_PHASES.map((phase, index) => {
              const Icon = phase.icon;
              const isSelected = phase.id === activePhase.id;
              const tone = phase.getTone(currentEntry);
              const toneVis = STATE_VISUALS[tone];

              return (
                <button
                  key={phase.id}
                  type="button"
                  onClick={() => setSelectedId(phase.id)}
                  className={`group flex flex-col items-start text-left rounded-xl border p-3.5 transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[#0F2147] border-cyan-300 shadow-[0_0_20px_rgba(56,189,248,0.22)]'
                      : 'bg-[#0A1530]/90 border-slate-700/80 hover:border-cyan-400/50'
                  }`}
                >
                  <div className="flex items-center justify-between w-full mb-3">
                    <span
                      className="w-8 h-8 rounded-lg flex items-center justify-center border border-white/10"
                      style={{ backgroundColor: `${phase.accent}22`, color: phase.accent }}
                    >
                      <Icon className="w-4 h-4" />
                    </span>
                    <span className="font-mono-tabular text-[11px] text-slate-400">
                      0{index + 1}
                    </span>
                  </div>

                  <div className="text-[11px] font-medium text-cyan-300 truncate w-full">
                    {phase.windowLabel}
                  </div>
                  <div className="font-display text-sm font-bold text-white mt-0.5 truncate w-full">
                    {phase.title}
                  </div>
                  <div className="font-mono-tabular text-xs text-slate-300 mt-1 truncate w-full">
                    {phase.getMetric(currentEntry)}
                  </div>
                  <div className="mt-2 text-[11px] font-semibold" style={{ color: toneVis.hex }}>
                    {toneVis.label}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Selected Timeline Activity Explanation */}
      <div className="rounded-xl border border-slate-700/70 bg-[#0A1633]/90 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-display font-bold text-white">{activePhase.title}</span>
            <span className="text-slate-500">·</span>
            <span className="font-mono-tabular text-cyan-300">{activePhase.getMetric(currentEntry)}</span>
            <span className="text-slate-500">·</span>
            <span className="font-semibold" style={{ color: activeTone.hex }}>{activeTone.label}</span>
          </div>
          <p className="text-xs text-slate-200 leading-relaxed">
            {activePhase.getConnectionText(currentEntry)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {activePhase.linkedSystems.map((sysId) => (
            <button
              key={sysId}
              type="button"
              onClick={() => onExploreSystem(sysId)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-cyan-500/10 border border-cyan-400/35 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/20 transition-colors cursor-pointer whitespace-nowrap"
            >
              {SYSTEM_META[sysId].shortLabel}
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          ))}
        </div>
      </div>
    </section>
  );
};
