import React, { useState } from 'react';
import { ArrowRight, GitBranch } from 'lucide-react';
import { STATE_VISUALS, SYSTEM_META } from '../../engine/physiologyEngine';
import type { BodySystemId, LifestyleEntry, SystemState } from '../../types/bodyverse';

interface NetworkActivity {
  id: string;
  label: string;
  connectedSystems: BodySystemId[];
  accent: string;
  getMetric: (e: LifestyleEntry) => string;
  getTone: (e: LifestyleEntry) => SystemState;
  getRelationship: (e: LifestyleEntry) => string;
}

const NETWORK_ACTIVITIES: NetworkActivity[] = [
  {
    id: 'exercise',
    label: 'Exercise & Movement',
    connectedSystems: ['muscular', 'cardiovascular', 'respiratory'],
    accent: '#F87171',
    getMetric: (e) => `${e.activityDurationMin} min · ${e.activityIntensity}`,
    getTone: (e) => (e.activityDurationMin >= 30 ? 'supported' : e.activityDurationMin >= 15 ? 'balanced' : 'strained'),
    getRelationship: (e) =>
      `${e.activityDurationMin} minutes of ${e.activityType.toLowerCase()} engages active muscular fibers, increasing oxygen demand so the heart and lungs elevate circulation and ventilation in tandem.`,
  },
  {
    id: 'sleep',
    label: 'Sleep & Recovery',
    connectedSystems: ['nervous', 'muscular', 'cardiovascular'],
    accent: '#38BDF8',
    getMetric: (e) => `${e.sleepHours} hrs · ${e.recoveryFeeling}`,
    getTone: (e) => (e.sleepHours >= 7 && e.sleepQuality >= 7 ? 'supported' : e.sleepHours >= 6 ? 'balanced' : 'strained'),
    getRelationship: (e) =>
      `${e.sleepHours}h of ${e.recoveryFeeling} sleep shifts the nervous system toward calm parasympathetic recovery, enabling overnight muscular repair and steady resting vascular tone.`,
  },
  {
    id: 'nutrition',
    label: 'Nutrition & Meals',
    connectedSystems: ['digestive', 'muscular', 'skeletal'],
    accent: '#2DD4BF',
    getMetric: (e) => `${e.nutritionQuality}/10 · ${e.eatingPattern.replace('_', ' ')}`,
    getTone: (e) => (e.nutritionQuality >= 7 ? 'supported' : e.nutritionQuality >= 5 ? 'balanced' : 'strained'),
    getRelationship: (e) =>
      `Nutrition quality (${e.nutritionQuality}/10) guides digestive processing and micronutrient delivery that fuel muscular energy and bone/tissue structural maintenance.`,
  },
  {
    id: 'stress',
    label: 'Stress & Pressure',
    connectedSystems: ['nervous', 'cardiovascular', 'digestive'],
    accent: '#A78BFA',
    getMetric: (e) => `Stress ${e.stressLevel}/10 · ${e.dailyPressure}`,
    getTone: (e) => (e.stressLevel <= 4 ? 'supported' : e.stressLevel <= 6 ? 'balanced' : 'strained'),
    getRelationship: (e) =>
      `Stress at ${e.stressLevel}/10 activates sympathetic nervous alertness, increasing cardiovascular vascular demand while slowing calm digestive motility along the gut-brain axis.`,
  },
  {
    id: 'hydration',
    label: 'Hydration Intake',
    connectedSystems: ['cardiovascular', 'respiratory', 'digestive'],
    accent: '#06B6D4',
    getMetric: (e) => `${e.waterLiters} L water`,
    getTone: (e) => (e.waterLiters >= 2.0 ? 'supported' : e.waterLiters >= 1.5 ? 'balanced' : 'strained'),
    getRelationship: (e) =>
      `${e.waterLiters} L of daily water supports circulatory blood plasma fluidity, keeps respiratory airways hydrated, and promotes smooth digestive transit.`,
  },
  {
    id: 'cognition',
    label: 'Screen & Focus Habits',
    connectedSystems: ['nervous', 'skeletal'],
    accent: '#FBBF24',
    getMetric: (e) => `Focus ${e.mentalFocus}/10 · ${e.screenTimeHours}h screens`,
    getTone: (e) => (e.mentalFocus >= 7 && e.screenTimeHours <= 7 ? 'supported' : e.mentalFocus >= 5 ? 'balanced' : 'strained'),
    getRelationship: (e) =>
      `${e.screenTimeHours}h of screen use alongside ${e.concentrationBlocks} focus blocks shapes neural attention fatigue and places sustained postural demand on the cervical and lumbar spine.`,
  },
];

