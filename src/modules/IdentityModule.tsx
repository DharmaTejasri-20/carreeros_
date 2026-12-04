import React, { useRef, useState } from 'react';
import {
  Check,
  Download,
  FileCheck2,
  Loader2,
  Plus,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { useCareer } from '../context/CareerContext';
import { extractResumeFile, runIdentityAudit } from '../lib/api';
import { buildDefaultResumeVersions } from '../lib/demoSeed';
import { trackEvent } from '../lib/analytics';
import { AiGroundingCard } from '../components/AiGroundingCard';
import { AiSetupNotice, DemoAiBanner, ErrorRetryCard } from '../components/StateNotice';
import type { IdentityAuditResult, ResumeBulletDiff, ResumeVersion } from '../types/career';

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
  const {
    profile,
    isDemoMode,
    apiHealth,
    recheckApiHealth,
    enterDemoMode,
    projects,
    updateProfileFields,
    applyResumeVersion,
    respondToBulletDiff,
    addAchievement,
  } = useCareer();

  const existingVersions =
    profile?.resumeVersions && profile.resumeVersions.length > 0
      ? profile.resumeVersions
      : profile
        ? buildDefaultResumeVersions(profile, projects)
        : [];

  const [activeVersionId, setActiveVersionId] = useState<string>(existingVersions[0]?.id || 'rv-primary');
  const activeVersion =
    existingVersions.find((v) => v.id === activeVersionId) || existingVersions[0];

  const [resumeSummary, setResumeSummary] = useState(
    activeVersion?.tailoredResume || profile?.resumeSummary || ''
  );
  const [jobDescription, setJobDescription] = useState(activeVersion?.jobDescription || '');
  const [newTrackName, setNewTrackName] = useState('');
  const [showNewTrack, setShowNewTrack] = useState(false);

  const [linkedinUrl, setLinkedinUrl] = useState(profile?.linkedinUrl || '');
  const [githubUrl, setGithubUrl] = useState(profile?.githubUrl || '');
  const [portfolioBio, setPortfolioBio] = useState(
    activeVersion?.portfolioBio || profile?.portfolioBio || ''
  );

  const [auditing, setAuditing] = useState(false);
  const [extractingFile, setExtractingFile] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [extractedStructure, setExtractedStructure] = useState<{
    pageCount: number;
    extractedSections: NonNullable<IdentityAuditResult['extractedSections']>;
    missingSections: string[];
    formattingChecklist: NonNullable<IdentityAuditResult['formattingChecklist']>;
  } | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [audit, setAudit] = useState<IdentityAuditResult | null>(null);
  const [isDemoAi, setIsDemoAi] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!profile) return null;

  const aiUnavailable = !isDemoMode && !apiHealth.checking && !apiHealth.aiConfigured;

  const handleSelectTrack = (ver: ResumeVersion) => {
    setActiveVersionId(ver.id);
    setResumeSummary(ver.tailoredResume || profile.resumeSummary || '');
    setJobDescription(ver.jobDescription || '');
    setPortfolioBio(ver.portfolioBio || profile.portfolioBio || '');
    setAudit(null);
  };

  const handleCreateTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    const role = newTrackName.trim();
    if (!role) return;
    const newVer: ResumeVersion = {
      id: `rv-${Date.now()}`,
      roleTrack: role,
      jobDescription: `Target ${role} internship / entry-level engineering track.`,
      tailoredResume: resumeSummary || profile.resumeSummary || '',
      atsMatchScore: 68,
      missingKeywords: [],
      weakBullets: [],
      bulletDiffs: [],
      projectEvidenceIds: projects.slice(0, 2).map((p) => p.id),
      linkedinHeadline: `${profile.academicYear} ${profile.branch} Student | Aspiring ${role}`,
      linkedinAbout: portfolioBio || profile.portfolioBio || '',
      portfolioBio: portfolioBio || profile.portfolioBio || '',
      interviewIntro: `I'm ${profile.name}, targeting ${role} with hands-on proof in ${profile.technicalSkills.slice(0, 3).join(', ')}.`,
      updatedAt: new Date().toISOString(),
    };
    await applyResumeVersion(newVer);
    setActiveVersionId(newVer.id);
    setJobDescription(newVer.jobDescription);
    setNewTrackName('');
    setShowNewTrack(false);
  };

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
      if (activeVersion) {
        await applyResumeVersion({
          ...activeVersion,
          tailoredResume: resumeSummary.trim(),
          jobDescription: jobDescription.trim(),
          portfolioBio: portfolioBio.trim(),
          updatedAt: new Date().toISOString(),
        });
      }
      setSavedNotice(true);
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadNotice(null);
    setUploadError(null);
    setExtractingFile(true);
    try {
      const parsed = await extractResumeFile(file);
      setResumeSummary(parsed.text.slice(0, 6000));
      setExtractedStructure({
        pageCount: parsed.pageCount,
        extractedSections: parsed.extractedSections,
        missingSections: parsed.missingSections,
        formattingChecklist: parsed.formattingChecklist,
      });
      setUploadNotice(
        `Extracted "${file.name}" (${parsed.pageCount} page${parsed.pageCount === 1 ? '' : 's'}). Review detected sections below and click Run ATS & Identity Audit.`
      );
    } catch (err) {
      setUploadError(
        err instanceof Error
          ? err.message
          : 'Could not extract resume file. Please try a .pdf, .txt, or .md resume.'
      );
    } finally {
      setExtractingFile(false);
      e.target.value = '';
    }
  };

  const handleRunAudit = async () => {
    if (aiUnavailable) return;
    setAuditing(true);
    setError(null);
    try {
      const res = await runIdentityAudit(profile, resumeSummary, githubUrl, {
        isDemoMode,
        roleTrack: activeVersion?.roleTrack || profile.careerGoal,
        jobDescription: jobDescription.trim() || undefined,
      });
      setIsDemoAi(Boolean(res.isDemoResult || isDemoMode));
      setAudit(res);
      trackEvent('resume_audit_completed', { atsScore: res.atsScore });

      if (activeVersion) {
        const nextDiffs: ResumeBulletDiff[] =
          res.bulletDiffs && res.bulletDiffs.length > 0
            ? res.bulletDiffs.map((d) => ({ ...d, status: 'pending' }))
            : activeVersion.bulletDiffs;
        await applyResumeVersion({
          ...activeVersion,
          tailoredResume: resumeSummary.trim() || activeVersion.tailoredResume,
          jobDescription: jobDescription.trim(),
          atsMatchScore: res.atsScore,
          missingKeywords: res.missingKeywords || [],
          weakBullets: res.weakBullets || [],
          bulletDiffs: nextDiffs,
          linkedinHeadline: res.linkedinHeadline || activeVersion.linkedinHeadline,
          linkedinAbout: res.linkedinSummary || activeVersion.linkedinAbout,
          interviewIntro: res.interviewIntro || activeVersion.interviewIntro,
          updatedAt: new Date().toISOString(),
        });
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
            disabled={auditing || aiUnavailable}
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

      <AiSetupNotice
        aiConfigured={apiHealth.aiConfigured}
        checking={apiHealth.checking}
        isDemoMode={isDemoMode}
        onRecheck={recheckApiHealth}
        onTryDemo={() => enterDemoMode()}
        compact
      />

      {error ? (
        <ErrorRetryCard
          error={error}
          title="Could not complete ATS & Identity audit"
          onRetry={handleRunAudit}
        />
      ) : null}

      {/* Role Track Switcher (Multi-Version Resumes) */}
      <div className="cos-card rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Role resume tracks">
            <span className="text-xs font-medium text-slate-400 mr-1">Resume Role Track:</span>
            {existingVersions.map((ver) => (
              <button
                key={ver.id}
                type="button"
                aria-pressed={activeVersion?.id === ver.id}
                onClick={() => handleSelectTrack(ver)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                  activeVersion?.id === ver.id
                    ? 'bg-blue-600/25 border-blue-500 text-white'
                    : 'bg-slate-900/70 border-slate-800 text-slate-300 hover:text-white'
                }`}
              >
                {ver.roleTrack} · {ver.atsMatchScore}%
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setShowNewTrack((v) => !v)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-700 hover:border-slate-500 text-xs text-slate-200"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            New Role Track
          </button>
        </div>

        {showNewTrack && (
          <form onSubmit={handleCreateTrack} className="flex flex-wrap items-center gap-2 pt-1">
            <input
              type="text"
              value={newTrackName}
              onChange={(e) => setNewTrackName(e.target.value)}
              placeholder="e.g., Backend Platform Engineer"
              className="cos-input px-3 py-1.5 rounded-lg text-xs flex-1 min-w-[200px]"
            />
            <button type="submit" className="cos-btn-primary px-3 py-1.5 rounded-lg text-xs font-semibold">
              Add Track
            </button>
          </form>
        )}
      </div>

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
            <label htmlFor="identity-jd" className="block text-xs font-medium text-slate-300 mb-1">
              Target Job Description ({activeVersion?.roleTrack || profile.careerGoal})
            </label>
            <textarea
              id="identity-jd"
              rows={2}
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              placeholder="Paste target job description or required stack for this role track..."
              className="w-full px-3.5 py-2 rounded-lg bg-slate-950/80 border border-slate-700 text-xs text-white"
            />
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
                  accept=".pdf,.txt,.md"
                  onChange={handleFileUpload}
                  className="hidden"
                  aria-label="Upload resume file"
                />
                <button
                  type="button"
                  disabled={extractingFile}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-slate-300 dark:border-slate-700 hover:border-slate-500 text-xs text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white disabled:opacity-60"
                >
                  {extractingFile ? (
                    <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
                  ) : (
                    <Upload className="w-3 h-3" aria-hidden="true" />
                  )}
                  {extractingFile ? 'Extracting...' : 'Upload PDF / TXT / MD'}
                </button>
              </div>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Upload a real PDF (.pdf) or plain-text (.txt / .md) resume to extract text, inspect detected sections, and score compatibility.
            </p>
            {uploadError && (
              <p role="alert" className="text-xs text-rose-700 dark:text-rose-200 bg-rose-50 dark:bg-rose-950/35 border border-rose-300 dark:border-rose-500/35 rounded-lg px-3 py-2">
                {uploadError}
              </p>
            )}
            {uploadNotice && (
              <p className="text-xs text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/30 border border-blue-300 dark:border-blue-500/30 rounded-lg px-3 py-2">
                {uploadNotice}
              </p>
            )}
            {extractedStructure && (
              <div className="cos-inset rounded-lg p-3 space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900 dark:text-white">
                    Extracted Sections ({extractedStructure.pageCount} page{extractedStructure.pageCount === 1 ? '' : 's'})
                  </span>
                  {extractedStructure.missingSections.length > 0 ? (
                    <span className="text-[11px] text-amber-600 dark:text-amber-300">
                      Missing: {extractedStructure.missingSections.join(', ')}
                    </span>
                  ) : (
                    <span className="text-[11px] text-emerald-600 dark:text-emerald-300">
                      Core sections detected
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {Object.entries(extractedStructure.extractedSections).map(([sec, found]) => (
                    <span
                      key={sec}
                      className={`px-2 py-0.5 rounded text-[11px] border capitalize ${
                        found
                          ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-700 dark:text-emerald-300'
                          : 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300'
                      }`}
                    >
                      {found ? '✓ ' : 'Missing: '}
                      {sec}
                    </span>
                  ))}
                </div>
              </div>
            )}
            <textarea
              id="identity-resume"
              rows={7}
              value={resumeSummary}
              onChange={(e) => setResumeSummary(e.target.value)}
              placeholder="Paste your resume summary, experience bullets, and project metrics here for ATS analysis..."
              className="w-full px-3.5 py-2.5 cos-input text-sm"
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
              {audit.grounding ? (
                <AiGroundingCard
                  title="Why this ATS & identity feedback"
                  grounding={audit.grounding}
                  onRegenerate={handleRunAudit}
                  regenerating={auditing}
                  sourceModule="identity"
                  isDemoResult={isDemoAi}
                />
              ) : (
                isDemoAi && <DemoAiBanner />
              )}

              <div className="glass-elevated rounded-xl p-6 space-y-5">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                      ATS Resume Score (Estimated Compatibility)
                    </h2>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">{audit.atsFeedback}</p>
                  </div>
                  <span className="font-mono text-3xl font-bold text-blue-600 dark:text-blue-400 tabular-nums shrink-0">
                    {audit.atsScore}
                    <span className="text-sm text-slate-500 dark:text-slate-400">/100</span>
                  </span>
                </div>

                <p className="text-[11px] text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2">
                  {audit.scoreDisclaimer ||
                    'Estimated ATS compatibility indicator based on keyword alignment, quantified impact, and resume structure — not an official employer ATS score.'}
                </p>

                {audit.atsScoreExplanation && (
                  <p className="text-xs text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-lg p-3 leading-relaxed">
                    <span className="font-semibold text-blue-600 dark:text-blue-300">Scoring breakdown: </span>
                    {audit.atsScoreExplanation}
                  </p>
                )}

                {(audit.extractedSections || audit.missingSections || audit.formattingChecklist) && (
                  <div className="cos-inset rounded-xl p-4 space-y-3 text-xs">
                    {audit.extractedSections && (
                      <div className="space-y-1.5">
                        <p className="font-semibold text-slate-900 dark:text-white">Detected Resume Sections</p>
                        <div className="flex flex-wrap gap-1.5">
                          {Object.entries(audit.extractedSections).map(([sec, found]) => (
                            <span
                              key={sec}
                              className={`px-2 py-0.5 rounded text-[11px] border capitalize ${
                                found
                                  ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-700 dark:text-emerald-300'
                                  : 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300'
                              }`}
                            >
                              {found ? '✓ ' : 'Missing: '}
                              {sec}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                    {audit.missingSections && audit.missingSections.length > 0 && (
                      <p className="text-amber-700 dark:text-amber-300">
                        <strong>Missing Sections Warning:</strong> Add {audit.missingSections.join(', ')} to improve recruiter scan clarity.
                      </p>
                    )}
                    {audit.formattingChecklist && audit.formattingChecklist.length > 0 && (
                      <div className="space-y-1">
                        <p className="font-semibold text-slate-900 dark:text-white">ATS Formatting Checklist</p>
                        {audit.formattingChecklist.map((chk, idx) => (
                          <p
                            key={idx}
                            className={
                              chk.passed
                                ? 'text-emerald-700 dark:text-emerald-300'
                                : 'text-amber-700 dark:text-amber-300'
                            }
                          >
                            {chk.passed ? '✓ ' : '• '}
                            <strong>{chk.item}:</strong> {chk.tip}
                          </p>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-amber-600 dark:text-amber-400">Missing ATS Keywords</p>
                  <p className="text-xs text-slate-700 dark:text-slate-300">{audit.missingKeywords.join(' · ')}</p>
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

                {activeVersion && activeVersion.bulletDiffs.length > 0 && (
                  <div className="space-y-2.5 pt-2 border-t border-slate-800">
                    <p className="text-xs font-semibold text-blue-300">
                      Proposed Bullet Diffs (Explicit Accept / Reject — never silently overwritten)
                    </p>
                    {activeVersion.bulletDiffs.map((diff) => (
                      <div key={diff.id} className="cos-inset rounded-xl p-3.5 space-y-2 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-mono text-slate-400">
                            Supports: {diff.supportedRequirement}
                          </span>
                          <span
                            className={`text-[11px] font-semibold capitalize ${
                              diff.status === 'accepted'
                                ? 'text-emerald-300'
                                : diff.status === 'rejected'
                                  ? 'text-slate-400'
                                  : 'text-amber-300'
                            }`}
                          >
                            {diff.status}
                          </span>
                        </div>
                        <p className="text-rose-200/80 line-through">Original: {diff.originalText}</p>
                        <p className="text-emerald-200">Suggested: {diff.suggestedText}</p>
                        <p className="text-slate-400">Why changed: {diff.whyChanged}</p>
                        {diff.status === 'pending' && (
                          <div className="flex items-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={async () => {
                                await respondToBulletDiff(activeVersion.id, diff.id, 'accepted');
                                setResumeSummary((prev) =>
                                  prev.includes(diff.originalText)
                                    ? prev.replace(diff.originalText, diff.suggestedText)
                                    : `${prev}\n${diff.suggestedText}`.trim()
                                );
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-200 font-medium"
                            >
                              <Check className="w-3 h-3" aria-hidden="true" />
                              Accept Change
                            </button>
                            <button
                              type="button"
                              onClick={() => respondToBulletDiff(activeVersion.id, diff.id, 'rejected')}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300"
                            >
                              <X className="w-3 h-3" aria-hidden="true" />
                              Reject
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {audit.interviewIntro && (
                  <div className="p-3 rounded-lg bg-slate-900/60 border border-slate-800 space-y-1">
                    <p className="text-[11px] font-semibold text-blue-300">30-Second Interview Intro</p>
                    <p className="text-xs text-slate-200 leading-relaxed">{audit.interviewIntro}</p>
                  </div>
                )}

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
            <div className="space-y-5">
              {activeVersion && activeVersion.bulletDiffs.length > 0 && (
                <div className="glass-surface rounded-xl p-6 space-y-3">
                  <h2 className="font-display text-base font-semibold text-white">
                    {activeVersion.roleTrack} · Saved Bullet Diffs
                  </h2>
                  {activeVersion.bulletDiffs.map((diff) => (
                    <div key={diff.id} className="cos-inset rounded-xl p-3.5 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] text-slate-400">{diff.supportedRequirement}</span>
                        <span className="text-[11px] font-medium capitalize text-amber-300">{diff.status}</span>
                      </div>
                      <p className="text-rose-200/80 line-through">Original: {diff.originalText}</p>
                      <p className="text-emerald-200">Suggested: {diff.suggestedText}</p>
                      <p className="text-slate-400">{diff.whyChanged}</p>
                      {diff.status === 'pending' && (
                        <div className="flex items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={async () => {
                              await respondToBulletDiff(activeVersion.id, diff.id, 'accepted');
                              setResumeSummary((prev) =>
                                prev.includes(diff.originalText)
                                  ? prev.replace(diff.originalText, diff.suggestedText)
                                  : `${prev}\n${diff.suggestedText}`.trim()
                              );
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-200 font-medium"
                          >
                            <Check className="w-3 h-3" aria-hidden="true" />
                            Accept Change
                          </button>
                          <button
                            type="button"
                            onClick={() => respondToBulletDiff(activeVersion.id, diff.id, 'rejected')}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300"
                          >
                            <X className="w-3 h-3" aria-hidden="true" />
                            Reject
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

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
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
