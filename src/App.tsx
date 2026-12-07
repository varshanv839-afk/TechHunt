import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  FileText,
  GitBranch,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  MessageSquare,
  Sliders,
  Sparkles,
  TrendingUp,
  User as UserIcon,
  X,
} from 'lucide-react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import avatarImg from './assets/images/avatar_user_profile_1796617016869.jpg';
import { ErrorBoundary } from './components/ErrorBoundary';
import {
  createDefaultEntry,
  createSampleHistory,
  evaluateTwinModel,
  getTodayIso,
} from './engine/physiologyEngine';
import { BodyAnalysisPage } from './pages/BodyAnalysisPage';
import { BodyConnectionsPage } from './pages/BodyConnectionsPage';
import { BodyEvolutionPage } from './pages/BodyEvolutionPage';
import { BodyverseAiPage } from './pages/BodyverseAiPage';
import { DashboardPage } from './pages/DashboardPage';
import { DigitalTwinPage } from './pages/DigitalTwinPage';
import { LifestyleInputPage } from './pages/LifestyleInputPage';
import { ReportsPage } from './pages/ReportsPage';
import {
  auth,
  ensureUserProfile,
  fetchChatHistory,
  fetchUserEntries,
  persistAiAnalysisSummary,
  persistChatTurn,
  signInWithGoogle,
  signOutUser,
  testConnection,
  upsertLifestyleEntry,
} from './services/firebase';
import type {
  BodyAnalysisResponse,
  BodySystemId,
  ChatTurn,
  DailyInsightResponse,
  LifestyleEntry,
  NavSection,
} from './types/bodyverse';

const LOCAL_ENTRIES_KEY = 'bodyverse_lifestyle_entries_v1';

const NAV_ITEMS: {
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'twin', label: 'Human Digital Twin', icon: Activity },
  { id: 'input', label: 'Lifestyle Input', icon: Sliders },
  { id: 'analysis', label: 'Body Analysis', icon: Sparkles },
  { id: 'connections', label: 'Body Connections', icon: GitBranch },
  { id: 'evolution', label: 'Body Evolution', icon: TrendingUp },
  { id: 'assistant', label: 'BODYVERSE AI', icon: MessageSquare },
  { id: 'reports', label: 'Reports', icon: FileText },
];

