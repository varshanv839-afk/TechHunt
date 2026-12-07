import React, { useEffect, useState } from 'react';
import { ArrowRight, Layers, RefreshCw, Sparkles } from 'lucide-react';
import { HumanDigitalTwin3D } from '../components/HumanDigitalTwin3D';
import type { OrganMetadata } from '../components/twin/anatomyBuilder';
import {
  PRESET_LIFESTYLE_SCENARIOS,
  STATE_VISUALS,
  SYSTEM_META,
} from '../engine/physiologyEngine';
import type {
  BodySystemId,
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
}

export const DigitalTwinPage: React.FC<DigitalTwinPageProps> = ({
  currentEntry,
  twinModel,
  selectedSystem,
  onSelectSystem,
  onApplyPresetPatch,
  onNavigate,
}) => {
  const [selectedOrgan, setSelectedOrgan] = useState<OrganMetadata | null>(null);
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
            Interactive 3D Anatomical Visualization
          </p>
          <h1 className="font-display text-2xl font-bold text-[#0B1B36]">
            Human Digital Twin
          </h1>
          <p className="text-xs text-slate-600 mt-0.5">
            Rotate, zoom, explode layers, or click any internal system to examine how your lifestyle habits connect to it.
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

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-7">
          <HumanDigitalTwin3D
            model={twinModel}
            selectedSystem={selectedSystem}
            highlightedSystems={
              activeSystem ? activeSystem.interconnectedSystems : []
            }
            onSelectSystem={(sys) => {
              if (!sys) setSelectedOrgan(null);
              onSelectSystem(sys);
            }}
            onSelectOrgan={setSelectedOrgan}
            heightClass="h-[580px] sm:h-[640px] xl:h-[680px]"
          />
        </div>

        <div className="xl:col-span-5 space-y-4">
          {/* Status Color Legend */}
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

          {activeSystem ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <div className="text-[11px] font-medium text-[#2563EB]">
                    {selectedOrgan ? `Selected Organ · ${selectedOrgan.name}` : 'Selected Body System'}
                  </div>
                  <h2 className="font-display text-xl font-bold text-[#0B1B36]">
                    {activeSystem.name}
                  </h2>
                </div>
                <div className="text-right">
                  <span
                    className={`inline-block px-2.5 py-1 rounded-lg text-xs font-semibold border ${STATE_VISUALS[activeSystem.state].bgClass} ${STATE_VISUALS[activeSystem.state].textClass} ${STATE_VISUALS[activeSystem.state].borderClass}`}
                  >
                    {activeSystem.stateLabel} ({activeSystem.estimatedAlignment}%)
                  </span>
                </div>
              </div>

              <div className="space-y-3 text-xs leading-relaxed">
                {selectedOrgan && (
                  <div className="bg-blue-50/70 border border-blue-100 rounded-xl p-3.5">
                    <div className="font-semibold text-[#0B1B36] mb-0.5">{selectedOrgan.name}</div>
                    <p className="text-slate-700">{selectedOrgan.shortDesc}</p>
                  </div>
                )}

                <div className="bg-slate-50 border border-slate-100 rounded-xl p-3.5">
                  <div className="font-semibold text-[#0B1B36] mb-1">What This System Does</div>
                  <p className="text-slate-600">{activeSystem.anatomicalRole}</p>
                </div>

                <div className="bg-slate-50 border border-slate-100 rounded-xl p-3.5 space-y-2">
                  <div className="font-semibold text-[#0B1B36]">
                    Influencing Daily Lifestyle Factors
                  </div>
                  <div className="text-[11px] font-medium text-[#2563EB]">
                    Active inputs: {activeSystem.relevantFactors.join(' · ')}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-slate-600 pt-1">
                    <div className="bg-white border border-slate-200/80 rounded-lg p-2.5">
                      <span className="font-semibold text-teal-700 block mb-0.5">Nutrition</span>
                      {activeSystem.lifestyleBreakdown.nutrition}
                    </div>
                    <div className="bg-white border border-slate-200/80 rounded-lg p-2.5">
                      <span className="font-semibold text-violet-700 block mb-0.5">Sleep</span>
                      {activeSystem.lifestyleBreakdown.sleep}
                    </div>
                    <div className="bg-white border border-slate-200/80 rounded-lg p-2.5">
                      <span className="font-semibold text-amber-700 block mb-0.5">Physical Activity</span>
                      {activeSystem.lifestyleBreakdown.activity}
                    </div>
                    <div className="bg-white border border-slate-200/80 rounded-lg p-2.5">
                      <span className="font-semibold text-red-700 block mb-0.5">Stress</span>
                      {activeSystem.lifestyleBreakdown.stress}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11px]">
                  <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3">
                    <div className="font-semibold text-[#0B1B36] mb-1">Possible Short-Term Effects</div>
                    <p className="text-slate-600">{activeSystem.shortTermEffect}</p>
                  </div>
                  <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3">
                    <div className="font-semibold text-[#0B1B36] mb-1">Possible Long-Term Effects</div>
                    <p className="text-slate-600">{activeSystem.longTermEffect}</p>
                  </div>
                </div>

                <p className="text-[11px] text-slate-500">
                  Illustrative anatomical representation &amp; educational lifestyle estimates — not a clinical diagnostic model.
                </p>
              </div>

              {/* Inter-system relationships */}
              <div className="pt-2 border-t border-slate-100 space-y-2">
                <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  Interconnected Body Systems
                </div>
                <div className="flex flex-wrap gap-2">
                  {activeSystem.interconnectedSystems.map((linkedId) => (
                    <button
                      key={linkedId}
                      type="button"
                      onClick={() => onSelectSystem(linkedId)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-[#0B1B36] transition-colors cursor-pointer"
                    >
                      <Layers className="w-3.5 h-3.5 text-[#2563EB]" />
                      {SYSTEM_META[linkedId].name}
                    </button>
                  ))}
                </div>
              </div>

              {/* AI-Generated System Explanation */}
              <div className="pt-3 border-t border-slate-100 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#0B1B36] flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-[#C28A14]" />
                    AI System Explanation
                  </span>
                  <button
                    type="button"
                    disabled={explainLoading}
                    onClick={explainSelectedSystem}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#0B1B36] text-white text-[11px] font-semibold rounded-lg hover:bg-[#162C54] disabled:opacity-50 cursor-pointer"
                  >
                    <RefreshCw className={`w-3 h-3 ${explainLoading ? 'animate-spin' : ''}`} />
                    {explainLoading ? 'Explaining...' : aiExplain ? 'Regenerate' : 'Explain with Gemini'}
                  </button>
                </div>

                {explainError && (
                  <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl p-3">
                    {explainError}
                  </p>
                )}

                {aiExplain && (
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
                )}
              </div>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
              <div>
                <div className="text-[11px] font-medium text-[#2563EB]">
                  Whole-Body Snapshot · {twinModel.overallBalanceEstimate}% Est. Alignment
                </div>
                <h2 className="font-display text-lg font-bold text-[#0B1B36]">
                  Select Any Body System to Inspect
                </h2>
                <p className="text-xs text-slate-600 mt-1">
                  Click an anatomical organ inside the 3D model or choose one below to inspect its function, lifestyle triggers, and inter-system links.
                </p>
              </div>

              <div className="space-y-2">
                {Object.values(twinModel.systems).map((sys) => {
                  const vis = STATE_VISUALS[sys.state];
                  return (
                    <button
                      key={sys.systemId}
                      type="button"
                      onClick={() => onSelectSystem(sys.systemId)}
                      className="w-full flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 hover:bg-slate-50 transition-colors text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: vis.hex }}
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#0B1B36]">{sys.name}</div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {sys.relevantFactors.join(' · ')}
                          </div>
                        </div>
                      </div>
                      <span className="font-mono-tabular text-xs font-semibold text-[#0B1B36] shrink-0">
                        {sys.estimatedAlignment}%
                      </span>
                    </button>
                  );
                })}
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
          )}
        </div>
      </div>
    </div>
  );
};
