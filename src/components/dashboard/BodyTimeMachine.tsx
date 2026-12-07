import React, { useMemo, useState } from 'react';
import { ArrowRight, Calendar, Clock, ShieldAlert } from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { evaluateTwinModel, STATE_VISUALS, SYSTEM_META } from '../../engine/physiologyEngine';
import type { BodySystemId, LifestyleEntry, TwinModelOutput } from '../../types/bodyverse';

type TimeScale = 'daily' | 'weekly' | 'monthly';
type HorizonMode = 'historical' | 'future';

interface BodyTimeMachineProps {
  entries: LifestyleEntry[];
  currentEntry: LifestyleEntry;
  currentModel: TwinModelOutput;
  simulatedEntry?: LifestyleEntry;
  onExploreSystem: (systemId: BodySystemId) => void;
  onOpenFullEvolution: () => void;
}

function avg(nums: number[]): number {
  if (nums.length === 0) return 0;
  return Number((nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(1));
}

export const BodyTimeMachine: React.FC<BodyTimeMachineProps> = ({
  entries,
  currentEntry,
  currentModel,
  simulatedEntry,
  onExploreSystem,
  onOpenFullEvolution,
}) => {
  const [scale, setScale] = useState<TimeScale>('daily');
  const [horizonMode, setHorizonMode] = useState<HorizonMode>('historical');

  const sortedAsc = useMemo(
    () => [...entries].sort((a, b) => a.date.localeCompare(b.date)),
    [entries]
  );

  const [selectedDayIdx, setSelectedDayIdx] = useState<number>(Math.max(0, sortedAsc.length - 1));
  const clampedIdx = Math.min(Math.max(0, selectedDayIdx), Math.max(0, sortedAsc.length - 1));
  const inspectedEntry = sortedAsc[clampedIdx] ?? currentEntry;
  const inspectedModel = useMemo(() => evaluateTwinModel(inspectedEntry), [inspectedEntry]);

  const weeklySlices = useMemo(() => {
    const cur7 = sortedAsc.slice(-7);
    const prev7 = sortedAsc.slice(Math.max(0, sortedAsc.length - 14), Math.max(0, sortedAsc.length - 7));
    const prior = prev7.length > 0 ? prev7 : cur7;
    return {
      sleepCur: avg(cur7.map((e) => e.sleepHours)),
      sleepPrev: avg(prior.map((e) => e.sleepHours)),
      actCur: avg(cur7.map((e) => e.activityDurationMin)),
      actPrev: avg(prior.map((e) => e.activityDurationMin)),
      stressCur: avg(cur7.map((e) => e.stressLevel)),
      stressPrev: avg(prior.map((e) => e.stressLevel)),
      waterCur: avg(cur7.map((e) => e.waterLiters)),
      waterPrev: avg(prior.map((e) => e.waterLiters)),
      nutCur: avg(cur7.map((e) => e.nutritionQuality)),
      nutPrev: avg(prior.map((e) => e.nutritionQuality)),
    };
  }, [sortedAsc]);

  const monthlySeries = useMemo(
    () =>
      sortedAsc.slice(-30).map((entry) => {
        const m = evaluateTwinModel(entry);
        return {
          date: entry.date.slice(5),
          alignment: m.overallBalanceEstimate,
          sleepHours: entry.sleepHours,
          stressLevel: entry.stressLevel,
        };
      }),
    [sortedAsc]
  );

  const simTarget = simulatedEntry ?? currentEntry;
  const simModel = useMemo(() => evaluateTwinModel(simTarget), [simTarget]);

  const futureProjections = [
    {
      horizon: '+30 Days',
      currentOutlook:
        currentModel.overallBalanceEstimate >= 72
          ? 'Sleep consistency and physical movement sustain steady energy and calmer stress recovery.'
          : 'Sustained short sleep or high stress keeps nervous and digestive resilience constrained.',
      simulatedOutlook:
        simModel.overallBalanceEstimate > currentModel.overallBalanceEstimate
          ? `Estimated alignment lifts toward ${simModel.overallBalanceEstimate}%, easing autonomic strain and improving recovery readiness.`
          : `Estimated alignment shifts toward ${simModel.overallBalanceEstimate}%, reflecting the simulated habit load.`,
    },
    {
      horizon: '+90 Days',
      currentOutlook:
        currentEntry.activityDurationMin >= 30
          ? 'Consistent activity builds muscular endurance and supportive cardiovascular circulation.'
          : 'Low physical exertion may gradually tighten posture and reduce stamina.',
      simulatedOutlook:
        simTarget.activityDurationMin >= 30 && simTarget.sleepHours >= 7
          ? 'Regular movement plus restorative sleep reinforces muscular tone, posture alignment, and calmer heart-lung recovery.'
          : 'Simulated lower recovery or movement signals higher structural and mental fatigue risk over a quarter.',
    },
    {
      horizon: '+1 Year',
      currentOutlook:
        'Long-term compounding of daily nutrition, sleep, and stress pacing shapes overall physiological adaptability.',
      simulatedOutlook:
        `Maintaining the modified profile sustains an estimated ${simModel.overallBalanceEstimate}% whole-body balance trajectory.`,
    },
  ];

  return (
    <section
      id="body-time-machine"
      className="rounded-2xl border border-cyan-400/20 bg-[#081229]/85 backdrop-blur-md p-6 space-y-5"
    >
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-800 pb-5">
        <div>
          <div className="text-xs font-medium text-cyan-300 mb-1 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" />
            Body Time Machine
          </div>
          <h2 className="font-display text-xl font-bold text-white tracking-tight">
            Explore Past Habit Patterns &amp; Hypothetical Future Trajectories
          </h2>
          <p className="text-xs text-slate-300 mt-1">
            Scrub across historical daily, weekly, and monthly records or preview illustrative future outlooks.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Historical vs Hypothetical Future Toggle */}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#050C1D] border border-slate-700/80">
            <button
              type="button"
              onClick={() => setHorizonMode('historical')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                horizonMode === 'historical' ? 'bg-blue-600 text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              Historical Records
            </button>
            <button
              type="button"
              onClick={() => setHorizonMode('future')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                horizonMode === 'future' ? 'bg-violet-600 text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              Hypothetical Future
            </button>
          </div>

          {horizonMode === 'historical' && (
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#050C1D] border border-slate-700/80">
              {(['daily', 'weekly', 'monthly'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setScale(t)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-colors cursor-pointer whitespace-nowrap ${
                    scale === t ? 'bg-cyan-500 text-slate-950' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={onOpenFullEvolution}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-300 hover:text-cyan-200 cursor-pointer whitespace-nowrap"
          >
            Full Evolution Page
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {horizonMode === 'historical' ? (
        <>
          {scale === 'daily' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-700/80 bg-[#0A1633] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-2 font-semibold text-white">
                    <Calendar className="w-4 h-4 text-cyan-300" />
                    Timeline Date Scrubber: <span className="font-mono-tabular text-cyan-300">{inspectedEntry.date}</span>
                  </span>
                  <span className="text-slate-400">
                    {inspectedEntry.dataSource === 'sample_demo' ? 'Demo Baseline Entry' : 'User Saved Entry'} · Est. Alignment{' '}
                    <strong className="font-mono-tabular text-white">{inspectedModel.overallBalanceEstimate}%</strong>
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={Math.max(0, sortedAsc.length - 1)}
                  value={clampedIdx}
                  onChange={(e) => setSelectedDayIdx(Number(e.target.value))}
                  className="w-full accent-cyan-400 cursor-pointer"
                />
                <div className="flex justify-between text-[11px] font-mono-tabular text-slate-400">
                  <span>{sortedAsc[0]?.date}</span>
                  <span>{sortedAsc[sortedAsc.length - 1]?.date}</span>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
                <div className="rounded-xl border border-slate-800 bg-[#071024] p-3">
                  <div className="text-slate-400">Sleep</div>
                  <div className="font-mono-tabular text-lg font-bold text-white mt-0.5">{inspectedEntry.sleepHours} hrs</div>
                </div>
                <div className="rounded-xl border border-slate-800 bg-[#071024] p-3">
                  <div className="text-slate-400">Activity</div>
                  <div className="font-mono-tabular text-lg font-bold text-white mt-0.5">{inspectedEntry.activityDurationMin} min</div>
                </div>
                <div className="rounded-xl border border-slate-800 bg-[#071024] p-3">
                  <div className="text-slate-400">Nutrition</div>
                  <div className="font-mono-tabular text-lg font-bold text-white mt-0.5">{inspectedEntry.nutritionQuality}/10</div>
                </div>
                <div className="rounded-xl border border-slate-800 bg-[#071024] p-3">
                  <div className="text-slate-400">Hydration</div>
                  <div className="font-mono-tabular text-lg font-bold text-white mt-0.5">{inspectedEntry.waterLiters} L</div>
                </div>
                <div className="rounded-xl border border-slate-800 bg-[#071024] p-3">
                  <div className="text-slate-400">Stress</div>
                  <div className="font-mono-tabular text-lg font-bold text-red-300 mt-0.5">{inspectedEntry.stressLevel}/10</div>
                </div>
                <div className="rounded-xl border border-slate-800 bg-[#071024] p-3">
                  <div className="text-slate-400">Focus</div>
                  <div className="font-mono-tabular text-lg font-bold text-amber-300 mt-0.5">{inspectedEntry.mentalFocus}/10</div>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                {Object.values(inspectedModel.systems).map((sys) => {
                  const vis = STATE_VISUALS[sys.state];
                  return (
                    <button
                      key={sys.systemId}
                      type="button"
                      onClick={() => onExploreSystem(sys.systemId)}
                      className="rounded-xl border border-slate-800 bg-[#0A1633] hover:border-cyan-400/45 p-3 text-left transition-colors cursor-pointer"
                    >
                      <div className="text-xs font-semibold text-white">{sys.shortLabel}</div>
                      <div className="font-mono-tabular text-sm font-bold mt-1" style={{ color: vis.hex }}>
                        {sys.estimatedAlignment}%
                      </div>
                      <div className="text-[10px] text-slate-400">{sys.stateLabel}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {scale === 'weekly' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5 text-xs">
              {[
                { label: 'Sleep Avg', cur: weeklySlices.sleepCur, prev: weeklySlices.sleepPrev, unit: 'hrs', higherBetter: true },
                { label: 'Activity Avg', cur: weeklySlices.actCur, prev: weeklySlices.actPrev, unit: 'min', higherBetter: true },
                { label: 'Nutrition Avg', cur: weeklySlices.nutCur, prev: weeklySlices.nutPrev, unit: '/10', higherBetter: true },
                { label: 'Hydration Avg', cur: weeklySlices.waterCur, prev: weeklySlices.waterPrev, unit: 'L', higherBetter: true },
                { label: 'Stress Avg', cur: weeklySlices.stressCur, prev: weeklySlices.stressPrev, unit: '/10', higherBetter: false },
              ].map((item) => {
                const delta = Number((item.cur - item.prev).toFixed(1));
                const good = item.higherBetter ? delta >= 0 : delta <= 0;
                return (
                  <div key={item.label} className="rounded-xl border border-slate-800 bg-[#0A1633] p-4 space-y-1.5">
                    <div className="text-slate-400">{item.label} (Last 7d)</div>
                    <div className="font-mono-tabular text-xl font-bold text-white">
                      {item.cur} {item.unit}
                    </div>
                    <div className={`font-mono-tabular text-[11px] font-semibold ${good ? 'text-emerald-300' : 'text-red-300'}`}>
                      {delta >= 0 ? `+${delta}` : delta} {item.unit} vs prior 7d
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {scale === 'monthly' && (
            <div className="space-y-3">
              <div className="text-xs text-slate-300">
                30-Day Longitudinal Trajectory — Estimated Twin Alignment (%) vs. Sleep &amp; Stress
              </div>
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={monthlySeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.14)" />
                    <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#94A3B8' }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: '#94A3B8' }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0A1633',
                        borderColor: 'rgba(56,189,248,0.35)',
                        borderRadius: '12px',
                        fontSize: '12px',
                        color: '#F8FAFC',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="alignment"
                      name="Est. Twin Alignment (%)"
                      stroke="#38BDF8"
                      fill="#38BDF8"
                      fillOpacity={0.18}
                      strokeWidth={2.5}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </>
      ) : (
        <div className="space-y-4">
          <div className="rounded-xl border border-violet-400/25 bg-violet-950/20 px-4 py-2.5 flex items-start gap-2.5 text-xs text-violet-100">
            <ShieldAlert className="w-4 h-4 text-violet-300 shrink-0 mt-0.5" />
            <span>
              Hypothetical future projections compare continuing your <strong className="text-white">Current Routine ({currentModel.overallBalanceEstimate}%)</strong> against adopting your <strong className="text-cyan-300">What-If Simulator Profile ({simModel.overallBalanceEstimate}%)</strong>. These are illustrative estimates, not medical forecasts.
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {futureProjections.map((stage) => (
              <div key={stage.horizon} className="rounded-xl border border-slate-700/80 bg-[#0A1633] p-4 space-y-3 text-xs">
                <div className="font-display text-base font-bold text-white">{stage.horizon}</div>
                <div className="space-y-1">
                  <div className="font-semibold text-slate-300">If Current Habits Continue</div>
                  <p className="text-slate-400 leading-relaxed">{stage.currentOutlook}</p>
                </div>
                <div className="pt-2 border-t border-slate-800 space-y-1">
                  <div className="font-semibold text-cyan-300">If Simulated Habits Adopted</div>
                  <p className="text-slate-200 leading-relaxed">{stage.simulatedOutlook}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
