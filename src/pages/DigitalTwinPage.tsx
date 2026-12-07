import React, { useEffect, useState } from 'react';
import { ArrowRight, Layers, RefreshCw, Sparkles } from 'lucide-react';
import { HolographicLabWorkspace } from '../components/twin/HolographicLabWorkspace';
import {
  PRESET_LIFESTYLE_SCENARIOS,
  STATE_VISUALS,
  SYSTEM_META,
} from '../engine/physiologyEngine';
import type {
  BodyAnalysisResponse,
  BodySystemId,
  DailyInsightResponse,
  LifestyleEntry,
  NavSection,
  SystemExplainResponse,
  TwinModelOutput,
} from '../types/bodyverse';

interface DigitalTwinPageProps {
  currentEntry: LifestyleEntry;
  twinModel: TwinModelOutput;
  selectedSystem: BodySystemId | null;
  onSelectSystem: (sys: BodySystemId | null) => void;
  onApplyPresetPatch: (patch: Partial<LifestyleEntry>) => void;
  onNavigate: (section: NavSection) => void;
  analysis?: BodyAnalysisResponse | null;
  dailyInsight?: DailyInsightResponse | null;
  aiLoading?: boolean;
  onRunAi?: () => void;
}

export const DigitalTwinPage: React.FC<DigitalTwinPageProps> = ({
  currentEntry,
  twinModel,
  selectedSystem,
  onSelectSystem,
  onApplyPresetPatch,
  onNavigate,
  analysis,
  dailyInsight,
  aiLoading = false,
  onRunAi,
}) => {
  const [highlightedSystems, setHighlightedSystems] = useState<BodySystemId[]>([]);
  const [connectionLabel, setConnectionLabel] = useState<string | null>(null);
  const [aiExplain, setAiExplain] = useState<SystemExplainResponse | null>(null);
  const [explainLoading, setExplainLoading] = useState(false);
  const [explainError, setExplainError] = useState<string | null>(null);

  const activeSystem = selectedSystem ? twinModel.systems[selectedSystem] : null;

  useEffect(() => {
    setAiExplain(null);
    setExplainError(null);
  }, [selectedSystem, currentEntry.date, currentEntry.sleepHours, currentEntry.stressLevel]);

  const explainSelectedSystem = async () => {
    if (!selectedSystem || !activeSystem) return;
    setExplainLoading(true);
    setExplainError(null);
    try {
      const resp = await fetch('/api/ai/system-explain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemId: selectedSystem,
          systemData: activeSystem,
          currentEntry,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Unable to fetch system explanation.');
      }
      setAiExplain(data as SystemExplainResponse);
    } catch (err) {
      setExplainError(err instanceof Error ? err.message : 'AI explanation failed.');
    } finally {
      setExplainLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#2563EB] mb-1">
            Interactive 3D Holographic Analysis Laboratory
          </p>
          <h1 className="font-display text-2xl font-bold text-[#0B1B36]">
            Human Digital Twin
          </h1>
          <p className="text-xs text-slate-600 mt-0.5">
            Rotate 360°, zoom, explode layers, or select any internal organ to inspect how daily lifestyle patterns link across six systems.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-500">Simulate habit pattern:</span>
          {PRESET_LIFESTYLE_SCENARIOS.map((sc) => (
            <button
              key={sc.id}
              type="button"
              onClick={() => onApplyPresetPatch(sc.patch)}
              className="px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-[11px] font-medium text-[#0B1B36] hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              {sc.label}
            </button>
          ))}
        </div>
      </div>

      {/* Futuristic Medical Holographic Laboratory Centerpiece */}
      <HolographicLabWorkspace
        currentEntry={currentEntry}
        baseModel={twinModel}
        selectedSystem={selectedSystem}
        highlightedSystems={highlightedSystems}
        activeConnectionLabel={connectionLabel}
        onSelectSystem={(sys) => {
          setHighlightedSystems([]);
          setConnectionLabel(null);
          onSelectSystem(sys);
        }}
        onHighlightSystems={(systems, label) => {
          setHighlightedSystems(systems);
          setConnectionLabel(label || null);
        }}
        analysis={analysis}
        dailyInsight={dailyInsight}
        aiLoading={aiLoading}
        onRunAi={onRunAi}
      />

      {/* System Status Guide, Interconnected Systems & Gemini System Explanation */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-[#0B1B36]">System Status Guide</span>
            <div className="flex flex-wrap items-center gap-4">
              {(['supported', 'balanced', 'strained'] as const).map((st) => (
                <span key={st} className="inline-flex items-center gap-1.5 text-[11px] text-slate-600">
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: STATE_VISUALS[st].hex }}
                  />
                  {STATE_VISUALS[st].label}
                </span>
              ))}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
              {activeSystem ? 'Interconnected Body Systems' : 'Select a Body System'}
            </div>
            <div className="flex flex-wrap gap-2">
              {(activeSystem
                ? activeSystem.interconnectedSystems
                : (Object.keys(SYSTEM_META) as BodySystemId[])
              ).map((sysId) => (
                <button
                  key={sysId}
                  type="button"
                  onClick={() => onSelectSystem(sysId)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                    selectedSystem === sysId
                      ? 'bg-[#0B1B36] text-white'
                      : 'bg-slate-100 hover:bg-slate-200 text-[#0B1B36]'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5 text-[#2563EB]" />
                  {SYSTEM_META[sysId].name}
                </button>
              ))}
            </div>

            <div className="pt-2 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onNavigate('connections')}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0B1B36] text-white text-xs font-semibold rounded-xl hover:bg-[#162C54] cursor-pointer"
              >
                Explore Body Connections
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('analysis')}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-100 text-[#0B1B36] text-xs font-semibold rounded-xl hover:bg-slate-200 cursor-pointer"
              >
                Full AI Body Analysis
              </button>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-xs font-bold text-[#0B1B36] flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[#C28A14]" />
                {activeSystem
                  ? `AI System Explanation · ${activeSystem.name}`
                  : 'AI System Explanation'}
              </span>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Select any organ or system inside the holographic laboratory above, then ask Gemini to explain its cross-system lifestyle links.
              </p>
            </div>
            <button
              type="button"
              disabled={!activeSystem || explainLoading}
              onClick={explainSelectedSystem}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#0B1B36] text-white text-[11px] font-semibold rounded-xl hover:bg-[#162C54] disabled:opacity-45 cursor-pointer shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${explainLoading ? 'animate-spin' : ''}`} />
              {explainLoading
                ? 'Explaining...'
                : aiExplain
                  ? 'Regenerate'
                  : 'Explain with Gemini'}
            </button>
          </div>

          {explainError && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl p-3">
              {explainError}
            </p>
          )}

          {aiExplain ? (
            <div className="bg-blue-50/60 border border-blue-100 rounded-xl p-4 space-y-2 text-xs text-slate-700">
              <p>{aiExplain.systemExplanation}</p>
              <p>
                <strong className="text-[#0B1B36]">Today’s Connection:</strong>{' '}
                {aiExplain.lifestyleConnection}
              </p>
              <p>
                <strong className="text-[#0B1B36]">Cross-System Link:</strong>{' '}
                {aiExplain.interSystemLink}
              </p>
              <p>
                <strong className="text-[#2563EB]">Supportive Habit:</strong>{' '}
                {aiExplain.supportiveHabit}
              </p>
            </div>
          ) : (
            <div className="bg-slate-50 border border-slate-100 rounded-xl p-4 text-xs text-slate-600">
              {activeSystem
                ? `Ready to generate an educational Gemini explanation for the ${activeSystem.name} based on today's ${currentEntry.sleepHours}h sleep, ${currentEntry.activityDurationMin}m activity, and ${currentEntry.stressLevel}/10 stress.`
                : 'Choose one of the 6 body systems from the floating laboratory panels or anatomical hologram to unlock a tailored Gemini explanation.'}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
