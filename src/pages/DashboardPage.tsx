import React from 'react';
import {
  Activity,
  ArrowRight,
  Brain,
  Droplets,
  FileText,
  Flame,
  GitBranch,
  MessageSquare,
  Moon,
  RefreshCw,
  Sliders,
  Sparkles,
  Utensils,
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
import heroTwinImg from '../assets/images/hero_digital_twin_lab_1796617015811.jpg';
import { STATE_VISUALS } from '../engine/physiologyEngine';
import type {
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
  onNavigate: (section: NavSection) => void;
  onExploreSystem: (systemId: BodySystemId) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  userName,
  currentEntry,
  entries,
  twinModel,
  dailyInsight,
  insightLoading,
  insightError,
  onRefreshInsight,
  onNavigate,
  onExploreSystem,
}) => {
  const formattedDate = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  const weeklyChartData = [...entries]
    .slice(0, 7)
    .reverse()
    .map((e) => ({
      day: e.date.slice(5),
      sleepHours: e.sleepHours,
      stressLevel: e.stressLevel,
      activityMin: e.activityDurationMin,
      nutritionQuality: e.nutritionQuality,
    }));

  const strainedCount = Object.values(twinModel.systems).filter((s) => s.state === 'strained').length;
  const supportedCount = Object.values(twinModel.systems).filter((s) => s.state === 'supported').length;

  return (
    <div className="space-y-6">
      {/* A. Welcome Section */}
      <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        <div className="lg:col-span-8 p-6 md:p-7 flex flex-col justify-between gap-5">
          <div>
            <div className="text-xs font-medium text-[#2563EB] mb-1.5">
              {formattedDate} · Daily Digital Twin Overview
            </div>
            <h1 className="font-display text-2xl md:text-3xl font-bold tracking-tight text-[#0B1B36]">
              Welcome back, {userName}
            </h1>
            <p className="text-sm text-slate-600 mt-2 max-w-2xl leading-relaxed">
              Today’s habits reflect an estimated{' '}
              <span className="font-semibold text-[#0B1B36] font-mono-tabular">
                {twinModel.overallBalanceEstimate}%
              </span>{' '}
              whole-body alignment across six physiological systems —{' '}
              <span className="font-medium text-emerald-700">{supportedCount} positive</span> and{' '}
              <span className="font-medium text-[#DC2626]">{strainedCount} needing attention</span>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('twin')}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#0B1B36] text-white text-xs font-semibold rounded-xl hover:bg-[#162C54] transition-colors cursor-pointer"
            >
              Open 3D Human Digital Twin
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('input')}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-slate-100 text-[#0B1B36] text-xs font-semibold rounded-xl hover:bg-slate-200 transition-colors cursor-pointer"
            >
              <Sliders className="w-3.5 h-3.5" />
              Update Today’s Lifestyle
            </button>
            <button
              type="button"
              onClick={() => onNavigate('analysis')}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-200 text-[#0B1B36] text-xs font-semibold rounded-xl hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#C28A14]" />
              Run AI Body Analysis
            </button>
          </div>
        </div>

        <div className="lg:col-span-4 relative min-h-[190px] bg-slate-100">
          <img
            src={heroTwinImg}
            alt="BODYVERSE Digital Twin Visualization"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0B1B36]/80 via-[#0B1B36]/20 to-transparent flex items-end p-5">
            <div className="text-white">
              <div className="text-[11px] font-medium text-blue-200">Active Twin Estimate</div>
              <div className="font-display text-lg font-bold">
                Activity Readiness {twinModel.activityScoreEstimate}%
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* B. Lifestyle Overview */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-bold text-[#0B1B36]">
            Today’s Lifestyle Overview
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('input')}
            className="text-xs font-medium text-[#2563EB] hover:underline cursor-pointer"
          >
            Edit entries ({currentEntry.date})
          </button>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3.5">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Nutrition</span>
              <Utensils className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="font-mono-tabular text-xl font-bold text-[#0B1B36]">
              {currentEntry.nutritionQuality}/10
            </div>
            <div className="text-[11px] text-slate-500 capitalize truncate">
              {currentEntry.eatingPattern.replace('_', ' ')}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Physical Activity</span>
              <Activity className="w-4 h-4 text-[#DC2626]" />
            </div>
            <div className="font-mono-tabular text-xl font-bold text-[#0B1B36]">
              {currentEntry.activityDurationMin} min
            </div>
            <div className="text-[11px] text-slate-500 capitalize truncate">
              {currentEntry.activityIntensity} · {currentEntry.activityType}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Sleep &amp; Recovery</span>
              <Moon className="w-4 h-4 text-[#2563EB]" />
            </div>
            <div className="font-mono-tabular text-xl font-bold text-[#0B1B36]">
              {currentEntry.sleepHours} hrs
            </div>
            <div className="text-[11px] text-slate-500 capitalize">
              Quality {currentEntry.sleepQuality}/10 · {currentEntry.recoveryFeeling}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Hydration</span>
              <Droplets className="w-4 h-4 text-sky-600" />
            </div>
            <div className="font-mono-tabular text-xl font-bold text-[#0B1B36]">
              {currentEntry.waterLiters} L
            </div>
            <div className="text-[11px] text-slate-500">
              {currentEntry.waterLiters >= 2 ? 'Steady hydration' : 'Below 2.0L target'}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Stress</span>
              <Flame className="w-4 h-4 text-[#DC2626]" />
            </div>
            <div className="font-mono-tabular text-xl font-bold text-[#0B1B36]">
              {currentEntry.stressLevel}/10
            </div>
            <div className="text-[11px] text-slate-500 capitalize">
              {currentEntry.dailyPressure} pressure · {currentEntry.mood}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Mental Focus</span>
              <Brain className="w-4 h-4 text-[#C28A14]" />
            </div>
            <div className="font-mono-tabular text-xl font-bold text-[#0B1B36]">
              {currentEntry.mentalFocus}/10
            </div>
            <div className="text-[11px] text-slate-500">
              {currentEntry.screenTimeHours}h screens · {currentEntry.concentrationBlocks} focus blocks
            </div>
          </div>
        </div>
      </section>

      {/* C. Body System Overview */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-base font-bold text-[#0B1B36]">
              Six Physiological Systems Overview
            </h2>
            <p className="text-xs text-slate-500">
              Estimated lifestyle alignment indicators (not medical measurements). Select any system to inspect in 3D.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {Object.values(twinModel.systems).map((sys) => {
            const vis = STATE_VISUALS[sys.state];
            return (
              <div
                key={sys.systemId}
                className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between gap-4 hover:border-slate-300 transition-colors"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-sm font-bold text-[#0B1B36]">{sys.name}</h3>
                    <span
                      className={`px-2.5 py-0.5 rounded-lg text-[11px] font-semibold border ${vis.bgClass} ${vis.textClass} ${vis.borderClass}`}
                    >
                      {sys.stateLabel}
                    </span>
                  </div>

                  <p className="text-xs text-slate-600 leading-relaxed">{sys.internalResponse}</p>

                  <div className="text-[11px] text-slate-500">
                    <span className="font-semibold text-slate-700">Linked habits: </span>
                    {sys.relevantFactors.join(' · ')}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                  <span className="font-mono-tabular text-xs font-semibold text-[#0B1B36]">
                    Est. Alignment {sys.estimatedAlignment}%
                  </span>
                  <button
                    type="button"
                    onClick={() => onExploreSystem(sys.systemId)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:underline cursor-pointer"
                  >
                    Explore in 3D
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* D. AI Daily Insight + E. Weekly Lifestyle Trends */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <section className="xl:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#C28A14]" />
                <h2 className="font-display text-base font-bold text-[#0B1B36]">
                  AI Daily Insight
                </h2>
              </div>
              <button
                type="button"
                disabled={insightLoading}
                onClick={onRefreshInsight}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-semibold text-[#0B1B36] disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw className={`w-3 h-3 ${insightLoading ? 'animate-spin' : ''}`} />
                {insightLoading ? 'Generating...' : 'Refresh Insight'}
              </button>
            </div>

            {insightError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                {insightError}
              </div>
            )}

            {insightLoading && !dailyInsight ? (
              <div className="space-y-2.5 py-2">
                <div className="h-4 w-3/4 bg-slate-100 rounded animate-pulse" />
                <div className="h-16 w-full bg-slate-100 rounded animate-pulse" />
              </div>
            ) : dailyInsight ? (
              <div className="space-y-3">
                <h3 className="text-sm font-bold text-[#0B1B36]">{dailyInsight.headline}</h3>
                <p className="text-xs text-slate-600 leading-relaxed">{dailyInsight.explanation}</p>
                <div className="bg-slate-50 border border-slate-100 rounded-xl p-3 text-xs">
                  <span className="font-semibold text-[#2563EB]">Suggested Focus: </span>
                  <span className="text-slate-700">{dailyInsight.focusHabit}</span>
                </div>
                <p className="text-[11px] text-slate-500">{dailyInsight.epistemicNote}</p>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-slate-600 leading-relaxed">
                  Click Refresh Insight to let Gemini synthesize how today’s{' '}
                  <strong className="text-[#0B1B36]">{currentEntry.sleepHours}h sleep</strong>,{' '}
                  <strong className="text-[#0B1B36]">{currentEntry.activityDurationMin}m movement</strong>, and{' '}
                  <strong className="text-[#0B1B36]">stress ({currentEntry.stressLevel}/10)</strong> connect to your six body systems.
                </p>
                <button
                  type="button"
                  onClick={onRefreshInsight}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#2563EB] text-white text-xs font-semibold rounded-xl hover:bg-blue-700 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Generate AI Daily Insight
                </button>
              </div>
            )}
          </div>

          {/* F. Quick Actions */}
          <div className="pt-4 border-t border-slate-100 space-y-2">
            <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
              Quick Actions
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onNavigate('connections')}
                className="flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium text-[#0B1B36] hover:bg-slate-50 cursor-pointer"
              >
                <GitBranch className="w-3.5 h-3.5 text-[#2563EB]" />
                Body Connections
              </button>
              <button
                type="button"
                onClick={() => onNavigate('assistant')}
                className="flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium text-[#0B1B36] hover:bg-slate-50 cursor-pointer"
              >
                <MessageSquare className="w-3.5 h-3.5 text-[#C28A14]" />
                Ask BODYVERSE AI
              </button>
              <button
                type="button"
                onClick={() => onNavigate('evolution')}
                className="flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium text-[#0B1B36] hover:bg-slate-50 cursor-pointer"
              >
                <Activity className="w-3.5 h-3.5 text-emerald-600" />
                Body Evolution
              </button>
              <button
                type="button"
                onClick={() => onNavigate('reports')}
                className="flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium text-[#0B1B36] hover:bg-slate-50 cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5 text-[#DC2626]" />
                Weekly Report PDF
              </button>
            </div>
          </div>
        </section>

        {/* E. Weekly Lifestyle Trends */}
        <section className="xl:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
          <div>
            <h2 className="font-display text-base font-bold text-[#0B1B36]">
              Weekly Lifestyle Trends (Last 7 Days)
            </h2>
            <p className="text-xs text-slate-500">
              Sleep duration, perceived stress, physical activity minutes, and nutrition quality patterns.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <div className="text-xs font-semibold text-[#0B1B36] mb-2">
                Sleep Hours vs. Stress Level
              </div>
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={weeklyChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="day" tick={{ fontSize: 10, fill: '#64748B' }} />
                    <YAxis domain={[0, 10]} tick={{ fontSize: 10, fill: '#64748B' }} />
                    <Tooltip />
                    <Area
                      type="monotone"
                      dataKey="sleepHours"
                      name="Sleep (hrs)"
                      stroke="#2563EB"
                      fill="#2563EB"
                      fillOpacity={0.14}
                      strokeWidth={2}
                    />
                    <Area
                      type="monotone"
                      dataKey="stressLevel"
                      name="Stress (1-10)"
                      stroke="#DC2626"
                      fill="#DC2626"
                      fillOpacity={0.1}
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold text-[#0B1B36] mb-2">
                Physical Activity (min) &amp; Nutrition (/10)
              </div>
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={weeklyChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="day" tick={{ fontSize: 10, fill: '#64748B' }} />
                    <YAxis tick={{ fontSize: 10, fill: '#64748B' }} />
                    <Tooltip />
                    <Bar
                      dataKey="activityMin"
                      name="Activity (min)"
                      fill="#0B1B36"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="nutritionQuality"
                      name="Nutrition (1-10)"
                      fill="#C28A14"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
