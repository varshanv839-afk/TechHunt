import React, { useRef, useState } from 'react';
import { MessageSquare, Send, ShieldAlert, Sparkles } from 'lucide-react';
import avatarImg from '../assets/images/avatar_user_profile_1796617016869.jpg';
import type { ChatTurn, LifestyleEntry } from '../types/bodyverse';

interface BodyverseAiPageProps {
  currentEntry: LifestyleEntry;
  entries: LifestyleEntry[];
  messages: ChatTurn[];
  onSendMessage: (userText: string) => Promise<void>;
  sending: boolean;
  error: string | null;
}

const STARTER_QUESTIONS = [
  'How does poor sleep affect my body?',
  'How does exercise help my cardiovascular system?',
  'Why does stress affect digestion?',
  'What happens when I sit for long hours?',
  'How does nutrition support muscle recovery?',
  'How do today’s lifestyle inputs affect my six body systems?',
];

export const BodyverseAiPage: React.FC<BodyverseAiPageProps> = ({
  currentEntry,
  messages,
  onSendMessage,
  sending,
  error,
}) => {
  const [inputText, setInputText] = useState('');
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    const el = scrollContainerRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages.length, sending, error]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed || sending) return;
    setInputText('');
    await onSendMessage(trimmed);
  };

  const lastUserQuestion = [...messages].reverse().find((m) => m.role === 'user')?.content;

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-medium text-[#2563EB] mb-1">
          Conversational Lifestyle Physiology Educator
        </p>
        <h1 className="font-display text-2xl font-bold text-[#0B1B36]">
          BODYVERSE AI
        </h1>
        <p className="text-xs text-slate-600 mt-0.5">
          Ask questions in plain language. BODYVERSE AI references your saved lifestyle entries to explain possible physiological relationships without clinical diagnoses.
        </p>
      </div>

      {/* Active Lifestyle Context Banner */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-4 text-slate-600">
          <span className="font-semibold text-[#0B1B36]">Context Loaded ({currentEntry.date}):</span>
          <span>Sleep {currentEntry.sleepHours}h</span>
          <span>Activity {currentEntry.activityDurationMin}m</span>
          <span>Water {currentEntry.waterLiters}L</span>
          <span>Stress {currentEntry.stressLevel}/10</span>
          <span>Screens {currentEntry.screenTimeHours}h</span>
        </div>
        <span className="inline-flex items-center gap-1.5 text-[11px] text-[#C28A14] font-medium">
          <ShieldAlert className="w-3.5 h-3.5" />
          Educational guide · Not medical advice
        </span>
      </div>

      {/* Starter Prompts */}
      <div className="flex flex-wrap gap-2">
        {STARTER_QUESTIONS.map((q) => (
          <button
            key={q}
            type="button"
            disabled={sending}
            onClick={() => onSendMessage(q)}
            className="px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-medium text-[#0B1B36] hover:bg-slate-50 disabled:opacity-50 transition-colors cursor-pointer"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Chat Thread */}
      <div className="bg-white border border-slate-200 rounded-2xl flex flex-col h-[460px]">
        <div ref={scrollContainerRef} className="flex-1 overflow-y-auto p-5 space-y-4">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center space-y-3 px-4">
              <Sparkles className="w-8 h-8 text-[#2563EB]" />
              <h2 className="font-display text-base font-bold text-[#0B1B36]">
                Ask BODYVERSE AI About Your Body &amp; Habits
              </h2>
              <p className="text-xs text-slate-600 max-w-md leading-relaxed">
                Select one of the questions above or type your own question below to explore how sleep, nutrition, stress, hydration, and movement interact.
              </p>
            </div>
          ) : (
            messages.map((turn) => {
              const isUser = turn.role === 'user';
              return (
                <div
                  key={turn.id}
                  className={`flex items-start gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  {!isUser && (
                    <div className="w-8 h-8 rounded-xl bg-[#0B1B36] text-white flex items-center justify-center shrink-0">
                      <MessageSquare className="w-4 h-4 text-blue-300" />
                    </div>
                  )}
                  <div
                    className={`max-w-[80%] rounded-2xl px-4 py-3 text-xs leading-relaxed whitespace-pre-wrap ${
                      isUser
                        ? 'bg-[#0B1B36] text-white'
                        : 'bg-slate-50 border border-slate-200 text-slate-800'
                    }`}
                  >
                    {turn.content}
                  </div>
                  {isUser && (
                    <img
                      src={avatarImg}
                      alt="User"
                      className="w-8 h-8 rounded-xl object-cover shrink-0 border border-slate-200"
                    />
                  )}
                </div>
              );
            })
          )}

          {sending && (
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-xl bg-[#0B1B36] text-white flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4 text-amber-300 animate-pulse" />
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 text-xs text-slate-500">
                Analyzing your lifestyle context...
              </div>
            </div>
          )}

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs text-red-700">
              <span>{error}</span>
              {lastUserQuestion && !sending && (
                <button
                  type="button"
                  onClick={() => onSendMessage(lastUserQuestion)}
                  className="px-3 py-1.5 rounded-lg bg-red-600 text-white font-semibold hover:bg-red-700 cursor-pointer shrink-0"
                >
                  Retry Question
                </button>
              )}
            </div>
          )}
        </div>

        <form onSubmit={handleSubmit} className="border-t border-slate-200 p-3 flex items-center gap-2">
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="Ask about sleep, stress, nutrition, posture, or your six body systems..."
            className="flex-1 px-4 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-[#2563EB]"
          />
          <button
            type="submit"
            disabled={sending || !inputText.trim()}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#0B1B36] text-white text-xs font-semibold rounded-xl hover:bg-[#162C54] disabled:opacity-50 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            Ask
          </button>
        </form>
      </div>
    </div>
  );
};
