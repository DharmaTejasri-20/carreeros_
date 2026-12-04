import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  FolderKanban,
  ListPlus,
  Loader2,
  Map,
  Send,
  Trash2,
} from 'lucide-react';
import { useCareer } from '../context/CareerContext';
import { askCareerAgent } from '../lib/api';
import { trackEvent } from '../lib/analytics';
import { AiGroundingCard } from '../components/AiGroundingCard';
import {
  AiSetupNotice,
  ConfirmDialog,
  DemoAiBanner,
  ErrorRetryCard,
} from '../components/StateNotice';
import type { AiGroundingMeta, ModuleKey } from '../types/career';

const STARTER_PROMPTS = [
  'What should I do today?',
  'Why is my readiness score low?',
  'Help me close my biggest skill gap.',
  'Review my project.',
  'Prepare me for this job.',
  'Create a 30-minute study plan.',
  'Turn this project into resume bullets.',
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
    isDemoMode,
    apiHealth,
    recheckApiHealth,
    enterDemoMode,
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
    addCustomDailyTask,
    saveRoadmap,
    addProject,
    recordSkillProgress,
    addSkill,
    addOpportunity,
    updateLastActiveSession,
  } = useCareer();

  const [input, setInput] = useState('');
  const [lastPrompt, setLastPrompt] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [isDemoAi, setIsDemoAi] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [latestGrounding, setLatestGrounding] = useState<AiGroundingMeta | null>(null);
  const [suggestedActions, setSuggestedActions] = useState<
    Array<{
      title: string;
      targetModule: string;
      reason: string;
      actionType?: string;
      skillTarget?: string;
      estimatedMinutes?: number;
    }>
  >([]);
  const [actionFeedback, setActionFeedback] = useState<Record<number, string>>({});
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

  const aiUnavailable = !isDemoMode && !apiHealth.checking && !apiHealth.aiConfigured;

  const sendMessage = async (text: string) => {
    const clean = text.trim();
    if (!clean || sending || aiUnavailable) return;
    setSending(true);
    setError(null);
    setLastPrompt(clean);
    setInput('');
    setActionFeedback({});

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
        conversations.map((c) => ({ sender: c.sender, content: c.content })),
        { isDemoMode }
      );
      setIsDemoAi(Boolean(res.isDemoResult || isDemoMode));

      await appendConversationMessage({
        sender: 'agent',
        content: res.reply,
        moduleContext: 'agent',
      });

      setLatestGrounding(res.grounding || null);
      setSuggestedActions(res.nextBestActions || []);
      await updateLastActiveSession({
        module: 'agent',
        label: 'Consulted AI Career Strategist',
        detail: clean.slice(0, 65),
      });
      setTimeout(() => {
        scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
      }, 60);
    } catch (err) {
      setError(err);
    } finally {
      setSending(false);
    }
  };

  const handleCreateTask = async (
    idx: number,
    act: { title: string; targetModule: string; reason: string; estimatedMinutes?: number },
    modKey: ModuleKey
  ) => {
    await addCustomDailyTask({
      title: act.title,
      moduleTag: modKey,
      targetModule: modKey,
      estimatedMinutes: act.estimatedMinutes || 25,
      reason: act.reason,
      completionCriteria: 'Verify action outcome inside module.',
      expectedOutcome: `Advance ${profile.careerGoal} readiness`,
    });
    trackEvent('ai_recommendation_accepted', { source: 'agent_task', title: act.title });
    setActionFeedback((prev) => ({ ...prev, [idx]: 'Added to Today’s Tasks' }));
  };

  const handleAddToRoadmap = async (
    idx: number,
    act: { title: string; targetModule: string; reason: string }
  ) => {
    const activeRm = roadmaps[0];
    if (!activeRm) return;
    const newMilestone = {
      id: `ms-${Date.now().toString(36)}`,
      weekRange: 'Next Sprint',
      title: act.title,
      focusArea: act.targetModule,
      deliverable: act.reason,
      definitionOfDone: 'Completed and verified with tangible artifact.',
      expectedOutcome: `Stronger ${profile.careerGoal} alignment`,
      completed: false,
    };
    await saveRoadmap(
      {
        timeframe: activeRm.timeframe,
        careerGoal: activeRm.careerGoal,
        milestones: [...activeRm.milestones, newMilestone],
        dailyTasks: activeRm.dailyTasks,
        progressPercent: activeRm.progressPercent,
      },
      activeRm.id
    );
    trackEvent('ai_recommendation_accepted', { source: 'agent_roadmap', title: act.title });
    setActionFeedback((prev) => ({ ...prev, [idx]: 'Added to Roadmap' }));
  };

  const handleStartProject = async (
    idx: number,
    act: { title: string; reason: string }
  ) => {
    await addProject({
      title: act.title,
      description: act.reason,
      techStack: profile.technicalSkills.slice(0, 4),
      roadmapSteps: [
        'Scope architecture and acceptance criteria',
        'Implement core prototype and tests',
        'Verify & publish repository to GitHub',
      ],
      acceptanceCriteria: [
        'Runs cleanly from README setup',
        'Includes test coverage or verification output',
      ],
      status: 'Planned',
      aiGenerated: true,
    });
    trackEvent('ai_recommendation_accepted', { source: 'agent_project', title: act.title });
    setActionFeedback((prev) => ({ ...prev, [idx]: 'Created Project in Build' }));
  };

  const handleUpdateSkillProgress = async (
    idx: number,
    act: { title: string; skillTarget?: string; reason: string }
  ) => {
    const targetName = (act.skillTarget || act.title).trim();
    const matched = skills.find(
      (s) =>
        s.name.toLowerCase().includes(targetName.toLowerCase()) ||
        targetName.toLowerCase().includes(s.name.toLowerCase())
    );
    if (matched) {
      await recordSkillProgress(matched.id, Math.min(100, matched.proficiency + 15));
    } else {
      await addSkill({
        name: targetName.slice(0, 40),
        category: 'AI & Core',
        proficiency: 35,
        status: 'In Progress',
        targetRoleRequired: true,
        whyMatters: act.reason.slice(0, 220),
      });
    }
    trackEvent('ai_recommendation_accepted', { source: 'agent_skill', title: targetName });
    setActionFeedback((prev) => ({ ...prev, [idx]: 'Updated Skill in Learn' }));
  };

  const handleTrackOpportunity = async (
    idx: number,
    act: { title: string; reason: string }
  ) => {
    await addOpportunity({
      title: act.title,
      organizer: 'AI Recommended Track',
      type: 'Workshop',
      workMode: 'Remote',
      deadline: new Date(Date.now() + 21 * 86400000).toISOString().slice(0, 10),
      eligibility: profile.academicYear,
      matchReason: act.reason,
      tags: profile.technicalSkills.slice(0, 3),
      isDemo: isDemoMode,
      saved: true,
      status: 'Saved',
    });
    trackEvent('ai_recommendation_accepted', { source: 'agent_opportunity', title: act.title });
    setActionFeedback((prev) => ({ ...prev, [idx]: 'Saved to Opportunities' }));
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
            <p className="text-xs text-slate-400 mt-0.5">
              AI-generated advice grounded in your profile — turn any suggestion directly into a task, milestone, or project.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setConfirmClearOpen(true)}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-800 hover:border-slate-600 text-xs text-slate-400 hover:text-white whitespace-nowrap self-start md:self-auto"
        >
          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
          Clear History
        </button>
      </div>

      <AiSetupNotice
        aiConfigured={apiHealth.aiConfigured}
        checking={apiHealth.checking}
        isDemoMode={isDemoMode}
        onRecheck={recheckApiHealth}
        onTryDemo={() => enterDemoMode()}
        compact
      />

      {/* Starter Prompt Bar */}
      <div className="flex flex-wrap gap-2">
        {STARTER_PROMPTS.map((sp) => (
          <button
            key={sp}
            type="button"
            onClick={() => sendMessage(sp)}
            disabled={sending || aiUnavailable}
            className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-50 border border-slate-800 text-xs text-slate-300 hover:text-white transition-colors text-left"
          >
            {sp}
          </button>
        ))}
      </div>

      {latestGrounding ? (
        <AiGroundingCard
          title="Why your AI Agent recommended this"
          grounding={latestGrounding}
          sourceModule="agent"
          isDemoResult={isDemoAi}
        />
      ) : (
        isDemoAi && <DemoAiBanner />
      )}

      {/* Chat & Next Best Actions Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-8 glass-surface rounded-xl flex flex-col h-[560px]">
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
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                Analyzing your Career DNA &amp; workspace state...
              </div>
            )}
          </div>

          {error ? (
            <div className="mx-5 mb-3">
              <ErrorRetryCard
                error={error}
                title="AI Career Agent request failed"
                onRetry={lastPrompt ? () => sendMessage(lastPrompt) : undefined}
              />
            </div>
          ) : null}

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
              aria-label="Message AI Career Agent"
              className="flex-1 px-4 py-2.5 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white focus:outline-none focus:border-blue-500"
            />
            <button
              type="submit"
              disabled={sending || !input.trim() || aiUnavailable}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-sm font-semibold text-white whitespace-nowrap"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
              Send
            </button>
          </form>
        </div>

        {/* Cross-Module Executable Actions */}
        <div className="lg:col-span-4 glass-surface rounded-xl p-5 space-y-4 overflow-y-auto max-h-[560px]">
          <div>
            <h2 className="font-display text-base font-semibold text-white">Next Best Actions</h2>
            <p className="text-xs text-slate-400">
              AI-generated content — review and execute directly into your CareerOS workspace
            </p>
          </div>

          {suggestedActions.length === 0 ? (
            <div className="p-4 rounded-lg bg-slate-900/50 border border-slate-800 text-xs text-slate-400 space-y-2">
              <p>
                Send a message to receive concrete actions you can turn into tasks, roadmap milestones, or portfolio projects with one click.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {suggestedActions.map((act, idx) => {
                const modKey = VALID_MODULES.includes(act.targetModule as ModuleKey)
                  ? (act.targetModule as ModuleKey)
                  : 'roadmap';
                const feedback = actionFeedback[idx];
                return (
                  <div
                    key={idx}
                    className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 space-y-3"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-mono text-blue-400 uppercase">
                          {modKey}
                        </span>
                        {act.estimatedMinutes && (
                          <span className="text-[11px] font-mono text-slate-400">
                            ~{act.estimatedMinutes} min
                          </span>
                        )}
                      </div>
                      <p className="text-sm font-semibold text-white mt-0.5">{act.title}</p>
                      <p className="text-xs text-slate-300 leading-relaxed mt-1">{act.reason}</p>
                    </div>

                    {feedback && (
                      <p className="inline-flex items-center gap-1 text-xs font-medium text-emerald-300">
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        {feedback}
                      </p>
                    )}

                    <div className="flex flex-wrap gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() => handleCreateTask(idx, act, modKey)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/35 text-xs font-medium text-blue-200"
                      >
                        <ListPlus className="w-3 h-3" aria-hidden="true" />
                        Create a task
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAddToRoadmap(idx, act)}
                        disabled={roadmaps.length === 0}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-700 hover:border-slate-500 text-xs font-medium text-slate-200 disabled:opacity-50"
                      >
                        <Map className="w-3 h-3" aria-hidden="true" />
                        Add this to my roadmap
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStartProject(idx, act)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-700 hover:border-slate-500 text-xs font-medium text-slate-200"
                      >
                        <FolderKanban className="w-3 h-3" aria-hidden="true" />
                        Start this project
                      </button>
                      {(act.actionType === 'update_skill' || act.skillTarget) && (
                        <button
                          type="button"
                          onClick={() => handleUpdateSkillProgress(idx, act)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-emerald-500/35 bg-emerald-600/15 hover:bg-emerald-600/25 text-xs font-medium text-emerald-200"
                        >
                          Update skill progress
                        </button>
                      )}
                      {act.actionType === 'start_resume_audit' && (
                        <button
                          type="button"
                          onClick={() => setActiveModule('identity')}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-violet-500/35 bg-violet-600/15 hover:bg-violet-600/25 text-xs font-medium text-violet-200"
                        >
                          Open Identity Audit
                        </button>
                      )}
                      {act.actionType === 'generate_interview' && (
                        <button
                          type="button"
                          onClick={() => setActiveModule('jobs')}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-violet-500/35 bg-violet-600/15 hover:bg-violet-600/25 text-xs font-medium text-violet-200"
                        >
                          Practice Mock Interview
                        </button>
                      )}
                      {act.actionType === 'add_opportunity' && (
                        <button
                          type="button"
                          onClick={() => handleTrackOpportunity(idx, act)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-700 hover:border-slate-500 text-xs font-medium text-slate-200"
                        >
                          Track in Opportunities
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setActiveModule(modKey)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium text-blue-400 hover:text-blue-300"
                      >
                        Open {modKey} module
                        <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirmClearOpen}
        title="Clear Conversation History?"
        description="This removes all previous AI Career Agent messages from your active workspace history."
        confirmLabel="Clear History"
        onConfirm={async () => {
          setConfirmClearOpen(false);
          setSuggestedActions([]);
          setLatestGrounding(null);
          setIsDemoAi(false);
          await clearConversations();
        }}
        onCancel={() => setConfirmClearOpen(false)}
      />
    </div>
  );
}
