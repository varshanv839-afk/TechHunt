import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowDownRight,
  ArrowUpRight,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Sliders,
  Sparkles,
} from 'lucide-react';
import {
  evaluateTwinModel,
  STATE_VISUALS,
  SYSTEM_META,
} from '../../engine/physiologyEngine';
import type {
  BodySystemId,
  EatingPattern,
  LifestyleEntry,
  ScenarioCompareResponse,
  TwinModelOutput,
} from '../../types/bodyverse';

interface WhatIfBodySimulatorProps {
  currentEntry: LifestyleEntry;
  currentModel: TwinModelOutput;
  demoTriggerCount?: number;
  onHighlightSystems: (systems: BodySystemId[], label: string) => void;
  onExploreSystem: (systemId: BodySystemId) => void;
  onModifiedEntryChange?: (entry: LifestyleEntry) => void;
}

export const WhatIfBodySimulator: React.FC<WhatIfBodySimulatorProps> = ({
  currentEntry,
  currentModel,
  demoTriggerCount = 0,
  onHighlightSystems,
  onExploreSystem,
  onModifiedEntryChange,
}) => {
  const [sleepHours, setSleepHours] = useState<number>(Math.min(10, Math.max(4, Number((currentEntry.sleepHours + 2).toFixed(1)))));
  const [activityDurationMin, setActivityDurationMin] = useState<number>(Math.min(120, currentEntry.activityDurationMin + 20));
  const [nutritionQuality, setNutritionQuality] = useState<number>(Math.min(10, currentEntry.nutritionQuality + 1));
  const [eatingPattern, setEatingPattern] = useState<EatingPattern>('regular_balanced');
  const [stressLevel, setStressLevel] = useState<number>(Math.max(1, currentEntry.stressLevel - 3));
  const [waterLiters, setWaterLiters] = useState<number>(Math.min(4.5, Number((currentEntry.waterLiters + 0.5).toFixed(1))));

  const [comparedActive, setComparedActive] = useState<boolean>(false);
  const [aiComparison, setAiComparison] = useState<ScenarioCompareResponse | null>(null);
  const [aiLoading, setAiLoading] = useState<boolean>(false);
  const [aiError, setAiError] = useState<string | null>(null);

  useEffect(() => {
    setSleepHours(Math.min(10, Math.max(4, Number((currentEntry.sleepHours + 2).toFixed(1)))));
    setActivityDurationMin(Math.min(120, currentEntry.activityDurationMin + 20));
    setNutritionQuality(Math.min(10, currentEntry.nutritionQuality + 1));
    setEatingPattern('regular_balanced');
    setStressLevel(Math.max(1, currentEntry.stressLevel - 3));
    setWaterLiters(Math.min(4.5, Number((currentEntry.waterLiters + 0.5).toFixed(1))));
    setComparedActive(false);
    setAiComparison(null);
    setAiError(null);
  }, [currentEntry.date, currentEntry.sleepHours, currentEntry.stressLevel, currentEntry.activityDurationMin]);

  const modifiedEntry: LifestyleEntry = useMemo(
    () => ({
      ...currentEntry,
      sleepHours,
      sleepQuality: Math.min(10, Math.max(3, Math.round(sleepHours + 1))),
      recoveryFeeling: sleepHours >= 7.5 ? 'restorative' : sleepHours >= 6 ? 'moderate' : 'fragmented',
      activityDurationMin,
      activityIntensity:
        activityDurationMin >= 45
          ? 'vigorous'
          : activityDurationMin >= 25
            ? 'moderate'
            : activityDurationMin >= 10
              ? 'light'
              : 'sedentary',
      nutritionQuality,
      eatingPattern,
      stressLevel,
      dailyPressure: stressLevel >= 7 ? 'high' : stressLevel >= 4 ? 'moderate' : 'low',
      waterLiters,
    }),
    [currentEntry, sleepHours, activityDurationMin, nutritionQuality, eatingPattern, stressLevel, waterLiters]
  );

  const modifiedModel = useMemo(() => evaluateTwinModel(modifiedEntry), [modifiedEntry]);

  useEffect(() => {
    onModifiedEntryChange?.(modifiedEntry);
  }, [modifiedEntry, onModifiedEntryChange]);

  const systemDiffs = useMemo(
    () =>
      Object.values(currentModel.systems).map((curSys) => {
        const modSys = modifiedModel.systems[curSys.systemId];
        return {
          systemId: curSys.systemId,
          name: curSys.name,
          shortLabel: curSys.shortLabel,
          currentVal: curSys.estimatedAlignment,
          modifiedVal: modSys.estimatedAlignment,
          delta: modSys.estimatedAlignment - curSys.estimatedAlignment,
          currentState: curSys.state,
          modifiedState: modSys.state,
          modifiedResponse: modSys.internalResponse,
        };
      }),
    [currentModel, modifiedModel]
  );

  const topImpactedSystems = useMemo(
    () =>
      [...systemDiffs]
        .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
        .slice(0, 3)
        .map((s) => s.systemId),
    [systemDiffs]
  );

  const runCompareScenarios = async () => {
    setComparedActive(true);
    setAiLoading(true);
    setAiError(null);
    onHighlightSystems(topImpactedSystems, 'What-If Simulator Shift');

    try {
      const resp = await fetch('/api/ai/compare-scenarios', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentEntry,
          modifiedEntry,
          currentModel,
          modifiedModel,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Failed to generate scenario comparison.');
      setAiComparison(data as ScenarioCompareResponse);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to reach Gemini scenario comparison.');
    } finally {
      setAiLoading(false);
    }
  };

  useEffect(() => {
    if (demoTriggerCount > 0) {
      setSleepHours(8.0);
      setActivityDurationMin(45);
      setNutritionQuality(9);
      setEatingPattern('regular_balanced');
      setStressLevel(3);
      setWaterLiters(2.6);
      setComparedActive(true);
    }
  }, [demoTriggerCount]);

  const overallDelta = modifiedModel.overallBalanceEstimate - currentModel.overallBalanceEstimate;

  return (
    <section
      id="what-if-simulator"
      className="rounded-2xl border border-cyan-400/25 bg-[#081229]/85 backdrop-blur-md p-6 space-y-6"
    >
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-800 pb-5">
        <div>
          <div className="text-xs font-medium text-cyan-300 mb-1 flex items-center gap-1.5">
            <Sliders className="w-3.5 h-3.5" />
            What-If Body Simulator
          </div>
          <h2 className="font-display text-xl font-bold text-white tracking-tight">
            Test Lifestyle Changes &amp; Compare Physiological Scenarios
          </h2>
          <p className="text-xs text-slate-300 mt-1 max-w-2xl">
            Adjust sleep, physical activity, nutrition, stress, or hydration to simulate how your Digital Twin estimates may respond, then run a Gemini AI side-by-side comparison.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              setSleepHours(currentEntry.sleepHours);
              setActivityDurationMin(currentEntry.activityDurationMin);
              setNutritionQuality(currentEntry.nutritionQuality);
              setEatingPattern(currentEntry.eatingPattern);
              setStressLevel(currentEntry.stressLevel);
              setWaterLiters(currentEntry.waterLiters);
              setComparedActive(false);
              setAiComparison(null);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#0C1B3D] border border-slate-700 text-xs font-semibold text-slate-200 hover:border-slate-500 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Match Current
          </button>

          <button
            type="button"
            disabled={aiLoading}
            onClick={runCompareScenarios}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white text-xs font-bold disabled:opacity-55 cursor-pointer whitespace-nowrap shadow-[0_0_24px_rgba(6,182,212,0.28)]"
          >
            {aiLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            COMPARE SCENARIOS
          </button>
        </div>
      </div>

      {/* Explicit Simulated Estimate Notice */}
      <div className="rounded-xl border border-amber-400/25 bg-amber-950/20 px-4 py-2.5 flex items-start gap-2.5 text-xs text-amber-100">
        <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
        <span>
          <strong className="text-white">Simulated Educational Estimates:</strong>{' '}
          All What-If outputs represent hypothetical lifestyle-to-system relationships, not measured medical changes or clinical predictions.
        </span>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Left: Interactive Parameter Controls */}
        <div className="xl:col-span-5 rounded-xl border border-slate-700/80 bg-[#0A1633]/95 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-white">Modified Scenario Controls</span>
            <div className="flex flex-wrap gap-1.5">
              {[
                {
                  label: 'Restorative Day',
                  apply: () => {
                    setSleepHours(8.5);
                    setActivityDurationMin(45);
                    setNutritionQuality(9);
                    setEatingPattern('regular_balanced');
                    setStressLevel(3);
                    setWaterLiters(2.6);
                  },
                },
                {
                  label: 'High-Stress Sprint',
                  apply: () => {
                    setSleepHours(5.0);
                    setActivityDurationMin(15);
                    setNutritionQuality(5);
                    setEatingPattern('rushed_irregular');
                    setStressLevel(9);
                    setWaterLiters(1.2);
                  },
                },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={preset.apply}
                  className="px-2.5 py-1 rounded-lg bg-[#11234A] border border-cyan-400/25 text-[11px] font-medium text-cyan-200 hover:bg-[#173063] cursor-pointer"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3.5 text-xs">
            <label className="block">
              <div className="flex justify-between text-slate-200 font-medium mb-1">
                <span>Sleep Duration</span>
                <span className="font-mono-tabular text-cyan-300 font-bold">{sleepHours} hrs</span>
              </div>
              <input
                type="range"
                min={3.5}
                max={10.5}
                step={0.5}
                value={sleepHours}
                onChange={(e) => setSleepHours(Number(e.target.value))}
                className="w-full accent-cyan-400 cursor-pointer"
              />
            </label>

            <label className="block">
              <div className="flex justify-between text-slate-200 font-medium mb-1">
                <span>Physical Activity</span>
                <span className="font-mono-tabular text-red-300 font-bold">{activityDurationMin} min</span>
              </div>
              <input
                type="range"
                min={0}
                max={120}
                step={5}
                value={activityDurationMin}
                onChange={(e) => setActivityDurationMin(Number(e.target.value))}
                className="w-full accent-red-400 cursor-pointer"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block">
                <span className="text-slate-200 font-medium block mb-1">Nutrition Pattern</span>
                <select
                  value={eatingPattern}
                  onChange={(e) => setEatingPattern(e.target.value as EatingPattern)}
                  className="w-full px-3 py-2 rounded-xl bg-[#071024] border border-slate-700 text-xs text-white"
                >
                  <option value="regular_balanced">Regular &amp; Balanced</option>
                  <option value="rushed_irregular">Rushed / Irregular</option>
                  <option value="late_heavy">Late &amp; Heavy</option>
                  <option value="light_skipped">Light / Skipped</option>
                </select>
              </label>

              <label className="block">
                <div className="flex justify-between text-slate-200 font-medium mb-1">
                  <span>Nutrition Quality</span>
                  <span className="font-mono-tabular text-teal-300 font-bold">{nutritionQuality}/10</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={10}
                  value={nutritionQuality}
                  onChange={(e) => setNutritionQuality(Number(e.target.value))}
                  className="w-full mt-2 accent-teal-400 cursor-pointer"
                />
              </label>
            </div>

            <label className="block">
              <div className="flex justify-between text-slate-200 font-medium mb-1">
                <span>Stress Level</span>
                <span className="font-mono-tabular text-violet-300 font-bold">{stressLevel}/10</span>
              </div>
              <input
                type="range"
                min={1}
                max={10}
                value={stressLevel}
                onChange={(e) => setStressLevel(Number(e.target.value))}
                className="w-full accent-violet-400 cursor-pointer"
              />
            </label>

            <label className="block">
              <div className="flex justify-between text-slate-200 font-medium mb-1">
                <span>Hydration</span>
                <span className="font-mono-tabular text-sky-300 font-bold">{waterLiters} L</span>
              </div>
              <input
                type="range"
                min={0.5}
                max={4.5}
                step={0.1}
                value={waterLiters}
                onChange={(e) => setWaterLiters(Number(e.target.value))}
                className="w-full accent-sky-400 cursor-pointer"
              />
            </label>
          </div>
        </div>

        {/* Right: Side-by-Side Scenario Comparison + AI Explanation */}
        <div className="xl:col-span-7 space-y-4">
          {/* Side-by-Side Header Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-xl border border-slate-700/80 bg-[#0A1633] p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-300">Current Lifestyle Scenario</span>
                <span className="font-mono-tabular text-lg font-bold text-white">
                  {currentModel.overallBalanceEstimate}%
                </span>
              </div>
              <div className="text-[11px] text-slate-400 font-mono-tabular">
                {currentEntry.sleepHours}h sleep · {currentEntry.activityDurationMin}m activity · Stress {currentEntry.stressLevel}/10 · {currentEntry.waterLiters}L · Nutrition {currentEntry.nutritionQuality}/10
              </div>
            </div>

            <div className="rounded-xl border border-cyan-400/40 bg-[#0D1E42] p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-cyan-300">Modified Lifestyle Scenario</span>
                <div className="flex items-center gap-1.5">
                  <span className="font-mono-tabular text-lg font-bold text-white">
                    {modifiedModel.overallBalanceEstimate}%
                  </span>
                  <span
                    className={`inline-flex items-center text-xs font-mono-tabular font-bold ${
                      overallDelta >= 0 ? 'text-emerald-300' : 'text-red-300'
                    }`}
                  >
                    {overallDelta >= 0 ? `+${overallDelta}%` : `${overallDelta}%`}
                  </span>
                </div>
              </div>
              <div className="text-[11px] text-slate-300 font-mono-tabular">
                {modifiedEntry.sleepHours}h sleep · {modifiedEntry.activityDurationMin}m activity · Stress {modifiedEntry.stressLevel}/10 · {modifiedEntry.waterLiters}L · Nutrition {modifiedEntry.nutritionQuality}/10
              </div>
            </div>
          </div>

          {/* Side-by-Side Visual Bar Comparison Across All 6 Systems */}
          <div className="rounded-xl border border-slate-700/80 bg-[#0A1633]/95 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-white">
                Estimated System Alignment Comparison (Non-Diagnostic)
              </span>
              <button
                type="button"
                onClick={() => onHighlightSystems(topImpactedSystems, 'What-If Simulator Impact')}
                className="text-[11px] font-semibold text-cyan-300 hover:underline cursor-pointer"
              >
                Highlight Most Impacted on 3D Twin
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {systemDiffs.map((item) => {
                const modVis = STATE_VISUALS[item.modifiedState];
                return (
                  <button
                    key={item.systemId}
                    type="button"
                    onClick={() => onExploreSystem(item.systemId)}
                    className="rounded-xl border border-slate-800 bg-[#071024] hover:border-cyan-400/40 p-3 text-left transition-colors cursor-pointer space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-white">{item.shortLabel}</span>
                      <span className="inline-flex items-center gap-1 font-mono-tabular font-bold">
                        <span className="text-slate-400">{item.currentVal}%</span>
                        <span className="text-slate-500">→</span>
                        <span style={{ color: modVis.hex }}>{item.modifiedVal}%</span>
                        <span className={item.delta >= 0 ? 'text-emerald-300' : 'text-red-300'}>
                          {item.delta > 0 ? (
                            <ArrowUpRight className="w-3.5 h-3.5 inline" />
                          ) : item.delta < 0 ? (
                            <ArrowDownRight className="w-3.5 h-3.5 inline" />
                          ) : null}
                          {item.delta >= 0 ? `+${item.delta}` : item.delta}
                        </span>
                      </span>
                    </div>

                    <div className="space-y-1">
                      <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-slate-500"
                          style={{ width: `${item.currentVal}%` }}
                        />
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{ width: `${item.modifiedVal}%`, backgroundColor: modVis.hex }}
                        />
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Gemini AI Scenario Explanation */}
          <div className="rounded-xl border border-violet-400/30 bg-[#0B1734] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-violet-200 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-violet-300" />
                AI Scenario Explanation (Gemini)
              </span>
              {comparedActive && !aiLoading && (
                <button
                  type="button"
                  onClick={runCompareScenarios}
                  className="text-[11px] font-semibold text-cyan-300 hover:underline cursor-pointer"
                >
                  Re-run Comparison
                </button>
              )}
            </div>

            {aiError && (
              <div className="rounded-xl border border-red-400/40 bg-red-950/40 p-3 flex items-center justify-between gap-3 text-xs text-red-200">
                <span className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                  {aiError}
                </span>
                <button
                  type="button"
                  onClick={runCompareScenarios}
                  className="px-3 py-1 rounded-lg bg-red-500/20 border border-red-400/40 text-white font-semibold shrink-0 cursor-pointer"
                >
                  Retry
                </button>
              </div>
            )}

            {aiLoading ? (
              <div className="space-y-2 py-1">
                <div className="h-4 w-2/3 bg-slate-800 rounded animate-pulse" />
                <div className="h-12 w-full bg-slate-800 rounded animate-pulse" />
              </div>
            ) : aiComparison ? (
              <div className="space-y-2.5 text-xs">
                <div className="font-display text-sm font-bold text-white">
                  {aiComparison.comparisonHeadline}
                </div>
                <p className="text-slate-200 leading-relaxed">{aiComparison.physiologicalSummary}</p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {(aiComparison.mostImpactedSystems ?? []).map((sysId) => (
                    <button
                      key={sysId}
                      type="button"
                      onClick={() => onExploreSystem(sysId)}
                      className="px-2.5 py-1 rounded-lg bg-cyan-500/15 border border-cyan-400/35 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/25 cursor-pointer"
                    >
                      {SYSTEM_META[sysId]?.shortLabel ?? sysId}
                    </button>
                  ))}
                </div>
                <div className="rounded-lg bg-[#071024] border border-slate-800 p-2.5 text-slate-200">
                  <strong className="text-amber-300">Practical Takeaway:</strong> {aiComparison.practicalTakeaway}
                </div>
                <p className="text-[11px] text-slate-400">{aiComparison.uncertaintyNote}</p>
              </div>
            ) : (
              <p className="text-xs text-slate-300 leading-relaxed">
                Adjust any slider on the left and click <strong className="text-white">COMPARE SCENARIOS</strong> to generate a Gemini physiological comparison between your current routine and the modified lifestyle scenario.
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
