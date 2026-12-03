import React, { useState } from 'react';
import { CheckCircle2, Circle, Loader2, RefreshCw, Sparkles } from 'lucide-react';
import { useCareer } from '../context/CareerContext';
import { generateAiRoadmap } from '../lib/api';
import type { RoadmapTimeframe } from '../types/career';

const TIMEFRAMES: RoadmapTimeframe[] = ['3-Month', '6-Month', '12-Month'];

export function RoadmapModule() {
  const {
    profile,
    roadmaps,
    saveRoadmap,
    toggleMilestone,
    toggleDailyTask,
    addAchievement,
  } = useCareer();

  const activeRoadmap = roadmaps[0];
  const [selectedTimeframe, setSelectedTimeframe] = useState<RoadmapTimeframe>(
    activeRoadmap?.timeframe || '6-Month'
  );
  const [generating, setGenerating] = useState(false);
  const [adaptiveNotes, setAdaptiveNotes] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  if (!profile) return null;

  const handleGenerate = async (tf: RoadmapTimeframe) => {
    setSelectedTimeframe(tf);
    setGenerating(true);
    setError(null);
    try {
      const completedTitles =
        activeRoadmap?.milestones.filter((m) => m.completed).map((m) => m.title) || [];
      const data = await generateAiRoadmap(profile, tf, completedTitles);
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
      await addAchievement({
        title: `${tf} Adaptive Roadmap Built`,
        category: 'Roadmap',
        description: `Generated personalized ${tf} milestones for ${profile.careerGoal}.`,
        points: 60,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate roadmap.');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono text-blue-400">02. Roadmap</p>
          <h1 className="font-display text-2xl font-bold text-white mt-1">
            Adaptive Career Execution Roadmap
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Weekly milestones and daily tasks calibrated to <span className="text-slate-200">{profile.careerGoal}</span>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-900 border border-slate-800">
            {TIMEFRAMES.map((tf) => (
              <button
                key={tf}
                type="button"
                onClick={() => setSelectedTimeframe(tf)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  selectedTimeframe === tf
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {tf}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => handleGenerate(selectedTimeframe)}
            disabled={generating}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-xs font-semibold text-white whitespace-nowrap"
          >
            {generating ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5" />
            )}
            {generating ? 'Building Roadmap...' : `Adapt ${selectedTimeframe} Plan`}
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg bg-rose-950/60 border border-rose-500/40 px-4 py-3 text-sm text-rose-200">
          {error}
        </div>
      )}

      {adaptiveNotes.length > 0 && (
        <div className="glass-elevated rounded-xl p-5 space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-blue-400">
            <Sparkles className="w-4 h-4" />
            Adaptive AI Recommendations
          </div>
          <ul className="space-y-1.5 text-sm text-slate-200">
            {adaptiveNotes.map((note, idx) => (
              <li key={idx}>· {note}</li>
            ))}
          </ul>
        </div>
      )}

      {activeRoadmap && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Weekly Milestones */}
          <div className="lg:col-span-8 glass-surface rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-white">
                  {activeRoadmap.timeframe} Weekly Milestones
                </h2>
                <p className="text-xs text-slate-400">
                  Check off milestones as you ship deliverables to update your Readiness Score.
                </p>
              </div>
              <span className="font-mono text-sm font-bold text-blue-400 tabular-nums">
                {activeRoadmap.progressPercent}% Complete
              </span>
            </div>

            <div className="h-2 w-full bg-slate-800 rounded-full overflow-hidden">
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
                  onClick={() => toggleMilestone(activeRoadmap.id, m.id)}
                  className="w-full p-4 bg-slate-900/40 hover:bg-slate-900/80 flex items-start gap-3.5 text-left transition-colors"
                >
                  {m.completed ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                  ) : (
                    <Circle className="w-5 h-5 text-slate-500 shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0 flex-1 space-y-1">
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
                    <p className="text-xs text-slate-400">Deliverable: {m.deliverable}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Daily Tasks */}
          <div className="lg:col-span-4 glass-surface rounded-xl p-6 space-y-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-white">Daily Tasks</h2>
              <p className="text-xs text-slate-400">Actionable execution queue for today</p>
            </div>

            <div className="space-y-2.5">
              {activeRoadmap.dailyTasks.map((task) => (
                <button
                  key={task.id}
                  type="button"
                  onClick={() => toggleDailyTask(activeRoadmap.id, task.id)}
                  className="w-full p-3.5 rounded-lg bg-slate-900/60 hover:bg-slate-900 border border-slate-800 flex items-start gap-3 text-left transition-colors"
                >
                  {task.completed ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  ) : (
                    <Circle className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <p
                      className={`text-sm font-medium ${
                        task.completed ? 'line-through text-slate-500' : 'text-slate-100'
                      }`}
                    >
                      {task.title}
                    </p>
                    <p className="text-xs text-slate-400 mt-1">
                      {task.moduleTag} · <span className="font-mono tabular-nums">{task.estimatedMinutes}m</span>
                    </p>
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
