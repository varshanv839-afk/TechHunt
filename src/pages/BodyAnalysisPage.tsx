import React from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  RefreshCw,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { STATE_VISUALS, SYSTEM_META } from '../engine/physiologyEngine';
import type {
  BodyAnalysisResponse,
  BodySystemId,
  LifestyleEntry,
  TwinModelOutput,
} from '../types/bodyverse';

interface BodyAnalysisPageProps {
  currentEntry: LifestyleEntry;
  twinModel: TwinModelOutput;
  analysis: BodyAnalysisResponse | null;
  loading: boolean;
  error: string | null;
  onRunAnalysis: () => void;
  onExploreSystemIn3D: (sysId: BodySystemId) => void;
}

export const BodyAnalysisPage: React.FC<BodyAnalysisPageProps> = ({
  currentEntry,
  twinModel,
  analysis,
  loading,
  error,
  onRunAnalysis,
  onExploreSystemIn3D,
}) => {
  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#2563EB] mb-1">
            AI-Powered Lifestyle Physiology Interpretation
          </p>
          <h1 className="font-display text-2xl font-bold text-[#0B1B36]">
            Body Analysis
          </h1>
          <p className="text-xs text-slate-600 mt-0.5">
            Translates your daily habits into structured observations, body system links, pattern classifications, and practical adjustments.
          </p>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={onRunAnalysis}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#0B1B36] text-white text-xs font-semibold rounded-xl hover:bg-[#162C54] disabled:opacity-60 cursor-pointer self-start"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          {loading ? 'Analyzing Lifestyle...' : analysis ? 'Refresh AI Body Analysis' : 'Generate AI Body Analysis'}
        </button>
      </div>

      {/* Snapshot of analyzed entry */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 grid grid-cols-2 sm:grid-cols-6 gap-3 text-xs">
        <div>
          <span className="text-slate-500 block">Date</span>
          <span className="font-mono-tabular font-semibold text-[#0B1B36]">{currentEntry.date}</span>
        </div>
        <div>
          <span className="text-slate-500 block">Sleep</span>
          <span className="font-mono-tabular font-semibold text-[#0B1B36]">{currentEntry.sleepHours}h ({currentEntry.sleepQuality}/10)</span>
        </div>
        <div>
          <span className="text-slate-500 block">Activity</span>
          <span className="font-mono-tabular font-semibold text-[#0B1B36]">{currentEntry.activityDurationMin}m ({currentEntry.activityIntensity})</span>
        </div>
        <div>
          <span className="text-slate-500 block">Nutrition</span>
          <span className="font-mono-tabular font-semibold text-[#0B1B36]">{currentEntry.nutritionQuality}/10</span>
        </div>
        <div>
          <span className="text-slate-500 block">Hydration</span>
          <span className="font-mono-tabular font-semibold text-[#0B1B36]">{currentEntry.waterLiters} L</span>
        </div>
        <div>
          <span className="text-slate-500 block">Stress</span>
          <span className="font-mono-tabular font-semibold text-[#DC2626]">{currentEntry.stressLevel}/10</span>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-4 flex items-start gap-3 text-xs text-red-800">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <div className="font-semibold">Unable to generate Gemini Body Analysis</div>
            <p className="mt-0.5">{error}</p>
          </div>
        </div>
      )}

      {!analysis && !loading && (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-4">
          <Sparkles className="w-8 h-8 text-[#2563EB] mx-auto" />
          <h2 className="font-display text-lg font-bold text-[#0B1B36]">
            Analyze Your Lifestyle Through Your Digital Twin
          </h2>
          <p className="text-sm text-slate-600 max-w-xl mx-auto">
            Run Gemini AI analysis on your saved entry ({currentEntry.date}) to inspect positive and straining patterns across all six body systems without unmeasured clinical claims.
          </p>
          <button
            type="button"
            onClick={onRunAnalysis}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#2563EB] text-white text-xs font-semibold rounded-xl hover:bg-blue-700 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            Run AI Body Analysis
          </button>
        </div>
      )}

      {loading && (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 space-y-4">
          <div className="h-5 w-64 bg-slate-100 rounded animate-pulse" />
          <div className="h-4 w-full bg-slate-100 rounded animate-pulse" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            <div className="h-36 bg-slate-100 rounded-xl animate-pulse" />
            <div className="h-36 bg-slate-100 rounded-xl animate-pulse" />
          </div>
        </div>
      )}

      {analysis && !loading && (
        <div className="space-y-6">
          {/* Executive Synthesis */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#2563EB]">
                BODYVERSE AI Synthesis · Est. Whole-Body Alignment {twinModel.overallBalanceEstimate}%
              </span>
              <span className="text-[11px] text-slate-500">Educational Lifestyle Interpretation</span>
            </div>
            <h2 className="font-display text-xl font-bold text-[#0B1B36]">{analysis.headline}</h2>
            <p className="text-sm text-slate-700 leading-relaxed">{analysis.summary}</p>
            <div className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-600 flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 text-[#C28A14] shrink-0 mt-0.5" />
              <span>{analysis.epistemicDisclaimer}</span>
            </div>
          </div>

          {/* Highlighted Body Systems */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-[#0B1B36]">
                Highlighted Body Systems in This Analysis
              </h3>
              <span className="text-[11px] text-slate-500">Click any system to inspect on 3D Twin</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              {Object.values(twinModel.systems).map((sys) => {
                const isHighlighted = (analysis.highlightedSystems ?? []).includes(sys.systemId);
                const vis = STATE_VISUALS[sys.state];
                return (
                  <button
                    key={sys.systemId}
                    type="button"
                    onClick={() => onExploreSystemIn3D(sys.systemId)}
                    className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                      isHighlighted
                        ? 'border-[#2563EB] bg-blue-50/50'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <span className="text-xs font-bold text-[#0B1B36]">{sys.shortLabel}</span>
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: vis.hex }} />
                    </div>
                    <div className="font-mono-tabular text-[11px] text-slate-600">
                      Est. {sys.estimatedAlignment}%
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Structured 5-Part Observations */}
          <div className="space-y-3">
            <h3 className="font-display text-base font-bold text-[#0B1B36]">
              Cause-and-Effect Lifestyle Observations
            </h3>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {(analysis.observations ?? []).map((obs, idx) => {
                const isPositive = obs.patternType === 'positive';
                const sysMeta = SYSTEM_META[obs.relatedSystem];
                return (
                  <div
                    key={idx}
                    className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                            isPositive ? 'text-emerald-700' : 'text-[#DC2626]'
                          }`}
                        >
                          {isPositive ? (
                            <CheckCircle2 className="w-4 h-4" />
                          ) : (
                            <AlertCircle className="w-4 h-4" />
                          )}
                          {isPositive ? 'Positive Pattern' : 'Negative / Straining Pattern'}
                        </span>
                        <button
                          type="button"
                          onClick={() => onExploreSystemIn3D(obs.relatedSystem)}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2563EB] hover:underline cursor-pointer"
                        >
                          {sysMeta?.name ?? obs.relatedSystem}
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      </div>

                      <div className="space-y-2 text-xs leading-relaxed">
                        <div>
                          <span className="font-semibold text-[#0B1B36]">1. Lifestyle Observation: </span>
                          <span className="text-slate-700">{obs.lifestyleObservation}</span>
                        </div>
                        <div>
                          <span className="font-semibold text-[#0B1B36]">2. Possible Physiological Relationship: </span>
                          <span className="text-slate-600">{obs.possibleRelationship}</span>
                        </div>
                      </div>
                    </div>

                    <div className="bg-slate-50 border border-slate-100 rounded-xl p-3 text-xs">
                      <span className="font-semibold text-[#C28A14]">Personalized Suggestion: </span>
                      <span className="text-slate-700">{obs.improvementSuggestion}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Estimated External Physical Evolution Stages */}
          {(analysis.externalEvolutionStages ?? []).length > 0 && (
            <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
              <div>
                <h3 className="font-display text-base font-bold text-[#0B1B36]">
                  Potential Physical Changes Over Time (Estimated)
                </h3>
                <p className="text-xs text-slate-500">
                  Illustrative projection of how sustaining these lifestyle habits could influence internal adaptation and outward vitality.
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {analysis.externalEvolutionStages.map((stage, idx) => (
                  <div key={idx} className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2 text-xs">
                    <div className="font-display text-sm font-bold text-[#0B1B36]">{stage.timeframe}</div>
                    <div>
                      <span className="font-semibold text-[#2563EB]">Internal Trajectory: </span>
                      <span className="text-slate-600">{stage.internalTrajectory}</span>
                    </div>
                    <div>
                      <span className="font-semibold text-[#C28A14]">External Physical Changes: </span>
                      <span className="text-slate-600">{stage.externalPhysicalChanges}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
