import React, { useState } from 'react';
import { CheckCircle2, Circle, Loader2, Plus, RefreshCw, Sparkles } from 'lucide-react';
import { useCareer } from '../context/CareerContext';
import { generateAiRoadmap } from '../lib/api';
import { AiGroundingCard } from '../components/AiGroundingCard';
import { AiSetupNotice, ErrorRetryCard, ModuleSkeleton } from '../components/StateNotice';
import type { AiGroundingMeta, ExperienceLevel, RoadmapTimeframe } from '../types/career';

const TIMEFRAMES: RoadmapTimeframe[] = ['3-Month', '6-Month', '12-Month'];
const ROADMAP_LEVELS: ExperienceLevel[] = ['Beginner', 'Intermediate', 'Advanced'];

export function RoadmapModule() {
  const {
    profile,
    isDemoMode,
    apiHealth,
    recheckApiHealth,
    enterDemoMode,
    roadmaps,
    saveRoadmap,
    toggleMilestone,
    toggleDailyTask,
    addCustomDailyTask,
    addAchievement,
    updateLastActiveSession,
  } = useCareer();

  const activeRoadmap = roadmaps[0];
  const [selectedTimeframe, setSelectedTimeframe] = useState<RoadmapTimeframe>(
    activeRoadmap?.timeframe || '6-Month'
  );
  const [selectedLevel, setSelectedLevel] = useState<ExperienceLevel>(
    profile?.experienceLevel || 'Intermediate'
  );
  const [generating, setGenerating] = useState(false);
  const [isDemoAi, setIsDemoAi] = useState(false);
  const [adaptiveNotes, setAdaptiveNotes] = useState<string[]>([]);
  const [grounding, setGrounding] = useState<AiGroundingMeta | undefined>(undefined);
  const [error, setError] = useState<unknown>(null);

  const [showAddTask, setShowAddTask] = useState(false);
  const [customTitle, setCustomTitle] = useState('');
  const [customMinutes, setCustomMinutes] = useState(25);
  const [customCriteria, setCustomCriteria] = useState('');

  if (!profile) return null;

  const aiUnavailable = !isDemoMode && !apiHealth.checking && !apiHealth.aiConfigured;
  const goalMismatch = Boolean(
    activeRoadmap &&
      activeRoadmap.careerGoal.trim().toLowerCase() !== profile.careerGoal.trim().toLowerCase()
  );

  const handleGenerate = async (tf: RoadmapTimeframe) => {
    if (aiUnavailable) return;
    setSelectedTimeframe(tf);
    setGenerating(true);
    setError(null);
    try {
      const completedTitles =
        activeRoadmap?.milestones.filter((m) => m.completed).map((m) => m.title) || [];
      const data = await generateAiRoadmap(profile, tf, completedTitles, {
        isDemoMode,
        level: selectedLevel,
      });
      setIsDemoAi(Boolean(data.isDemoResult || isDemoMode));
      await saveRoadmap(
        {
          timeframe: tf,
          careerGoal: profile.careerGoal,
          milestones: data.milestones,
          dailyTasks: data.dailyTasks,
          progressPercent: 0,
        },
        activeRoadmap?.id
      );
      setAdaptiveNotes(data.adaptiveNotes || []);
      setGrounding(data.grounding);
      await addAchievement({
        title: `${tf} Adaptive Roadmap Built`,
        category: 'Roadmap',
        description: `Generated personalized ${tf} milestones for ${profile.careerGoal}.`,
        points: 60,
      });
      await updateLastActiveSession({
        module: 'roadmap',
        label: `Built ${tf} Adaptive Roadmap`,
        detail: profile.careerGoal,
      });
    } catch (err) {
      setError(err);
    } finally {
      setGenerating(false);
    }
  };

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customTitle.trim()) return;
    await addCustomDailyTask({
      title: customTitle.trim(),
      moduleTag: 'Roadmap',
      targetModule: 'roadmap',
      estimatedMinutes: Math.max(5, customMinutes || 25),
      completionCriteria: customCriteria.trim() || 'Marked complete on your Roadmap queue.',
      reason: `Added manually to advance your ${profile.careerGoal} plan.`,
    });
    setCustomTitle('');
    setCustomCriteria('');
    setShowAddTask(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono text-blue-600 dark:text-blue-400">02. Roadmap</p>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white mt-1">
            Adaptive Career Execution Roadmap
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Weekly milestones paced to{' '}
            <span className="text-slate-900 dark:text-slate-200 font-medium">{profile.weeklyLearningHours ?? 10} hrs/week</span>
            {profile.learningStyle ? (
              <>
                {' '}· <span className="text-slate-900 dark:text-slate-200 font-medium">{profile.learningStyle}</span>
              </>
            ) : null}{' '}
            toward <span className="text-slate-900 dark:text-slate-200 font-medium">{profile.careerGoal}</span>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-300 dark:border-slate-800" role="group" aria-label="Roadmap difficulty level">
            {ROADMAP_LEVELS.map((lvl) => (
              <button
                key={lvl}
                type="button"
                aria-pressed={selectedLevel === lvl}
                onClick={() => setSelectedLevel(lvl)}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  selectedLevel === lvl
                    ? 'bg-violet-600 text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-300 dark:border-slate-800" role="group" aria-label="Roadmap timeframe">
            {TIMEFRAMES.map((tf) => (
              <button
                key={tf}
                type="button"
                onClick={() => setSelectedTimeframe(tf)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  selectedTimeframe === tf
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tf}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => handleGenerate(selectedTimeframe)}
            disabled={generating || aiUnavailable}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-xs font-semibold text-white whitespace-nowrap"
          >
            {generating ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            {generating ? 'Building Roadmap...' : `Adapt ${selectedTimeframe} Plan`}
          </button>
        </div>
      </div>

      {goalMismatch && activeRoadmap && (
        <div
          role="status"
          className="rounded-xl border border-amber-500/40 bg-amber-50 dark:bg-amber-950/35 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-800 dark:text-amber-200"
        >
          <span>
            Your target career goal changed from <strong>{activeRoadmap.careerGoal}</strong> to{' '}
            <strong>{profile.careerGoal}</strong>. Re-align your roadmap milestones cleanly while keeping progress context.
          </span>
          <button
            type="button"
            disabled={generating || aiUnavailable}
            onClick={() => handleGenerate(selectedTimeframe)}
            className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-semibold whitespace-nowrap disabled:opacity-50"
          >
            Re-align to {profile.careerGoal}
          </button>
        </div>
      )}

      <AiSetupNotice
        aiConfigured={apiHealth.aiConfigured}
        checking={apiHealth.checking}
        isDemoMode={isDemoMode}
        onRecheck={recheckApiHealth}
        onTryDemo={() => enterDemoMode()}
        compact
      />

      {error ? <ErrorRetryCard error={error} onRetry={() => handleGenerate(selectedTimeframe)} /> : null}

      {grounding && (
        <AiGroundingCard
          title="Roadmap pacing & personalization"
          grounding={grounding}
          onRegenerate={() => handleGenerate(selectedTimeframe)}
          regenerating={generating}
          sourceModule="roadmap"
          isDemoResult={isDemoAi}
        />
      )}

      {adaptiveNotes.length > 0 && (
        <div className="glass-elevated rounded-xl p-5 space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-blue-400">
            <Sparkles className="w-4 h-4" aria-hidden="true" />
            Adaptive AI Recommendations
          </div>
          <ul className="space-y-1.5 text-sm text-slate-200">
            {adaptiveNotes.map((note, idx) => (
              <li key={idx}>· {note}</li>
            ))}
          </ul>
        </div>
      )}

      {generating && <ModuleSkeleton rows={3} />}

      {activeRoadmap && !generating && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Weekly Milestones */}
          <div className="lg:col-span-8 glass-surface rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-white">
                  {activeRoadmap.timeframe} Weekly Milestones
                </h2>
                <p className="text-xs text-slate-400">
                  Check off milestones once the Definition of Done is met to raise your Readiness Score.
                </p>
              </div>
              <span className="font-mono text-sm font-bold text-blue-400 tabular-nums">
                {activeRoadmap.progressPercent}% Complete
              </span>
            </div>

            <div
              role="progressbar"
              aria-valuenow={activeRoadmap.progressPercent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Roadmap milestone completion"
              className="h-2 w-full bg-slate-800 rounded-full overflow-hidden"
            >
              <div
                className="h-full bg-gradient-to-r from-blue-500 to-emerald-400 transition-all duration-300"
                style={{ width: `${activeRoadmap.progressPercent}%` }}
              />
            </div>

            <div className="divide-y divide-slate-800/80 border border-slate-800/80 rounded-xl overflow-hidden">
              {activeRoadmap.milestones.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    void toggleMilestone(activeRoadmap.id, m.id);
                    void updateLastActiveSession({
                      module: 'roadmap',
                      label: m.completed ? `Reopened milestone: ${m.title}` : `Completed milestone: ${m.title}`,
                      detail: m.weekRange,
                    });
                  }}
                  className="w-full p-4 bg-slate-900/40 hover:bg-slate-900/80 flex items-start gap-3.5 text-left transition-colors"
                >
                  {m.completed ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                  ) : (
                    <Circle className="w-5 h-5 text-slate-500 shrink-0 mt-0.5" aria-hidden="true" />
                  )}
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                      <span className="font-mono text-blue-400 font-medium">{m.weekRange}</span>
                      <span aria-hidden="true">·</span>
                      <span>{m.focusArea}</span>
                    </div>
                    <p
                      className={`text-sm font-semibold ${
                        m.completed ? 'line-through text-slate-500' : 'text-white'
                      }`}
                    >
                      {m.title}
                    </p>
                    <p className="text-xs text-slate-300">
                      <strong className="text-slate-200">Deliverable:</strong> {m.deliverable}
                    </p>
                    {m.definitionOfDone && (
                      <p className="text-xs text-emerald-300/90">
                        <strong>Done when:</strong> {m.definitionOfDone}
                      </p>
                    )}
                    {m.expectedOutcome && (
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        <strong>Outcome:</strong> {m.expectedOutcome}
                      </p>
                    )}
                    {m.resources && m.resources.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {m.resources.map((res, rIdx) => (
                          <span
                            key={rIdx}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-950/70 text-[11px] text-slate-700 dark:text-slate-300"
                          >
                            <span className="font-mono text-blue-600 dark:text-blue-400">{res.type}:</span>
                            <span>{res.title}</span>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Daily Tasks */}
          <div className="lg:col-span-4 glass-surface rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-semibold text-white">Daily Tasks</h2>
                <p className="text-xs text-slate-400">Execution queue synced with Dashboard</p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddTask((v) => !v)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-700 hover:border-slate-500 text-xs text-slate-200"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Add
              </button>
            </div>

            {showAddTask && (
              <form onSubmit={handleAddTask} className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2.5">
                <input
                  type="text"
                  required
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder="Task title"
                  className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white"
                />
                <div className="flex gap-2">
                  <input
                    type="number"
                    min={5}
                    max={240}
                    value={customMinutes}
                    onChange={(e) => setCustomMinutes(Number(e.target.value))}
                    className="w-24 px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white"
                    aria-label="Estimated minutes"
                  />
                  <input
                    type="text"
                    value={customCriteria}
                    onChange={(e) => setCustomCriteria(e.target.value)}
                    placeholder="Done when..."
                    className="flex-1 px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddTask(false)}
                    className="text-xs text-slate-400 px-2 py-1"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-3 py-1.5 rounded-lg bg-blue-600 text-xs font-semibold text-white"
                  >
                    Save Task
                  </button>
                </div>
              </form>
            )}

            <div className="space-y-2.5">
              {activeRoadmap.dailyTasks
                .filter((t) => t.status !== 'dismissed')
                .map((task) => (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => toggleDailyTask(activeRoadmap.id, task.id)}
                    className="w-full p-3.5 rounded-lg bg-slate-900/60 hover:bg-slate-900 border border-slate-800 flex items-start gap-3 text-left transition-colors"
                  >
                    {task.completed ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                    ) : (
                      <Circle className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" aria-hidden="true" />
                    )}
                    <div className="min-w-0 space-y-1">
                      <p
                        className={`text-sm font-medium ${
                          task.completed ? 'line-through text-slate-500' : 'text-slate-100'
                        }`}
                      >
                        {task.title}
                      </p>
                      <p className="text-xs text-slate-400">
                        {task.moduleTag} · <span className="font-mono tabular-nums">{task.estimatedMinutes}m</span>
                      </p>
                      {task.completionCriteria && (
                        <p className="text-[11px] text-emerald-300/80">Done: {task.completionCriteria}</p>
                      )}
                    </div>
                  </button>
                ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
