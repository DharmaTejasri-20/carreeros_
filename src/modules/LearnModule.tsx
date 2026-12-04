import React, { useState } from 'react';
import {
  CheckCircle2,
  GraduationCap,
  HelpCircle,
  Loader2,
  Plus,
  Search,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { useCareer } from '../context/CareerContext';
import { generateSkillQuiz, runSkillGapAnalysis } from '../lib/api';
import { AiGroundingCard } from '../components/AiGroundingCard';
import {
  AiSetupNotice,
  ConfirmDialog,
  DemoAiBanner,
  ErrorRetryCard,
  ModuleSkeleton,
} from '../components/StateNotice';
import type { QuizQuestion, SkillGapResult } from '../types/career';

export function LearnModule() {
  const {
    profile,
    isDemoMode,
    apiHealth,
    recheckApiHealth,
    enterDemoMode,
    skills,
    courses,
    addSkill,
    updateSkill,
    recordSkillProgress,
    deleteSkill,
    addCourse,
    updateCourse,
    addAchievement,
    updateLastActiveSession,
    setActiveModule,
  } = useCareer();

  const [skillFilter, setSkillFilter] = useState<'All' | 'Mastered' | 'Developing' | 'Missing'>('All');
  const [gapLoading, setGapLoading] = useState(false);
  const [gapError, setGapError] = useState<unknown>(null);
  const [gapResult, setGapResult] = useState<SkillGapResult | null>(null);
  const [gapDemoAi, setGapDemoAi] = useState(false);

  const [newSkillName, setNewSkillName] = useState('');
  const [newSkillCat, setNewSkillCat] = useState('Core Technical');

  // AI Quiz State
  const [quizTopic, setQuizTopic] = useState(skills[0]?.name || 'Python & ML Systems');
  const [quizLoading, setQuizLoading] = useState(false);
  const [quizError, setQuizError] = useState<unknown>(null);
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[]>([]);
  const [quizDemoAi, setQuizDemoAi] = useState(false);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);
  const [confirmDeleteSkill, setConfirmDeleteSkill] = useState<{ id: string; name: string } | null>(
    null
  );

  if (!profile) return null;

  const aiUnavailable = !isDemoMode && !apiHealth.checking && !apiHealth.aiConfigured;

  const handleRunGapDetector = async () => {
    if (aiUnavailable) return;
    setGapLoading(true);
    setGapError(null);
    try {
      const data = await runSkillGapAnalysis(profile, { isDemoMode });
      setGapDemoAi(Boolean(data.isDemoResult || isDemoMode));
      setGapResult(data);
      await updateLastActiveSession({
        module: 'learn',
        label: 'Ran Career Gap Detector',
        detail: `${data.roleCoveragePercent}% role coverage for ${profile.careerGoal}`,
      });
    } catch (err) {
      setGapError(err);
    } finally {
      setGapLoading(false);
    }
  };

  const handleAddSkill = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSkillName.trim()) return;
    await addSkill({
      name: newSkillName.trim(),
      category: newSkillCat.trim() || 'Technical',
      proficiency: 40,
      status: 'In Progress',
      targetRoleRequired: true,
      whyMatters: `Tracked manually toward ${profile.careerGoal}.`,
    });
    setNewSkillName('');
  };

  const handleStartQuiz = async () => {
    if (!quizTopic.trim() || aiUnavailable) return;
    setQuizLoading(true);
    setQuizError(null);
    setQuizSubmitted(false);
    setSelectedAnswers({});
    try {
      const res = await generateSkillQuiz(quizTopic.trim(), profile.experienceLevel, { isDemoMode });
      setQuizDemoAi(Boolean(res.isDemoResult || isDemoMode));
      setQuizQuestions(res.questions || []);
      await updateLastActiveSession({
        module: 'learn',
        label: `Started ${quizTopic.trim()} Verification Quiz`,
        detail: profile.careerGoal,
      });
    } catch (err) {
      setQuizError(err);
    } finally {
      setQuizLoading(false);
    }
  };

  const correctCount = quizQuestions.reduce(
    (acc, q, idx) => (selectedAnswers[idx] === q.correctIndex ? acc + 1 : acc),
    0
  );
  const quizPercent =
    quizQuestions.length > 0 ? Math.round((correctCount / quizQuestions.length) * 100) : 0;

  const handleSubmitQuiz = async () => {
    setQuizSubmitted(true);
    const matchedSkill = skills.find(
      (s) =>
        s.name.toLowerCase().includes(quizTopic.trim().toLowerCase()) ||
        quizTopic.trim().toLowerCase().includes(s.name.toLowerCase())
    );
    if (matchedSkill && quizPercent >= 75) {
      await recordSkillProgress(matchedSkill.id, Math.max(matchedSkill.proficiency, quizPercent));
    }
    if (quizPercent >= 75) {
      await addAchievement({
        title: `Quiz Passed: ${quizTopic}`,
        category: 'Upskill',
        description: `Scored ${quizPercent}% on AI-generated technical assessment.`,
        points: 75,
      });
    }
  };

  const masteredCount = skills.filter((s) => s.status === 'Acquired').length;
  const developingCount = skills.filter((s) => s.status === 'In Progress').length;
  const missingCount = skills.filter((s) => s.status === 'Missing').length;
  const filteredSkills = skills.filter((s) => {
    if (skillFilter === 'Mastered') return s.status === 'Acquired';
    if (skillFilter === 'Developing') return s.status === 'In Progress';
    if (skillFilter === 'Missing') return s.status === 'Missing';
    return true;
  });

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono text-blue-600 dark:text-blue-400">03. Learn &amp; Upskill</p>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white mt-1">
            Career Gap Detector, Skill Progression &amp; AI Quizzes
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Benchmark your skills against <span className="text-slate-900 dark:text-slate-200 font-medium">{profile.careerGoal}</span>, track study time, and prove mastery.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRunGapDetector}
          disabled={gapLoading || aiUnavailable}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-xs font-semibold text-white whitespace-nowrap"
        >
          {gapLoading ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Search className="w-4 h-4" aria-hidden="true" />}
          {gapLoading ? 'Detecting Skill Gaps...' : 'Run Career Gap Detector'}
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

      {gapError ? <ErrorRetryCard error={gapError} onRetry={handleRunGapDetector} /> : null}
      {gapLoading && <ModuleSkeleton rows={2} />}

      {/* AI Gap Analysis Output */}
      {gapResult && !gapLoading && (
        <div className="space-y-4">
          <AiGroundingCard
            title="How Career Gap Detector evaluated your skill bar"
            grounding={gapResult.grounding}
            onRegenerate={handleRunGapDetector}
            regenerating={gapLoading}
            sourceModule="learn"
            isDemoResult={gapDemoAi}
          />

          <div className="glass-elevated rounded-xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-white">Career Gap Report</h2>
                <p className="text-sm text-slate-300 mt-1">{gapResult.gapSummary}</p>
              </div>
              <span className="font-mono text-lg font-bold text-blue-400 tabular-nums">
                {gapResult.roleCoveragePercent}% Role Coverage
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="space-y-3">
                <h3 className="text-xs font-semibold text-amber-400">Detected Missing Skills</h3>
                <div className="divide-y divide-slate-800/80 border border-slate-800 rounded-xl overflow-hidden">
                  {gapResult.missingSkills.map((ms) => (
                    <div key={ms.name} className="p-3.5 bg-slate-900/50 flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <p className="text-sm font-medium text-white">
                          {ms.name}{' '}
                          <span className="text-xs text-slate-400">
                            · {ms.priority}
                            {ms.estimatedHours ? ` · ~${ms.estimatedHours}h` : ''}
                          </span>
                        </p>
                        <p className="text-xs text-slate-400">{ms.reason}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          addSkill({
                            name: ms.name,
                            category: ms.category,
                            proficiency: 15,
                            status: 'Missing',
                            targetRoleRequired: true,
                            whyMatters: ms.reason.slice(0, 380),
                          })
                        }
                        className="px-2.5 py-1 rounded-md bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/35 text-xs text-blue-300 whitespace-nowrap shrink-0"
                      >
                        + Track
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold text-blue-600 dark:text-blue-400">Recommended Learning Paths</h3>
                  <button
                    type="button"
                    onClick={() => setActiveModule('roadmap')}
                    className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    Open in Roadmap →
                  </button>
                </div>
                <div className="divide-y divide-slate-200 dark:divide-slate-800/80 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                  {gapResult.recommendedCourses.map((rc) => (
                    <div key={rc.title} className="p-3.5 bg-slate-50 dark:bg-slate-900/50 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 dark:text-white">{rc.title}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {rc.provider} · Target: {rc.skillTarget} · {rc.duration}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          addCourse({
                            title: rc.title,
                            provider: rc.provider,
                            skillTarget: rc.skillTarget,
                            duration: rc.duration,
                            status: 'In Progress',
                            progressPercent: 10,
                          })
                        }
                        className="px-2.5 py-1 rounded-md bg-violet-600/20 hover:bg-violet-600/30 border border-violet-500/35 text-xs text-violet-700 dark:text-violet-300 whitespace-nowrap shrink-0"
                      >
                        + Enroll
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tracked Skills & Courses */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 glass-surface rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Tracked Skills &amp; Growth Log
            </h2>
            <button
              type="button"
              onClick={() => setActiveModule('roadmap')}
              className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
            >
              Align Roadmap →
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter skills by readiness status">
            {(
              [
                { id: 'All', label: `All (${skills.length})` },
                { id: 'Mastered', label: `Mastered (${masteredCount})` },
                { id: 'Developing', label: `Developing (${developingCount})` },
                { id: 'Missing', label: `Missing (${missingCount})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                aria-pressed={skillFilter === tab.id}
                onClick={() => setSkillFilter(tab.id)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium border transition-colors ${
                  skillFilter === tab.id
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-slate-100 dark:bg-slate-900/80 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <form onSubmit={handleAddSkill} className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={newSkillName}
              onChange={(e) => setNewSkillName(e.target.value)}
              placeholder="Add skill (e.g., LangChain)"
              className="flex-1 px-3 py-2 cos-input text-sm"
            />
            <input
              type="text"
              value={newSkillCat}
              onChange={(e) => setNewSkillCat(e.target.value)}
              placeholder="Category"
              className="sm:w-36 px-3 py-2 cos-input text-sm"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1 px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-white whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" /> Add
            </button>
          </form>

          <div className="divide-y divide-slate-200 dark:divide-slate-800/80">
            {filteredSkills.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-4">
                No skills match &quot;{skillFilter}&quot; right now.
              </p>
            ) : (
              filteredSkills.map((s) => (
              <div key={s.id} className="py-3.5 space-y-1.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-slate-900 dark:text-white truncate">{s.name}</p>
                    <p className="text-xs text-slate-400">
                      {s.category} · <span className="font-mono tabular-nums">{s.proficiency}%</span>
                      {s.history && s.history.length > 1 && (
                        <span className="text-emerald-400 ml-2">
                          (+{s.proficiency - s.history[0].proficiency}% since start)
                        </span>
                      )}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => recordSkillProgress(s.id, s.proficiency + 15)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-700 hover:border-blue-500/50 text-[11px] text-slate-200"
                      title="Log +15% practice progress"
                    >
                      <TrendingUp className="w-3 h-3 text-blue-400" aria-hidden="true" />
                      +15%
                    </button>
                    <select
                      aria-label={`Status for ${s.name}`}
                      value={s.status}
                      onChange={(e) => {
                        const nextStatus = e.target.value as 'Acquired' | 'In Progress' | 'Missing';
                        const nextProf = nextStatus === 'Acquired' ? 85 : nextStatus === 'In Progress' ? 50 : 15;
                        updateSkill(s.id, { status: nextStatus, proficiency: nextProf });
                      }}
                      className="px-2.5 py-1 rounded-md bg-slate-900 border border-slate-700 text-xs text-slate-200"
                    >
                      <option value="Acquired">Acquired</option>
                      <option value="In Progress">In Progress</option>
                      <option value="Missing">Missing</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteSkill({ id: s.id, name: s.name })}
                      aria-label={`Remove ${s.name}`}
                      className="p-1.5 text-slate-500 hover:text-rose-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
                {s.whyMatters && (
                  <p className="text-[11px] text-slate-400">{s.whyMatters}</p>
                )}
                {(s.targetLevel || s.supportingEvidence || s.recommendedActivity || s.relatedProjectTitle || s.relatedJobRequirement) && (
                  <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-400 pt-0.5">
                    {s.targetLevel !== undefined && (
                      <span>
                        Target: <strong className="text-slate-200 font-mono">{s.targetLevel}%</strong>
                      </span>
                    )}
                    {s.supportingEvidence && (
                      <span>
                        Evidence: <strong className="text-emerald-300/90 font-normal">{s.supportingEvidence}</strong>
                      </span>
                    )}
                    {s.relatedProjectTitle && (
                      <span>
                        Project: <strong className="text-blue-300 font-normal">{s.relatedProjectTitle}</strong>
                      </span>
                    )}
                    {s.relatedJobRequirement && (
                      <span>
                        Job link: <strong className="text-slate-300 font-normal">{s.relatedJobRequirement}</strong>
                      </span>
                    )}
                    {s.recommendedActivity && (
                      <span className="text-amber-300/90">Next: {s.recommendedActivity}</span>
                    )}
                  </div>
                )}
              </div>
            ))
            )}
          </div>
        </div>

        {/* Courses */}
        <div className="lg:col-span-6 glass-surface rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-white">Courses &amp; Learning Progress</h2>
            <GraduationCap className="w-4 h-4 text-blue-400" aria-hidden="true" />
          </div>

          <div className="space-y-3">
            {courses.map((c) => (
              <div key={c.id} className="p-4 rounded-xl bg-slate-900/50 border border-slate-800 space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-white">{c.title}</p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {c.provider} · {c.skillTarget} {c.duration ? `· ${c.duration}` : ''}
                    </p>
                  </div>
                  <span className="font-mono text-xs text-blue-400 tabular-nums shrink-0">
                    {c.progressPercent}%
                  </span>
                </div>

                <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-500 transition-all duration-300"
                    style={{ width: `${c.progressPercent}%` }}
                  />
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="text-xs text-slate-400">Status: {c.status}</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        updateCourse(c.id, {
                          status: 'In Progress',
                          progressPercent: Math.min(100, c.progressPercent + 25),
                        })
                      }
                      className="px-2.5 py-1 rounded-md border border-slate-700 hover:border-slate-500 text-xs text-slate-200"
                    >
                      +25% Progress
                    </button>
                    {c.status !== 'Completed' && (
                      <button
                        type="button"
                        onClick={() =>
                          updateCourse(c.id, { status: 'Completed', progressPercent: 100 })
                        }
                        className="px-2.5 py-1 rounded-md bg-emerald-600/20 border border-emerald-500/40 text-xs text-emerald-300"
                      >
                        Mark Complete
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* AI Quiz Generator */}
      <div className="glass-surface rounded-xl p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-white">AI-Generated Skill Verification Quiz</h2>
            <p className="text-xs text-slate-400">
              Scoring 75%+ automatically updates matching skill proficiency in your Career DNA.
            </p>
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={quizTopic}
              onChange={(e) => setQuizTopic(e.target.value)}
              placeholder="Topic (e.g., PyTorch, RAG, TypeScript)"
              aria-label="Quiz skill topic"
              className="px-3.5 py-2 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white"
            />
            <button
              type="button"
              onClick={handleStartQuiz}
              disabled={quizLoading || aiUnavailable}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-60 text-xs font-semibold text-white whitespace-nowrap"
            >
              {quizLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> : <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />}
              Generate Quiz
            </button>
          </div>
        </div>

        {quizError ? <ErrorRetryCard error={quizError} onRetry={handleStartQuiz} /> : null}

        {quizQuestions.length > 0 && (
          <div className="space-y-4">
            {quizDemoAi && <DemoAiBanner />}
            {quizQuestions.map((q, qIdx) => (
              <div key={qIdx} className="p-4 rounded-xl bg-slate-900/50 border border-slate-800 space-y-3">
                <p className="text-sm font-medium text-white">
                  {qIdx + 1}. {q.question}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {q.options.map((opt, oIdx) => {
                    const chosen = selectedAnswers[qIdx] === oIdx;
                    const isCorrect = q.correctIndex === oIdx;
                    let borderClass = 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-600';
                    if (quizSubmitted) {
                      if (isCorrect) borderClass = 'border-emerald-500 bg-emerald-950/40 text-emerald-200';
                      else if (chosen) borderClass = 'border-rose-500 bg-rose-950/40 text-rose-200';
                    } else if (chosen) {
                      borderClass = 'border-blue-500 bg-blue-950/40 text-white';
                    }
                    return (
                      <button
                        key={oIdx}
                        type="button"
                        disabled={quizSubmitted}
                        onClick={() => setSelectedAnswers((prev) => ({ ...prev, [qIdx]: oIdx }))}
                        className={`p-3 rounded-lg border text-left text-xs transition-colors ${borderClass}`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
                {quizSubmitted && (
                  <p className="text-xs text-slate-400 pt-1">Explanation: {q.explanation}</p>
                )}
              </div>
            ))}

            <div className="flex items-center justify-between gap-4">
              {quizSubmitted ? (
                <div className="flex items-center gap-2 text-sm font-semibold text-emerald-400">
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  Score:{' '}
                  <span className="font-mono tabular-nums">
                    {correctCount}/{quizQuestions.length} ({quizPercent}%)
                  </span>
                </div>
              ) : (
                <span className="text-xs text-slate-400">
                  Answered {Object.keys(selectedAnswers).length} of {quizQuestions.length}
                </span>
              )}

              {!quizSubmitted && (
                <button
                  type="button"
                  onClick={handleSubmitQuiz}
                  className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white"
                >
                  Submit Quiz
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(confirmDeleteSkill)}
        title="Delete Skill from Tracker?"
        description={`Remove "${confirmDeleteSkill?.name ?? ''}" and its proficiency history from your CareerOS profile?`}
        confirmLabel="Delete Skill"
        onConfirm={async () => {
          if (confirmDeleteSkill) {
            await deleteSkill(confirmDeleteSkill.id);
            setConfirmDeleteSkill(null);
          }
        }}
        onCancel={() => setConfirmDeleteSkill(null)}
      />
    </div>
  );
}
