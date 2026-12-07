import React, { useState } from 'react';
import { ArrowRight, GitBranch } from 'lucide-react';
import { STATE_VISUALS, SYSTEM_META } from '../../engine/physiologyEngine';
import type { BodySystemId, LifestyleEntry, SystemState } from '../../types/bodyverse';

interface ConnectionPathway {
  id: string;
  label: string;
  nodes: [string, string, string];
  primarySystem: BodySystemId;
  secondarySystem?: BodySystemId;
  accent: string;
  getTone: (e: LifestyleEntry) => SystemState;
  getDetail: (e: LifestyleEntry) => string;
}

const PATHWAYS: ConnectionPathway[] = [
  {
    id: 'exercise-muscular-cardio',
    label: 'Exercise',
    nodes: ['Exercise', 'Muscular System', 'Cardiovascular System'],
    primarySystem: 'muscular',
    secondarySystem: 'cardiovascular',
    accent: '#F87171',
    getTone: (e) => (e.activityDurationMin >= 30 ? 'supported' : e.activityDurationMin >= 15 ? 'balanced' : 'strained'),
    getDetail: (e) =>
      `${e.activityDurationMin} minutes of ${e.activityType.toLowerCase()} recruits active muscle fibers, driving higher oxygen demand that trains cardiovascular circulation efficiency.`,
  },
  {
    id: 'sleep-nervous-recovery',
    label: 'Sleep',
    nodes: ['Sleep', 'Nervous System', 'Recovery'],
    primarySystem: 'nervous',
    secondarySystem: 'muscular',
    accent: '#38BDF8',
    getTone: (e) => (e.sleepHours >= 7 && e.sleepQuality >= 7 ? 'supported' : e.sleepHours >= 6 ? 'balanced' : 'strained'),
    getDetail: (e) =>
      `${e.sleepHours}h sleep (${e.recoveryFeeling}) shifts autonomic nervous tone toward calm parasympathetic balance, unlocking overnight muscular and cognitive restoration.`,
  },
  {
    id: 'nutrition-digestive-processing',
    label: 'Nutrition',
    nodes: ['Nutrition', 'Digestive System', 'Nutrient Processing'],
    primarySystem: 'digestive',
    secondarySystem: 'muscular',
    accent: '#2DD4BF',
    getTone: (e) => (e.nutritionQuality >= 7 ? 'supported' : e.nutritionQuality >= 5 ? 'balanced' : 'strained'),
    getDetail: (e) =>
      `Nutrition quality ${e.nutritionQuality}/10 (${e.eatingPattern.replace('_', ' ')}) shapes digestive enzyme workload and steady nutrient absorption for sustained energy.`,
  },
  {
    id: 'stress-nervous-vascular',
    label: 'Stress',
    nodes: ['Stress Load', 'Nervous System', 'Cardiovascular & Gut'],
    primarySystem: 'nervous',
    secondarySystem: 'cardiovascular',
    accent: '#A78BFA',
    getTone: (e) => (e.stressLevel <= 4 ? 'supported' : e.stressLevel <= 6 ? 'balanced' : 'strained'),
    getDetail: (e) =>
      `Stress at ${e.stressLevel}/10 (${e.dailyPressure} pressure) triggers sympathetic alertness, increasing vascular demand and slowing calm digestive motility.`,
  },
  {
    id: 'hydration-respiratory-flow',
    label: 'Hydration',
    nodes: ['Hydration', 'Respiratory & Digestive', 'Cellular Flow'],
    primarySystem: 'respiratory',
    secondarySystem: 'digestive',
    accent: '#06B6D4',
    getTone: (e) => (e.waterLiters >= 2.0 ? 'supported' : e.waterLiters >= 1.5 ? 'balanced' : 'strained'),
    getDetail: (e) =>
      `${e.waterLiters} L daily water supports mucosal hydration in the respiratory tract, plasma volume in circulation, and smooth digestive transit.`,
  },
];

interface BodyConnectionMapProps {
  currentEntry: LifestyleEntry;
  onExploreSystem: (systemId: BodySystemId) => void;
  onOpenFullConnections: () => void;
}

