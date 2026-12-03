import React, { useState } from 'react';
import { Check, FileCheck2, Loader2, Sparkles } from 'lucide-react';
import { useCareer } from '../context/CareerContext';
import { runIdentityAudit } from '../lib/api';
import type { IdentityAuditResult } from '../types/career';

export function IdentityModule() {
  const { profile, projects, updateProfileFields, addAchievement } = useCareer();

  const [resumeSummary, setResumeSummary] = useState(profile?.resumeSummary || '');
  const [linkedinUrl, setLinkedinUrl] = useState(profile?.linkedinUrl || '');
  const [githubUrl, setGithubUrl] = useState(profile?.githubUrl || '');
  const [portfolioBio, setPortfolioBio] = useState(profile?.portfolioBio || '');

  const [auditing, setAuditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [audit, setAudit] = useState<IdentityAuditResult | null>(null);

  if (!profile) return null;

  const handleSaveIdentity = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedNotice(false);
    setError(null);
    try {
      await updateProfileFields({
        resumeSummary: resumeSummary.trim(),
        linkedinUrl: linkedinUrl.trim(),
        githubUrl: githubUrl.trim(),
        portfolioBio: portfolioBio.trim(),
      });
      setSavedNotice(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save identity details.');
    } finally {
      setSaving(false);
    }
  };

  const handleRunAudit = async () => {
    setAuditing(true);
    setError(null);
    try {
      const res = await runIdentityAudit(profile, resumeSummary, githubUrl);
      setAudit(res);
      if (!portfolioBio.trim() && res.professionalBio) {
        setPortfolioBio(res.professionalBio);
      }
      await addAchievement({
        title: `ATS Identity Audit (${res.atsScore}/100)`,
        category: 'Identity',
        description: 'Audited resume alignment, LinkedIn positioning, and GitHub portfolio.',
        points: 55,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Identity audit failed.');
    } finally {
      setAuditing(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono text-blue-400">06. Professional Identity</p>
          <h1 className="font-display text-2xl font-bold text-white mt-1">
            AI Resume, ATS & Portfolio Identity Studio
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Audit ATS alignment, sharpen LinkedIn & GitHub positioning, and generate a crisp professional bio.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRunAudit}
          disabled={auditing}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-xs font-semibold text-white whitespace-nowrap"
        >
          {auditing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          {auditing ? 'Auditing Identity...' : 'Run ATS & Identity Audit'}
        </button>
      </div>

      {error && (
        <div className="rounded-lg bg-rose-950/60 border border-rose-500/40 px-4 py-3 text-sm text-rose-200">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Identity Editor */}
        <form onSubmit={handleSaveIdentity} className="lg:col-span-6 glass-surface rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-white">Resume & Social Profiles</h2>
            <FileCheck2 className="w-4 h-4 text-blue-400" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">LinkedIn URL</label>
              <input
                type="url"
                value={linkedinUrl}
                onChange={(e) => setLinkedinUrl(e.target.value)}
                placeholder="https://linkedin.com/in/..."
                className="w-full px-3 py-2 rounded-lg bg-slate-950/80 border border-slate-700 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">GitHub URL</label>
              <input
                type="url"
                value={githubUrl}
                onChange={(e) => setGithubUrl(e.target.value)}
                placeholder="https://github.com/..."
                className="w-full px-3 py-2 rounded-lg bg-slate-950/80 border border-slate-700 text-xs text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Professional Bio (Portfolio Header)
            </label>
            <textarea
              rows={3}
              value={portfolioBio}
              onChange={(e) => setPortfolioBio(e.target.value)}
              placeholder="Short bio describing your engineering focus..."
              className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Resume Content / Draft Bullets
            </label>
            <textarea
              rows={7}
              value={resumeSummary}
              onChange={(e) => setResumeSummary(e.target.value)}
              placeholder="Paste your resume summary, experience bullets, and project metrics here for ATS analysis..."
              className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white"
            />
          </div>

          <div className="flex items-center justify-between gap-3">
            {savedNotice ? (
              <span className="text-xs text-emerald-400">Saved to CareerOS Profile</span>
            ) : (
              <span className="text-xs text-slate-500">Completeness boosts Readiness Score</span>
            )}
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
              Save Identity
            </button>
          </div>
        </form>

        {/* AI Audit + Live Portfolio Preview */}
        <div className="lg:col-span-6 space-y-6">
          {audit ? (
            <div className="glass-elevated rounded-xl p-6 space-y-5">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-lg font-semibold text-white">ATS Resume Score</h2>
                  <p className="text-xs text-slate-300 mt-0.5">{audit.atsFeedback}</p>
                </div>
                <span className="font-mono text-3xl font-bold text-blue-400 tabular-nums shrink-0">
                  {audit.atsScore}
                  <span className="text-sm text-slate-400">/100</span>
                </span>
              </div>

              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-amber-400">Missing ATS Keywords</p>
                <p className="text-xs text-slate-300">{audit.missingKeywords.join(' · ')}</p>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-emerald-400">Upgraded Resume Bullets</p>
                <ul className="space-y-2 text-xs text-slate-200 leading-relaxed">
                  {audit.improvedBullets.map((b, i) => (
                    <li key={i} className="p-2.5 rounded-lg bg-slate-900/70 border border-slate-800">
                      {b}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-blue-400">Recommended LinkedIn Headline</p>
                <p className="text-sm font-medium text-white bg-slate-900/60 p-3 rounded-lg border border-slate-800">
                  {audit.linkedinHeadline}
                </p>
                <ul className="space-y-1 text-xs text-slate-400">
                  {audit.linkedinTips.map((tip, i) => (
                    <li key={i}>· {tip}</li>
                  ))}
                </ul>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-violet-400">GitHub Profile Insights</p>
                <ul className="space-y-1 text-xs text-slate-300">
                  {audit.githubInsights.map((ins, i) => (
                    <li key={i}>· {ins}</li>
                  ))}
                </ul>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-slate-300">Generated Professional Bio</p>
                  <button
                    type="button"
                    onClick={() => setPortfolioBio(audit.professionalBio)}
                    className="text-xs text-blue-400 hover:text-blue-300 font-medium"
                  >
                    Apply to Bio
                  </button>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">{audit.professionalBio}</p>
              </div>
            </div>
          ) : (
            <div className="glass-surface rounded-xl p-6 space-y-4">
              <h2 className="font-display text-lg font-semibold text-white">Portfolio Builder Preview</h2>
              <div className="p-5 rounded-xl bg-[#080D1A] border border-slate-800 space-y-3">
                <div>
                  <h3 className="font-display text-xl font-bold text-white">{profile.name}</h3>
                  <p className="text-xs text-blue-400 mt-0.5">
                    {profile.degree} {profile.branch} · {profile.college}
                  </p>
                </div>
                <p className="text-sm text-slate-300 leading-relaxed">
                  {portfolioBio || 'Add a professional bio or click "Run ATS & Identity Audit" to generate one.'}
                </p>
                <div className="pt-2 border-t border-slate-800/80 space-y-1.5">
                  <p className="text-xs font-semibold text-slate-400">Featured Projects ({projects.length})</p>
                  {projects.slice(0, 3).map((p) => (
                    <p key={p.id} className="text-xs text-slate-200">
                      · {p.title} ({p.techStack.slice(0, 3).join(', ')})
                    </p>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
