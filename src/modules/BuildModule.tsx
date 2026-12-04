import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Circle,
  ExternalLink,
  FolderGit2,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useCareer } from '../context/CareerContext';
import { generateAiProjects } from '../lib/api';
import { AiGroundingCard } from '../components/AiGroundingCard';
import { EmptyStateCard, ErrorRetryCard, ModuleSkeleton } from '../components/StateNotice';
import type { AiGroundingMeta } from '../types/career';

export function BuildModule() {
  const { profile, projects, addProject, updateProject, deleteProject, addAchievement } = useCareer();

  const [focusArea, setFocusArea] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<unknown>(null);
  const [grounding, setGrounding] = useState<AiGroundingMeta | undefined>(undefined);
  const [ideas, setIdeas] = useState<
    Array<{
      title: string;
      description: string;
      techStack: string[];
      roadmapSteps: string[];
      acceptanceCriteria?: string[];
      impactPitch: string;
    }>
  >([]);

  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customTitle, setCustomTitle] = useState('');
  const [customDesc, setCustomDesc] = useState('');
  const [customStack, setCustomStack] = useState('Python, TypeScript, React');
  const [customGithub, setCustomGithub] = useState('');

  if (!profile) return null;

  const handleGenerateIdeas = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await generateAiProjects(profile, focusArea);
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
  };

  const handleCreateCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (customTitle.trim().length < 2 || customDesc.trim().length < 5) return;
    await addProject({
      title: customTitle.trim(),
      description: customDesc.trim(),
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
      githubUrl: customGithub.trim(),
      liveDemoUrl: '',
      status: 'Building',
      aiGenerated: false,
    });
    setCustomTitle('');
    setCustomDesc('');
    setCustomGithub('');
    setShowCustomForm(false);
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
          <input
            type="text"
            value={customStack}
            onChange={(e) => setCustomStack(e.target.value)}
            placeholder="Tech Stack (comma separated)"
            className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white"
          />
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
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={focusArea}
            onChange={(e) => setFocusArea(e.target.value)}
            placeholder="Optional focus (e.g., RAG evaluation, healthcare AI, real-time collaborative app)..."
            className="flex-1 px-4 py-2.5 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white focus:outline-none focus:border-blue-500"
          />
          <button
            type="submit"
            disabled={aiLoading}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-sm font-semibold text-white whitespace-nowrap shrink-0"
          >
            {aiLoading ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Sparkles className="w-4 h-4" aria-hidden="true" />}
            {aiLoading ? 'Architecting Ideas...' : 'Generate AI Project Ideas'}
          </button>
        </div>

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
        />
      )}

      {ideas.length > 0 && !aiLoading && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {ideas.map((idea) => (
            <div key={idea.title} className="glass-elevated rounded-xl p-6 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <p className="text-xs font-medium text-blue-400">AI Project Blueprint</p>
                <h3 className="font-display text-lg font-semibold text-white">{idea.title}</h3>
                <p className="text-sm text-slate-300 leading-relaxed">{idea.description}</p>
                <p className="text-xs text-slate-400">
                  <span className="text-slate-200 font-medium">Stack: </span>
                  {idea.techStack.join(' · ')}
                </p>
                <div className="space-y-1 pt-1">
                  <p className="text-xs font-semibold text-slate-300">Build Roadmap:</p>
                  <ol className="space-y-1 text-xs text-slate-400 list-decimal list-inside">
                    {idea.roadmapSteps.map((st, idx) => (
                      <li key={idx}>{st}</li>
                    ))}
                  </ol>
                </div>
                {idea.acceptanceCriteria && idea.acceptanceCriteria.length > 0 && (
                  <div className="space-y-1 pt-1">
                    <p className="text-xs font-semibold text-emerald-300">Acceptance Criteria:</p>
                    <ul className="space-y-1 text-xs text-slate-300">
                      {idea.acceptanceCriteria.map((ac, idx) => (
                        <li key={idx}>· {ac}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => handleAdoptIdea(idea)}
                className="w-full py-2.5 rounded-lg bg-blue-600/25 hover:bg-blue-600/35 border border-blue-500/40 text-xs font-semibold text-blue-200 transition-colors"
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
            {projects.map((proj) => (
              <div key={proj.id} className="glass-surface rounded-xl p-6 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs text-slate-400">
                      {proj.aiGenerated ? 'AI Blueprint' : 'Student Build'} · {proj.status}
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
                      onClick={() => deleteProject(proj.id)}
                      aria-label={`Delete ${proj.title}`}
                      className="p-1.5 text-slate-500 hover:text-rose-400"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <p className="text-sm text-slate-300 leading-relaxed">{proj.description}</p>

                <p className="text-xs text-slate-400">
                  <span className="text-slate-200 font-medium">Tech Stack: </span>
                  {proj.techStack.join(' · ')}
                </p>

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

                {proj.githubChecklist && proj.githubChecklist.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold text-blue-300">GitHub Ship Checklist</p>
                    <div className="space-y-1.5">
                      {proj.githubChecklist.map((item, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            const nextChecklist = proj.githubChecklist!.map((c, cIdx) =>
                              cIdx === idx ? { ...c, done: !c.done } : c
                            );
                            updateProject(proj.id, { githubChecklist: nextChecklist });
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
                  </div>
                )}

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
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