export const BodyConnectionMap: React.FC<BodyConnectionMapProps> = ({
  currentEntry,
  onExploreSystem,
  onOpenFullConnections,
}) => {
  const [selectedId, setSelectedId] = useState<string>(PATHWAYS[0].id);

  const active = PATHWAYS.find((p) => p.id === selectedId) ?? PATHWAYS[0];
  const tone = STATE_VISUALS[active.getTone(currentEntry)];

  return (
    <section className="rounded-2xl border border-cyan-400/20 bg-[#081229]/80 backdrop-blur-md p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div className="text-xs font-medium text-cyan-300 mb-1 flex items-center gap-1.5">
            <GitBranch className="w-3.5 h-3.5" />
            Body Connection Map
          </div>
          <h2 className="font-display text-xl font-bold text-white tracking-tight">
            Interactive Cause-and-Effect Signal Network
          </h2>
        </div>

        <button
          type="button"
          onClick={onOpenFullConnections}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-300 hover:text-cyan-200 cursor-pointer whitespace-nowrap"
        >
          Open Full Connection Explorer
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Pathway Selector Tabs */}
      <div className="flex flex-wrap gap-2">
        {PATHWAYS.map((p) => {
          const isSelected = p.id === active.id;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => setSelectedId(p.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                isSelected
                  ? 'bg-cyan-500/20 border-cyan-300 text-white'
                  : 'bg-[#0B1633] border-slate-700/80 text-slate-300 hover:border-cyan-400/40 hover:text-white'
              }`}
            >
              {p.nodes[0]} → {p.nodes[1]}
            </button>
          );
        })}
      </div>

      {/* Animated SVG Node Diagram */}
      <div className="rounded-xl border border-slate-700/70 bg-[#050C1D] p-4 overflow-x-auto">
        <svg
          viewBox="0 0 780 140"
          className="w-full min-w-[580px] h-32"
          role="img"
          aria-label={`Cause and effect pathway: ${active.nodes.join(' to ')}`}
        >
          <defs>
            <linearGradient id="cmdMapGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor={active.accent} />
              <stop offset="50%" stopColor="#38BDF8" />
              <stop offset="100%" stopColor="#A78BFA" />
            </linearGradient>
          </defs>

          {/* Animated connector 1 -> 2 */}
          <line x1="210" y1="70" x2="285" y2="70" stroke="rgba(148,163,184,0.22)" strokeWidth="3" />
          <line
            x1="210"
            y1="70"
            x2="285"
            y2="70"
            stroke="url(#cmdMapGrad)"
            strokeWidth="3"
            strokeDasharray="8 6"
            className="animate-dash-flow"
          />

          {/* Animated connector 2 -> 3 */}
          <line x1="495" y1="70" x2="570" y2="70" stroke="rgba(148,163,184,0.22)" strokeWidth="3" />
          <line
            x1="495"
            y1="70"
            x2="570"
            y2="70"
            stroke="url(#cmdMapGrad)"
            strokeWidth="3"
            strokeDasharray="8 6"
            className="animate-dash-flow"
          />

          {/* Node 1: Lifestyle Choice */}
          <rect x="10" y="28" width="200" height="84" rx="14" fill="#0B1633" stroke={active.accent} strokeWidth="1.6" />
          <text x="110" y="56" textAnchor="middle" fill={active.accent} fontSize="11" fontWeight="600">
            Lifestyle Habit
          </text>
          <text x="110" y="82" textAnchor="middle" fill="#F8FAFC" fontSize="14" fontWeight="700">
            {active.nodes[0]}
          </text>

          {/* Node 2: Primary Body System */}
          <rect x="285" y="28" width="210" height="84" rx="14" fill="#0F2047" stroke="#38BDF8" strokeWidth="1.8" />
          <text x="390" y="56" textAnchor="middle" fill="#38BDF8" fontSize="11" fontWeight="600">
            Primary System
          </text>
          <text x="390" y="82" textAnchor="middle" fill="#FFFFFF" fontSize="14" fontWeight="700">
            {active.nodes[1]}
          </text>

          {/* Node 3: Interconnected Outcome */}
          <rect x="570" y="28" width="200" height="84" rx="14" fill="#0B1633" stroke="#A78BFA" strokeWidth="1.6" />
          <text x="670" y="56" textAnchor="middle" fill="#C4B5FD" fontSize="11" fontWeight="600">
            Connected Response
          </text>
          <text x="670" y="82" textAnchor="middle" fill="#F8FAFC" fontSize="13.5" fontWeight="700">
            {active.nodes[2]}
          </text>
        </svg>
      </div>

      {/* Mechanism Summary + System Explore Links */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs font-semibold" style={{ color: tone.hex }}>
            Current Pattern Status: {tone.label}
          </div>
          <p className="text-xs text-slate-200 leading-relaxed max-w-3xl">
            {active.getDetail(currentEntry)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onExploreSystem(active.primarySystem)}
            className="px-3.5 py-2 rounded-xl bg-cyan-500/15 border border-cyan-400/40 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25 transition-colors cursor-pointer whitespace-nowrap"
          >
            Inspect {SYSTEM_META[active.primarySystem].shortLabel}
          </button>
          {active.secondarySystem && (
            <button
              type="button"
              onClick={() => onExploreSystem(active.secondarySystem!)}
              className="px-3.5 py-2 rounded-xl bg-violet-500/15 border border-violet-400/40 text-xs font-semibold text-violet-200 hover:bg-violet-500/25 transition-colors cursor-pointer whitespace-nowrap"
            >
              Inspect {SYSTEM_META[active.secondarySystem].shortLabel}
            </button>
          )}
        </div>
      </div>
    </section>
  );
};
