import React, { useMemo, useRef, useState } from 'react';
import { ArrowUpRight, Loader2, Send, Trash2 } from 'lucide-react';
import { useCareer } from '../context/CareerContext';
import { askCareerAgent } from '../lib/api';
import type { ModuleKey } from '../types/career';

const STARTER_PROMPTS = [
  'What is my highest-leverage action across all 8 modules today?',
  'Detect my top 3 skill gaps for becoming an AI Engineer and suggest projects.',
  'How should I upgrade my resume and prepare for AI Engineer internships?',
  'Adapt my 6-month roadmap based on my completed milestones.',
];

const VALID_MODULES: ModuleKey[] = [
  'discover',
  'roadmap',
  'learn',
  'build',
  'opportunities',
  'identity',
  'jobs',
];

export function AgentModule() {
  const {
    profile,
    roadmaps,
    skills,
    courses,
    projects,
    opportunities,
    applications,
    conversations,
    appendConversationMessage,
    clearConversations,
    setActiveModule,
  } = useCareer();

  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [suggestedActions, setSuggestedActions] = useState<
    Array<{ title: string; targetModule: string; reason: string }>
  >([]);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const contextSummary = useMemo(() => {
    const rm = roadmaps[0];
    const acquired = skills.filter((s) => s.status === 'Acquired').map((s) => s.name);
    const missing = skills.filter((s) => s.status === 'Missing').map((s) => s.name);
    return [
      `Roadmap (${rm?.timeframe || 'None'}): ${rm?.progressPercent ?? 0}% complete`,
      `Acquired Skills: ${acquired.join(', ') || 'None'}`,
      `Missing Skills: ${missing.join(', ') || 'None'}`,
      `Courses (${courses.length}): ${courses.map((c) => `${c.title} (${c.progressPercent}%)`).join('; ')}`,
      `Projects (${projects.length}): ${projects.map((p) => `${p.title} [${p.status}]`).join('; ')}`,
      `Saved Opportunities: ${opportunities.filter((o) => o.saved).map((o) => o.title).join('; ') || 'None'}`,
      `Applications: ${applications.map((a) => `${a.role} @ ${a.company} (${a.status})`).join('; ') || 'None'}`,
    ].join('\n');
  }, [roadmaps, skills, courses, projects, opportunities, applications]);

  if (!profile) return null;

  const sendMessage = async (text: string) => {
    const clean = text.trim();
    if (!clean || sending) return;
    setSending(true);
    setError(null);
    setInput('');

    try {
      await appendConversationMessage({
        sender: 'user',
        content: clean,
        moduleContext: 'agent',
      });

      const res = await askCareerAgent(
        clean,
        profile,
        contextSummary,
        conversations.map((c) => ({ sender: c.sender, content: c.content }))
      );

      await appendConversationMessage({
        sender: 'agent',
        content: res.reply,
        moduleContext: 'agent',
      });

      setSuggestedActions(res.nextBestActions || []);
      setTimeout(() => {
        scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
      }, 60);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI Career Agent could not respond.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="flex items-center gap-4">
          <img
            src="/src/assets/images/ai_career_agent_core_1796311355626.jpg"
            alt="AI Career Agent"
            referrerPolicy="no-referrer"
            className="w-12 h-12 rounded-xl object-cover border border-blue-500/35 shrink-0"
          />
          <div>
            <p className="text-xs font-mono text-blue-400">08. AI Career Agent</p>
            <h1 className="font-display text-2xl font-bold text-white">
              Central Gemini Career Strategist
            </h1>
          </div>
        </div>

        <button
          type="button"
          onClick={() => clearConversations()}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-800 hover:border-slate-600 text-xs text-slate-400 hover:text-white whitespace-nowrap self-start md:self-auto"
        >
          <Trash2 className="w-3.5 h-3.5" />
          Clear History
        </button>
      </div>

      {/* Starter Prompt Bar */}
      <div className="flex flex-wrap gap-2">
        {STARTER_PROMPTS.map((sp) => (
          <button
            key={sp}
            type="button"
            onClick={() => sendMessage(sp)}
            disabled={sending}
            className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs text-slate-300 hover:text-white transition-colors text-left"
          >
            {sp}
          </button>
        ))}
      </div>

      {/* Chat & Next Best Actions Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-8 glass-surface rounded-xl flex flex-col h-[540px]">
          <div ref={scrollRef} className="flex-1 overflow-y-auto p-5 space-y-4">
            {conversations.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-slate-400 text-center px-6">
                Ask your AI Career Agent about your roadmap, missing skills, portfolio projects, resume, or upcoming interviews.
              </div>
            ) : (
              conversations.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                      msg.sender === 'user'
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-900/90 border border-slate-800 text-slate-200'
                    }`}
                  >
                    {msg.content}
                  </div>
                </div>
              ))
            )}
            {sending && (
              <div className="flex items-center gap-2 text-xs text-blue-400">
                <Loader2 className="w-4 h-4 animate-spin" />
                Analyzing your Career DNA & workspace state...
              </div>
            )}
          </div>

          {error && (
            <div className="mx-5 mb-2 rounded-lg bg-rose-950/60 border border-rose-500/40 px-4 py-2.5 text-xs text-rose-200">
              {error}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            className="p-4 border-t border-slate-800/80 flex gap-3"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask CareerOS Agent anything about your career plan..."
              className="flex-1 px-4 py-2.5 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white focus:outline-none focus:border-blue-500"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-sm font-semibold text-white whitespace-nowrap"
            >
              <Send className="w-4 h-4" />
              Send
            </button>
          </form>
        </div>

        {/* Cross-Module Next Best Actions */}
        <div className="lg:col-span-4 glass-surface rounded-xl p-5 space-y-4">
          <div>
            <h2 className="font-display text-base font-semibold text-white">Next Best Actions</h2>
            <p className="text-xs text-slate-400">
              Connected actions across CareerOS modules
            </p>
          </div>

          {suggestedActions.length === 0 ? (
            <div className="p-4 rounded-lg bg-slate-900/50 border border-slate-800 text-xs text-slate-400 space-y-2">
              <p>Send a message to receive module-linked next actions tailored to your live CareerOS state.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {suggestedActions.map((act, idx) => {
                const modKey = VALID_MODULES.includes(act.targetModule as ModuleKey)
                  ? (act.targetModule as ModuleKey)
                  : 'roadmap';
                return (
                  <div
                    key={idx}
                    className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 space-y-2"
                  >
                    <p className="text-sm font-semibold text-white">{act.title}</p>
                    <p className="text-xs text-slate-400 leading-relaxed">{act.reason}</p>
                    <button
                      type="button"
                      onClick={() => setActiveModule(modKey)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-blue-400 hover:text-blue-300"
                    >
                      Open {modKey} module
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
