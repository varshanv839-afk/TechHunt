import React, { useState } from 'react';
import {
  Activity,
  AlertCircle,
  Brain,
  CheckCircle2,
  Droplets,
  Flame,
  Moon,
  Save,
  Sparkles,
  Utensils,
} from 'lucide-react';
import nutritionImg from '../assets/images/lifestyle_nutrition_hydration_1796617016018.jpg';
import movementImg from '../assets/images/lifestyle_movement_recovery_1796617016738.jpg';
import {
  FOOD_CATEGORY_OPTIONS,
  PRESET_LIFESTYLE_SCENARIOS,
} from '../engine/physiologyEngine';
import type {
  ActivityIntensity,
  DailyPressure,
  EatingPattern,
  LifestyleEntry,
  NavSection,
  RecoveryFeeling,
} from '../types/bodyverse';

interface LifestyleInputPageProps {
  currentEntry: LifestyleEntry;
  entries: LifestyleEntry[];
  saving: boolean;
  onSaveEntry: (entry: LifestyleEntry) => Promise<void>;
  onSelectDateToEdit: (dateStr: string) => void;
  onNavigate: (section: NavSection) => void;
}

export const LifestyleInputPage: React.FC<LifestyleInputPageProps> = ({
  currentEntry,
  entries,
  saving,
  onSaveEntry,
  onSelectDateToEdit,
  onNavigate,
}) => {
  const [draft, setDraft] = useState<LifestyleEntry>(currentEntry);
  const [savedFeedback, setSavedFeedback] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  React.useEffect(() => {
    setDraft(currentEntry);
  }, [currentEntry]);

  const toggleCategory = (cat: string) => {
    setDraft((prev) => {
      const exists = prev.foodCategories.includes(cat);
      const next = exists
        ? prev.foodCategories.filter((c) => c !== cat)
        : [...prev.foodCategories, cat].slice(0, 10);
      return { ...prev, foodCategories: next };
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavedFeedback(null);
    setSaveError(null);
    try {
      await onSaveEntry({ ...draft, dataSource: 'user_entered' });
      setSavedFeedback(`Saved lifestyle entry for ${draft.date}. Your 3D Digital Twin is updated.`);
      window.setTimeout(() => setSavedFeedback(null), 4000);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to sync entry to cloud.';
      setSaveError(
        msg.includes('Missing or insufficient permissions')
          ? `Saved locally for ${draft.date}, but cloud sync was blocked by Firestore permissions. Please sign out and sign back in, then retry.`
          : `Saved locally for ${draft.date}, but cloud sync encountered an issue.`
      );
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#2563EB] mb-1">
            Daily Lifestyle Input
          </p>
          <h1 className="font-display text-2xl font-bold text-[#0B1B36]">
            Enter &amp; Edit Daily Habits
          </h1>
          <p className="text-xs text-slate-600 mt-0.5">
            One organized workspace connecting your daily nutrition, activity, sleep, stress, focus, and hydration to your Digital Twin.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="text-xs font-medium text-slate-600 flex items-center gap-2">
            Editing date:
            <select
              value={draft.date}
              onChange={(e) => onSelectDateToEdit(e.target.value)}
              className="px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-[#0B1B36]"
            >
              {entries.slice(0, 14).map((entry) => (
                <option key={entry.date} value={entry.date}>
                  {entry.date}
                </option>
              ))}
            </select>
          </label>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#0B1B36] text-white text-xs font-semibold rounded-xl hover:bg-[#162C54] disabled:opacity-60 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save Lifestyle Entry'}
          </button>
        </div>
      </div>

      {savedFeedback && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl px-4 py-3 flex items-center justify-between gap-3 text-xs text-emerald-800">
          <span className="inline-flex items-center gap-2 font-medium">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            {savedFeedback}
          </span>
          <button
            type="button"
            onClick={() => onNavigate('twin')}
            className="font-semibold text-[#0B1B36] underline cursor-pointer"
          >
            View Updated 3D Twin
          </button>
        </div>
      )}

      {saveError && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl px-4 py-3 flex items-center justify-between gap-3 text-xs text-amber-900">
          <span className="inline-flex items-center gap-2 font-medium">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
            {saveError}
          </span>
          <button
            type="button"
            onClick={() => onNavigate('twin')}
            className="font-semibold text-[#0B1B36] underline shrink-0 cursor-pointer"
          >
            View Local 3D Twin
          </button>
        </div>
      )}

      {/* Quick Scenario Templates */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-slate-600 mr-1">Load example pattern:</span>
        {PRESET_LIFESTYLE_SCENARIOS.map((sc) => (
          <button
            key={sc.id}
            type="button"
            onClick={() => setDraft((prev) => ({ ...prev, ...sc.patch }))}
            className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-medium text-[#0B1B36] transition-colors cursor-pointer"
          >
            {sc.label}
          </button>
        ))}
      </div>

      {/* 6 Organized Input Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 1. Nutrition */}
        <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col">
          <div className="h-28 relative">
            <img src={nutritionImg} alt="Whole food nutrition" className="w-full h-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0B1B36]/80 to-transparent flex items-end p-4">
              <div className="flex items-center gap-2 text-white">
                <Utensils className="w-4 h-4 text-emerald-300" />
                <h2 className="font-display text-base font-bold">Nutrition &amp; Eating Patterns</h2>
              </div>
            </div>
          </div>

          <div className="p-5 space-y-4 text-xs">
            <label className="block font-semibold text-[#0B1B36]">
              Meals Consumed Today
              <textarea
                rows={2}
                maxLength={400}
                value={draft.mealsConsumed}
                onChange={(e) => setDraft({ ...draft, mealsConsumed: e.target.value })}
                placeholder="e.g., Oats & fruit breakfast, vegetable grain bowl, light dinner..."
                className="mt-1.5 w-full px-3 py-2 border border-slate-200 rounded-xl font-normal text-slate-700 focus:outline-none focus:border-[#2563EB]"
              />
            </label>

            <div>
              <div className="font-semibold text-[#0B1B36] mb-2">Food Categories</div>
              <div className="flex flex-wrap gap-1.5">
                {FOOD_CATEGORY_OPTIONS.map((cat) => {
                  const active = draft.foodCategories.includes(cat);
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => toggleCategory(cat)}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#0B1B36] text-white border-[#0B1B36]'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block font-semibold text-[#0B1B36]">
                Eating Pattern
                <select
                  value={draft.eatingPattern}
                  onChange={(e) => setDraft({ ...draft, eatingPattern: e.target.value as EatingPattern })}
                  className="mt-1.5 w-full px-3 py-2 border border-slate-200 rounded-xl font-normal bg-white"
                >
                  <option value="regular_balanced">Regular &amp; Balanced</option>
                  <option value="rushed_irregular">Rushed / Irregular</option>
                  <option value="late_heavy">Late &amp; Heavy</option>
                  <option value="light_skipped">Light / Skipped Meals</option>
                </select>
              </label>

              <label className="block font-semibold text-[#0B1B36]">
                Overall Nutrition Balance: <span className="font-mono-tabular text-[#2563EB]">{draft.nutritionQuality}/10</span>
                <input
                  type="range"
                  min={1}
                  max={10}
                  value={draft.nutritionQuality}
                  onChange={(e) => setDraft({ ...draft, nutritionQuality: Number(e.target.value) })}
                  className="mt-3 w-full accent-emerald-600 cursor-pointer"
                />
              </label>
            </div>
          </div>
        </section>

        {/* 2. Physical Activity */}
        <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col">
          <div className="h-28 relative">
            <img src={movementImg} alt="Physical movement and recovery" className="w-full h-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0B1B36]/80 to-transparent flex items-end p-4">
              <div className="flex items-center gap-2 text-white">
                <Activity className="w-4 h-4 text-red-300" />
                <h2 className="font-display text-base font-bold">Physical Activity &amp; Exertion</h2>
              </div>
            </div>
          </div>

          <div className="p-5 space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block font-semibold text-[#0B1B36]">
                Activity Type
                <input
                  type="text"
                  maxLength={80}
                  value={draft.activityType}
                  onChange={(e) => setDraft({ ...draft, activityType: e.target.value })}
                  placeholder="Walking, cycling, strength, yoga..."
                  className="mt-1.5 w-full px-3 py-2 border border-slate-200 rounded-xl font-normal"
                />
              </label>

              <label className="block font-semibold text-[#0B1B36]">
                Activity Intensity
                <select
                  value={draft.activityIntensity}
                  onChange={(e) => setDraft({ ...draft, activityIntensity: e.target.value as ActivityIntensity })}
                  className="mt-1.5 w-full px-3 py-2 border border-slate-200 rounded-xl font-normal bg-white"
                >
                  <option value="sedentary">Sedentary / Minimal</option>
                  <option value="light">Light Movement</option>
                  <option value="moderate">Moderate Exertion</option>
                  <option value="vigorous">Vigorous Training</option>
                </select>
              </label>
            </div>

            <label className="block font-semibold text-[#0B1B36]">
              Duration: <span className="font-mono-tabular text-[#DC2626]">{draft.activityDurationMin} minutes</span>
              <input
                type="range"
                min={0}
                max={180}
                step={5}
                value={draft.activityDurationMin}
                onChange={(e) => setDraft({ ...draft, activityDurationMin: Number(e.target.value) })}
                className="mt-2 w-full accent-[#DC2626] cursor-pointer"
              />
            </label>

            <label className="block font-semibold text-[#0B1B36]">
              Perceived Physical Exertion: <span className="font-mono-tabular text-[#DC2626]">{draft.physicalExertion}/10</span>
              <input
                type="range"
                min={1}
                max={10}
                value={draft.physicalExertion}
                onChange={(e) => setDraft({ ...draft, physicalExertion: Number(e.target.value) })}
                className="mt-2 w-full accent-[#DC2626] cursor-pointer"
              />
            </label>
          </div>
        </section>

        {/* 3. Sleep & Recovery */}
        <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 text-xs">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Moon className="w-4 h-4 text-[#2563EB]" />
            <h2 className="font-display text-base font-bold text-[#0B1B36]">Sleep &amp; Recovery</h2>
          </div>

          <label className="block font-semibold text-[#0B1B36]">
            Sleep Duration: <span className="font-mono-tabular text-[#2563EB]">{draft.sleepHours} hours</span>
            <input
              type="range"
              min={3}
              max={11}
              step={0.5}
              value={draft.sleepHours}
              onChange={(e) => setDraft({ ...draft, sleepHours: Number(e.target.value) })}
              className="mt-2 w-full accent-[#2563EB] cursor-pointer"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block font-semibold text-[#0B1B36]">
              Sleep Quality: <span className="font-mono-tabular text-[#2563EB]">{draft.sleepQuality}/10</span>
              <input
                type="range"
                min={1}
                max={10}
                value={draft.sleepQuality}
                onChange={(e) => setDraft({ ...draft, sleepQuality: Number(e.target.value) })}
                className="mt-3 w-full accent-[#2563EB] cursor-pointer"
              />
            </label>

            <label className="block font-semibold text-[#0B1B36]">
              Morning Recovery Feeling
              <select
                value={draft.recoveryFeeling}
                onChange={(e) => setDraft({ ...draft, recoveryFeeling: e.target.value as RecoveryFeeling })}
                className="mt-1.5 w-full px-3 py-2 border border-slate-200 rounded-xl font-normal bg-white"
              >
                <option value="restorative">Restorative &amp; Refreshed</option>
                <option value="moderate">Moderate Recovery</option>
                <option value="fragmented">Fragmented / Light</option>
                <option value="fatigued">Fatigued / Unrested</option>
              </select>
            </label>
          </div>
        </section>

        {/* 4. Stress Levels */}
        <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 text-xs">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Flame className="w-4 h-4 text-[#DC2626]" />
            <h2 className="font-display text-base font-bold text-[#0B1B36]">Stress &amp; Emotional Pressure</h2>
          </div>

          <label className="block font-semibold text-[#0B1B36]">
            Stress Level: <span className="font-mono-tabular text-[#DC2626]">{draft.stressLevel}/10</span>
            <input
              type="range"
              min={1}
              max={10}
              value={draft.stressLevel}
              onChange={(e) => setDraft({ ...draft, stressLevel: Number(e.target.value) })}
              className="mt-2 w-full accent-[#DC2626] cursor-pointer"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block font-semibold text-[#0B1B36]">
              Mood Description
              <input
                type="text"
                maxLength={60}
                value={draft.mood}
                onChange={(e) => setDraft({ ...draft, mood: e.target.value })}
                placeholder="Calm, tense, energized, drained..."
                className="mt-1.5 w-full px-3 py-2 border border-slate-200 rounded-xl font-normal"
              />
            </label>

            <label className="block font-semibold text-[#0B1B36]">
              Daily Mental Pressure
              <select
                value={draft.dailyPressure}
                onChange={(e) => setDraft({ ...draft, dailyPressure: e.target.value as DailyPressure })}
                className="mt-1.5 w-full px-3 py-2 border border-slate-200 rounded-xl font-normal bg-white"
              >
                <option value="low">Low Pressure</option>
                <option value="moderate">Moderate Pressure</option>
                <option value="high">High Pressure</option>
              </select>
            </label>
          </div>
        </section>

        {/* 5. Cognitive Habits */}
        <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 text-xs">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Brain className="w-4 h-4 text-[#C28A14]" />
            <h2 className="font-display text-base font-bold text-[#0B1B36]">Cognitive Habits &amp; Screen Time</h2>
          </div>

          <label className="block font-semibold text-[#0B1B36]">
            Mental Focus Quality: <span className="font-mono-tabular text-[#C28A14]">{draft.mentalFocus}/10</span>
            <input
              type="range"
              min={1}
              max={10}
              value={draft.mentalFocus}
              onChange={(e) => setDraft({ ...draft, mentalFocus: Number(e.target.value) })}
              className="mt-2 w-full accent-[#C28A14] cursor-pointer"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block font-semibold text-[#0B1B36]">
              Daily Screen Time: <span className="font-mono-tabular text-[#0B1B36]">{draft.screenTimeHours} hrs</span>
              <input
                type="range"
                min={0.5}
                max={14}
                step={0.5}
                value={draft.screenTimeHours}
                onChange={(e) => setDraft({ ...draft, screenTimeHours: Number(e.target.value) })}
                className="mt-3 w-full accent-[#0B1B36] cursor-pointer"
              />
            </label>

            <label className="block font-semibold text-[#0B1B36]">
              Deep Concentration Blocks (45m+)
              <input
                type="number"
                min={0}
                max={20}
                value={draft.concentrationBlocks}
                onChange={(e) => setDraft({ ...draft, concentrationBlocks: Number(e.target.value) })}
                className="mt-1.5 w-full px-3 py-2 border border-slate-200 rounded-xl font-normal font-mono-tabular"
              />
            </label>
          </div>
        </section>

        {/* 6. Hydration & Notes */}
        <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 text-xs">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Droplets className="w-4 h-4 text-sky-600" />
            <h2 className="font-display text-base font-bold text-[#0B1B36]">Hydration &amp; Daily Notes</h2>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-[#0B1B36]">
                Daily Water Intake: <span className="font-mono-tabular text-sky-600">{draft.waterLiters} L</span>
              </span>
              <div className="flex items-center gap-1.5">
                {[0.25, 0.5].map((add) => (
                  <button
                    key={add}
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        waterLiters: Number(Math.min(6, draft.waterLiters + add).toFixed(2)),
                      })
                    }
                    className="px-2 py-1 rounded-lg bg-sky-50 text-sky-700 font-semibold hover:bg-sky-100 cursor-pointer"
                  >
                    +{add}L
                  </button>
                ))}
              </div>
            </div>
            <input
              type="range"
              min={0.2}
              max={5}
              step={0.1}
              value={draft.waterLiters}
              onChange={(e) => setDraft({ ...draft, waterLiters: Number(e.target.value) })}
              className="w-full accent-sky-600 cursor-pointer"
            />
          </div>

          <label className="block font-semibold text-[#0B1B36]">
            Additional Context Notes
            <textarea
              rows={2}
              maxLength={600}
              value={draft.notes}
              onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
              placeholder="Anything noteworthy about your routine, travel, soreness, or energy today..."
              className="mt-1.5 w-full px-3 py-2 border border-slate-200 rounded-xl font-normal text-slate-700 focus:outline-none focus:border-[#2563EB]"
            />
          </label>
        </section>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-2xl p-4">
        <span className="text-xs text-slate-600">
          Saving updates your Digital Twin model immediately and syncs to Firestore when signed in.
        </span>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('analysis')}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-slate-100 text-[#0B1B36] text-xs font-semibold rounded-xl hover:bg-slate-200 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#C28A14]" />
            Analyze with BODYVERSE AI
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#0B1B36] text-white text-xs font-semibold rounded-xl hover:bg-[#162C54] disabled:opacity-60 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save Lifestyle Entry'}
          </button>
        </div>
      </div>
    </form>
  );
};
