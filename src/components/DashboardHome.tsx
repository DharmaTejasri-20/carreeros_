import React, { Suspense, lazy, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  CheckCircle2,
  Circle,
  Clock,
  Edit3,
  FolderGit2,
  Map,
  Play,
  RefreshCw,
  Sparkles,
  Target,
  TrendingUp,
  X,
} from 'lucide-react';
import { useCareer } from '../context/CareerContext';
import { computeReadinessScoreBreakdown } from '../lib/demoSeed';
import { generateAiRoadmap } from '../lib/api';
import { CareerDnaGraph } from './CareerDnaGraph';
import { ErrorRetryCard } from './StateNotice';

const ReadinessTrendChart = lazy(() =>
  import('./DashboardCharts').then((m) => ({ default: m.ReadinessTrendChart }))
);
const SkillProficiencyChart = lazy(() =>
  import('./DashboardCharts').then((m) => ({ default: m.SkillProficiencyChart }))
);

export function DashboardHome() {
  const {
    profile,
    roadmaps,
    skills,
    courses,
    projects,
    opportunities,
    applications,
    achievements,
    setActiveModule,
    toggleDailyTask,
    startDailyTask,
    completeDailyTask,
    editDailyTask,
    postponeDailyTask,
    dismissDailyTask,
    saveRoadmap,
    toggleFirst7DayItem,
  } = useCareer();

  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editMinutes, setEditMinutes] = useState(25);
  const [editCriteria, setEditCriteria] = useState('');
  const [regenerating, setRegenerating] = useState(false);
  const [regenError, setRegenError] = useState<unknown>(null);
  const [show7Days, setShow7Days] = useState(false);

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
  const heroTask =
    visibleTasks.find((t) => !t.completed && t.status !== 'postponed') ||
    visibleTasks.find((t) => !t.completed) ||
    visibleTasks[0];
  const secondaryTasks = visibleTasks.filter((t) => t.id !== heroTask?.id).slice(0, 3);

  const breakdown = computeReadinessScoreBreakdown({ profile, skills, roadmaps, projects });
  const readinessTrend =
    profile.readinessHistory && profile.readinessHistory.length >= 2
      ? profile.readinessHistory
      : [
          { date: 'Start', score: Math.max(20, profile.readinessScore - 10) },
          { date: 'Now', score: profile.readinessScore },
        ];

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

  const handleRegenerateToday = async () => {
    if (!activeRoadmap) return;
    setRegenerating(true);
    setRegenError(null);
    try {
      const doneMilestones = activeRoadmap.milestones
        .filter((m) => m.completed)
        .map((m) => m.title);
      const res = await generateAiRoadmap(profile, activeRoadmap.timeframe, doneMilestones);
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
          <p className="text-xs sm:text-sm text-blue-400 font-medium">
            Target Role: {profile.careerGoal} · {profile.goalType || 'Internship'} ·{' '}
            {profile.weeklyLearningHours ?? 10} hrs/week
          </p>
          <h1 className="font-display text-2xl md:text-3xl font-bold text-white tracking-tight">
            {profile.name}&apos;s Career Execution Hub
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            {profile.college} · {profile.degree} {profile.branch} ({profile.academicYear})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {first7Days.length > 0 && (
            <button
              type="button"
              onClick={() => setShow7Days((v) => !v)}
              className="px-3.5 py-2 rounded-lg border border-slate-700 hover:border-blue-500/50 text-xs font-medium text-slate-200 transition-colors"
            >
              First 7 Days ({first7DoneCount}/{first7Days.length})
            </button>
          )}
          <button
            type="button"
            onClick={() => setActiveModule('profile')}
            className="px-3.5 py-2 rounded-lg border border-slate-700 hover:border-slate-500 text-xs font-medium text-slate-200 transition-colors"
          >
            Edit Career Goal
          </button>
        </div>
      </div>

      {/* Collapsible First 7 Days Plan */}
      {show7Days && first7Days.length > 0 && (
        <section
          aria-label="First 7 Days launch checklist"
          className="glass-surface rounded-2xl p-6 space-y-4 border border-blue-500/30"
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-semibold text-white">
                First 7 Days Launch Plan
              </h2>
              <p className="text-xs text-slate-400">
                Check off each launch action or jump straight to its module.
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
                className="rounded-xl bg-slate-950/60 border border-slate-800 p-3.5 flex items-start gap-3"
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
                  <p className={`text-xs font-medium ${item.completed ? 'line-through text-slate-500' : 'text-white'}`}>
                    {item.title}
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveModule(item.targetModule)}
                    className="text-[11px] text-blue-400 hover:text-blue-300 font-medium"
                  >
                    Open module →
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 1. PRIORITY ONE: TODAY'S HIGHEST-IMPACT ACTION */}
      <section aria-label="Today's highest-impact action" className="glass-elevated rounded-2xl p-6 space-y-5 border border-blue-500/35">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-medium text-blue-300">
            <Sparkles className="w-4 h-4" aria-hidden="true" />
            <span>Today&apos;s Highest-Impact Action</span>
            <span aria-hidden="true">·</span>
            <span className="text-slate-400 font-normal">AI-generated content — review before using</span>
          </div>
          {activeRoadmap && (
            <button
              type="button"
              onClick={handleRegenerateToday}
              disabled={regenerating}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 hover:border-slate-500 text-xs font-medium text-slate-200 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${regenerating ? 'animate-spin' : ''}`} aria-hidden="true" />
              {regenerating ? 'Refreshing...' : 'Regenerate Actions'}
            </button>
          )}
        </div>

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
                </div>
                <h2
                  className={`font-display text-xl md:text-2xl font-bold ${
                    heroTask.completed ? 'line-through text-slate-500' : 'text-white'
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
                  onClick={() =>
                    activeRoadmap &&
                    (heroTask.completed
                      ? toggleDailyTask(activeRoadmap.id, heroTask.id)
                      : completeDailyTask(activeRoadmap.id, heroTask.id))
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-emerald-500/40 bg-emerald-500/15 hover:bg-emerald-500/25 text-xs font-medium text-emerald-200 transition-colors"
                >
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  {heroTask.completed ? 'Completed' : 'Mark Complete'}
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
                      onClick={() => dismissDailyTask(activeRoadmap.id, heroTask.id)}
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
                <span className="text-slate-400 block mb-0.5">Done when</span>
                <p className="text-slate-200 leading-relaxed">
                  {heroTask.completionCriteria || 'Task requirements verified and marked complete.'}
                </p>
              </div>
            </div>

            {secondaryTasks.length > 0 && (
              <div className="pt-3 border-t border-slate-800/80 flex flex-wrap items-center gap-3 text-xs">
                <span className="text-slate-400">Also queued today:</span>
                {secondaryTasks.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => activeRoadmap && toggleDailyTask(activeRoadmap.id, t.id)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border transition-colors ${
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
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* 2. READINESS SCORE + BREAKDOWN + PROGRESS TREND */}
      <section aria-label="Readiness score and trend" className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 glass-surface rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-semibold text-white">Career Readiness Score</h2>
              <p className="text-xs text-slate-400">Calculated transparently from your live progress</p>
            </div>
            <TrendingUp className="w-5 h-5 text-blue-400" aria-hidden="true" />
          </div>

          <div className="flex items-baseline gap-2">
            <span className="font-mono text-4xl font-bold text-white tabular-nums">
              {profile.readinessScore}
            </span>
            <span className="font-mono text-sm text-slate-400 tabular-nums">/ 100</span>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs pt-2 border-t border-slate-800/80">
            <div>
              <span className="text-slate-400 block">Skills Coverage</span>
              <span className="font-mono tabular-nums text-white font-semibold">
                {breakdown.skillsPoints} / 30 pts
              </span>
            </div>
            <div>
              <span className="text-slate-400 block">Roadmap Milestones</span>
              <span className="font-mono tabular-nums text-white font-semibold">
                {breakdown.roadmapPoints} / 25 pts
              </span>
            </div>
            <div>
              <span className="text-slate-400 block">Shipped Proof</span>
              <span className="font-mono tabular-nums text-white font-semibold">
                {breakdown.projectsPoints} / 25 pts
              </span>
            </div>
            <div>
              <span className="text-slate-400 block">Professional Identity</span>
              <span className="font-mono tabular-nums text-white font-semibold">
                {breakdown.identityPoints} / 20 pts
              </span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 glass-surface rounded-xl p-6 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-white">Readiness Progress Trend</h2>
            <span className="text-xs text-slate-400">Snapshots over time</span>
          </div>
          <Suspense fallback={<div className="h-36 rounded-lg bg-slate-900/60 animate-pulse" />}>
            <ReadinessTrendChart data={readinessTrend} />
          </Suspense>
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

      {/* 6. APPLICATIONS & OPPORTUNITIES + CAREER DNA + SKILL CHART */}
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

      {/* 6. Applications & Opportunities Summary */}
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
    </div>
  );
}