const SYSTEM_LIST: BodySystemId[] = [
  'muscular',
  'cardiovascular',
  'respiratory',
  'digestive',
  'skeletal',
  'nervous',
];

interface BodyConnectionMapProps {
  currentEntry: LifestyleEntry;
  onHighlightSystems: (systems: BodySystemId[], label: string) => void;
  onExploreSystem: (systemId: BodySystemId) => void;
  onOpenFullConnections: () => void;
}

export const BodyConnectionMap: React.FC<BodyConnectionMapProps> = ({
  currentEntry,
  onHighlightSystems,
  onExploreSystem,
  onOpenFullConnections,
}) => {
  const [selectedId, setSelectedId] = useState<string>('exercise');

  const active = NETWORK_ACTIVITIES.find((a) => a.id === selectedId) ?? NETWORK_ACTIVITIES[0];
  const tone = STATE_VISUALS[active.getTone(currentEntry)];

  const handleSelectActivity = (act: NetworkActivity) => {
    setSelectedId(act.id);
    onHighlightSystems(act.connectedSystems, act.label);
  };

  return (
    <section
      id="body-connection-network"
      className="rounded-2xl border border-cyan-400/20 bg-[#081229]/85 backdrop-blur-md p-6 space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div className="text-xs font-medium text-cyan-300 mb-1 flex items-center gap-1.5">
            <GitBranch className="w-3.5 h-3.5" />
            Body Connection Network
          </div>
          <h2 className="font-display text-xl font-bold text-white tracking-tight">
            Interactive Lifestyle-to-Six-Systems Network
          </h2>
          <p className="text-xs text-slate-300 mt-0.5">
            Select any lifestyle activity to illuminate its connected physiological systems on both this network and the 3D Human Body.
          </p>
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

      {/* Full Bipartite SVG Connection Network (6 Activities -> 6 Body Systems) */}
      <div className="rounded-xl border border-slate-700/75 bg-[#050C1D] p-4 overflow-x-auto">
        <svg
          viewBox="0 0 860 320"
          className="w-full min-w-[680px] h-[300px]"
          role="img"
          aria-label="Interactive network connecting lifestyle activities to the six human body systems"
        >
          {/* Background subtle curves for all activities */}
          {NETWORK_ACTIVITIES.map((act, aIdx) => {
            const y1 = 30 + aIdx * 50;
            const isActiveAct = act.id === active.id;
            return act.connectedSystems.map((sysId) => {
              const sIdx = SYSTEM_LIST.indexOf(sysId);
              const y2 = 30 + sIdx * 50;
              const d = `M 235 ${y1} C 410 ${y1}, 450 ${y2}, 625 ${y2}`;
              if (!isActiveAct) {
                return (
                  <path
                    key={`${act.id}-${sysId}`}
                    d={d}
                    fill="none"
                    stroke="rgba(148,163,184,0.12)"
                    strokeWidth="1.2"
                  />
                );
              }
              return (
                <g key={`${act.id}-${sysId}`}>
                  <path
                    d={d}
                    fill="none"
                    stroke={act.accent}
                    strokeOpacity="0.45"
                    strokeWidth="3"
                  />
                  <path
                    d={d}
                    fill="none"
                    stroke="#E0F2FE"
                    strokeWidth="2.2"
                    strokeDasharray="8 8"
                    className="animate-dash-flow"
                  />
                </g>
              );
            });
          })}

          {/* Left Column: 6 Lifestyle Activity Nodes */}
          {NETWORK_ACTIVITIES.map((act, idx) => {
            const y = 10 + idx * 50;
            const isSelected = act.id === active.id;
            return (
              <g
                key={act.id}
                onClick={() => handleSelectActivity(act)}
                className="cursor-pointer"
              >
                <rect
                  x="15"
                  y={y}
                  width="220"
                  height="40"
                  rx="10"
                  fill={isSelected ? '#0F2454' : '#0B1633'}
                  stroke={isSelected ? act.accent : 'rgba(148,163,184,0.3)'}
                  strokeWidth={isSelected ? '2' : '1'}
                />
                <circle cx="33" cy={y + 20} r="4.5" fill={act.accent} />
                <text
                  x="46"
                  y={y + 18}
                  fill="#F8FAFC"
                  fontSize="12"
                  fontWeight="700"
                >
                  {act.label}
                </text>
                <text
                  x="46"
                  y={y + 32}
                  fill="#94A3B8"
                  fontSize="10"
                >
                  {act.getMetric(currentEntry)}
                </text>
              </g>
            );
          })}

          {/* Right Column: 6 Body System Nodes */}
          {SYSTEM_LIST.map((sysId, idx) => {
            const y = 10 + idx * 50;
            const meta = SYSTEM_META[sysId];
            const isConnected = active.connectedSystems.includes(sysId);
            return (
              <g
                key={sysId}
                onClick={() => onExploreSystem(sysId)}
                className="cursor-pointer"
              >
                <rect
                  x="625"
                  y={y}
                  width="220"
                  height="40"
                  rx="10"
                  fill={isConnected ? '#0F2454' : '#0B1633'}
                  stroke={isConnected ? active.accent : 'rgba(148,163,184,0.28)'}
                  strokeWidth={isConnected ? '2' : '1'}
                />
                <circle
                  cx="643"
                  cy={y + 20}
                  r="4.5"
                  fill={isConnected ? active.accent : '#64748B'}
                />
                <text
                  x="656"
                  y={y + 24}
                  fill={isConnected ? '#FFFFFF' : '#CBD5E1'}
                  fontSize="12"
                  fontWeight="700"
                >
                  {meta.name}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Selected Activity Explanation + Highlight Sync */}
      <div className="rounded-xl border border-slate-700/80 bg-[#0A1633] p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-display font-bold text-white">{active.label}</span>
            <span className="text-slate-500">→</span>
            <span className="text-cyan-300 font-semibold">
              {active.connectedSystems.map((s) => SYSTEM_META[s].shortLabel).join(' + ')}
            </span>
            <span className="text-slate-500">·</span>
            <span className="font-semibold" style={{ color: tone.hex }}>
              {tone.label}
            </span>
          </div>
          <p className="text-xs text-slate-200 leading-relaxed max-w-3xl">
            {active.getRelationship(currentEntry)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onHighlightSystems(active.connectedSystems, active.label)}
            className="px-3.5 py-2 rounded-xl bg-cyan-500/15 border border-cyan-400/40 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25 cursor-pointer whitespace-nowrap"
          >
            Highlight on 3D Body
          </button>
          {active.connectedSystems.slice(0, 2).map((sysId) => (
            <button
              key={sysId}
              type="button"
              onClick={() => onExploreSystem(sysId)}
              className="px-3 py-2 rounded-xl bg-[#0F2147] border border-slate-700 text-xs font-semibold text-white hover:border-cyan-400/50 cursor-pointer whitespace-nowrap"
            >
              {SYSTEM_META[sysId].shortLabel}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
};
