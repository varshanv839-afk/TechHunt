import React, { useState } from 'react';
import { ArrowRight, GitBranch } from 'lucide-react';
import { HumanDigitalTwin3D } from '../components/HumanDigitalTwin3D';
import {
  BODY_CONNECTIONS,
  STATE_VISUALS,
  SYSTEM_META,
} from '../engine/physiologyEngine';
import type {
  BodySystemId,
  LifestyleEntry,
  TwinModelOutput,
} from '../types/bodyverse';

interface BodyConnectionsPageProps {
  currentEntry: LifestyleEntry;
  twinModel: TwinModelOutput;
  onExploreSystemIn3D: (sysId: BodySystemId) => void;
}

export const BodyConnectionsPage: React.FC<BodyConnectionsPageProps> = ({
  currentEntry,
  twinModel,
  onExploreSystemIn3D,
}) => {
  const [selectedConnectionId, setSelectedConnectionId] = useState<string>(BODY_CONNECTIONS[0].id);
  const [focusedSystem, setFocusedSystem] = useState<BodySystemId | null>(null);

  const activeConnection =
    BODY_CONNECTIONS.find((c) => c.id === selectedConnectionId) ?? BODY_CONNECTIONS[0];
  const tone = activeConnection.computeTone(currentEntry);
  const toneVisual = STATE_VISUALS[tone];

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-[#2563EB] mb-1">
          Interactive Cause-and-Effect Explorer
        </p>
        <h1 className="font-display text-2xl font-bold text-[#0B1B36]">
          Body Connections
        </h1>
        <p className="text-xs text-slate-600 mt-0.5">
          Select any everyday lifestyle activity to animate its physiological pathway and highlight the connected internal systems on your 3D Digital Twin.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left Column: Selectable Lifestyle Activities */}
        <div className="xl:col-span-5 space-y-2.5">
          {BODY_CONNECTIONS.map((conn) => {
            const isSelected = conn.id === activeConnection.id;
            const cTone = conn.computeTone(currentEntry);
            const cVis = STATE_VISUALS[cTone];
            return (
              <button
                key={conn.id}
                type="button"
                onClick={() => {
                  setSelectedConnectionId(conn.id);
                  setFocusedSystem(null);
                }}
                className={`w-full text-left p-4 rounded-2xl border transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-[#0B1B36] text-white border-[#0B1B36]'
                    : 'bg-white text-[#0B1B36] border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className={`text-[11px] font-semibold ${isSelected ? 'text-blue-200' : 'text-[#2563EB]'}`}>
                    {conn.lifestyleDomain}
                  </span>
                  <span
                    className="inline-flex items-center gap-1.5 text-[11px] font-semibold"
                    style={{ color: isSelected ? '#FFFFFF' : cVis.hex }}
                  >
                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: cVis.hex }} />
                    {cVis.label}
                  </span>
                </div>
                <div className="font-display text-sm font-bold">{conn.activityLabel}</div>
                <div className={`text-xs mt-1 ${isSelected ? 'text-slate-300' : 'text-slate-600'}`}>
                  {conn.highlightedSystems.map((id) => SYSTEM_META[id].shortLabel).join(' · ')} ➔ {conn.primaryOutcome}
                </div>
              </button>
            );
          })}
        </div>

        {/* Right Column: Animated SVG Diagram + Synchronized 3D Twin */}
        <div className="xl:col-span-7 space-y-5">
          {/* Animated Cause-and-Effect Flow Diagram */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <GitBranch className="w-4 h-4 text-[#2563EB]" />
                <h2 className="font-display text-base font-bold text-[#0B1B36]">
                  {activeConnection.activityLabel} Pathway
                </h2>
              </div>
              <span
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold border ${toneVisual.bgClass} ${toneVisual.textClass} ${toneVisual.borderClass}`}
              >
                Current Habit Pattern: {toneVisual.label}
              </span>
            </div>

            {/* Clean Animated SVG Pathway Diagram */}
            <div className="bg-[#F8FAFC] border border-slate-200 rounded-xl p-4 overflow-x-auto">
              <svg viewBox="0 0 760 120" className="w-full min-w-[560px] h-28" role="img" aria-label="Cause and effect physiological diagram">
                <defs>
                  <linearGradient id="flowGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#2563EB" />
                    <stop offset="50%" stopColor={toneVisual.hex} />
                    <stop offset="100%" stopColor="#0B1B36" />
                  </linearGradient>
                </defs>

                {/* Animated connector lines */}
                <line x1="210" y1="60" x2="275" y2="60" stroke="#CBD5E1" strokeWidth="3" />
                <line x1="210" y1="60" x2="275" y2="60" stroke="url(#flowGrad)" strokeWidth="3" strokeDasharray="8 6">
                  <animate attributeName="stroke-dashoffset" from="28" to="0" dur="1.4s" repeatCount="indefinite" />
                </line>

                <line x1="485" y1="60" x2="550" y2="60" stroke="#CBD5E1" strokeWidth="3" />
                <line x1="485" y1="60" x2="550" y2="60" stroke="url(#flowGrad)" strokeWidth="3" strokeDasharray="8 6">
                  <animate attributeName="stroke-dashoffset" from="28" to="0" dur="1.4s" repeatCount="indefinite" />
                </line>

                {/* Node 1: Lifestyle Input */}
                <rect x="10" y="22" width="200" height="76" rx="14" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.5" />
                <text x="110" y="47" textAnchor="middle" fill="#2563EB" fontSize="11" fontWeight="600">
                  LIFESTYLE HABIT
                </text>
                <text x="110" y="70" textAnchor="middle" fill="#0B1B36" fontSize="12.5" fontWeight="700">
                  {activeConnection.pathwaySteps[0]}
                </text>

                {/* Node 2: Body System Mediation */}
                <rect x="275" y="22" width="210" height="76" rx="14" fill="#0B1B36" />
                <text x="380" y="47" textAnchor="middle" fill="#93C5FD" fontSize="11" fontWeight="600">
                  BODY SYSTEMS
                </text>
                <text x="380" y="70" textAnchor="middle" fill="#FFFFFF" fontSize="12.5" fontWeight="700">
                  {activeConnection.pathwaySteps[1]}
                </text>

                {/* Node 3: Physiological Outcome */}
                <rect x="550" y="22" width="200" height="76" rx="14" fill="#FFFFFF" stroke={toneVisual.hex} strokeWidth="2" />
                <text x="650" y="47" textAnchor="middle" fill={toneVisual.hex} fontSize="11" fontWeight="600">
                  ESTIMATED RESPONSE
                </text>
                <text x="650" y="70" textAnchor="middle" fill="#0B1B36" fontSize="12.5" fontWeight="700">
                  {activeConnection.pathwaySteps[2]}
                </text>
              </svg>
            </div>

            <p className="text-sm text-slate-700 leading-relaxed">
              {activeConnection.causeEffectExplanation}
            </p>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-slate-500">Highlighted systems:</span>
                {activeConnection.highlightedSystems.map((sysId) => (
                  <button
                    key={sysId}
                    type="button"
                    onClick={() => setFocusedSystem(focusedSystem === sysId ? null : sysId)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      focusedSystem === sysId
                        ? 'bg-[#2563EB] text-white'
                        : 'bg-slate-100 text-[#0B1B36] hover:bg-slate-200'
                    }`}
                  >
                    {SYSTEM_META[sysId].name}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => onExploreSystemIn3D(activeConnection.highlightedSystems[0])}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:underline cursor-pointer"
              >
                Open Full Twin View
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Synchronized 3D Human Digital Twin */}
          <HumanDigitalTwin3D
            model={twinModel}
            selectedSystem={focusedSystem}
            highlightedSystems={focusedSystem ? [] : activeConnection.highlightedSystems}
            activeConnectionLabel={activeConnection.activityLabel}
            onSelectSystem={setFocusedSystem}
            heightClass="h-[480px]"
          />
        </div>
      </div>
    </div>
  );
};
