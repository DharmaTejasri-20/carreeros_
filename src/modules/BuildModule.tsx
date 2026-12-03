import React, { useState } from 'react';
import { ExternalLink, FolderGit2, Loader2, Plus, Sparkles, Trash2 } from 'lucide-react';
import { useCareer } from '../context/CareerContext';
import { generateAiProjects } from '../lib/api';

export function BuildModule() {
  const { profile, projects, addProject, updateProject, deleteProject, addAchievement } = useCareer();

  const [focusArea, setFocusArea] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [ideas, setIdeas] = useState<
    Array<{
      title: string;
      description: string;
      techStack: string[];
      roadmapSteps: string[];
      impactPitch: string;
    }>
  >([]);

  // Manual project modal/form toggle
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customTitle, setCustomTitle] = useState('');
  const [customDesc, setCustomDesc] = useState('');
  const [customStack, setCustomStack] = useState('Python, TypeScript, React');
  const [customGithub, setCustomGithub] = useState('');

  if (!profile) return null;

  const handleGenerateIdeas = async (e: React.FormEvent) => {
    e.preventDefault();
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await generateAiProjects(profile, focusArea);
      setIdeas(res.projects || []);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Project generator failed.');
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
      githubUrl: profile.githubUrl || '',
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
      roadmapSteps: ['Setup repository & architecture', 'Implement core feature', 'Test & deploy showcase'],
      githubUrl: customGithub.trim(),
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
          <p className="text-xs font-mono text-blue-400">04. Build & Showcase</p>
          <h1 className="font-display text-2xl font-bold text-white mt-1">
            AI Project Architect & Portfolio Showcase
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Generate high-signal project blueprints, track build milestones, and showcase GitHub repos.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCustomForm((v) => !v)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-700 hover:border-slate-500 text-xs font-medium text-white whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Custom Project
        </button>
      </div>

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
              type="text"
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
            placeholder="Concise project description and outcome..."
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
            {aiLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {aiLoading ? 'Architecting Ideas...' : 'Generate AI Project Ideas'}
          </button>
        </div>

        {aiError && (
          <div className="rounded-lg bg-rose-950/60 border border-rose-500/40 px-4 py-3 text-sm text-rose-200">
            {aiError}
          </div>
        )}
      </form>

      {ideas.length > 0 && (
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
          <FolderGit2 className="w-5 h-5 text-blue-400" />
          <h2 className="font-display text-lg font-semibold text-white">Your Portfolio Showcase</h2>
        </div>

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
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <p className="text-sm text-slate-300 leading-relaxed">{proj.description}</p>

              <p className="text-xs text-slate-400">
                <span className="text-slate-200 font-medium">Tech Stack: </span>
                {proj.techStack.join(' · ')}
              </p>

              <div className="space-y-1">
                <p className="text-xs font-semibold text-slate-300">Execution Steps</p>
                <ul className="space-y-1 text-xs text-slate-400">
                  {proj.roadmapSteps.map((s, idx) => (
                    <li key={idx}>· {s}</li>
                  ))}
                </ul>
              </div>

              <div className="pt-3 border-t border-slate-800/80 flex items-center gap-3">
                <input
                  type="url"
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
                    Repo <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
