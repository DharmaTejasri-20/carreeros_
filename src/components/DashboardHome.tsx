import React, { Suspense, lazy, useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Award,
  Check,
  CheckCircle2,
  Circle,
  Clock,
  Edit3,
  Flame,
  FolderGit2,
  History,
  Map,
  Play,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
  Trophy,
  Undo2,
  X,
  Zap,
} from 'lucide-react';
import { useCareer } from '../context/CareerContext';
import {
  buildDefaultCareerDiagnosis,
  computeCareerMilestones,
  computeCareerRankMeta,
  computeReadinessDimensionsV2,
  computeReadinessScoreBreakdown,
  computeWeeklyChallenges,
  READINESS_CATEGORY_EXPLANATIONS,
} from '../lib/demoSeed';
import { generateAiRoadmap } from '../lib/api';
import type { TimeBudgetMode } from '../types/career';
import { CareerDnaGraph } from './CareerDnaGraph';
import { AiSetupNotice, ConfirmDialog, DemoAiBanner, ErrorRetryCard } from './StateNotice';

const ReadinessTrendChart = lazy(() =>
  import('./DashboardCharts').then((m) => ({ default: m.ReadinessTrendChart }))
);
const SkillProficiencyChart = lazy(() =>
  import('./DashboardCharts').then((m) => ({ default: m.SkillProficiencyChart }))
);

