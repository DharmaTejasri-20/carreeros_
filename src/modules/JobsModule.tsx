import React, { useState } from 'react';
import {
  Briefcase,
  FileText,
  Loader2,
  MessageSquareCode,
  Plus,
  Send,
  Sparkles,
} from 'lucide-react';
import { useCareer } from '../context/CareerContext';
import {
  evaluateMockAnswer,
  generateInterviewQuestions,
  tailorApplicationMaterials,
} from '../lib/api';
import { AiGroundingCard } from '../components/AiGroundingCard';
import {
  AiSetupNotice,
  DemoAiBanner,
  EmptyStateCard,
  ErrorRetryCard,
  ModuleSkeleton,
} from '../components/StateNotice';
import type { AiGroundingMeta, ApplicationDoc, InterviewQuestion } from '../types/career';

const STATUSES: ApplicationDoc['status'][] = [
  'Saved',
  'Applied',
  'Interviewing',
  'Offer',
  'Rejected',
  'Archived',
];

export function JobsModule() {
  const {
    profile,
    isDemoMode,
    apiHealth,
    recheckApiHealth,
    enterDemoMode,
    applications,
    addApplication,
    updateApplication,
    addAchievement,
  } = useCareer();

  const [showAdd, setShowAdd] = useState(false);
  const [company, setCompany] = useState('');
  const [role, setRole] = useState('');
  const [type, setType] = useState<ApplicationDoc['type']>('Internship');
  const [location, setLocation] = useState('Remote');
  const [notes, setNotes] = useState('');

  // Role-Specific Application Tailoring State
  const [selectedAppId, setSelectedAppId] = useState<string | null>(null);
  const [jobDescInput, setJobDescInput] = useState('');
  const [tailorLoading, setTailorLoading] = useState(false);
  const [tailorError, setTailorError] = useState<unknown>(null);
  const [tailorDemoAi, setTailorDemoAi] = useState(false);
  const [tailorMeta, setTailorMeta] = useState<{
    matchedKeywords: string[];
    grounding?: AiGroundingMeta;
  } | null>(null);

  // Mock Interview State
  const [targetRole, setTargetRole] = useState(profile?.careerGoal || 'AI Engineer Intern');
  const [targetCompany, setTargetCompany] = useState('Tech Engineering Team');
  const [interviewCategory, setInterviewCategory] = useState<
    'Mix' | 'Technical' | 'HR' | 'Role-Specific' | 'Coding'
  >('Mix');
  const [linkedAppId, setLinkedAppId] = useState<string>('');
  const [questionsLoading, setQuestionsLoading] = useState(false);
  const [questions, setQuestions] = useState<InterviewQuestion[]>([]);
  const [interviewDemoAi, setInterviewDemoAi] = useState(false);
  const [activeQIndex, setActiveQIndex] = useState(0);
  const [answerText, setAnswerText] = useState('');
  const [evalLoading, setEvalLoading] = useState(false);
  const [evalResult, setEvalResult] = useState<{
    score: number;
    strengths: string[];
    improvements: string[];
    modelAnswerTip: string;
  } | null>(null);
  const [interviewError, setInterviewError] = useState<unknown>(null);

  if (!profile) return null;

  const allFeedbackLogs = applications.flatMap((a) => a.interviewFeedbackHistory || []);
  const totalMockSessions = allFeedbackLogs.length;
  const avgMockScore =
    totalMockSessions > 0
      ? Math.round(allFeedbackLogs.reduce((sum, item) => sum + item.score, 0) / totalMockSessions)
      : 0;
  const interviewPrepPercent = Math.min(100, totalMockSessions * 20);

  const aiUnavailable = !isDemoMode && !apiHealth.checking && !apiHealth.aiConfigured;

  const selectedApp = applications.find((a) => a.id === selectedAppId) || null;
  const linkedApp =
    applications.find((a) => a.id === linkedAppId) ||
    applications.find(
      (a) =>
        a.role.toLowerCase() === targetRole.toLowerCase() &&
        a.company.toLowerCase() === targetCompany.toLowerCase()
    ) ||
    null;

  const handleAddApp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!company.trim() || !role.trim()) return;
    await addApplication({
      company: company.trim(),
      role: role.trim(),
      type,
      location: location.trim() || 'Hybrid',
      matchScore: Math.min(96, Math.max(65, profile.readinessScore + 12)),
      status: 'Applied',
      notes: notes.trim(),
      isDemo: false,
    });
    setCompany('');
    setRole('');
    setNotes('');
    setShowAdd(false);
  };

  const handleTailorApplication = async () => {
    if (!selectedApp || aiUnavailable) return;
    setTailorLoading(true);
    setTailorError(null);
    try {
      const res = await tailorApplicationMaterials(
        profile,
        selectedApp.company,
        selectedApp.role,
        jobDescInput.trim() || undefined,
        { isDemoMode }
      );
      setTailorDemoAi(Boolean(res.isDemoResult || isDemoMode));
      setTailorMeta({
        matchedKeywords: res.matchedKeywords || [],
        grounding: res.grounding,
      });
      await updateApplication(selectedApp.id, {
        tailoredResume: res.tailoredResume,
        coverLetter: res.coverLetter,
        matchScore: Math.min(99, Math.max(40, Math.round(res.matchScoreEstimate))),
      });
    } catch (err) {
      setTailorError(err);
    } finally {
      setTailorLoading(false);
    }
  };

  const handleGenerateQuestions = async () => {
    if (aiUnavailable) return;
    setQuestionsLoading(true);
    setInterviewError(null);
    setEvalResult(null);
    setAnswerText('');
    try {
      const res = await generateInterviewQuestions(profile, targetRole, targetCompany, {
        isDemoMode,
        focusCategory: interviewCategory,
      });
      setInterviewDemoAi(Boolean(res.isDemoResult || isDemoMode));
      setQuestions(res.questions || []);
      setActiveQIndex(0);
    } catch (err) {
      setInterviewError(err);
    } finally {
      setQuestionsLoading(false);
    }
  };

  const handleEvaluateAnswer = async (e: React.FormEvent) => {
    e.preventDefault();
    const currentQ = questions[activeQIndex];
    if (!currentQ || !answerText.trim() || aiUnavailable) return;
    setEvalLoading(true);
    setInterviewError(null);
    try {
      const res = await evaluateMockAnswer(
        profile,
        targetRole,
        targetCompany,
        currentQ.question,
        answerText.trim(),
        { isDemoMode }
      );
      setInterviewDemoAi(Boolean(res.isDemoResult || isDemoMode));
      setEvalResult(res);

      const targetRecord = linkedApp || applications[0];
      if (targetRecord) {
        const entry = {
          date: new Date().toISOString().slice(0, 10),
          question: currentQ.question,
          score: res.score,
          summary: res.modelAnswerTip,
        };
        const nextHistory = [entry, ...(targetRecord.interviewFeedbackHistory || [])].slice(0, 10);
        await updateApplication(targetRecord.id, {
          interviewFeedbackHistory: nextHistory,
        });
      }

      if (res.score >= 75) {
        await addAchievement({
          title: `Mock Interview Score: ${res.score}/100`,
          category: 'Interview',
          description: `Completed AI mock interview evaluation for ${targetRole}.`,
          points: 70,
        });
      }
    } catch (err) {
      setInterviewError(err);
    } finally {
      setEvalLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono text-blue-400">07. Internships &amp; Jobs</p>
          <h1 className="font-display text-2xl font-bold text-white mt-1">
            Application Pipeline, Role Tailoring &amp; Mock Interviews
          </h1>
          <p className="text-sm text-slate-300 mt-1">
            Track internships &amp; jobs, generate role-tailored resume bullets and cover letters, and save mock interview feedback. Sample entries are labelled Demo Data.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-700 hover:border-slate-500 text-xs font-medium text-white whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          Track Application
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

      {showAdd && (
        <form onSubmit={handleAddApp} className="glass-surface rounded-xl p-6 space-y-4">
          <h2 className="font-display text-base font-semibold text-white">
            Log Internship or Job Application
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <input
              type="text"
              required
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              placeholder="Company"
              aria-label="Company"
              className="px-3.5 py-2 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white"
            />
            <input
              type="text"
              required
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder="Role Title"
              aria-label="Role Title"
              className="px-3.5 py-2 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white"
            />
            <select
              value={type}
              onChange={(e) => setType(e.target.value as ApplicationDoc['type'])}
              aria-label="Application Type"
              className="px-3.5 py-2 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white"
            >
              <option value="Internship">Internship</option>
              <option value="Full-Time">Full-Time</option>
              <option value="Co-op">Co-op</option>
            </select>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Location"
              aria-label="Location"
              className="px-3.5 py-2 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white"
            />
          </div>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Notes or referral contact (optional)"
            aria-label="Notes"
            className="w-full px-3.5 py-2 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="px-3 py-2 text-xs text-slate-400 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white"
            >
              Save Application
            </button>
          </div>
        </form>
      )}

      {/* Application Tracker Table */}
      {applications.length === 0 ? (
        <EmptyStateCard
          title="No applications tracked yet"
          description="Log your first target internship or full-time role to tailor your resume and track interview feedback."
          actionLabel="Track First Application"
          onAction={() => setShowAdd(true)}
        />
      ) : (
        <div className="glass-surface rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-800/80 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Briefcase className="w-4 h-4 text-blue-400" aria-hidden="true" />
              <h2 className="font-display text-lg font-semibold text-white">Application Pipeline</h2>
            </div>
            <span className="font-mono text-xs text-slate-400 tabular-nums">
              {applications.length} listings
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800/80 text-xs text-slate-400">
                  <th className="py-3 px-6 font-medium">Role &amp; Company</th>
                  <th className="py-3 px-4 font-medium">Type</th>
                  <th className="py-3 px-4 font-medium">Resume Version</th>
                  <th className="py-3 px-4 font-medium">Reminder</th>
                  <th className="py-3 px-4 font-medium text-right">Skill Match</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-6 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 text-sm">
                {applications.map((app) => (
                  <tr key={app.id} className="hover:bg-slate-900/40">
                    <td className="py-3.5 px-6">
                      <p className="font-medium text-white">{app.role}</p>
                      <p className="text-xs text-slate-400">
                        {app.company} · {app.workMode || app.location || 'Remote'}
                        {app.isDemo ? ' · Demo Data' : ''}
                      </p>
                      {app.matchReason && (
                        <p className="text-[11px] text-emerald-300/90 mt-0.5">{app.matchReason}</p>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-300">{app.type}</td>
                    <td className="py-3.5 px-4">
                      <select
                        aria-label={`Attached resume version for ${app.role}`}
                        value={app.attachedResumeVersionId || ''}
                        onChange={(e) =>
                          updateApplication(app.id, {
                            attachedResumeVersionId: e.target.value || undefined,
                          })
                        }
                        className="px-2 py-1 rounded-md bg-slate-900 border border-slate-700 text-xs text-slate-200 max-w-[140px]"
                      >
                        <option value="">Default Resume</option>
                        {(profile.resumeVersions || []).map((rv) => (
                          <option key={rv.id} value={rv.id}>
                            {rv.roleTrack}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3.5 px-4">
                      <input
                        type="date"
                        aria-label={`Follow-up reminder for ${app.role}`}
                        value={app.reminderDate || ''}
                        onChange={(e) =>
                          updateApplication(app.id, { reminderDate: e.target.value })
                        }
                        className="px-2 py-1 rounded-md bg-slate-900 border border-slate-700 text-xs text-slate-200"
                      />
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs font-semibold text-blue-400 tabular-nums">
                      {app.matchScore}%
                    </td>
                    <td className="py-3.5 px-4">
                      <select
                        aria-label={`Status for ${app.role} at ${app.company}`}
                        value={app.status}
                        disabled={app.status === 'Archived'}
                        onChange={(e) =>
                          updateApplication(app.id, {
                            status: e.target.value as ApplicationDoc['status'],
                          })
                        }
                        className="px-2.5 py-1 rounded-md bg-slate-900 border border-slate-700 text-xs text-slate-200 disabled:opacity-50"
                      >
                        {STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3.5 px-6 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedAppId((prev) => (prev === app.id ? null : app.id));
                            setTailorError(null);
                            setTailorMeta(null);
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1 rounded-md border border-slate-700 hover:border-blue-500/50 text-xs text-slate-200 whitespace-nowrap"
                        >
                          <FileText className="w-3 h-3" aria-hidden="true" />
                          Tailor Resume
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setTargetRole(app.role);
                            setTargetCompany(app.company);
                            setLinkedAppId(app.id);
                          }}
                          className="px-3 py-1 rounded-md bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/35 text-xs text-blue-300 whitespace-nowrap"
                        >
                          Prep Interview
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Role-Specific Application Tailoring Panel */}
      {selectedApp && (
        <div className="glass-elevated rounded-xl p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-xs font-mono text-blue-400">Role Tailoring Studio</p>
              <h2 className="font-display text-lg font-semibold text-white">
                {selectedApp.role} @ {selectedApp.company}
              </h2>
              <p className="text-xs text-slate-400">
                AI-generated content — review before using. Never fabricates unverified experience.
              </p>
            </div>
            <button
              type="button"
              onClick={handleTailorApplication}
              disabled={tailorLoading || aiUnavailable}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-xs font-semibold text-white whitespace-nowrap"
            >
              {tailorLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              {tailorLoading ? 'Tailoring Materials...' : 'Generate Tailored Resume & Cover Letter'}
            </button>
          </div>

          <div>
            <label htmlFor="job-desc-input" className="block text-xs font-medium text-slate-300 mb-1">
              Optional Job Description / Key Requirements
            </label>
            <textarea
              id="job-desc-input"
              rows={3}
              value={jobDescInput}
              onChange={(e) => setJobDescInput(e.target.value)}
              placeholder="Paste the posting requirements or key stack here for higher keyword accuracy..."
              className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950/80 border border-slate-700 text-xs text-white"
            />
          </div>

          {tailorError ? (
            <ErrorRetryCard
              error={tailorError}
              title="Could not tailor application materials"
              onRetry={handleTailorApplication}
            />
          ) : null}

          {tailorLoading && <ModuleSkeleton rows={2} />}

          {tailorMeta?.grounding && (
            <AiGroundingCard
              title="Why these tailored materials fit"
              grounding={tailorMeta.grounding}
              onRegenerate={handleTailorApplication}
              regenerating={tailorLoading}
              sourceModule="jobs"
              isDemoResult={tailorDemoAi}
            />
          )}

          {tailorMeta?.matchedKeywords && tailorMeta.matchedKeywords.length > 0 && (
            <p className="text-xs text-slate-300">
              <span className="font-semibold text-emerald-400">Matched Keywords: </span>
              {tailorMeta.matchedKeywords.join(' · ')}
            </p>
          )}

          {(selectedApp.tailoredResume || selectedApp.coverLetter) && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2">
              <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2">
                <p className="text-xs font-semibold text-blue-300">
                  Saved Tailored Resume Summary &amp; Bullets
                </p>
                <p className="text-xs text-slate-200 whitespace-pre-wrap leading-relaxed">
                  {selectedApp.tailoredResume}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2">
                <p className="text-xs font-semibold text-violet-300">Saved Cover Letter Draft</p>
                <p className="text-xs text-slate-200 whitespace-pre-wrap leading-relaxed">
                  {selectedApp.coverLetter}
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* AI Mock Interview Studio */}
      <div className="glass-surface rounded-xl p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400">
              <MessageSquareCode className="w-4 h-4" aria-hidden="true" />
              <span className="text-xs font-semibold">AI Mock Interview Studio</span>
            </div>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white mt-1">
              Resume-Grounded Technical, HR &amp; Coding Practice
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              placeholder="Target Role"
              aria-label="Target Role"
              className="px-3 py-2 cos-input text-xs"
            />
            <input
              type="text"
              value={targetCompany}
              onChange={(e) => setTargetCompany(e.target.value)}
              placeholder="Company"
              aria-label="Company"
              className="px-3 py-2 cos-input text-xs"
            />
            <button
              type="button"
              onClick={handleGenerateQuestions}
              disabled={questionsLoading || aiUnavailable}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-xs font-semibold text-white whitespace-nowrap"
            >
              {questionsLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
              Generate Questions
            </button>
          </div>
        </div>

        {/* Interview Prep Progress & Category Selector */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center cos-inset rounded-xl p-4">
          <div className="lg:col-span-6 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-900 dark:text-white">
                Interview Prep Progress
              </span>
              <span className="font-mono text-blue-600 dark:text-blue-300 tabular-nums">
                {totalMockSessions} mock session{totalMockSessions === 1 ? '' : 's'}
                {totalMockSessions > 0 ? ` · Avg ${avgMockScore}/100` : ''} · {interviewPrepPercent}%
              </span>
            </div>
            <div
              role="progressbar"
              aria-label="Interview preparation progress"
              aria-valuenow={interviewPrepPercent}
              aria-valuemin={0}
              aria-valuemax={100}
              className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-900 overflow-hidden"
            >
              <div
                className="h-full bg-emerald-500 transition-all duration-300"
                style={{ width: `${Math.max(4, interviewPrepPercent)}%` }}
              />
            </div>
          </div>

          <div className="lg:col-span-6 flex flex-wrap items-center lg:justify-end gap-1.5" role="group" aria-label="Interview question category">
            {(['Mix', 'Technical', 'HR', 'Role-Specific', 'Coding'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                aria-pressed={interviewCategory === cat}
                onClick={() => setInterviewCategory(cat)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium border transition-colors ${
                  interviewCategory === cat
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-white dark:bg-slate-900/80 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {interviewError ? (
          <ErrorRetryCard
            error={interviewError}
            title="Mock interview action failed"
            onRetry={handleGenerateQuestions}
          />
        ) : null}

        {questionsLoading && <ModuleSkeleton rows={2} />}

        {interviewDemoAi && questions.length > 0 && !questionsLoading && <DemoAiBanner />}

        {questions.length > 0 && !questionsLoading && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 space-y-2">
              {questions.map((q, idx) => (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => {
                    setActiveQIndex(idx);
                    setEvalResult(null);
                  }}
                  className={`w-full p-3.5 rounded-lg border text-left transition-colors ${
                    activeQIndex === idx
                      ? 'bg-blue-600/20 border-blue-500/50 text-white'
                      : 'bg-slate-900/50 border-slate-800 text-slate-300 hover:text-white'
                  }`}
                >
                  <p className="text-[11px] font-mono text-blue-400">
                    Q{idx + 1} · {q.type}
                  </p>
                  <p className="text-xs font-medium mt-1 line-clamp-2">{q.question}</p>
                </button>
              ))}
            </div>

            <div className="lg:col-span-7 space-y-4">
              {questions[activeQIndex] && (
                <div className="p-5 rounded-xl bg-[#080D1A] border border-slate-800 space-y-4">
                  <div>
                    <p className="text-xs text-blue-400 font-medium">
                      {questions[activeQIndex].type} Question
                    </p>
                    <p className="text-base font-semibold text-white mt-1">
                      {questions[activeQIndex].question}
                    </p>
                    <p className="text-xs text-slate-400 mt-1">
                      Interviewer Focus: {questions[activeQIndex].focusHint}
                    </p>
                  </div>

                  <form onSubmit={handleEvaluateAnswer} className="space-y-3">
                    <textarea
                      rows={5}
                      value={answerText}
                      onChange={(e) => setAnswerText(e.target.value)}
                      placeholder="Write your structured answer (use concrete metrics, architecture choices, and tradeoffs)..."
                      aria-label="Mock interview answer"
                      className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-blue-500"
                    />
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={evalLoading || !answerText.trim() || aiUnavailable}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-60 text-xs font-semibold text-white"
                      >
                        {evalLoading ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                        ) : (
                          <Send className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        Evaluate My Answer
                      </button>
                    </div>
                  </form>

                  {evalResult && (
                    <div className="pt-4 border-t border-slate-800 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-300">
                          AI Evaluation · Review before relying on score
                        </span>
                        <span className="font-mono text-lg font-bold text-emerald-400 tabular-nums">
                          {evalResult.score}/100
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        <div>
                          <p className="font-semibold text-emerald-400 mb-1">Strengths</p>
                          <ul className="space-y-1 text-slate-300">
                            {evalResult.strengths.map((s, i) => (
                              <li key={i}>· {s}</li>
                            ))}
                          </ul>
                        </div>
                        <div>
                          <p className="font-semibold text-amber-400 mb-1">Improvements</p>
                          <ul className="space-y-1 text-slate-300">
                            {evalResult.improvements.map((imp, i) => (
                              <li key={i}>· {imp}</li>
                            ))}
                          </ul>
                        </div>
                      </div>
                      <p className="text-xs text-slate-300 bg-slate-900/70 p-3 rounded-lg border border-slate-800">
                        <span className="text-blue-400 font-semibold">Model Answer Upgrade: </span>
                        {evalResult.modelAnswerTip}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Saved Mock Interview Feedback History */}
        {(linkedApp?.interviewFeedbackHistory?.length ||
          applications.some((a) => (a.interviewFeedbackHistory?.length ?? 0) > 0)) && (
          <div className="pt-4 border-t border-slate-800/80 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Saved Interview Feedback History
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {(linkedApp?.interviewFeedbackHistory ||
                applications.flatMap((a) => a.interviewFeedbackHistory || [])
              )
                .slice(0, 4)
                .map((item, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 rounded-lg bg-slate-950/60 border border-slate-800 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono text-slate-400">{item.date}</span>
                      <span className="font-mono font-semibold text-emerald-400 tabular-nums">
                        {item.score}/100
                      </span>
                    </div>
                    <p className="text-xs font-medium text-white line-clamp-1">{item.question}</p>
                    <p className="text-xs text-slate-300 line-clamp-2">{item.summary}</p>
                  </div>
                ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