export default function App() {
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [entries, setEntries] = useState<LifestyleEntry[]>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_ENTRIES_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as LifestyleEntry[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // Ignore storage error and use sample 30-day history
    }
    return createSampleHistory(30);
  });

  const [activeDate, setActiveDate] = useState<string>(() => entries[0]?.date ?? getTodayIso());
  const [selectedSystem, setSelectedSystem] = useState<BodySystemId | null>(null);
  const [savingEntry, setSavingEntry] = useState(false);

  // Dashboard AI Daily Insight state
  const [dailyInsight, setDailyInsight] = useState<DailyInsightResponse | null>(null);
  const [insightLoading, setInsightLoading] = useState(false);
  const [insightError, setInsightError] = useState<string | null>(null);

  // Body Analysis state
  const [analysis, setAnalysis] = useState<BodyAnalysisResponse | null>(null);
  const [analysisLoading, setAnalysisLoading] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  // Judge Demo Mode state (non-destructive overlay on saved user data)
  const [demoModeActive, setDemoModeActive] = useState(false);
  const [demoEntries, setDemoEntries] = useState<LifestyleEntry[] | null>(null);
  const [demoTriggerCount, setDemoTriggerCount] = useState(0);

  // BODYVERSE AI Chat state
  const [chatMessages, setChatMessages] = useState<ChatTurn[]>([]);
  const [chatSending, setChatSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  const activeEntries = useMemo(
    () => (demoModeActive && demoEntries ? demoEntries : entries),
    [demoModeActive, demoEntries, entries]
  );

  const currentEntry = useMemo(() => {
    return (
      activeEntries.find((e) => e.date === activeDate) ??
      activeEntries[0] ??
      createDefaultEntry(activeDate)
    );
  }, [activeEntries, activeDate]);

  const twinModel = useMemo(
    () => evaluateTwinModel(currentEntry),
    [currentEntry]
  );

  // Firebase Auth listener + initial connection check
  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        try {
          await ensureUserProfile(nextUser);
          const [cloudEntries, cloudChat] = await Promise.all([
            fetchUserEntries(nextUser.uid),
            fetchChatHistory(nextUser.uid),
          ]);
          if (cloudEntries.length > 0) {
            setEntries(cloudEntries);
            setActiveDate(cloudEntries[0].date);
          }
          if (cloudChat.length > 0) {
            setChatMessages(cloudChat);
          }
        } catch (err) {
          console.error('Failed to hydrate user Firestore data:', err);
        }
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_ENTRIES_KEY, JSON.stringify(entries.slice(0, 45)));
    } catch {
      // Ignore quota issues
    }
  }, [entries]);

  const handleSaveEntry = async (updated: LifestyleEntry) => {
    setSavingEntry(true);
    try {
      if (demoModeActive && demoEntries) {
        const nextDemo = [
          updated,
          ...demoEntries.filter((e) => e.date !== updated.date),
        ].sort((a, b) => b.date.localeCompare(a.date));
        setDemoEntries(nextDemo);
        setActiveDate(updated.date);
        return;
      }

      const nextEntries = [
        updated,
        ...entries.filter((e) => e.date !== updated.date),
      ].sort((a, b) => b.date.localeCompare(a.date));
      setEntries(nextEntries);
      setActiveDate(updated.date);

      if (user) {
        await upsertLifestyleEntry(user.uid, updated);
      }
    } finally {
      setSavingEntry(false);
    }
  };

  const applyPresetPatch = (patch: Partial<LifestyleEntry>) => {
    const updated: LifestyleEntry = {
      ...currentEntry,
      ...patch,
      dataSource: demoModeActive ? 'sample_demo' : 'user_entered',
    };
    if (demoModeActive && demoEntries) {
      const nextDemo = [
        updated,
        ...demoEntries.filter((e) => e.date !== updated.date),
      ].sort((a, b) => b.date.localeCompare(a.date));
      setDemoEntries(nextDemo);
      return;
    }
    const nextEntries = [
      updated,
      ...entries.filter((e) => e.date !== updated.date),
    ].sort((a, b) => b.date.localeCompare(a.date));
    setEntries(nextEntries);
  };

  const refreshDailyInsight = async () => {
    setInsightLoading(true);
    setInsightError(null);
    try {
      const resp = await fetch('/api/ai/daily-insight', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentEntry,
          recentEntries: activeEntries.slice(0, 7),
          twinModel,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Failed to load daily insight.');
      setDailyInsight(data as DailyInsightResponse);
    } catch (err) {
      setInsightError(err instanceof Error ? err.message : 'Unable to reach AI Daily Insight.');
    } finally {
      setInsightLoading(false);
    }
  };

  const runBodyAnalysisFor = async (
    targetEntry: LifestyleEntry,
    targetHistory: LifestyleEntry[],
    targetModel: ReturnType<typeof evaluateTwinModel>,
    skipPersist = false
  ) => {
    setAnalysisLoading(true);
    setAnalysisError(null);
    try {
      const resp = await fetch('/api/ai/analyze-body', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentEntry: targetEntry,
          recentEntries: targetHistory.slice(0, 7),
          twinModel: targetModel,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Failed to generate body analysis.');
      const parsed = data as BodyAnalysisResponse;
      setAnalysis(parsed);

      if (user && !skipPersist) {
        await persistAiAnalysisSummary(
          user.uid,
          targetEntry.date,
          parsed.headline,
          parsed.summary,
          (parsed.observations ?? []).map((o) => `${o.patternType}: ${o.lifestyleObservation}`),
          (parsed.observations ?? []).map((o) => `${o.relatedSystem}: ${o.possibleRelationship}`),
          (parsed.observations ?? []).map((o) => o.improvementSuggestion)
        );
      }
    } catch (err) {
      setAnalysisError(err instanceof Error ? err.message : 'Unable to complete AI analysis.');
    } finally {
      setAnalysisLoading(false);
    }
  };

  const runBodyAnalysis = async () => {
    await runBodyAnalysisFor(currentEntry, activeEntries, twinModel, demoModeActive);
  };

  const startJudgeDemoMode = () => {
    const sampleHistory = createSampleHistory(30);
    const todayIso = sampleHistory[0]?.date ?? getTodayIso();
    const demoToday: LifestyleEntry = {
      ...sampleHistory[0],
      id: todayIso,
      userId: 'judge_demo',
      date: todayIso,
      mealsConsumed: 'Oatmeal with chia & berries, grilled salmon quinoa bowl, afternoon espresso, stir-fry greens',
      foodCategories: ['Whole Grains', 'Leafy Vegetables', 'Lean Protein', 'Healthy Fats'],
      nutritionQuality: 7,
      eatingPattern: 'regular_balanced',
      activityType: 'Strength Training & Tempo Walk',
      activityDurationMin: 45,
      activityIntensity: 'moderate',
      physicalExertion: 7,
      sleepHours: 5.5,
      sleepQuality: 5,
      recoveryFeeling: 'fragmented',
      stressLevel: 8,
      mood: 'Focused under deadline pressure',
      dailyPressure: 'high',
      mentalFocus: 7,
      screenTimeHours: 8.5,
      concentrationBlocks: 5,
      waterLiters: 2.1,
      notes: 'Judge Demo Profile: realistic sprint day pairing 45m movement and balanced meals with short 5.5h sleep and high pressure.',
      dataSource: 'sample_demo',
    };
    const nextDemoList = [demoToday, ...sampleHistory.slice(1)];
    setDemoEntries(nextDemoList);
    setDemoModeActive(true);
    setActiveDate(todayIso);
    setDemoTriggerCount((c) => c + 1);
    const demoModel = evaluateTwinModel(demoToday);
    void runBodyAnalysisFor(demoToday, nextDemoList, demoModel, true);
  };

  const resetJudgeDemoMode = () => {
    setDemoModeActive(false);
    setDemoEntries(null);
    setSelectedSystem(null);
    setActiveDate(entries[0]?.date ?? getTodayIso());
    setAnalysis(null);
    setAnalysisError(null);
    setDailyInsight(null);
    setInsightError(null);
  };

  const handleSendChat = async (text: string) => {
    const lastTurn = chatMessages[chatMessages.length - 1];
    const isRetrySameUserTurn = lastTurn?.role === 'user' && lastTurn.content === text;

    const userTurn: ChatTurn = {
      id: `u_${Date.now()}`,
      role: 'user',
      content: text,
      createdAtIso: new Date().toISOString(),
    };
    const nextHistory = isRetrySameUserTurn ? chatMessages : [...chatMessages, userTurn];
    if (!isRetrySameUserTurn) {
      setChatMessages(nextHistory);
      if (user && !demoModeActive) {
        persistChatTurn(user.uid, 'user', text).catch((err) =>
          console.error('Failed to persist user chat message:', err)
        );
      }
    }
    setChatSending(true);
    setChatError(null);

    try {
      const resp = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          history: nextHistory,
          currentEntry,
          recentEntries: activeEntries.slice(0, 7),
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'BODYVERSE AI could not respond.');

      const replyText = String(data.reply ?? '');
      const aiTurn: ChatTurn = {
        id: `a_${Date.now()}`,
        role: 'assistant',
        content: replyText,
        createdAtIso: new Date().toISOString(),
      };
      setChatMessages((prev) => [...prev, aiTurn]);

      if (user && !demoModeActive) {
        persistChatTurn(user.uid, 'assistant', replyText).catch((err) =>
          console.error('Failed to persist assistant chat message:', err)
        );
      }
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Unable to reach BODYVERSE AI.');
    } finally {
      setChatSending(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setAuthLoading(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      console.error('Sign-in failed:', err);
    } finally {
      setAuthLoading(false);
    }
  };

  const exploreSystemIn3D = (sysId: BodySystemId) => {
    setSelectedSystem(sysId);
    setActiveSection('twin');
  };

  const navigate = (section: NavSection) => {
    setActiveSection(section);
    setMobileMenuOpen(false);
  };

  const displayName = demoModeActive
    ? 'Alex Rivera'
    : user?.displayName?.split(' ')[0] || 'Explorer';
  const activeNavMeta = NAV_ITEMS.find((n) => n.id === activeSection) ?? NAV_ITEMS[0];

  const SidebarContent = (
    <div className="flex flex-col h-full justify-between p-4">
      <div className="space-y-6">
        <button
          type="button"
          onClick={() => navigate('dashboard')}
          className="flex items-center gap-2.5 px-2 pt-1 text-left cursor-pointer"
        >
          <div className="w-8 h-8 rounded-xl bg-[#0B1B36] text-white flex items-center justify-center font-display text-sm font-bold">
            BV
          </div>
          <div>
            <div className="font-display text-base font-bold tracking-tight text-[#0B1B36]">
              BODYVERSE
            </div>
            <div className="text-[10px] text-slate-500">Human Digital Twin</div>
          </div>
        </button>

        <nav className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#0B1B36] text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-[#0B1B36]'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-blue-300' : 'text-slate-500'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Optional Non-Blocking Firebase Cloud Sync Card */}
      <div className="border-t border-slate-200 pt-4 space-y-3">
        <div className="flex items-center gap-2.5 px-1">
          <img
            src={user?.photoURL || avatarImg}
            alt="Profile"
            className="w-8 h-8 rounded-xl object-cover border border-slate-200"
          />
          <div className="min-w-0">
            <div className="text-xs font-semibold text-[#0B1B36] truncate">
              {user ? user.displayName || 'Signed In' : 'Demo Profile'}
            </div>
            <div className="text-[10px] text-slate-500 truncate">
              {user ? 'Cloud sync enabled' : 'Local session active'}
            </div>
          </div>
        </div>

        {user ? (
          <button
            type="button"
            onClick={() => signOutUser()}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        ) : (
          <button
            type="button"
            disabled={authLoading}
            onClick={handleGoogleSignIn}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-[#0B1B36] disabled:opacity-50 cursor-pointer"
          >
            {authLoading ? <UserIcon className="w-3.5 h-3.5 animate-pulse" /> : <LogIn className="w-3.5 h-3.5 text-[#2563EB]" />}
            {authLoading ? 'Connecting...' : 'Sync with Google'}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-[#F6F8FB] text-[#0B1B36] flex">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block w-60 shrink-0 bg-white border-r border-slate-200 sticky top-0 h-screen">
          {SidebarContent}
        </aside>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div
              className="fixed inset-0 bg-[#0B1B36]/40"
              onClick={() => setMobileMenuOpen(false)}
            />
            <aside className="relative w-64 max-w-[80vw] bg-white h-full border-r border-slate-200 z-10">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="absolute top-4 right-4 p-1.5 rounded-lg bg-slate-100 text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
              {SidebarContent}
            </aside>
          </div>
        )}

        {/* Main Content Column */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Top Workspace Bar */}
          <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-5 py-3 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden p-2 rounded-xl border border-slate-200 text-[#0B1B36] hover:bg-slate-50"
                aria-label="Open navigation menu"
              >
                <Menu className="w-4 h-4" />
              </button>
              <div>
                <div className="text-xs font-bold text-[#0B1B36]">{activeNavMeta.label}</div>
                <div className="text-[11px] text-slate-500">
                  Your Life. Your Body. Your Digital Twin.
                </div>
              </div>
            </div>

            <div className="flex items-center gap-4">
              <div className="hidden sm:block text-right">
                <div className="text-[10px] text-slate-500">Est. Twin Alignment</div>
                <div className="font-mono-tabular text-sm font-bold text-[#2563EB]">
                  {twinModel.overallBalanceEstimate}%
                </div>
              </div>
              <button
                type="button"
                onClick={() => navigate('input')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#0B1B36] text-white text-xs font-semibold rounded-xl hover:bg-[#162C54] cursor-pointer whitespace-nowrap"
              >
                <Sliders className="w-3.5 h-3.5" />
                Log Habits
              </button>
            </div>
          </header>

          <main
            className={
              activeSection === 'dashboard'
                ? 'flex-1 w-full bg-[#050A17] text-slate-100'
                : 'flex-1 max-w-[1440px] w-full mx-auto px-5 py-6'
            }
          >
            {activeSection === 'dashboard' && (
              <DashboardPage
                userName={displayName}
                currentEntry={currentEntry}
                entries={activeEntries}
                twinModel={twinModel}
                dailyInsight={dailyInsight}
                insightLoading={insightLoading}
                insightError={insightError}
                onRefreshInsight={refreshDailyInsight}
                analysis={analysis}
                analysisLoading={analysisLoading}
                analysisError={analysisError}
                onRunAnalysis={runBodyAnalysis}
                demoModeActive={demoModeActive}
                demoTriggerCount={demoTriggerCount}
                onStartDemoMode={startJudgeDemoMode}
                onResetDemoMode={resetJudgeDemoMode}
                onNavigate={navigate}
                onExploreSystem={exploreSystemIn3D}
              />
            )}

            {activeSection === 'twin' && (
              <DigitalTwinPage
                currentEntry={currentEntry}
                twinModel={twinModel}
                selectedSystem={selectedSystem}
                onSelectSystem={setSelectedSystem}
                onApplyPresetPatch={applyPresetPatch}
                onNavigate={navigate}
                analysis={analysis}
                dailyInsight={dailyInsight}
                aiLoading={analysisLoading}
                onRunAi={runBodyAnalysis}
              />
            )}

            {activeSection === 'input' && (
              <LifestyleInputPage
                currentEntry={currentEntry}
                entries={activeEntries}
                saving={savingEntry}
                onSaveEntry={handleSaveEntry}
                onSelectDateToEdit={setActiveDate}
                onNavigate={navigate}
              />
            )}

            {activeSection === 'analysis' && (
              <BodyAnalysisPage
                currentEntry={currentEntry}
                twinModel={twinModel}
                analysis={analysis}
                loading={analysisLoading}
                error={analysisError}
                onRunAnalysis={runBodyAnalysis}
                onExploreSystemIn3D={exploreSystemIn3D}
              />
            )}

            {activeSection === 'connections' && (
              <BodyConnectionsPage
                currentEntry={currentEntry}
                twinModel={twinModel}
                onExploreSystemIn3D={exploreSystemIn3D}
              />
            )}

            {activeSection === 'evolution' && (
              <BodyEvolutionPage
                entries={activeEntries}
                currentEntry={currentEntry}
                currentModel={twinModel}
              />
            )}

            {activeSection === 'assistant' && (
              <BodyverseAiPage
                currentEntry={currentEntry}
                entries={activeEntries}
                messages={chatMessages}
                onSendMessage={handleSendChat}
                sending={chatSending}
                error={chatError}
              />
            )}

            {activeSection === 'reports' && (
              <ReportsPage
                userName={displayName}
                entries={activeEntries}
                twinModel={twinModel}
              />
            )}
          </main>

          <footer className="border-t border-slate-200 bg-white px-5 py-3.5 text-[11px] text-slate-500 flex flex-col sm:flex-row items-center justify-between gap-2">
            <span>BODYVERSE — Your Life. Your Body. Your Digital Twin.</span>
            <span>Educational physiological estimates only · Not medical measurements or diagnoses</span>
          </footer>
        </div>
      </div>
    </ErrorBoundary>
  );
}