function formatTimestamp(iso?: string): string {
  if (!iso) return 'Just now';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

const TIME_BUDGET_OPTIONS: Array<{
  mode: TimeBudgetMode;
  label: string;
  maxMinutes: number;
  helper: string;
}> = [
  { mode: '15m', label: '15 min', maxMinutes: 15, helper: 'Quick win' },
  { mode: '30m', label: '30 min', maxMinutes: 35, helper: 'Focused sprint' },
  { mode: '60m', label: '1 hour', maxMinutes: 65, helper: 'Build block' },
  { mode: 'deep', label: 'Deep Work', maxMinutes: 240, helper: 'Full execution' },
];

export function DashboardHome() {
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
    achievements,
    setActiveModule,
    timeBudget,
    setTimeBudget,
    toggleDailyTask,
    startDailyTask,
    completeDailyTask,
    undoDailyTask,
    editDailyTask,
    postponeDailyTask,
    dismissDailyTask,
    saveRoadmap,
    toggleFirst7DayItem,
    saveWeeklyReflection,
    triggerMissedTaskRecovery,
  } = useCareer();

  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editMinutes, setEditMinutes] = useState(25);
  const [editCriteria, setEditCriteria] = useState('');
  const [regenerating, setRegenerating] = useState(false);
  const [regenError, setRegenError] = useState<unknown>(null);
  const [regenDemoNotice, setRegenDemoNotice] = useState(false);
  const [show7Days, setShow7Days] = useState(false);
  const [showDiagnosis, setShowDiagnosis] = useState(false);
  const [showAllDimensions, setShowAllDimensions] = useState(false);
  const [showReflectionForm, setShowReflectionForm] = useState(false);
  const [reflectionConfidence, setReflectionConfidence] = useState(4);
  const [reflectionWorkedWell, setReflectionWorkedWell] = useState('');
  const [reflectionBlocker, setReflectionBlocker] = useState('');
  const [reflectionNextFocus, setReflectionNextFocus] = useState('');
  const [completingTaskId, setCompletingTaskId] = useState<string | null>(null);
  const [confirmDismissTask, setConfirmDismissTask] = useState<{
    roadmapId: string;
    taskId: string;
    title: string;
  } | null>(null);

  const skillChartData = useMemo(
    () =>
      skills.slice(0, 6).map((s) => ({
        name: s.name.length > 14 ? `${s.name.slice(0, 14)}…` : s.name,
        proficiency: s.proficiency,
      })),
    [skills]
  );

  if (!profile) return null;

  const activeRoadmap = roadmaps[0];
  const visibleTasks = (activeRoadmap?.dailyTasks || []).filter((t) => t.status !== 'dismissed');
  const budgetConfig = TIME_BUDGET_OPTIONS.find((b) => b.mode === timeBudget) || TIME_BUDGET_OPTIONS[1];
  const uncompletedActive = visibleTasks.filter((t) => !t.completed && t.status !== 'postponed');
  const postponedTasks = visibleTasks.filter((t) => t.status === 'postponed' && !t.completed);

  const heroTask =
    uncompletedActive.find((t) => t.estimatedMinutes <= budgetConfig.maxMinutes) ||
    uncompletedActive[0] ||
    visibleTasks.find((t) => !t.completed) ||
    visibleTasks[0];
  const secondaryTasks = visibleTasks.filter((t) => t.id !== heroTask?.id).slice(0, 2);
  const queuedSessionTasks = [heroTask, ...secondaryTasks].filter(Boolean);
  const sessionEstimatedMinutes = queuedSessionTasks.reduce(
    (sum, t) => sum + (t?.estimatedMinutes || 0),
    0
  );
  const skillsInvolved = Array.from(
    new Set(
      queuedSessionTasks
        .map((t) => t?.requiredSkill)
        .filter((v): v is string => Boolean(v && v.trim()))
    )
  );

  const breakdown = computeReadinessScoreBreakdown({ profile, skills, roadmaps, projects });
  const readinessDimensions = computeReadinessDimensionsV2({
    profile,
    skills,
    roadmaps,
    projects,
    applications,
  });
  const careerMilestones = computeCareerMilestones({
    profile,
    skills,
    projects,
    applications,
  });
  const rankMeta = computeCareerRankMeta({
    profile,
    skills,
    roadmaps,
    projects,
    applications,
  });
  const weeklyChallenges = computeWeeklyChallenges({
    profile,
    skills,
    projects,
    applications,
    roadmaps,
  });
  const achievedMilestonesCount = careerMilestones.filter((m) => m.achieved).length;
  const diagnosis = profile.careerDiagnosis || buildDefaultCareerDiagnosis(profile);

  const readinessTrend =
    profile.readinessHistory && profile.readinessHistory.length >= 2
      ? profile.readinessHistory
      : [
          { date: 'Start', score: Math.max(20, profile.readinessScore - 8) },
          { date: 'Now', score: profile.readinessScore },
        ];

  const lastUpdate = profile.lastReadinessUpdate;
  const previousScore = lastUpdate?.previousScore ?? profile.readinessScore;
  const scoreDelta = lastUpdate?.delta ?? 0;

  const nextMilestone =
    activeRoadmap?.milestones.find((m) => !m.completed) || activeRoadmap?.milestones[0];

  const topSkillGap =
    skills.find((s) => s.status === 'Missing') ||
    [...skills].sort((a, b) => a.proficiency - b.proficiency)[0];

  const activeProject = projects.find((p) => p.status !== 'Showcased') || projects[0];
  const checklistTotal = activeProject?.githubChecklist?.length ?? 0;
  const checklistDone = activeProject?.githubChecklist?.filter((c) => c.done).length ?? 0;

  const first7Days = profile.first7DaysPlan || [];
  const first7DoneCount = first7Days.filter((d) => d.completed).length;
  const taskHistory = profile.taskHistory || [];
  const streak = profile.studyStreak || {
    currentDays: 0,
    bestDays: 0,
    weeklyCompletedCount: 0,
  };
  const weeklyReflections = profile.weeklyReflections || [];

  const aiUnavailableForLiveUser = !isDemoMode && !apiHealth.checking && !apiHealth.aiConfigured;

  const beginEdit = () => {
    if (!heroTask) return;
    setEditingTaskId(heroTask.id);
    setEditTitle(heroTask.title);
    setEditMinutes(heroTask.estimatedMinutes);
    setEditCriteria(heroTask.completionCriteria || '');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRoadmap || !editingTaskId || !editTitle.trim()) return;
    await editDailyTask(activeRoadmap.id, editingTaskId, {
      title: editTitle.trim(),
      estimatedMinutes: Math.max(5, Number(editMinutes) || 25),
      completionCriteria: editCriteria.trim() || undefined,
    });
    setEditingTaskId(null);
  };

  const handleCompleteHeroTask = async () => {
    if (!activeRoadmap || !heroTask || completingTaskId === heroTask.id) return;
    setCompletingTaskId(heroTask.id);
    try {
      if (heroTask.completed) {
        await undoDailyTask(activeRoadmap.id, heroTask.id);
      } else {
        await completeDailyTask(activeRoadmap.id, heroTask.id);
      }
    } finally {
      setCompletingTaskId(null);
    }
  };

  const handleRegenerateToday = async () => {
    if (!activeRoadmap || aiUnavailableForLiveUser) return;
    setRegenerating(true);
    setRegenError(null);
    try {
      const doneMilestones = activeRoadmap.milestones
        .filter((m) => m.completed)
        .map((m) => m.title);
      const res = await generateAiRoadmap(profile, activeRoadmap.timeframe, doneMilestones, {
        isDemoMode,
      });
      setRegenDemoNotice(Boolean(res.isDemoResult || isDemoMode));
      await saveRoadmap(
        {
          timeframe: activeRoadmap.timeframe,
          careerGoal: profile.careerGoal,
          milestones: activeRoadmap.milestones,
          dailyTasks: res.dailyTasks,
          progressPercent: activeRoadmap.progressPercent,
        },
        activeRoadmap.id
      );
    } catch (err) {
      setRegenError(err);
    } finally {
      setRegenerating(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header Context */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs sm:text-sm text-blue-600 dark:text-blue-400 font-medium">
            Target Role: {profile.careerGoal} · {profile.goalType || 'Internship'} ·{' '}
            {profile.weeklyLearningHours ?? 10} hrs/week · {profile.learningStyle || 'Hands-on Projects'}
          </p>
          <h1 className="font-display text-2xl md:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
            {profile.name}&apos;s Career Execution Hub
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            {profile.college} · {profile.degree} {profile.branch} ({profile.academicYear})
            {profile.academicPerformance ? ` · ${profile.academicPerformance}` : ''}
            {profile.placementTimeline ? ` · ${profile.placementTimeline}` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowDiagnosis((v) => !v)}
            aria-expanded={showDiagnosis}
            className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 hover:border-blue-500/50 bg-white dark:bg-slate-900/70 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors"
          >
            Career Diagnosis
          </button>
          {first7Days.length > 0 && (
            <button
              type="button"
              onClick={() => setShow7Days((v) => !v)}
              aria-expanded={show7Days}
              className="px-3.5 py-2 rounded-lg border border-blue-500/40 bg-blue-50 dark:bg-blue-500/10 hover:bg-blue-100 dark:hover:bg-blue-500/20 text-xs font-semibold text-blue-700 dark:text-blue-200 transition-colors tabular-nums"
            >
              First 7 Days ({first7DoneCount}/{first7Days.length})
            </button>
          )}
          <button
            type="button"
            onClick={() => setActiveModule('profile')}
            className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 hover:border-slate-500 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors"
          >
            Edit Career Goal
          </button>
        </div>
      </div>

      {/* Continue Where You Left Off Strip */}
      {profile.lastActiveSession && (
        <div className="cos-card rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0 text-xs">
            <Play className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" aria-hidden="true" />
            <span className="text-slate-500 dark:text-slate-400 shrink-0">Continue where you left off:</span>
            <span className="text-slate-900 dark:text-white font-medium truncate">{profile.lastActiveSession.label}</span>
            {profile.lastActiveSession.detail && (
              <span className="hidden sm:inline text-slate-500 dark:text-slate-400 truncate">
                — {profile.lastActiveSession.detail}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => setActiveModule(profile.lastActiveSession!.module)}
            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline shrink-0"
          >
            Resume Session
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Collapsible Career Diagnosis Summary */}
      {showDiagnosis && (
        <section
          aria-label="Career Diagnosis Summary"
          className="cos-card-elevated rounded-2xl p-6 space-y-4 border border-blue-500/30"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-blue-400">Personal Career Diagnosis</p>
              <h2 className="font-display text-base font-semibold text-white">
                {diagnosis.recommendedTargetRole} · Est. {diagnosis.estimatedTimeToInternshipReady}
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveModule('discover')}
                className="text-xs font-medium text-blue-400 hover:text-blue-300"
              >
                Open Discover →
              </button>
              <button
                type="button"
                onClick={() => setShowDiagnosis(false)}
                className="text-xs text-slate-400 hover:text-white"
              >
                Hide
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="cos-inset rounded-xl p-3.5 space-y-1.5">
              <span className="text-slate-400 block">Top 3 Skill Gaps</span>
              {diagnosis.top3SkillGaps.slice(0, 3).map((g) => (
                <p key={g.skill} className="text-slate-200">
                  <strong className="text-amber-300">{g.skill}</strong>: {g.whyItMatters}
                </p>
              ))}
            </div>
            <div className="cos-inset rounded-xl p-3.5 space-y-1.5">
              <span className="text-slate-400 block">Recommended First Project</span>
              <p className="text-blue-300 font-semibold">{diagnosis.recommendedFirstProject.title}</p>
              <p className="text-slate-300">{diagnosis.recommendedFirstProject.summary}</p>
              <p className="text-emerald-300">Proof: {diagnosis.recommendedFirstProject.proofCreated}</p>
            </div>
            <div className="cos-inset rounded-xl p-3.5 space-y-1.5">
              <span className="text-slate-400 block">Main Risks &amp; Why This Plan</span>
              <p className="text-slate-300">{diagnosis.mainRisksOrBlockers.join(' · ')}</p>
              <p className="text-slate-400 pt-1">{diagnosis.whyThisRecommendation}</p>
            </div>
          </div>
        </section>
      )}

      {/* Collapsible First 7 Days Plan */}
      {show7Days && first7Days.length > 0 && (
        <section
          aria-label="First 7 Days launch checklist"
          className="glass-surface rounded-2xl p-6 space-y-4 border border-blue-500/30"
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-semibold text-white">
                First 7 Days Launch Plan ({first7DoneCount}/{first7Days.length} completed)
              </h2>
              <p className="text-xs text-slate-400">
                Check off launch actions directly or complete linked tasks below to advance automatically.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShow7Days(false)}
              className="text-xs text-slate-400 hover:text-white"
            >
              Hide
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {first7Days.map((item) => (
              <div
                key={item.day}
                className={`rounded-xl border p-3.5 flex items-start gap-3 ${
                  item.completed
                    ? 'bg-emerald-950/20 border-emerald-500/30'
                    : 'bg-slate-950/60 border-slate-800'
                }`}
              >
                <button
                  type="button"
                  aria-label={`Toggle Day ${item.day}: ${item.title}`}
                  onClick={() => toggleFirst7DayItem(item.day)}
                  className="mt-0.5 shrink-0"
                >
                  {item.completed ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                  ) : (
                    <Circle className="w-5 h-5 text-slate-500 hover:text-blue-400" />
                  )}
                </button>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono text-blue-400 font-semibold">Day {item.day}</span>
                    <span className="text-slate-400 tabular-nums">{item.estimatedMinutes} min</span>
                  </div>
                  <p className={`text-xs font-medium ${item.completed ? 'line-through text-slate-400' : 'text-white'}`}>
                    {item.title}
                  </p>
                  {item.completed && item.completedAt && (
                    <p className="text-[11px] text-emerald-300/90">
                      Completed {formatTimestamp(item.completedAt)}
                    </p>
                  )}
                  <div className="flex items-center gap-3 pt-0.5">
                    <button
                      type="button"
                      onClick={() => setActiveModule(item.targetModule)}
                      className="text-[11px] text-blue-400 hover:text-blue-300 font-medium"
                    >
                      Open module →
                    </button>
                    {item.completed && (
                      <button
                        type="button"
                        onClick={() => toggleFirst7DayItem(item.day)}
                        className="inline-flex items-center gap-1 text-[11px] text-slate-300 hover:text-white"
                      >
                        <Undo2 className="w-3 h-3" aria-hidden="true" />
                        Undo
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 1. PRIORITY ONE: TODAY'S HIGHEST-IMPACT ACTION + TIME BUDGET SELECTOR */}
      <section aria-label="Today's highest-impact action" className="glass-elevated rounded-2xl p-6 space-y-5 border border-blue-500/35">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-medium text-blue-300">
            <Sparkles className="w-4 h-4" aria-hidden="true" />
            <span>Today&apos;s Highest-Impact Action</span>
            <span aria-hidden="true">·</span>
            <span className="text-slate-400 font-normal">
              {isDemoMode ? 'Sample daily execution task (Demo Data)' : 'AI-generated content — review before using'}
            </span>
          </div>
          {activeRoadmap && (
            <button
              type="button"
              onClick={handleRegenerateToday}
              disabled={regenerating || aiUnavailableForLiveUser}
              title={
                aiUnavailableForLiveUser
                  ? 'Add GEMINI_API_KEY in environment secrets to regenerate with AI'
                  : undefined
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 hover:border-slate-500 text-xs font-medium text-slate-200 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${regenerating ? 'animate-spin' : ''}`} aria-hidden="true" />
              {regenerating ? 'Refreshing...' : 'Regenerate Actions'}
            </button>
          )}
        </div>

        {/* Time-Budget Selector */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-950/60 border border-slate-800 px-3.5 py-2.5">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Study time budget">
            <span className="text-xs font-medium text-slate-300 mr-1">Time available today:</span>
            {TIME_BUDGET_OPTIONS.map((opt) => (
              <button
                key={opt.mode}
                type="button"
                aria-pressed={timeBudget === opt.mode}
                onClick={() => setTimeBudget(opt.mode)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium border transition-colors ${
                  timeBudget === opt.mode
                    ? 'bg-blue-600/25 border-blue-500 text-white'
                    : 'bg-slate-900/80 border-slate-800 text-slate-300 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400 font-mono tabular-nums">
            <span>Session total: ~{sessionEstimatedMinutes} min</span>
            {skillsInvolved.length > 0 && (
              <span className="font-sans text-slate-300">
                Skills: {skillsInvolved.slice(0, 3).join(', ')}
              </span>
            )}
          </div>
        </div>

        {regenDemoNotice && <DemoAiBanner />}

        {aiUnavailableForLiveUser && (
          <AiSetupNotice
            aiConfigured={apiHealth.aiConfigured}
            checking={apiHealth.checking}
            isDemoMode={isDemoMode}
            onRecheck={recheckApiHealth}
            onTryDemo={() => enterDemoMode()}
            compact
          />
        )}

        {regenError ? <ErrorRetryCard error={regenError} onRetry={handleRegenerateToday} /> : null}

        {!heroTask ? (
          <div className="rounded-xl bg-slate-950/60 border border-slate-800 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-sm text-slate-300">
              All daily actions are cleared or none exist yet. Generate a fresh roadmap action to stay on track.
            </p>
            <button
              type="button"
              onClick={() => setActiveModule('roadmap')}
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white whitespace-nowrap"
            >
              Open Roadmap
            </button>
          </div>
        ) : editingTaskId === heroTask.id ? (
          <form onSubmit={handleSaveEdit} className="rounded-xl bg-slate-950/70 border border-slate-800 p-4 space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div className="md:col-span-3">
                <label htmlFor="edit-task-title" className="block text-xs text-slate-400 mb-1">
                  Action Title
                </label>
                <input
                  id="edit-task-title"
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white"
                />
              </div>
              <div>
                <label htmlFor="edit-task-min" className="block text-xs text-slate-400 mb-1">
                  Est. Minutes
                </label>
                <input
                  id="edit-task-min"
                  type="number"
                  min={5}
                  max={240}
                  value={editMinutes}
                  onChange={(e) => setEditMinutes(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white"
                />
              </div>
            </div>
            <div>
              <label htmlFor="edit-task-crit" className="block text-xs text-slate-400 mb-1">
                Completion Criteria
              </label>
              <input
                id="edit-task-crit"
                type="text"
                value={editCriteria}
                onChange={(e) => setEditCriteria(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingTaskId(null)}
                className="px-3 py-1.5 rounded-lg border border-slate-700 text-xs text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg bg-blue-600 text-xs font-semibold text-white"
              >
                Save Changes
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
              <div className="space-y-2 max-w-3xl">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                  <span className="font-medium text-blue-300">{heroTask.moduleTag}</span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                    <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                    {heroTask.estimatedMinutes} min
                  </span>
                  {heroTask.first7DayNumber && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono text-cyan-300">
                        Syncs with Day {heroTask.first7DayNumber}
                      </span>
                    </>
                  )}
                  {heroTask.requiredSkill && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>Skill: {heroTask.requiredSkill}</span>
                    </>
                  )}
                  {heroTask.status === 'in_progress' && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-emerald-300 font-medium">In Progress</span>
                    </>
                  )}
                  {heroTask.completed && heroTask.completedAt && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-emerald-300 font-medium">
                        Completed {formatTimestamp(heroTask.completedAt)}
                      </span>
                    </>
                  )}
                </div>
                <h2
                  className={`font-display text-xl md:text-2xl font-bold ${
                    heroTask.completed ? 'line-through text-slate-400' : 'text-white'
                  }`}
                >
                  {heroTask.title}
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {!heroTask.completed && (
                  <button
                    type="button"
                    onClick={async () => {
                      if (activeRoadmap) await startDailyTask(activeRoadmap.id, heroTask.id);
                      if (heroTask.targetModule) setActiveModule(heroTask.targetModule);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white transition-colors"
                  >
                    <Play className="w-3.5 h-3.5" aria-hidden="true" />
                    Start Task
                  </button>
                )}
                <button
                  type="button"
                  disabled={!activeRoadmap || completingTaskId === heroTask.id}
                  onClick={handleCompleteHeroTask}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-medium transition-colors disabled:opacity-60 ${
                    heroTask.completed
                      ? 'border-slate-700 bg-slate-900/70 hover:border-slate-500 text-slate-200'
                      : 'border-emerald-500/40 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200'
                  }`}
                >
                  {heroTask.completed ? (
                    <>
                      <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Completed · Undo
                    </>
                  ) : (
                    <>
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      {completingTaskId === heroTask.id ? 'Updating...' : 'Mark Complete'}
                    </>
                  )}
                </button>
                <button
                  type="button"
                  aria-label="Edit today's task"
                  onClick={beginEdit}
                  className="p-2 rounded-lg border border-slate-700 hover:border-slate-500 text-slate-300 hover:text-white"
                >
                  <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                {activeRoadmap && (
                  <>
                    <button
                      type="button"
                      onClick={() => postponeDailyTask(activeRoadmap.id, heroTask.id)}
                      className="px-2.5 py-2 rounded-lg border border-slate-700 hover:border-slate-500 text-xs text-slate-300 hover:text-white"
                    >
                      Postpone
                    </button>
                    <button
                      type="button"
                      aria-label="Dismiss task"
                      onClick={() =>
                        setConfirmDismissTask({
                          roadmapId: activeRoadmap.id,
                          taskId: heroTask.id,
                          title: heroTask.title,
                        })
                      }
                      className="p-2 rounded-lg border border-slate-700 hover:border-rose-500/50 text-slate-400 hover:text-rose-300"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-3 border-t border-slate-800/80 text-xs">
              <div>
                <span className="text-slate-400 block mb-0.5">Why this matters</span>
                <p className="text-slate-200 leading-relaxed">
                  {heroTask.reason ||
                    `Directly bridges a high-priority requirement for ${profile.careerGoal}.`}
                </p>
              </div>
              <div>
                <span className="text-slate-400 block mb-0.5">Proof / Expected Result</span>
                <p className="text-emerald-300 leading-relaxed">
                  {heroTask.expectedOutcome || 'Verifiable progress logged on your CareerOS profile.'}
                </p>
              </div>
              <div>
                <span className="text-slate-400 block mb-0.5">Completion Checklist &amp; Reward</span>
                <p className="text-slate-200 leading-relaxed">
                  {heroTask.completionCriteria || 'Task requirements verified and marked complete.'}
                </p>
                <p className="text-[11px] text-blue-300 mt-1">
                  Reward: +Readiness checkpoint &amp; active study streak
                </p>
              </div>
            </div>

            {secondaryTasks.length > 0 && (
              <div className="pt-3 border-t border-slate-800/80 space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-slate-400">
                    Supporting actions queued for your {budgetConfig.label} session:
                  </span>
                  {secondaryTasks[0] && (
                    <span className="text-[11px] text-slate-400">
                      Next up after this: <strong className="text-slate-200">{secondaryTasks[0].title}</strong>
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  {secondaryTasks.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => activeRoadmap && toggleDailyTask(activeRoadmap.id, t.id)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border transition-colors ${
                        t.completed
                          ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300 line-through'
                          : 'border-slate-800 bg-slate-900/60 text-slate-300 hover:text-white'
                      }`}
                    >
                      {t.completed ? (
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <Circle className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      <span className="truncate max-w-[220px]">{t.title}</span>
                      <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                        {t.estimatedMinutes}m
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* 2. READINESS SCORE + EXPLANATIONS + PROGRESS TREND */}
      <section aria-label="Readiness score and trend" className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 glass-surface rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-semibold text-white">Career Readiness Score</h2>
              <p className="text-xs text-slate-400">Formula-driven from verified progress across 4 pillars</p>
            </div>
            <TrendingUp className="w-5 h-5 text-blue-400 shrink-0" aria-hidden="true" />
          </div>

          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <div className="flex items-baseline gap-2">
              <span
                data-testid="readiness-score-value"
                className="font-mono text-4xl font-bold text-white tabular-nums"
              >
                {profile.readinessScore}
              </span>
              <span className="font-mono text-sm text-slate-400 tabular-nums">/ 100</span>
            </div>

            <div className="flex items-center gap-2 text-xs font-mono tabular-nums">
              <span className="text-slate-400">Prev: {previousScore}</span>
              <span
                className={`px-2 py-0.5 rounded font-semibold ${
                  scoreDelta > 0
                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                    : scoreDelta < 0
                      ? 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                      : 'bg-slate-800 text-slate-300 border border-slate-700'
                }`}
              >
                {scoreDelta > 0 ? `+${scoreDelta}` : scoreDelta} pts
              </span>
            </div>
          </div>

          <div className="rounded-lg bg-slate-950/60 border border-slate-800/80 px-3 py-2 text-xs space-y-0.5">
            <p className="text-slate-200">
              <span className="text-slate-400">Last updated because:</span>{' '}
              {lastUpdate?.reason || 'Baseline CareerOS score calculated from your active workspace.'}
            </p>
            {lastUpdate?.updatedAt && (
              <p className="text-[11px] text-slate-400">Updated {formatTimestamp(lastUpdate.updatedAt)}</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-2 border-t border-slate-800/80">
            <div className="space-y-0.5">
              <span className="text-slate-400 block">Skills Coverage</span>
              <span className="font-mono tabular-nums text-white font-semibold">
                {breakdown.skillsPoints} / 30 pts
              </span>
              <p className="text-[11px] text-slate-400 leading-snug">
                {READINESS_CATEGORY_EXPLANATIONS.skills}
              </p>
            </div>
            <div className="space-y-0.5">
              <span className="text-slate-400 block">Roadmap Milestones</span>
              <span className="font-mono tabular-nums text-white font-semibold">
                {breakdown.roadmapPoints} / 25 pts
              </span>
              <p className="text-[11px] text-slate-400 leading-snug">
                {READINESS_CATEGORY_EXPLANATIONS.roadmap}
              </p>
            </div>
            <div className="space-y-0.5">
              <span className="text-slate-400 block">Shipped Proof</span>
              <span className="font-mono tabular-nums text-white font-semibold">
                {breakdown.projectsPoints} / 25 pts
              </span>
              <p className="text-[11px] text-slate-400 leading-snug">
                {READINESS_CATEGORY_EXPLANATIONS.projects}
              </p>
            </div>
            <div className="space-y-0.5">
              <span className="text-slate-400 block">Professional Identity</span>
              <span className="font-mono tabular-nums text-white font-semibold">
                {breakdown.identityPoints} / 20 pts
              </span>
              <p className="text-[11px] text-slate-400 leading-snug">
                {READINESS_CATEGORY_EXPLANATIONS.identity}
              </p>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
              Internal execution indicator — tracks preparation progress, not an employment guarantee.
            </p>
            <button
              type="button"
              onClick={() => setShowAllDimensions((v) => !v)}
              aria-expanded={showAllDimensions}
              className="text-xs font-medium text-blue-400 hover:text-blue-300"
            >
              {showAllDimensions ? 'Hide 7 Dimensions' : 'View 7 Dimensions'}
            </button>
          </div>
        </div>

        <div className="lg:col-span-7 glass-surface rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-semibold text-white">Readiness Progress Trend</h2>
              <p className="text-xs text-slate-400">
                Historical readiness snapshots anchored to your current score ({profile.readinessScore}/100)
              </p>
            </div>
            <span className="text-xs text-slate-400 tabular-nums">
              {readinessTrend.length} checkpoints
            </span>
          </div>
          <Suspense fallback={<div className="h-36 rounded-lg bg-slate-900/60 animate-pulse" />}>
            <ReadinessTrendChart data={readinessTrend} />
          </Suspense>

          {/* 8 Career Milestone Badges */}
          <div className="pt-3 border-t border-slate-800/80 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-white inline-flex items-center gap-1.5">
                <Award className="w-4 h-4 text-blue-400" aria-hidden="true" />
                Career Milestones ({achievedMilestonesCount}/{careerMilestones.length})
              </span>
              <span className="text-slate-400">Click any checkpoint to advance</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {careerMilestones.map((ms) => (
                <button
                  key={ms.id}
                  type="button"
                  title={ms.criteria}
                  onClick={() => setActiveModule(ms.targetModule)}
                  className={`text-left rounded-lg border px-2.5 py-2 transition-colors ${
                    ms.achieved
                      ? 'bg-emerald-950/25 border-emerald-500/35 text-emerald-200'
                      : 'bg-slate-950/60 border-slate-800 text-slate-300 hover:border-blue-500/40'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-[11px] font-medium">
                    {ms.achieved ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
                    ) : (
                      <Circle className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
                    )}
                    <span className="truncate">{ms.label}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Expandable 7-Dimension Readiness Breakdown */}
      {showAllDimensions && (
        <section
          aria-label="Seven readiness dimensions"
          className="cos-card rounded-2xl p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-semibold text-white">
                7-Dimension Readiness Breakdown
              </h2>
              <p className="text-xs text-slate-400">
                What caused each score, what improves it next, and data confidence level.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAllDimensions(false)}
              className="text-xs text-slate-400 hover:text-white"
            >
              Close
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {readinessDimensions.map((dim) => (
              <div key={dim.key} className="cos-inset rounded-xl p-4 space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-white">{dim.label}</span>
                  <span className="font-mono font-bold text-blue-300 tabular-nums">
                    {dim.score} / {dim.target}
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-900 overflow-hidden">
                  <div
                    className="h-full bg-blue-500 transition-all duration-300"
                    style={{ width: `${Math.min(100, dim.score)}%` }}
                  />
                </div>
                <p className="text-slate-300">
                  <span className="text-slate-400">Cause:</span> {dim.whatCausedIt}
                </p>
                <p className="text-emerald-300">
                  <span className="text-slate-400">Improves it:</span> {dim.whatImprovesIt}
                </p>
                <div className="flex items-center justify-between pt-1 border-t border-slate-800/80">
                  <span className="text-[11px] text-slate-400">Confidence: {dim.confidenceLevel}</span>
                  <button
                    type="button"
                    onClick={() => setActiveModule(dim.targetModule)}
                    className="font-medium text-blue-400 hover:text-blue-300"
                  >
                    {dim.nextActionLabel} →
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* AI CAREER READINESS RANK + WEEKLY CHALLENGES */}
      <section aria-label="Career readiness rank and weekly challenges" className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Career Readiness Rank Card */}
        <div className="lg:col-span-7 glass-surface rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-xs font-medium text-blue-600 dark:text-blue-400">
                <Trophy className="w-4 h-4" aria-hidden="true" />
                <span>AI Career Readiness Rank</span>
              </div>
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white mt-0.5">
                {rankMeta.rankLevel}
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">{rankMeta.rankSummary}</p>
            </div>
            <div className="text-right shrink-0">
              <span className="font-mono text-2xl font-bold text-blue-600 dark:text-blue-300 tabular-nums">
                {rankMeta.overallScore}
              </span>
              <span className="font-mono text-xs text-slate-500 dark:text-slate-400"> / 100</span>
              <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                Target: {rankMeta.targetScore}/100
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            {(
              [
                { label: 'Technical Skills', score: rankMeta.subScores.technicalSkills },
                { label: 'Problem-Solving', score: rankMeta.subScores.problemSolving },
                { label: 'Project Experience', score: rankMeta.subScores.projectExperience },
                { label: 'Communication', score: rankMeta.subScores.communication },
                { label: 'Resume Compatibility', score: rankMeta.subScores.resume },
                { label: 'Interview Prep', score: rankMeta.subScores.interviewPrep },
              ] as const
            ).map((sub) => (
              <div key={sub.label} className="cos-inset rounded-lg p-3 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-slate-800 dark:text-slate-200">{sub.label}</span>
                  <span className="font-mono font-semibold text-blue-600 dark:text-blue-300 tabular-nums">
                    {sub.score}/100
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-900 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      sub.score >= 70
                        ? 'bg-emerald-500'
                        : sub.score >= 45
                          ? 'bg-blue-500'
                          : 'bg-amber-500'
                    }`}
                    style={{ width: `${Math.min(100, Math.max(4, sub.score))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-1">
            <div className="cos-inset rounded-lg p-3 space-y-1">
              <span className="font-semibold text-emerald-600 dark:text-emerald-300 block">
                Top Strengths
              </span>
              {rankMeta.strengths.map((s) => (
                <p key={s} className="text-slate-700 dark:text-slate-200">
                  · {s}
                </p>
              ))}
            </div>
            <div className="cos-inset rounded-lg p-3 space-y-1">
              <span className="font-semibold text-amber-600 dark:text-amber-300 block">
                Priority Gaps &amp; Next Gains
              </span>
              {rankMeta.weaknesses.map((w) => (
                <p key={w} className="text-slate-700 dark:text-slate-200">
                  · {w}
                </p>
              ))}
              {rankMeta.improvements[0] && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400 pt-0.5">
                  Next: {rankMeta.improvements[0]}
                </p>
              )}
            </div>
          </div>

          <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-start gap-1.5 pt-1 border-t border-slate-200 dark:border-slate-800/80">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{rankMeta.disclaimer}</span>
          </p>
        </div>

        {/* Weekly Challenges Card */}
        <div className="lg:col-span-5 glass-surface rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2 text-xs font-medium text-violet-600 dark:text-violet-400">
                <Zap className="w-4 h-4" aria-hidden="true" />
                <span>Weekly Challenges</span>
              </div>
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white mt-0.5">
                Verified Sprint Goals
              </h2>
            </div>
            <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {weeklyChallenges.filter((c) => c.completed).length}/{weeklyChallenges.length} done
            </span>
          </div>

          <div className="space-y-3">
            {weeklyChallenges.map((ch) => {
              const pct = Math.min(100, Math.round((ch.current / Math.max(1, ch.target)) * 100));
              return (
                <div key={ch.id} className="cos-inset rounded-xl p-3.5 space-y-2 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 dark:text-white">{ch.title}</p>
                      <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                        {ch.description}
                      </p>
                    </div>
                    <span
                      className={`font-mono text-[11px] px-2 py-0.5 rounded shrink-0 tabular-nums ${
                        ch.completed
                          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border border-emerald-500/30'
                          : 'bg-violet-500/15 text-violet-600 dark:text-violet-300 border border-violet-500/30'
                      }`}
                    >
                      +{ch.xpReward} XP
                    </span>
                  </div>

                  <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-900 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 ${
                        ch.completed ? 'bg-emerald-500' : 'bg-violet-500'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                      {ch.current}/{ch.target} {ch.unit}
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveModule(ch.targetModule)}
                      className="font-medium text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      {ch.completed ? 'Review →' : 'Advance →'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. NEXT ROADMAP MILESTONE + 4. TOP SKILL GAP + 5. PROOF OF WORK */}
      <section aria-label="Core career pillars" className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 3. Next Roadmap Milestone */}
        <div className="glass-surface rounded-xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Next Roadmap Milestone</span>
              <Map className="w-4 h-4 text-violet-400" aria-hidden="true" />
            </div>
            {nextMilestone ? (
              <>
                <p className="font-mono text-xs text-violet-300">{nextMilestone.weekRange}</p>
                <h3 className="font-display text-base font-semibold text-white">{nextMilestone.title}</h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {nextMilestone.definitionOfDone || nextMilestone.deliverable}
                </p>
              </>
            ) : (
              <p className="text-xs text-slate-400">No roadmap milestones generated yet.</p>
            )}
          </div>
          <button
            type="button"
            onClick={() => setActiveModule('roadmap')}
            className="text-xs font-medium text-blue-400 hover:text-blue-300 inline-flex items-center gap-1"
          >
            Open {activeRoadmap?.timeframe || '6-Month'} Roadmap ({activeRoadmap?.progressPercent ?? 0}%)
            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        {/* 4. Top Skill Gap */}
        <div className="glass-surface rounded-xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Top Priority Skill Gap</span>
              <Target className="w-4 h-4 text-amber-400" aria-hidden="true" />
            </div>
            {topSkillGap ? (
              <>
                <p className="font-mono text-xs text-amber-300 tabular-nums">
                  {topSkillGap.status} · {topSkillGap.proficiency}% proficiency
                </p>
                <h3 className="font-display text-base font-semibold text-white">{topSkillGap.name}</h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {topSkillGap.whyMatters ||
                    `Closing this gap strengthens your readiness for ${profile.careerGoal} interviews.`}
                </p>
              </>
            ) : (
              <p className="text-xs text-slate-400">Run Career Gap Detector to benchmark missing skills.</p>
            )}
          </div>
          <button
            type="button"
            onClick={() => setActiveModule('learn')}
            className="text-xs font-medium text-blue-400 hover:text-blue-300 inline-flex items-center gap-1"
          >
            Close Gap &amp; Take Diagnostic Quiz
            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        {/* 5. Proof-of-Work Progress */}
        <div className="glass-surface rounded-xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Proof-of-Work Progress</span>
              <FolderGit2 className="w-4 h-4 text-cyan-400" aria-hidden="true" />
            </div>
            {activeProject ? (
              <>
                <p className="font-mono text-xs text-cyan-300 tabular-nums">
                  {activeProject.status} · {checklistDone}/{checklistTotal || activeProject.roadmapSteps.length} checks done
                </p>
                <h3 className="font-display text-base font-semibold text-white">{activeProject.title}</h3>
                <p className="text-xs text-slate-300 line-clamp-2">{activeProject.description}</p>
              </>
            ) : (
              <p className="text-xs text-slate-400">
                No portfolio project started yet. Generate a blueprint to build verifiable proof.
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => setActiveModule('build')}
            className="text-xs font-medium text-blue-400 hover:text-blue-300 inline-flex items-center gap-1"
          >
            Open Build &amp; Showcase ({projects.filter((p) => p.status === 'Showcased').length} showcased)
            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* Weekly Review, Streak Motivation & Non-Shaming Missed-Task Recovery */}
      <section aria-label="Weekly progress and gentle recovery" className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 cos-card rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-semibold text-white">What changed this week?</h2>
              <p className="text-xs text-slate-400">
                Steady momentum beats burnout — every verified action compounds readiness.
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs font-mono tabular-nums">
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-blue-500/15 border border-blue-500/30 text-blue-200">
                <Flame className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
                {streak.currentDays}d streak
              </span>
              <span className="text-slate-400">Best: {streak.bestDays}d</span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="cos-inset rounded-lg p-3">
              <span className="text-slate-400 block">Actions Logged</span>
              <span className="font-mono text-lg font-bold text-white tabular-nums">
                {taskHistory.filter((t) => t.action === 'completed').length}
              </span>
            </div>
            <div className="cos-inset rounded-lg p-3">
              <span className="text-slate-400 block">Milestones Hit</span>
              <span className="font-mono text-lg font-bold text-white tabular-nums">
                {achievedMilestonesCount} / {careerMilestones.length}
              </span>
            </div>
            <div className="cos-inset rounded-lg p-3">
              <span className="text-slate-400 block">Skills Verified</span>
              <span className="font-mono text-lg font-bold text-white tabular-nums">
                {skills.filter((s) => s.status === 'Acquired').length}
              </span>
            </div>
            <div className="cos-inset rounded-lg p-3">
              <span className="text-slate-400 block">Readiness Shift</span>
              <span className="font-mono text-lg font-bold text-emerald-300 tabular-nums">
                {scoreDelta >= 0 ? `+${scoreDelta}` : scoreDelta} pts
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <p className="text-xs text-slate-300">
              {weeklyReflections[0]
                ? `Last check-in (${weeklyReflections[0].weekLabel}): Confidence ${weeklyReflections[0].confidenceRating}/5 — Next focus: ${weeklyReflections[0].nextWeekFocus}`
                : 'Log a 60-second weekly reflection to recalibrate your upcoming plan.'}
            </p>
            <button
              type="button"
              onClick={() => setShowReflectionForm((v) => !v)}
              className="px-3 py-1.5 rounded-lg border border-slate-700 hover:border-blue-500/50 text-xs font-medium text-slate-200"
            >
              {showReflectionForm ? 'Close Check-in' : 'Weekly Reflection'}
            </button>
          </div>

          {showReflectionForm && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await saveWeeklyReflection({
                  weekLabel: `Week of ${new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`,
                  confidenceRating: Math.min(5, Math.max(1, reflectionConfidence)) as 1 | 2 | 3 | 4 | 5,
                  whatChangedSummary: reflectionWorkedWell.trim() || 'Maintained steady focus blocks.',
                  reflectionNote: reflectionBlocker.trim() || 'None logged.',
                  nextWeekFocus: reflectionNextFocus.trim() || `Advance ${profile.careerGoal} flagship proof.`,
                });
                setReflectionWorkedWell('');
                setReflectionBlocker('');
                setReflectionNextFocus('');
                setShowReflectionForm(false);
              }}
              className="cos-inset rounded-xl p-4 space-y-3 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium text-white">Confidence Check-in (1–5)</span>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setReflectionConfidence(n)}
                      className={`w-7 h-7 rounded font-mono tabular-nums ${
                        reflectionConfidence === n
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-900 border border-slate-800 text-slate-400'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  type="text"
                  value={reflectionWorkedWell}
                  onChange={(e) => setReflectionWorkedWell(e.target.value)}
                  placeholder="What worked well?"
                  className="cos-input px-3 py-2 rounded-lg text-xs"
                />
                <input
                  type="text"
                  value={reflectionBlocker}
                  onChange={(e) => setReflectionBlocker(e.target.value)}
                  placeholder="Any blocker this week?"
                  className="cos-input px-3 py-2 rounded-lg text-xs"
                />
                <input
                  type="text"
                  value={reflectionNextFocus}
                  onChange={(e) => setReflectionNextFocus(e.target.value)}
                  placeholder="Top focus next week"
                  className="cos-input px-3 py-2 rounded-lg text-xs"
                />
              </div>
              <div className="flex justify-end">
                <button type="submit" className="cos-btn-primary px-4 py-1.5 rounded-lg text-xs font-semibold">
                  Save Weekly Reflection
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Missed-Task Gentle Recovery */}
        <div className="lg:col-span-5 cos-card rounded-xl p-6 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-semibold text-white">Missed-Task Recovery</h2>
              {postponedTasks.length > 0 && (
                <span className="font-mono text-[11px] text-amber-300 tabular-nums">
                  {postponedTasks.length} postponed
                </span>
              )}
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Busy week with exams or deadlines? Restart cleanly without losing progress or guilt.
            </p>
          </div>
          <div className="space-y-2">
            <button
              type="button"
              onClick={async () => {
                await triggerMissedTaskRecovery('10min');
                setTimeBudget('15m');
              }}
              className="w-full text-left px-3.5 py-2.5 rounded-lg bg-blue-600/15 border border-blue-500/35 hover:bg-blue-600/25 text-xs font-medium text-blue-200 transition-colors"
            >
              Start with 10 minutes — load a low-friction starter step
            </button>
            <button
              type="button"
              onClick={() => triggerMissedTaskRecovery('reset_schedule')}
              className="w-full text-left px-3.5 py-2.5 rounded-lg bg-slate-900/80 border border-slate-800 hover:border-slate-600 text-xs font-medium text-slate-200 transition-colors"
            >
              Refresh postponed queue — bring paused tasks back cleanly
            </button>
            <button
              type="button"
              onClick={() =>
                triggerMissedTaskRecovery(
                  'reduce_hours',
                  Math.max(4, (profile.weeklyLearningHours ?? 10) - 3)
                )
              }
              className="w-full text-left px-3.5 py-2.5 rounded-lg bg-slate-900/80 border border-slate-800 hover:border-slate-600 text-xs font-medium text-slate-200 transition-colors"
            >
              Reduce weekly pace to {Math.max(4, (profile.weeklyLearningHours ?? 10) - 3)} hrs/week
            </button>
          </div>
        </div>
      </section>

      {/* Task Execution History */}
      <section aria-label="Task execution history" className="glass-surface rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-blue-400" aria-hidden="true" />
            <h2 className="font-display text-base font-semibold text-white">Task History</h2>
          </div>
          <span className="text-xs text-slate-400 tabular-nums">{taskHistory.length} logged actions</span>
        </div>

        {taskHistory.length === 0 ? (
          <p className="text-xs text-slate-400">
            No task actions logged yet. Complete, postpone, or undo daily actions above to track verified execution proof.
          </p>
        ) : (
          <div className="divide-y divide-slate-800/80">
            {taskHistory.slice(0, 6).map((entry) => (
              <div
                key={entry.id}
                className="py-2.5 first:pt-0 last:pb-0 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0 flex items-center gap-2.5">
                  <span
                    className={`px-2 py-0.5 rounded font-medium capitalize shrink-0 ${
                      entry.action === 'completed'
                        ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                        : entry.action === 'undone'
                          ? 'bg-slate-800 text-slate-300 border border-slate-700'
                          : entry.action === 'postponed'
                            ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                            : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                    }`}
                  >
                    {entry.action}
                  </span>
                  <div className="min-w-0">
                    <p className="text-slate-100 font-medium truncate">{entry.title}</p>
                    {entry.note && (
                      <p className="text-[11px] text-slate-400 truncate">{entry.note}</p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-3 text-slate-400 shrink-0 tabular-nums">
                  {typeof entry.readinessDelta === 'number' && entry.readinessDelta !== 0 && (
                    <span
                      className={
                        entry.readinessDelta > 0 ? 'text-emerald-300 font-mono' : 'text-rose-300 font-mono'
                      }
                    >
                      {entry.readinessDelta > 0 ? `+${entry.readinessDelta}` : entry.readinessDelta} pts
                    </span>
                  )}
                  <span>{formatTimestamp(entry.timestamp)}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 6. CAREER DNA + SKILL CHART */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 glass-surface rounded-xl p-6 space-y-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-white">Career DNA Network</h2>
            <p className="text-xs text-slate-400">
              Select any node (or switch to Table View) to inspect how your goal connects across modules.
            </p>
          </div>
          <CareerDnaGraph
            profile={profile}
            skills={skills}
            courses={courses}
            projects={projects}
            opportunities={opportunities}
            achievements={achievements}
            onNavigate={setActiveModule}
            compact
          />
        </div>

        <div className="lg:col-span-5 glass-surface rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-semibold text-white">Skill Readiness Profile</h2>
              <p className="text-xs text-slate-400">Proficiency across tracked technical skills</p>
            </div>
            <button
              type="button"
              onClick={() => setActiveModule('learn')}
              className="text-xs font-medium text-blue-400 hover:text-blue-300"
            >
              Manage Skills
            </button>
          </div>

          <Suspense fallback={<div className="h-52 rounded-lg bg-slate-900/60 animate-pulse" />}>
            <SkillProficiencyChart data={skillChartData} />
          </Suspense>
        </div>
      </div>

      {/* 7. Applications & Opportunities Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-surface rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-semibold text-white">Opportunities &amp; Events</h2>
              <p className="text-xs text-slate-400">Sample listings clearly tagged as Demo Data</p>
            </div>
            <button
              type="button"
              onClick={() => setActiveModule('opportunities')}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-400 hover:text-blue-300"
            >
              Filter &amp; View All
              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="divide-y divide-slate-800/80">
            {opportunities.slice(0, 3).map((opp) => (
              <div key={opp.id} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-white truncate">{opp.title}</p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {opp.type} · Deadline {opp.deadline}
                    {opp.isDemo ? ' · Demo Data' : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveModule('opportunities')}
                  className="px-3 py-1.5 rounded-lg border border-slate-700 hover:border-blue-500/50 text-xs font-medium text-slate-200 whitespace-nowrap"
                >
                  Inspect
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="glass-surface rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-semibold text-white">Applications Pipeline</h2>
              <p className="text-xs text-slate-400">Track roles, tailor resumes, and log mock interviews</p>
            </div>
            <button
              type="button"
              onClick={() => setActiveModule('jobs')}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-400 hover:text-blue-300"
            >
              Open Pipeline
              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="divide-y divide-slate-800/80">
            {applications.slice(0, 3).map((job) => (
              <div key={job.id} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-white truncate">{job.role}</p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {job.company} · {job.status}
                    {job.isDemo ? ' · Demo Data' : ''}
                  </p>
                </div>
                <span className="font-mono text-xs font-semibold text-blue-400 tabular-nums shrink-0">
                  {job.matchScore}% match
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(confirmDismissTask)}
        title="Dismiss Today's Action?"
        description={`"${confirmDismissTask?.title ?? ''}" will be removed from today's queue and logged in Task History. You can regenerate fresh actions anytime.`}
        confirmLabel="Dismiss Task"
        onConfirm={async () => {
          if (confirmDismissTask) {
            await dismissDailyTask(confirmDismissTask.roadmapId, confirmDismissTask.taskId);
            setConfirmDismissTask(null);
          }
        }}
        onCancel={() => setConfirmDismissTask(null)}
      />
    </div>
  );
}
