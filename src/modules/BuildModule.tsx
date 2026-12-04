import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Circle,
  ExternalLink,
  FolderGit2,
  Loader2,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useCareer } from '../context/CareerContext';
import { generateAiProjects, reviewProjectProof } from '../lib/api';
import { computeProjectProofStrength, deriveProjectProofSignals } from '../lib/demoSeed';
import { AiGroundingCard } from '../components/AiGroundingCard';
import {
  AiSetupNotice,
  ConfirmDialog,
  EmptyStateCard,
  ErrorRetryCard,
  ModuleSkeleton,
} from '../components/StateNotice';
import type { AiGroundingMeta, ChecklistItem, ProjectDoc, ProjectProofSignals } from '../types/career';

const PROOF_SIGNAL_LABELS: Array<{ key: keyof ProjectProofSignals; label: string }> = [
  { key: 'workingImplementation', label: 'Working implementation' },
  { key: 'publicRepo', label: 'Public GitHub repo' },
  { key: 'documentation', label: 'Architecture README' },
  { key: 'tests', label: 'Automated tests' },
  { key: 'deployment', label: 'Live deployment' },
  { key: 'measurableResults', label: 'Measured benchmarks' },
  { key: 'mediaOrDemo', label: 'Demo / walkthrough' },
  { key: 'problemExplanation', label: 'Problem clarity' },
];

type ChecklistTabKey = 'github' | 'readme' | 'testing' | 'deployment';

