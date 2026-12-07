import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Download,
  FileText,
  RefreshCw,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import type {
  LifestyleEntry,
  TwinModelOutput,
  WeeklyReportResponse,
} from '../types/bodyverse';

interface ReportsPageProps {
  userName: string;
  entries: LifestyleEntry[];
  twinModel: TwinModelOutput;
}

export const ReportsPage: React.FC<ReportsPageProps> = ({
  userName,
  entries,
  twinModel,
}) => {
  const [report, setReport] = useState<WeeklyReportResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const weeklyEntries = useMemo(() => entries.slice(0, 7), [entries]);

  const averages = useMemo(() => {
    const n = Math.max(1, weeklyEntries.length);
    const sum = weeklyEntries.reduce(
      (acc, e) => ({
        sleep: acc.sleep + e.sleepHours,
        activity: acc.activity + e.activityDurationMin,
        water: acc.water + e.waterLiters,
        nutrition: acc.nutrition + e.nutritionQuality,
        stress: acc.stress + e.stressLevel,
        focus: acc.focus + e.mentalFocus,
      }),
      { sleep: 0, activity: 0, water: 0, nutrition: 0, stress: 0, focus: 0 }
    );
    return {
      sleep: (sum.sleep / n).toFixed(1),
      activity: Math.round(sum.activity / n),
      water: (sum.water / n).toFixed(1),
      nutrition: (sum.nutrition / n).toFixed(1),
      stress: (sum.stress / n).toFixed(1),
      focus: (sum.focus / n).toFixed(1),
    };
  }, [weeklyEntries]);

  const generateWeeklyReport = async () => {
    setLoading(true);
    setError(null);
    try {
      const resp = await fetch('/api/ai/weekly-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          entries: weeklyEntries,
          twinModel,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Failed to generate weekly report.');
      }
      setReport(data as WeeklyReportResponse);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate report.');
    } finally {
      setLoading(false);
    }
  };

  const downloadPdfReport = () => {
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    const pageWidth = doc.internal.pageSize.getWidth();
    const margin = 44;
    const maxWidth = pageWidth - margin * 2;
    let y = 52;

    const addHeading = (text: string, size = 13, color: [number, number, number] = [11, 27, 54]) => {
      if (y > 760) {
        doc.addPage();
        y = 52;
      }
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(size);
      doc.setTextColor(...color);
      doc.text(text, margin, y);
      y += size + 8;
    };

    const addBody = (text: string, size = 10, color: [number, number, number] = [51, 65, 85]) => {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(size);
      doc.setTextColor(...color);
      const lines = doc.splitTextToSize(text, maxWidth) as string[];
      lines.forEach((line) => {
        if (y > 780) {
          doc.addPage();
          y = 52;
        }
        doc.text(line, margin, y);
        y += size + 5;
      });
      y += 4;
    };

    // Header
    addHeading('BODYVERSE — Weekly Human Digital Twin Report', 17, [11, 27, 54]);
    addBody(
      `Prepared for: ${userName}  |  Entries Covered: ${weeklyEntries[weeklyEntries.length - 1]?.date ?? ''} to ${weeklyEntries[0]?.date ?? ''}  |  Estimated Twin Alignment: ${twinModel.overallBalanceEstimate}%`,
      9.5,
      [37, 99, 235]
    );
    y += 4;

    // Weekly Lifestyle Averages
    addHeading('1. Lifestyle Summary (7-Day Averages)');
    addBody(
      `Sleep: ${averages.sleep} hrs/night   |   Physical Activity: ${averages.activity} min/day   |   Hydration: ${averages.water} L/day\nNutrition Quality: ${averages.nutrition}/10   |   Stress Level: ${averages.stress}/10   |   Mental Focus: ${averages.focus}/10`
    );
    if (report?.lifestyleSummary) {
      addBody(report.lifestyleSummary);
    }

    // Body System Insights
    addHeading('2. Body System Insights');
    if (report?.bodySystemInsights?.length) {
      report.bodySystemInsights.forEach((sys) => {
        addBody(`${sys.systemName}: ${sys.statusSummary} (Driver: ${sys.lifestyleDriver})`);
      });
    } else {
      Object.values(twinModel.systems).forEach((sys) => {
        addBody(`${sys.name} — ${sys.stateLabel} (${sys.estimatedAlignment}%): ${sys.internalResponse}`);
      });
    }

    // AI Analysis
    addHeading('3. AI-Generated Analysis');
    addBody(
      report?.aiAnalysisSummary ??
        'Generate the AI Weekly Report inside BODYVERSE before exporting to include a tailored Gemini synthesis of your 7-day habit patterns.'
    );

    // Positive Patterns
    if (report?.positivePatterns?.length) {
      addHeading('4. Positive Patterns', 12, [22, 163, 74]);
      report.positivePatterns.forEach((p) => addBody(`• ${p}`));
    }

    // Areas for Improvement
    if (report?.areasForImprovement?.length) {
      addHeading('5. Areas for Improvement', 12, [220, 38, 38]);
      report.areasForImprovement.forEach((a) => addBody(`• ${a}`));
    }

    // Recommendations
    if (report?.personalizedRecommendations?.length) {
      addHeading('6. Personalized Recommendations', 12, [194, 138, 20]);
      report.personalizedRecommendations.forEach((r, idx) => addBody(`${idx + 1}. ${r}`));
    }

    // Epistemic Notice
    addHeading('Educational Estimate Notice', 10, [100, 116, 139]);
    addBody(
      report?.epistemicNotice ??
        'All BODYVERSE physiological insights and alignment figures are educational lifestyle-based estimates, not actual clinical measurements or medical diagnoses.',
      9,
      [100, 116, 139]
    );

    doc.save(`BODYVERSE-Weekly-Report-${weeklyEntries[0]?.date ?? 'latest'}.pdf`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#2563EB] mb-1">
            Weekly Summary &amp; Export
          </p>
          <h1 className="font-display text-2xl font-bold text-[#0B1B36]">
            BODYVERSE Weekly Report
          </h1>
          <p className="text-xs text-slate-600 mt-0.5">
            Synthesize your past 7 days of lifestyle patterns, body system insights, and recommendations into a downloadable PDF report.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={loading}
            onClick={generateWeeklyReport}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#0B1B36] text-white text-xs font-semibold rounded-xl hover:bg-[#162C54] disabled:opacity-60 cursor-pointer"
          >
            {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4 text-amber-300" />}
            {loading ? 'Compiling AI Report...' : report ? 'Regenerate AI Report' : 'Generate AI Weekly Report'}
          </button>

          <button
            type="button"
            onClick={downloadPdfReport}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#2563EB] text-white text-xs font-semibold rounded-xl hover:bg-blue-700 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Download PDF Report
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-4 flex items-start gap-3 text-xs text-red-800">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <div className="font-semibold">Unable to generate AI Weekly Report</div>
            <p className="mt-0.5">{error}</p>
          </div>
        </div>
      )}

      {/* Report Document Preview */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 md:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#0B1B36] text-white flex items-center justify-center">
              <FileText className="w-5 h-5 text-blue-300" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-[#0B1B36]">
                {report?.reportTitle ?? `Weekly Digital Twin Report — ${userName}`}
              </h2>
              <p className="text-xs text-slate-500">
                Period: {weeklyEntries[weeklyEntries.length - 1]?.date} to {weeklyEntries[0]?.date} · {weeklyEntries.length} logged days
              </p>
            </div>
          </div>
          <div className="text-right">
            <div className="text-[11px] text-slate-500">Current Alignment Estimate</div>
            <div className="font-mono-tabular text-xl font-bold text-[#2563EB]">
              {twinModel.overallBalanceEstimate}%
            </div>
          </div>
        </div>

        {/* 1. Lifestyle Summary */}
        <section className="space-y-3">
          <h3 className="font-display text-sm font-bold text-[#0B1B36]">1. Lifestyle Summary (7-Day Averages)</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
            <div className="bg-slate-50 rounded-xl p-3">
              <span className="text-slate-500 block">Sleep</span>
              <span className="font-mono-tabular text-base font-bold text-[#0B1B36]">{averages.sleep} hrs</span>
            </div>
            <div className="bg-slate-50 rounded-xl p-3">
              <span className="text-slate-500 block">Activity</span>
              <span className="font-mono-tabular text-base font-bold text-[#0B1B36]">{averages.activity} min</span>
            </div>
            <div className="bg-slate-50 rounded-xl p-3">
              <span className="text-slate-500 block">Hydration</span>
              <span className="font-mono-tabular text-base font-bold text-[#0B1B36]">{averages.water} L</span>
            </div>
            <div className="bg-slate-50 rounded-xl p-3">
              <span className="text-slate-500 block">Nutrition</span>
              <span className="font-mono-tabular text-base font-bold text-[#0B1B36]">{averages.nutrition}/10</span>
            </div>
            <div className="bg-slate-50 rounded-xl p-3">
              <span className="text-slate-500 block">Stress</span>
              <span className="font-mono-tabular text-base font-bold text-[#DC2626]">{averages.stress}/10</span>
            </div>
            <div className="bg-slate-50 rounded-xl p-3">
              <span className="text-slate-500 block">Mental Focus</span>
              <span className="font-mono-tabular text-base font-bold text-[#C28A14]">{averages.focus}/10</span>
            </div>
          </div>
          {report?.lifestyleSummary && (
            <p className="text-xs text-slate-700 leading-relaxed">{report.lifestyleSummary}</p>
          )}
        </section>

        {/* 2. Body System Insights */}
        <section className="space-y-3">
          <h3 className="font-display text-sm font-bold text-[#0B1B36]">2. Body System Insights</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 text-xs">
            {report?.bodySystemInsights?.length
              ? report.bodySystemInsights.map((item, idx) => (
                  <div key={idx} className="border border-slate-200 rounded-xl p-3.5 space-y-1.5">
                    <div className="font-bold text-[#0B1B36]">{item.systemName}</div>
                    <p className="text-slate-600 leading-relaxed">{item.statusSummary}</p>
                    <div className="text-[11px] font-medium text-[#2563EB]">Driver: {item.lifestyleDriver}</div>
                  </div>
                ))
              : Object.values(twinModel.systems).map((sys) => (
                  <div key={sys.systemId} className="border border-slate-200 rounded-xl p-3.5 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#0B1B36]">{sys.name}</span>
                      <span className="font-mono-tabular font-semibold text-[#2563EB]">{sys.estimatedAlignment}%</span>
                    </div>
                    <p className="text-slate-600 leading-relaxed">{sys.internalResponse}</p>
                  </div>
                ))}
          </div>
        </section>

        {/* 3. AI-Generated Analysis + Patterns + Recommendations */}
        {report ? (
          <>
            <section className="space-y-2">
              <h3 className="font-display text-sm font-bold text-[#0B1B36]">3. AI-Generated Analysis</h3>
              <p className="text-xs text-slate-700 leading-relaxed">{report.aiAnalysisSummary}</p>
            </section>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <section className="bg-emerald-50/60 border border-emerald-200 rounded-xl p-4 space-y-2">
                <h4 className="font-display text-xs font-bold text-emerald-800 uppercase tracking-wider">
                  Positive Patterns
                </h4>
                <ul className="space-y-1.5 text-xs text-slate-700">
                  {(report.positivePatterns ?? []).map((p, idx) => (
                    <li key={idx}>+ {p}</li>
                  ))}
                </ul>
              </section>

              <section className="bg-red-50/60 border border-red-200 rounded-xl p-4 space-y-2">
                <h4 className="font-display text-xs font-bold text-red-800 uppercase tracking-wider">
                  Areas for Improvement
                </h4>
                <ul className="space-y-1.5 text-xs text-slate-700">
                  {(report.areasForImprovement ?? []).map((a, idx) => (
                    <li key={idx}>! {a}</li>
                  ))}
                </ul>
              </section>
            </div>

            <section className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2">
              <h4 className="font-display text-xs font-bold text-[#0B1B36] uppercase tracking-wider">
                Personalized Recommendations
              </h4>
              <ol className="space-y-1.5 text-xs text-slate-700">
                {(report.personalizedRecommendations ?? []).map((rec, idx) => (
                  <li key={idx}>
                    <strong className="text-[#C28A14]">{idx + 1}.</strong> {rec}
                  </li>
                ))}
              </ol>
            </section>
          </>
        ) : (
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <span className="text-slate-600">
              Click <strong className="text-[#0B1B36]">Generate AI Weekly Report</strong> to enrich sections 3–6 with Gemini-synthesized weekly insights before downloading your PDF.
            </span>
            <button
              type="button"
              onClick={generateWeeklyReport}
              className="px-4 py-2 bg-[#0B1B36] text-white font-semibold rounded-xl hover:bg-[#162C54] shrink-0 cursor-pointer"
            >
              Generate AI Summary
            </button>
          </div>
        )}

        <div className="pt-3 border-t border-slate-200 flex items-start gap-2 text-[11px] text-slate-500">
          <ShieldAlert className="w-4 h-4 text-[#C28A14] shrink-0" />
          <span>
            {report?.epistemicNotice ??
              'BODYVERSE insights and alignment percentages are educational lifestyle estimates—never medical measurements or clinical diagnoses.'}
          </span>
        </div>
      </div>
    </div>
  );
};
