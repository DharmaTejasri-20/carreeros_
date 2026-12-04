import React, { useRef, useState } from 'react';
import {
  Check,
  Download,
  FileCheck2,
  Loader2,
  Sparkles,
  Upload,
} from 'lucide-react';
import { useCareer } from '../context/CareerContext';
import { runIdentityAudit } from '../lib/api';
import { trackEvent } from '../lib/analytics';
import { AiGroundingCard } from '../components/AiGroundingCard';
import { ErrorRetryCard } from '../components/StateNotice';
import type { IdentityAuditResult } from '../types/career';

function downloadTextFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function IdentityModule() {
  const { profile, projects, updateProfileFields, addAchievement } = useCareer();

  const [resumeSummary, setResumeSummary] = useState(profile?.resumeSummary || '');
  const [linkedinUrl, setLinkedinUrl] = useState(profile?.linkedinUrl || '');
  const [githubUrl, setGithubUrl] = useState(profile?.githubUrl || '');
  const [portfolioBio, setPortfolioBio] = useState(profile?.portfolioBio || '');

  const [auditing, setAuditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [audit, setAudit] = useState<IdentityAuditResult | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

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
      setError(err);
    } finally {
      setSaving(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadNotice(null);

    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (ext === 'pdf' || ext === 'docx' || ext === 'doc') {
      setUploadNotice(
        `Selected "${file.name}". Binary PDF/DOCX parsing is not run locally — copy-paste your resume text below or upload a .txt / .md export for instant ATS scoring.`
      );
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      if (text.trim()) {
        setResumeSummary(text.slice(0, 6000));
        setUploadNotice(`Loaded "${file.name}" into your resume draft.`);
      } else {
        setUploadNotice(`"${file.name}" appears empty. Paste your resume text below.`);
      }
    };
    reader.onerror = () => {
      setUploadNotice('Could not read file. Please paste your resume text directly.');
    };
    reader.readAsText(file);
  };

  const handleRunAudit = async () => {
    setAuditing(true);
    setError(null);
    try {
      const res = await runIdentityAudit(profile, resumeSummary, githubUrl);
      setAudit(res);
      trackEvent('resume_audit_completed', { atsScore: res.atsScore });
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
      setError(err);
    } finally {
      setAuditing(false);
    }
  };

  const handleExportMarkdown = () => {
    const bullets = audit?.improvedBullets?.length
      ? audit.improvedBullets.map((b) => `- ${b}`).join('\n')
      : resumeSummary || 'No resume draft entered yet.';
    const md = [
      `# ${profile.name} — ${profile.careerGoal}`,
      `${profile.degree} ${profile.branch} · ${profile.college} (${profile.academicYear})`,
      linkedinUrl ? `LinkedIn: ${linkedinUrl}` : '',
      githubUrl ? `GitHub: ${githubUrl}` : '',
      '',
      '## Professional Bio',
      portfolioBio || audit?.professionalBio || 'Not provided.',
      '',
      audit?.linkedinHeadline ? `## LinkedIn Headline\n${audit.linkedinHeadline}\n` : '',
      audit?.linkedinSummary ? `## LinkedIn About\n${audit.linkedinSummary}\n` : '',
      '## Resume Highlights & Bullets',
      bullets,
      '',
      '## Featured Projects',
      ...projects.map(
        (p) =>
          `- **${p.title}** (${p.status}) — ${p.description} [Stack: ${p.techStack.join(', ')}]`
      ),
    ]
      .filter(Boolean)
      .join('\n');

    const safeSlug = profile.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'student';
    downloadTextFile(`${safeSlug}-careeros-identity.md`, md, 'text/markdown;charset=utf-8');
  };

  const handleExportJson = () => {
    const summary = {
      exportedAt: new Date().toISOString(),
      name: profile.name,
      targetRole: profile.careerGoal,
      links: { linkedinUrl, githubUrl },
      portfolioBio: portfolioBio || audit?.professionalBio || '',
      resumeSummary,
      atsAudit: audit
        ? {
            atsScore: audit.atsScore,
            atsScoreExplanation: audit.atsScoreExplanation,
            missingKeywords: audit.missingKeywords,
            improvedBullets: audit.improvedBullets,
            linkedinHeadline: audit.linkedinHeadline,
            linkedinSummary: audit.linkedinSummary,
          }
        : null,
      projects: projects.map((p) => ({
        title: p.title,
        status: p.status,
        techStack: p.techStack,
        githubUrl: p.githubUrl,
      })),
    };
    const safeSlug = profile.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'student';
    downloadTextFile(
      `${safeSlug}-careeros-identity.json`,
      JSON.stringify(summary, null, 2),
      'application/json;charset=utf-8'
    );
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono text-blue-400">06. Professional Identity</p>
          <h1 className="font-display text-2xl font-bold text-white mt-1">
            AI Resume, ATS &amp; Portfolio Identity Studio
          </h1>
          <p className="text-sm text-slate-300 mt-1">
            Upload or paste your resume draft, score ATS alignment, tighten LinkedIn &amp; GitHub positioning, and export clean proof-ready copy.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportMarkdown}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-slate-700 hover:border-slate-500 text-xs font-medium text-slate-200 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export Markdown
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-slate-700 hover:border-slate-500 text-xs font-medium text-slate-200 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export JSON
          </button>
          <button
            type="button"
            onClick={handleRunAudit}
            disabled={auditing}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-xs font-semibold text-white whitespace-nowrap"
          >
            {auditing ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles className="w-4 h-4" aria-hidden="true" />
            )}
            {auditing ? 'Auditing Identity...' : 'Run ATS & Identity Audit'}
          </button>
        </div>
      </div>

      {error ? (
        <ErrorRetryCard
          error={error}
          title="Could not complete ATS & Identity audit"
          onRetry={handleRunAudit}
        />
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Identity Editor */}
        <form
          onSubmit={handleSaveIdentity}
          className="lg:col-span-6 glass-surface rounded-xl p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-white">
              Resume &amp; Social Profiles
            </h2>
            <FileCheck2 className="w-4 h-4 text-blue-400" aria-hidden="true" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="identity-linkedin" className="block text-xs font-medium text-slate-300 mb-1">
                LinkedIn URL
              </label>
              <input
                id="identity-linkedin"
                type="url"
                value={linkedinUrl}
                onChange={(e) => setLinkedinUrl(e.target.value)}
                placeholder="https://linkedin.com/in/..."
                className="w-full px-3 py-2 rounded-lg bg-slate-950/80 border border-slate-700 text-xs text-white"
              />
            </div>
            <div>
              <label htmlFor="identity-github" className="block text-xs font-medium text-slate-300 mb-1">
                GitHub URL
              </label>
              <input
                id="identity-github"
                type="url"
                value={githubUrl}
                onChange={(e) => setGithubUrl(e.target.value)}
                placeholder="https://github.com/..."
                className="w-full px-3 py-2 rounded-lg bg-slate-950/80 border border-slate-700 text-xs text-white"
              />
            </div>
          </div>

          <div>
            <label htmlFor="identity-bio" className="block text-xs font-medium text-slate-300 mb-1">
              Professional Bio (Portfolio Header)
            </label>
            <textarea
              id="identity-bio"
              rows={3}
              value={portfolioBio}
              onChange={(e) => setPortfolioBio(e.target.value)}
              placeholder="Short bio describing your engineering focus..."
              className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white"
            />
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="identity-resume" className="block text-xs font-medium text-slate-300">
                Resume Content / Draft Bullets
              </label>
              <div className="flex items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".txt,.md,.pdf,.doc,.docx"
                  onChange={handleFileUpload}
                  className="hidden"
                  aria-label="Upload resume file"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-slate-700 hover:border-slate-500 text-xs text-slate-300 hover:text-white"
                >
                  <Upload className="w-3 h-3" aria-hidden="true" />
                  Upload .txt / .md
                </button>
              </div>
            </div>
            <p className="text-[11px] text-slate-400">
              Upload a plain-text (.txt / .md) resume export, or paste text directly from PDF/DOCX for ATS evaluation.
            </p>
            {uploadNotice && (
              <p className="text-xs text-blue-300 bg-blue-950/30 border border-blue-500/30 rounded-lg px-3 py-2">
                {uploadNotice}
              </p>
            )}
            <textarea
              id="identity-resume"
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
              <span className="text-xs text-slate-400">Completeness boosts Readiness Score</span>
            )}
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white"
            >
              {saving ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              Save Identity
            </button>
          </div>
        </form>

        {/* AI Audit + Live Portfolio Preview */}
        <div className="lg:col-span-6 space-y-6">
          {audit ? (
            <div className="space-y-4">
              {audit.grounding && (
                <AiGroundingCard
                  title="Why this ATS & identity feedback"
                  grounding={audit.grounding}
                  onRegenerate={handleRunAudit}
                  regenerating={auditing}
                  sourceModule="identity"
                />
              )}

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

                {audit.atsScoreExplanation && (
                  <p className="text-xs text-slate-300 bg-slate-900/70 border border-slate-800 rounded-lg p-3 leading-relaxed">
                    <span className="font-semibold text-blue-300">Scoring breakdown: </span>
                    {audit.atsScoreExplanation}
                  </p>
                )}

                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-amber-400">Missing ATS Keywords</p>
                  <p className="text-xs text-slate-300">{audit.missingKeywords.join(' · ')}</p>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-emerald-400">Upgraded Resume Bullets</p>
                    <span className="text-[11px] text-slate-400">
                      AI-generated content — review before using
                    </span>
                  </div>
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
                  {audit.linkedinSummary && (
                    <div className="p-3 rounded-lg bg-slate-900/60 border border-slate-800 space-y-1">
                      <p className="text-[11px] font-semibold text-slate-400">
                        Recommended LinkedIn About Summary
                      </p>
                      <p className="text-xs text-slate-200 leading-relaxed">
                        {audit.linkedinSummary}
                      </p>
                    </div>
                  )}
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
            </div>
          ) : (
            <div className="glass-surface rounded-xl p-6 space-y-4">
              <h2 className="font-display text-lg font-semibold text-white">
                Portfolio Builder Preview
              </h2>
              <div className="p-5 rounded-xl bg-[#080D1A] border border-slate-800 space-y-3">
                <div>
                  <h3 className="font-display text-xl font-bold text-white">{profile.name}</h3>
                  <p className="text-xs text-blue-400 mt-0.5">
                    {profile.degree} {profile.branch} · {profile.college}
                  </p>
                </div>
                <p className="text-sm text-slate-300 leading-relaxed">
                  {portfolioBio ||
                    'Add a professional bio or click "Run ATS & Identity Audit" to generate one.'}
                </p>
                <div className="pt-2 border-t border-slate-800/80 space-y-1.5">
                  <p className="text-xs font-semibold text-slate-400">
                    Featured Projects ({projects.length})
                  </p>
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
