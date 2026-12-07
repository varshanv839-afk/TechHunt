import React, { useMemo } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  PolarAngleAxis,
  PolarGrid,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowDownRight, ArrowUpRight, ShieldAlert } from 'lucide-react';
import {
  evaluateTwinModel,
  STATE_VISUALS,
} from '../engine/physiologyEngine';
import type { LifestyleEntry, TwinModelOutput } from '../types/bodyverse';

interface BodyEvolutionPageProps {
  entries: LifestyleEntry[];
  currentEntry: LifestyleEntry;
  currentModel: TwinModelOutput;
}

function avg(nums: number[]): number {
  if (nums.length === 0) return 0;
  return Number((nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(1));
}

export const BodyEvolutionPage: React.FC<BodyEvolutionPageProps> = ({
  entries,
  currentEntry,
  currentModel,
}) => {
  const sortedAsc = useMemo(
    () => [...entries].sort((a, b) => a.date.localeCompare(b.date)),
    [entries]
  );

  const recentWeek = useMemo(() => sortedAsc.slice(-7), [sortedAsc]);
  const prevWeek = useMemo(() => {
    const start = Math.max(0, sortedAsc.length - 14);
    const end = Math.max(0, sortedAsc.length - 7);
    const slice = sortedAsc.slice(start, end);
    return slice.length > 0 ? slice : recentWeek;
  }, [sortedAsc, recentWeek]);

  const weeklyComparison = useMemo(() => {
    const curSleep = avg(recentWeek.map((e) => e.sleepHours));
    const prevSleep = avg(prevWeek.map((e) => e.sleepHours));
    const curAct = avg(recentWeek.map((e) => e.activityDurationMin));
    const prevAct = avg(prevWeek.map((e) => e.activityDurationMin));
    const curStress = avg(recentWeek.map((e) => e.stressLevel));
    const prevStress = avg(prevWeek.map((e) => e.stressLevel));
    const curNut = avg(recentWeek.map((e) => e.nutritionQuality));
    const prevNut = avg(prevWeek.map((e) => e.nutritionQuality));
    const curWater = avg(recentWeek.map((e) => e.waterLiters));
    const prevWater = avg(prevWeek.map((e) => e.waterLiters));

    return [
      { label: 'Sleep Duration', unit: 'hrs', current: curSleep, previous: prevSleep, higherIsBetter: true },
      { label: 'Activity Time', unit: 'min', current: curAct, previous: prevAct, higherIsBetter: true },
      { label: 'Nutrition Balance', unit: '/10', current: curNut, previous: prevNut, higherIsBetter: true },
      { label: 'Hydration', unit: 'L', current: curWater, previous: prevWater, higherIsBetter: true },
      { label: 'Stress Level', unit: '/10', current: curStress, previous: prevStress, higherIsBetter: false },
    ];
  }, [recentWeek, prevWeek]);

  const monthlyTrendData = useMemo(
    () =>
      sortedAsc.slice(-30).map((entry) => {
        const m = evaluateTwinModel(entry);
        return {
          date: entry.date.slice(5),
          alignment: m.overallBalanceEstimate,
          sleepHours: entry.sleepHours,
          stressLevel: entry.stressLevel,
          activityMin: entry.activityDurationMin,
        };
      }),
    [sortedAsc]
  );

  const baselineModel = useMemo(() => {
    const baselineEntry = sortedAsc[0] ?? currentEntry;
    return evaluateTwinModel(baselineEntry);
  }, [sortedAsc, currentEntry]);

  const radarData = useMemo(
    () =>
      Object.values(currentModel.systems).map((sys) => ({
        system: sys.shortLabel,
        Current: sys.estimatedAlignment,
        Baseline: baselineModel.systems[sys.systemId].estimatedAlignment,
      })),
    [currentModel, baselineModel]
  );

  const positiveChanges = useMemo(() => {
    const list: string[] = [];
    weeklyComparison.forEach((item) => {
      const diff = Number((item.current - item.previous).toFixed(1));
      const improved = item.higherIsBetter ? diff > 0.1 : diff < -0.1;
      if (improved) {
        list.push(
          `${item.label} shifted favorably (${item.previous}${item.unit} ➔ ${item.current}${item.unit}).`
        );
      }
    });
    if (list.length === 0) {
      list.push('Consistency maintained across core daily habits compared with the previous week.');
    }
    return list;
  }, [weeklyComparison]);

  const attentionAreas = useMemo(() => {
    const list: string[] = [];
    if (currentEntry.sleepHours < 6.5) {
      list.push(`Short sleep duration (${currentEntry.sleepHours}h) may limit nervous and muscular overnight recovery.`);
    }
    if (currentEntry.stressLevel >= 7) {
      list.push(`Elevated stress (${currentEntry.stressLevel}/10) increases estimated cardiovascular and digestive strain.`);
    }
    if (currentEntry.screenTimeHours >= 8) {
      list.push(`High screen time (${currentEntry.screenTimeHours}h) adds static spinal posture load and mental fatigue.`);
    }
    if (currentEntry.waterLiters < 1.8) {
      list.push(`Lower hydration (${currentEntry.waterLiters}L) can dampen digestive comfort and daytime alertness.`);
    }
    if (list.length === 0) {
      list.push('No major strain spikes detected today; continue spacing screen breaks and protecting sleep consistency.');
    }
    return list;
  }, [currentEntry]);

  const longTermHorizons = [
    {
      horizon: 'Short-Term (1–4 Weeks)',
      estimate:
        currentEntry.stressLevel >= 7 || currentEntry.sleepHours < 6.5
          ? 'Autonomic alertness stays elevated while daytime focus and digestive rhythm fluctuate.'
          : 'Sleep-wake rhythm and hydration stabilize, supporting steadier daytime clarity and calm mood.',
      external:
        currentEntry.sleepHours >= 7
          ? 'Fresher morning appearance, relaxed facial/shoulder tension, and steadier upright posture.'
          : 'Subtle signs of fatigue, mild neck tightness after screen blocks, and uneven afternoon energy.',
    },
    {
      horizon: 'Medium-Term (3 Months)',
      estimate:
        currentEntry.activityDurationMin >= 30
          ? 'Regular physical activity reinforces cardiovascular pumping efficiency and muscular endurance.'
          : 'Low physical movement gradually reduces aerobic reserve and joint mobility.',
      external:
        currentEntry.activityDurationMin >= 30
          ? 'Visibly stronger postural alignment, improved muscle tone, and better physical stamina.'
          : 'Tendency toward rounded desk posture and earlier physical tiredness during exertion.',
    },
    {
      horizon: 'Long-Term (1 Year)',
      estimate:
        currentModel.overallBalanceEstimate >= 72
          ? 'Compounding positive lifestyle patterns build durable resilience across all six physiological systems.'
          : 'Unresolved sleep debt and high stress can accumulate fatigue across nervous and circulatory recovery.',
      external:
        currentModel.overallBalanceEstimate >= 72
          ? 'Sustained vitality, balanced structural posture, and adaptable physical readiness.'
          : 'Persistent tension patterns, lower muscular conditioning, and sluggish outward energy.',
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-[#2563EB] mb-1">
          Longitudinal Digital Twin Trends &amp; Projections
        </p>
        <h1 className="font-display text-2xl font-bold text-[#0B1B36]">
          Body Evolution
        </h1>
        <p className="text-xs text-slate-600 mt-0.5">
          Compare weekly habit averages, inspect 30-day lifestyle trajectories, and review potential long-term physical adaptations.
        </p>
      </div>

      {/* Explicit Estimate vs Actual Measurement Notice */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 flex items-start gap-3 text-xs text-slate-600">
        <ShieldAlert className="w-4 h-4 text-[#C28A14] shrink-0 mt-0.5" />
        <div>
          <strong className="text-[#0B1B36]">Estimated Projections vs. Actual Measurements:</strong>{' '}
          Duration, water intake, and habit logs come from your entries. Alignment scores, system states, and multi-month physical outlooks are{' '}
          <strong className="text-[#0B1B36]">educational lifestyle estimates</strong>—not clinical measurements or medical diagnoses.
        </div>
      </div>

      {/* Weekly Comparison Strip */}
      <section className="space-y-3">
        <h2 className="font-display text-base font-bold text-[#0B1B36]">
          Weekly Comparison (Current 7 Days vs. Previous 7 Days)
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
          {weeklyComparison.map((item) => {
            const diff = Number((item.current - item.previous).toFixed(1));
            const favorable = item.higherIsBetter ? diff >= 0 : diff <= 0;
            return (
              <div key={item.label} className="bg-white border border-slate-200 rounded-2xl p-4 space-y-1.5">
                <div className="text-xs text-slate-500">{item.label}</div>
                <div className="font-mono-tabular text-xl font-bold text-[#0B1B36]">
                  {item.current} {item.unit}
                </div>
                <div
                  className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                    favorable ? 'text-emerald-700' : 'text-[#DC2626]'
                  }`}
                >
                  {diff >= 0 ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
                  {diff >= 0 ? `+${diff}` : diff} {item.unit} vs prior wk
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Monthly Trends & Body System History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
          <div>
            <h2 className="font-display text-base font-bold text-[#0B1B36]">
              30-Day Monthly Trends
            </h2>
            <p className="text-xs text-slate-500">
              Estimated Digital Twin alignment (%) alongside sleep hours and stress levels over the past month.
            </p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthlyTrendData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#64748B' }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: '#64748B' }} />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="alignment"
                  name="Est. Twin Alignment (%)"
                  stroke="#2563EB"
                  fill="#2563EB"
                  fillOpacity={0.14}
                  strokeWidth={2.5}
                />
                <Area
                  type="monotone"
                  dataKey="activityMin"
                  name="Activity (min)"
                  stroke="#C28A14"
                  fill="#C28A14"
                  fillOpacity={0.08}
                  strokeWidth={1.8}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
          <div>
            <h2 className="font-display text-base font-bold text-[#0B1B36]">
              Body System Insight History
            </h2>
            <p className="text-xs text-slate-500">
              Latest Twin pattern compared against your earliest recorded day in this 30-day window.
            </p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radarData}>
                <PolarGrid stroke="#CBD5E1" />
                <PolarAngleAxis dataKey="system" tick={{ fontSize: 11, fill: '#0B1B36' }} />
                <Radar
                  name="Current"
                  dataKey="Current"
                  stroke="#2563EB"
                  fill="#2563EB"
                  fillOpacity={0.2}
                />
                <Radar
                  name="30d Ago Baseline"
                  dataKey="Baseline"
                  stroke="#94A3B8"
                  fill="#94A3B8"
                  fillOpacity={0.15}
                />
                <Tooltip />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Positive Changes vs Areas Needing Attention */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3">
          <h3 className="font-display text-base font-bold text-emerald-700">
            Positive Lifestyle Changes
          </h3>
          <ul className="space-y-2 text-xs text-slate-700 leading-relaxed">
            {positiveChanges.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="font-mono-tabular font-bold text-emerald-600">+</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3">
          <h3 className="font-display text-base font-bold text-[#DC2626]">
            Areas Needing Attention
          </h3>
          <ul className="space-y-2 text-xs text-slate-700 leading-relaxed">
            {attentionAreas.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="font-mono-tabular font-bold text-[#DC2626]">!</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Potential Long-Term Changes */}
      <section className="space-y-3">
        <h2 className="font-display text-base font-bold text-[#0B1B36]">
          Potential Long-Term Changes (Estimated Trajectory)
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {longTermHorizons.map((stage) => (
            <div key={stage.horizon} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3 text-xs">
              <h3 className="font-display text-sm font-bold text-[#0B1B36]">{stage.horizon}</h3>
              <div>
                <span className="font-semibold text-[#2563EB] block mb-0.5">Internal System Adaptation</span>
                <p className="text-slate-600 leading-relaxed">{stage.estimate}</p>
              </div>
              <div className="pt-2 border-t border-slate-100">
                <span className="font-semibold text-[#C28A14] block mb-0.5">External Physical Outlook</span>
                <p className="text-slate-600 leading-relaxed">{stage.external}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Six-System Historical Breakdown */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
        <h2 className="font-display text-base font-bold text-[#0B1B36]">
          Body System Status &amp; Outlook Summary
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Object.values(currentModel.systems).map((sys) => {
            const base = baselineModel.systems[sys.systemId];
            const delta = sys.estimatedAlignment - base.estimatedAlignment;
            const vis = STATE_VISUALS[sys.state];
            return (
              <div key={sys.systemId} className="border border-slate-200 rounded-xl p-4 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-sm font-bold text-[#0B1B36]">{sys.name}</span>
                  <span className="font-mono-tabular font-semibold" style={{ color: vis.hex }}>
                    {sys.estimatedAlignment}% ({delta >= 0 ? `+${delta}` : delta}% vs 30d)
                  </span>
                </div>
                <p className="text-slate-600 leading-relaxed">{sys.overTimeOutlook}</p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