export function BuildModule() {
  const {
    profile,
    isDemoMode,
    apiHealth,
    recheckApiHealth,
    enterDemoMode,
    projects,
    addProject,
    updateProject,
    deleteProject,
    addAchievement,
    updateLastActiveSession,
  } = useCareer();

  const [focusArea, setFocusArea] = useState('');
  const [selectedDifficulty, setSelectedDifficulty] = useState<
    'All' | 'Beginner' | 'Intermediate' | 'Advanced'
  >('All');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<unknown>(null);
  const [grounding, setGrounding] = useState<AiGroundingMeta | undefined>(undefined);
  const [isDemoAi, setIsDemoAi] = useState(false);
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [checklistTabs, setChecklistTabs] = useState<Record<string, ChecklistTabKey>>({});
  const [expandedProofId, setExpandedProofId] = useState<string | null>(null);
  const [confirmDeleteProject, setConfirmDeleteProject] = useState<{
    id: string;
    title: string;
  } | null>(null);
  const [ideas, setIdeas] = useState<
    Array<{
      title: string;
      difficulty?: 'Beginner' | 'Intermediate' | 'Advanced';
      problemStatement?: string;
      description: string;
      techStack: string[];
      skillsGained?: string[];
      expectedOutcome?: string;
      roadmapSteps: string[];
      acceptanceCriteria?: string[];
      githubDocSuggestions?: string[];
      impactPitch: string;
    }>
  >([]);

  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customTitle, setCustomTitle] = useState('');
  const [customDesc, setCustomDesc] = useState('');
  const [customPurpose, setCustomPurpose] = useState('');
  const [customStack, setCustomStack] = useState('Python, TypeScript, React');
  const [customGithub, setCustomGithub] = useState('');

  if (!profile) return null;

  const aiUnavailable = !isDemoMode && !apiHealth.checking && !apiHealth.aiConfigured;

  const handleGenerateIdeas = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (aiUnavailable) return;
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await generateAiProjects(profile, focusArea, {
        isDemoMode,
        difficulty: selectedDifficulty,
      });
      setIsDemoAi(Boolean(res.isDemoResult || isDemoMode));
      setIdeas(res.projects || []);
      setGrounding(res.grounding);
    } catch (err) {
      setAiError(err);
    } finally {
      setAiLoading(false);
    }
  };

  const handleAdoptIdea = async (idea: (typeof ideas)[number]) => {
    await addProject({
      title: idea.title,
      description: idea.description,
      problemStatement: idea.problemStatement,
      careerPurpose: idea.impactPitch || `Demonstrates core ${profile.careerGoal} proof.`,
      skillsDemonstrated: idea.techStack.slice(0, 4),
      skillsGained: idea.skillsGained || idea.techStack.slice(0, 4),
      expectedOutcome: idea.expectedOutcome,
      githubDocSuggestions: idea.githubDocSuggestions,
      difficulty: idea.difficulty || (selectedDifficulty === 'All' ? 'Intermediate' : selectedDifficulty),
      estimatedTimeline: '2–3 weeks',
      techStack: idea.techStack,
      roadmapSteps: idea.roadmapSteps,
      acceptanceCriteria: idea.acceptanceCriteria || [
        'End-to-end working demo deployed and reachable',
        'Automated test suite passing with clear README setup',
      ],
      githubChecklist: [
        { label: 'Architecture README + setup instructions', done: false },
        { label: 'Core tests / evaluation script passing', done: false },
        { label: 'Live demo URL or recorded walkthrough added', done: false },
      ],
      readmeChecklist: [
        { label: 'Problem & motivation explained cleanly', done: false },
        { label: 'Architecture diagram & local setup guide', done: false },
      ],
      testingChecklist: [{ label: 'Automated tests or benchmark script', done: false }],
      deploymentChecklist: [
        { label: 'Public GitHub repo link attached', done: Boolean(profile.githubUrl) },
        { label: 'Live demo URL or walkthrough', done: false },
      ],
      githubUrl: profile.githubUrl || '',
      liveDemoUrl: '',
      status: 'Planned',
      aiGenerated: true,
    });
    await addAchievement({
      title: `Project Blueprint Added: ${idea.title}`,
      category: 'Build',
      description: 'Added an AI-architected project blueprint to your portfolio.',
      points: 50,
    });
    await updateLastActiveSession({
      module: 'build',
      label: `Added project blueprint: ${idea.title}`,
      detail: 'Verify initial README and repository checklists',
    });
  };

  const handleCreateCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (customTitle.trim().length < 2 || customDesc.trim().length < 5) return;
    await addProject({
      title: customTitle.trim(),
      description: customDesc.trim(),
      careerPurpose: customPurpose.trim() || `Portfolio evidence for ${profile.careerGoal}.`,
      skillsDemonstrated: customStack
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 6),
      difficulty: 'Intermediate',
      estimatedTimeline: '2 weeks',
      techStack: customStack
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 15),
      roadmapSteps: [
        'Setup repository & architecture',
        'Implement core API / user flow',
        'Add tests, benchmark metrics & deploy',
      ],
      acceptanceCriteria: [
        'Core flow verified end-to-end',
        'README documents architecture and tradeoffs',
      ],
      githubChecklist: [
        { label: 'Clean README with architecture overview', done: false },
        { label: 'Tests passing in repository', done: false },
        { label: 'Live demo link added', done: false },
      ],
      readmeChecklist: [
        { label: 'Problem statement & setup instructions', done: false },
      ],
      testingChecklist: [{ label: 'Core tests passing', done: false }],
      deploymentChecklist: [
        { label: 'Public GitHub link attached', done: Boolean(customGithub.trim()) },
      ],
      githubUrl: customGithub.trim(),
      liveDemoUrl: '',
      status: 'Building',
      aiGenerated: false,
    });
    setCustomTitle('');
    setCustomDesc('');
    setCustomPurpose('');
    setCustomGithub('');
    setShowCustomForm(false);
  };

  const handleRunProofReview = async (proj: ProjectDoc) => {
    setReviewingId(proj.id);
    setAiError(null);
    const signals = deriveProjectProofSignals(proj);
    try {
      const res =
        typeof reviewProjectProof === 'function'
          ? await reviewProjectProof(
              profile,
              {
                title: proj.title,
                description: proj.description,
                techStack: proj.techStack,
                githubUrl: proj.githubUrl,
                liveDemoUrl: proj.liveDemoUrl,
                proofSignals: signals,
              },
              { isDemoMode }
            )
          : {
              reviewNotes: ['Verify README architecture diagram and automated tests.'],
              portfolioDescription: proj.description,
              interviewTalkingPoints: [`Walk through architecture tradeoffs in ${proj.title}.`],
              resumeBullets: [`Built ${proj.title} using ${proj.techStack.join(', ')}.`],
            };
      await updateProject(proj.id, {
        proofSignals: signals,
        projectReviewNotes: res.reviewNotes,
        portfolioDescription: res.portfolioDescription,
        interviewTalkingPoints: res.interviewTalkingPoints,
        resumeBullets: res.resumeBullets,
      });
      setExpandedProofId(proj.id);
      await updateLastActiveSession({
        module: 'build',
        label: `Reviewed project proof: ${proj.title}`,
        detail: `${computeProjectProofStrength(proj)}/100 Proof Strength`,
      });
    } catch (err) {
      setAiError(err);
    } finally {
      setReviewingId(null);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono text-blue-400">04. Build &amp; Showcase</p>
          <h1 className="font-display text-2xl font-bold text-white mt-1">
            Proof-of-Work Studio, Acceptance Criteria &amp; GitHub Checklists
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Turn target skills into shipped repositories with measurable benchmarks and live demos.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCustomForm((v) => !v)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-700 hover:border-slate-500 text-xs font-medium text-white whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          Add Custom Project
        </button>
      </div>

      {!profile.githubUrl && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-950/25 px-4 py-3 text-xs text-amber-200 flex items-center gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>
            No GitHub profile linked yet. Add repository URLs to your project cards (or in Identity) so recruiters can verify your code.
          </span>
        </div>
      )}

      {showCustomForm && (
        <form onSubmit={handleCreateCustom} className="glass-surface rounded-xl p-6 space-y-4">
          <h2 className="font-display text-base font-semibold text-white">Add Portfolio Project</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <input
              type="text"
              required
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
              placeholder="Project Title"
              className="px-3.5 py-2.5 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white"
            />
            <input
              type="url"
              value={customGithub}
              onChange={(e) => setCustomGithub(e.target.value)}
              placeholder="GitHub Repository URL (optional)"
              className="px-3.5 py-2.5 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white"
            />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <input
              type="text"
              value={customStack}
              onChange={(e) => setCustomStack(e.target.value)}
              placeholder="Tech Stack (comma separated)"
              className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white"
            />
            <input
              type="text"
              value={customPurpose}
              onChange={(e) => setCustomPurpose(e.target.value)}
              placeholder="Career purpose (why it matters for your target role)"
              className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white"
            />
          </div>
          <textarea
            rows={2}
            required
            value={customDesc}
            onChange={(e) => setCustomDesc(e.target.value)}
            placeholder="Concise project description and measurable outcome..."
            className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCustomForm(false)}
              className="px-4 py-2 rounded-lg text-xs text-slate-400 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white"
            >
              Save Project
            </button>
          </div>
        </form>
      )}

      {/* AI Project Generator */}
      <form onSubmit={handleGenerateIdeas} className="glass-surface rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
            Project Difficulty Level:
          </span>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Project difficulty filter">
            {(['All', 'Beginner', 'Intermediate', 'Advanced'] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                aria-pressed={selectedDifficulty === lvl}
                onClick={() => setSelectedDifficulty(lvl)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium border transition-colors ${
                  selectedDifficulty === lvl
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-slate-100 dark:bg-slate-900/80 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={focusArea}
            onChange={(e) => setFocusArea(e.target.value)}
            placeholder="Optional focus (e.g., RAG evaluation, healthcare AI, real-time collaborative app)..."
            className="flex-1 px-4 py-2.5 cos-input text-sm"
          />
          <button
            type="submit"
            disabled={aiLoading || aiUnavailable}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-sm font-semibold text-white whitespace-nowrap shrink-0"
          >
            {aiLoading ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Sparkles className="w-4 h-4" aria-hidden="true" />}
            {aiLoading ? 'Architecting Ideas...' : 'Generate AI Project Ideas'}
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

        {aiError ? <ErrorRetryCard error={aiError} onRetry={() => handleGenerateIdeas()} /> : null}
      </form>

      {aiLoading && <ModuleSkeleton rows={3} />}

      {grounding && (
        <AiGroundingCard
          title="Why these project blueprints close your role gaps"
          grounding={grounding}
          onRegenerate={() => handleGenerateIdeas()}
          regenerating={aiLoading}
          sourceModule="build"
          isDemoResult={isDemoAi}
        />
      )}

      {ideas.length > 0 && !aiLoading && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {ideas.map((idea) => (
            <div key={idea.title} className="glass-elevated rounded-xl p-6 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-medium text-blue-600 dark:text-blue-400">AI Project Blueprint</p>
                  {idea.difficulty && (
                    <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-violet-500/15 border border-violet-500/35 text-violet-700 dark:text-violet-300">
                      {idea.difficulty}
                    </span>
                  )}
                </div>
                <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">{idea.title}</h3>
                {idea.problemStatement && (
                  <p className="text-xs text-amber-700 dark:text-amber-300 leading-relaxed">
                    <strong>Problem:</strong> {idea.problemStatement}
                  </p>
                )}
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{idea.description}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  <span className="text-slate-800 dark:text-slate-200 font-medium">Stack: </span>
                  {idea.techStack.join(' · ')}
                </p>
                {idea.skillsGained && idea.skillsGained.length > 0 && (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    <span className="text-slate-800 dark:text-slate-200 font-medium">Skills Gained: </span>
                    {idea.skillsGained.join(' · ')}
                  </p>
                )}
                {idea.expectedOutcome && (
                  <p className="text-xs text-emerald-700 dark:text-emerald-300">
                    <strong>Expected Outcome:</strong> {idea.expectedOutcome}
                  </p>
                )}
                <div className="space-y-1 pt-1">
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">Build Roadmap:</p>
                  <ol className="space-y-1 text-xs text-slate-600 dark:text-slate-400 list-decimal list-inside">
                    {idea.roadmapSteps.map((st, idx) => (
                      <li key={idx}>{st}</li>
                    ))}
                  </ol>
                </div>
                {idea.acceptanceCriteria && idea.acceptanceCriteria.length > 0 && (
                  <div className="space-y-1 pt-1">
                    <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-300">Acceptance Criteria:</p>
                    <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                      {idea.acceptanceCriteria.map((ac, idx) => (
                        <li key={idx}>· {ac}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {idea.githubDocSuggestions && idea.githubDocSuggestions.length > 0 && (
                  <div className="space-y-1 pt-1">
                    <p className="text-xs font-semibold text-blue-600 dark:text-blue-300">GitHub README Essentials:</p>
                    <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-400">
                      {idea.githubDocSuggestions.map((docItem, idx) => (
                        <li key={idx}>· {docItem}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => handleAdoptIdea(idea)}
                className="w-full py-2.5 rounded-lg bg-blue-600/15 dark:bg-blue-600/25 hover:bg-blue-600/30 border border-blue-500/40 text-xs font-semibold text-blue-700 dark:text-blue-200 transition-colors"
              >
                Add to My Portfolio
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Portfolio Projects */}
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <FolderGit2 className="w-5 h-5 text-blue-400" aria-hidden="true" />
          <h2 className="font-display text-lg font-semibold text-white">Your Portfolio Showcase</h2>
        </div>

        {projects.length === 0 ? (
          <EmptyStateCard
            title="No portfolio projects tracked yet"
            description="Generate AI project blueprints matched to your missing skills or add a project you are already building."
            actionLabel="Generate AI Project Ideas"
            onAction={() => handleGenerateIdeas()}
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {projects.map((proj) => {
              const signals = deriveProjectProofSignals(proj);
              const proofStrength = proj.proofStrengthScore ?? computeProjectProofStrength(proj);
              const activeTab: ChecklistTabKey = checklistTabs[proj.id] || 'github';
              const listMap: Record<ChecklistTabKey, { key: keyof ProjectDoc; items: ChecklistItem[] }> = {
                github: { key: 'githubChecklist', items: proj.githubChecklist || [] },
                readme: { key: 'readmeChecklist', items: proj.readmeChecklist || [] },
                testing: { key: 'testingChecklist', items: proj.testingChecklist || [] },
                deployment: { key: 'deploymentChecklist', items: proj.deploymentChecklist || [] },
              };
              const activeChecklist = listMap[activeTab];
              const isExpanded = expandedProofId === proj.id;

              return (
                <div key={proj.id} className="glass-surface rounded-xl p-6 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs text-slate-400">
                        {proj.aiGenerated ? 'AI Blueprint' : 'Student Build'} · {proj.status}
                        {proj.difficulty ? ` · ${proj.difficulty}` : ''}
                        {proj.estimatedTimeline ? ` · ${proj.estimatedTimeline}` : ''}
                      </p>
                      <h3 className="font-display text-lg font-semibold text-white mt-0.5">{proj.title}</h3>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <select
                        aria-label={`Project status for ${proj.title}`}
                        value={proj.status}
                        onChange={(e) =>
                          updateProject(proj.id, {
                            status: e.target.value as 'Planned' | 'Building' | 'Showcased',
                          })
                        }
                        className="px-2.5 py-1 rounded-md bg-slate-900 border border-slate-700 text-xs text-slate-200"
                      >
                        <option value="Planned">Planned</option>
                        <option value="Building">Building</option>
                        <option value="Showcased">Showcased</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteProject({ id: proj.id, title: proj.title })}
                        aria-label={`Delete ${proj.title}`}
                        className="p-1.5 text-slate-500 hover:text-rose-400"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {/* Proof Strength Score Meter */}
                  <div className="cos-inset rounded-lg p-3 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-white inline-flex items-center gap-1.5">
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                        Proof Strength Score
                      </span>
                      <span className="font-mono font-bold text-blue-300 tabular-nums">
                        {proofStrength} / 100
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-900 overflow-hidden">
                      <div
                        className={`h-full transition-all duration-300 ${
                          proofStrength >= 75
                            ? 'bg-emerald-500'
                            : proofStrength >= 50
                              ? 'bg-blue-500'
                              : 'bg-amber-500'
                        }`}
                        style={{ width: `${proofStrength}%` }}
                      />
                    </div>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {PROOF_SIGNAL_LABELS.map((sig) => (
                        <button
                          key={sig.key}
                          type="button"
                          aria-pressed={signals[sig.key]}
                          onClick={() =>
                            updateProject(proj.id, {
                              proofSignals: { ...signals, [sig.key]: !signals[sig.key] },
                            })
                          }
                          className={`px-2 py-0.5 rounded text-[11px] border transition-colors ${
                            signals[sig.key]
                              ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-200'
                              : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                          }`}
                        >
                          {signals[sig.key] ? '✓ ' : '+ '}
                          {sig.label}
                        </button>
                      ))}
                    </div>
                    {proj.status === 'Showcased' && proofStrength < 60 && (
                      <p className="text-[11px] text-amber-300">
                        Showcase tip: add tests, README benchmarks, or live URL to raise Proof Strength above 60/100.
                      </p>
                    )}
                  </div>

                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{proj.description}</p>
                  {proj.problemStatement && (
                    <p className="text-xs text-amber-700 dark:text-amber-300">
                      <span className="font-medium">Problem Solved: </span>
                      {proj.problemStatement}
                    </p>
                  )}
                  {proj.careerPurpose && (
                    <p className="text-xs text-blue-600 dark:text-blue-300">
                      <span className="text-slate-500 dark:text-slate-400 font-medium">Career impact: </span>
                      {proj.careerPurpose}
                    </p>
                  )}
                  {proj.expectedOutcome && (
                    <p className="text-xs text-emerald-700 dark:text-emerald-300">
                      <span className="font-medium">Expected Outcome: </span>
                      {proj.expectedOutcome}
                    </p>
                  )}

                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    <span className="text-slate-800 dark:text-slate-200 font-medium">Tech Stack: </span>
                    {proj.techStack.join(' · ')}
                  </p>
                  {proj.skillsGained && proj.skillsGained.length > 0 && (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      <span className="text-slate-800 dark:text-slate-200 font-medium">Skills Gained: </span>
                      {proj.skillsGained.join(' · ')}
                    </p>
                  )}

                  {proj.acceptanceCriteria && proj.acceptanceCriteria.length > 0 && (
                    <div className="space-y-1">
                      <p className="text-xs font-semibold text-emerald-300">Acceptance Criteria</p>
                      <ul className="space-y-1 text-xs text-slate-300">
                        {proj.acceptanceCriteria.map((ac, idx) => (
                          <li key={idx}>· {ac}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* 4-Tab Verification Checklists */}
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label={`${proj.title} checklists`}>
                      {(
                        [
                          { id: 'github', label: 'GitHub' },
                          { id: 'readme', label: 'README' },
                          { id: 'testing', label: 'Testing' },
                          { id: 'deployment', label: 'Deployment' },
                        ] as Array<{ id: ChecklistTabKey; label: string }>
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          role="tab"
                          aria-selected={activeTab === tab.id}
                          onClick={() => setChecklistTabs((prev) => ({ ...prev, [proj.id]: tab.id }))}
                          className={`px-2.5 py-1 rounded text-[11px] font-medium border transition-colors ${
                            activeTab === tab.id
                              ? 'bg-blue-600/20 border-blue-500/50 text-white'
                              : 'bg-slate-900/60 border-slate-800 text-slate-400 hover:text-white'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>

                    {activeChecklist.items.length > 0 ? (
                      <div className="space-y-1.5">
                        {activeChecklist.items.map((item, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => {
                              const nextChecklist = activeChecklist.items.map((c, cIdx) =>
                                cIdx === idx ? { ...c, done: !c.done } : c
                              );
                              updateProject(proj.id, {
                                [activeChecklist.key]: nextChecklist,
                              } as Partial<ProjectDoc>);
                            }}
                            className="w-full flex items-center gap-2 text-left text-xs text-slate-300 hover:text-white"
                          >
                            {item.done ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
                            ) : (
                              <Circle className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
                            )}
                            <span className={item.done ? 'line-through text-slate-500' : ''}>{item.label}</span>
                          </button>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[11px] text-slate-400">
                        No custom checklist items in this tab yet. Toggle Proof Signals above or run Project Proof Review.
                      </p>
                    )}
                  </div>

                  {/* Project Proof Review & Exportable Story */}
                  <div className="pt-2 border-t border-slate-800/80 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => handleRunProofReview(proj)}
                        disabled={reviewingId === proj.id}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/40 text-xs font-medium text-blue-200 disabled:opacity-60"
                      >
                        {reviewingId === proj.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                        ) : (
                          <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        {reviewingId === proj.id ? 'Reviewing Proof...' : 'Run Project Proof Review'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setExpandedProofId(isExpanded ? null : proj.id)}
                        className="text-xs text-slate-300 hover:text-white"
                      >
                        {isExpanded ? 'Hide Talking Points' : 'Resume Bullets & Talking Points'}
                      </button>
                    </div>

                    {isExpanded && (
                      <div className="cos-inset rounded-lg p-3.5 space-y-2.5 text-xs">
                        {proj.projectReviewNotes && proj.projectReviewNotes.length > 0 && (
                          <div>
                            <span className="font-semibold text-amber-300 block mb-0.5">Proof Review Notes</span>
                            <ul className="space-y-1 text-slate-300">
                              {proj.projectReviewNotes.map((n, i) => (
                                <li key={i}>· {n}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                        {proj.resumeBullets && proj.resumeBullets.length > 0 && (
                          <div>
                            <span className="font-semibold text-emerald-300 block mb-0.5">Resume Bullets</span>
                            <ul className="space-y-1 text-slate-200">
                              {proj.resumeBullets.map((b, i) => (
                                <li key={i}>· {b}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                        {proj.interviewTalkingPoints && proj.interviewTalkingPoints.length > 0 && (
                          <div>
                            <span className="font-semibold text-blue-300 block mb-0.5">Interview Talking Points</span>
                            <ul className="space-y-1 text-slate-300">
                              {proj.interviewTalkingPoints.map((tp, i) => (
                                <li key={i}>· {tp}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="pt-3 border-t border-slate-800/80 space-y-2">
                    <div className="flex items-center gap-2">
                      <input
                        type="url"
                        aria-label={`GitHub URL for ${proj.title}`}
                        value={proj.githubUrl || ''}
                        onChange={(e) => updateProject(proj.id, { githubUrl: e.target.value })}
                        placeholder="https://github.com/username/repo"
                        className="flex-1 px-3 py-1.5 rounded-lg bg-slate-950/80 border border-slate-800 text-xs text-slate-200"
                      />
                      {proj.githubUrl && (
                        <a
                          href={proj.githubUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300 whitespace-nowrap"
                        >
                          Repo <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                        </a>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="url"
                        aria-label={`Live Demo URL for ${proj.title}`}
                        value={proj.liveDemoUrl || ''}
                        onChange={(e) => updateProject(proj.id, { liveDemoUrl: e.target.value })}
                        placeholder="https://live-demo.example.com (optional)"
                        className="flex-1 px-3 py-1.5 rounded-lg bg-slate-950/80 border border-slate-800 text-xs text-slate-200"
                      />
                      {proj.liveDemoUrl && (
                        <a
                          href={proj.liveDemoUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-cyan-400 hover:text-cyan-300 whitespace-nowrap"
                        >
                          Live <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(confirmDeleteProject)}
        title="Delete Portfolio Project?"
        description={`Remove "${confirmDeleteProject?.title ?? ''}" and its GitHub checklist from your CareerOS portfolio?`}
        confirmLabel="Delete Project"
        onConfirm={async () => {
          if (confirmDeleteProject) {
            await deleteProject(confirmDeleteProject.id);
            setConfirmDeleteProject(null);
          }
        }}
        onCancel={() => setConfirmDeleteProject(null)}
      />
    </div>
  );
}
