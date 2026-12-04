import React, { useState } from 'react';
import { Check, Compass, Loader2, Plus, Sparkles, TrendingUp } from 'lucide-react';
import { useCareer } from '../context/CareerContext';
import { runCareerDiscovery } from '../lib/api';
import { buildDefaultCareerDiagnosis } from '../lib/demoSeed';
import { AiGroundingCard } from '../components/AiGroundingCard';
import { AiSetupNotice, ErrorRetryCard, ModuleSkeleton } from '../components/StateNotice';
import type { CareerDiscoveryResult } from '../types/career';

export function DiscoverModule() {
  const {
    profile,
    isDemoMode,
    apiHealth,
    recheckApiHealth,
    enterDemoMode,
    updateProfileFields,
    addAchievement,
    updateLastActiveSession,
  } = useCareer();
  const [focusPrompt, setFocusPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [result, setResult] = useState<CareerDiscoveryResult | null>(null);
  const [isDemoAi, setIsDemoAi] = useState(false);
  const [adoptedRole, setAdoptedRole] = useState<string | null>(null);
  const [compareRoles, setCompareRoles] = useState<string[]>([]);

  if (!profile) return null;

  const aiUnavailable = !isDemoMode && !apiHealth.checking && !apiHealth.aiConfigured;

  const handleAssess = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (aiUnavailable) return;
    setLoading(true);
    setError(null);
    setAdoptedRole(null);
    try {
      const data = await runCareerDiscovery(profile, focusPrompt, { isDemoMode });
      setIsDemoAi(Boolean(data.isDemoResult || isDemoMode));
      setResult(data);
      setCompareRoles(data.recommendations.slice(0, 2).map((r) => r.role));
      await updateLastActiveSession({
        module: 'discover',
        label: 'Evaluated Career Fit',
        detail: `${profile.careerGoal} & alternatives`,
      });
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  };

  const handleAdoptRole = async (role: string) => {
    await updateProfileFields({ careerGoal: role });
    setAdoptedRole(role);
    await addAchievement({
      title: `Goal Aligned: ${role}`,
      category: 'Discover',
      description: `Selected ${role} as primary CareerOS target trajectory.`,
      points: 40,
    });
    await updateLastActiveSession({
      module: 'discover',
      label: 'Updated Primary Career Goal',
      detail: role,
    });
  };

  const handleAddAlternative = async (role: string) => {
    const existing = profile.alternativeRoles || [];
    if (existing.includes(role) || existing.length >= 6) return;
    await updateProfileFields({ alternativeRoles: [...existing, role] });
  };

  const toggleCompare = (role: string) => {
    setCompareRoles((prev) => {
      if (prev.includes(role)) return prev.filter((r) => r !== role);
      if (prev.length >= 2) return [prev[1], role];
      return [...prev, role];
    });
  };

  const comparedItems =
    result?.recommendations.filter((r) => compareRoles.includes(r.role)) || [];

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-mono text-blue-400">01. Discover</p>
        <h1 className="font-display text-2xl font-bold text-white mt-1">
          Career Fit Assessment, Market Outlook &amp; Role Comparison
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Evaluate your fit across primary and backup tracks with realistic day-in-life context and hiring expectations.
        </p>
      </div>

      <form onSubmit={handleAssess} className="glass-surface rounded-xl p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-slate-300 pb-2 border-b border-slate-800/80">
          <div>
            <span className="text-slate-400 block">Primary Goal</span>
            <span className="font-medium text-white">{profile.careerGoal}</span>
          </div>
          <div>
            <span className="text-slate-400 block">Backup Tracks</span>
            <span className="font-medium text-white">
              {profile.alternativeRoles?.join(', ') || 'None added yet'}
            </span>
          </div>
          <div>
            <span className="text-slate-400 block">Skills &amp; Objective</span>
            <span className="font-medium text-white">
              {profile.technicalSkills.slice(0, 4).join(', ')} · {profile.goalType || 'Internship'}
            </span>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <label htmlFor="discover-focus" className="sr-only">
            Discovery focus prompt
          </label>
          <input
            id="discover-focus"
            type="text"
            value={focusPrompt}
            onChange={(e) => setFocusPrompt(e.target.value)}
            placeholder="Optional: Ask about specific industries (e.g., AI evaluation, FinTech backend, robotics)..."
            className="flex-1 px-4 py-2.5 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white focus:outline-none focus:border-blue-500"
          />
          <button
            type="submit"
            disabled={loading || aiUnavailable}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-sm font-semibold text-white transition-colors whitespace-nowrap shrink-0"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Compass className="w-4 h-4" aria-hidden="true" />}
            {loading ? 'Analyzing Career Fit...' : 'Run AI Discovery'}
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

        {error ? <ErrorRetryCard error={error} onRetry={() => handleAssess()} /> : null}
      </form>

      {loading && <ModuleSkeleton rows={2} />}

      {(() => {
        const diag = profile.careerDiagnosis ?? buildDefaultCareerDiagnosis(profile);
        return (
          <section
            aria-label="Career Diagnosis Summary"
            className="glass-surface rounded-xl p-5 space-y-4 border border-slate-800/90"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-mono text-blue-400">Baseline Career Diagnosis</p>
                <h2 className="font-display text-base font-semibold text-white mt-0.5">
                  Target: {diag.recommendedTargetRole} · Est. {diag.estimatedTimeToInternshipReady}
                </h2>
              </div>
              <span className="text-xs font-mono text-emerald-300">
                Readiness Baseline: {diag.currentReadinessScore}/100
              </span>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              <strong className="text-slate-200">Why this recommendation? </strong>
              {diag.whyThisRecommendation}
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="rounded-lg bg-slate-950/60 border border-slate-800 p-3.5 space-y-1.5">
                <p className="font-semibold text-emerald-300">Strongest Existing Skills</p>
                <p className="text-slate-300">
                  {diag.strongestExistingSkills.join(' · ') || profile.technicalSkills.join(' · ')}
                </p>
              </div>
              <div className="rounded-lg bg-slate-950/60 border border-slate-800 p-3.5 space-y-1.5">
                <p className="font-semibold text-amber-300">Top 3 Priority Gaps</p>
                <ul className="space-y-1 text-slate-300">
                  {diag.top3SkillGaps.slice(0, 3).map((g) => (
                    <li key={g.skill}>
                      · <strong className="text-white">{g.skill}</strong> ({g.priority}) — {g.whyItMatters}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </section>
        );
      })()}

      {!result && !loading && (
        <div className="glass-surface rounded-xl p-8 text-center space-y-3">
          <Sparkles className="w-8 h-8 text-blue-400 mx-auto" aria-hidden="true" />
          <h2 className="font-display text-lg font-semibold text-white">
            Validate your target role and uncover high-fit alternatives
          </h2>
          <p className="text-sm text-slate-400 max-w-lg mx-auto">
            Run AI Discovery to compare fit scores, day-in-life responsibilities, missing competencies, and realistic internship outlooks.
          </p>
        </div>
      )}

      {result && !loading && (
        <div className="space-y-6">
          <AiGroundingCard
            title="How CareerOS evaluated your career fit"
            grounding={result.grounding}
            onRegenerate={() => handleAssess()}
            regenerating={loading}
            sourceModule="discover"
            isDemoResult={isDemoAi}
          />

          <div className="glass-elevated rounded-xl p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold text-white">Assessment &amp; Market Overview</h2>
            <p className="text-sm text-slate-200 leading-relaxed">{result.headlineSummary}</p>
            {result.marketOverview && (
              <p className="text-xs text-slate-300 bg-slate-950/60 border border-slate-800 rounded-lg p-3.5 leading-relaxed">
                <strong className="text-blue-300 font-medium">Hiring Context: </strong>
                {result.marketOverview}
              </p>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-emerald-400">Strength Signals</h3>
                <ul className="space-y-1.5 text-sm text-slate-300">
                  {result.strengthSignals.map((sig, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="text-emerald-400 mt-1" aria-hidden="true">·</span>
                      <span>{sig}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-amber-400">Growth Edges</h3>
                <ul className="space-y-1.5 text-sm text-slate-300">
                  {result.growthEdges.map((edge, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="text-amber-400 mt-1" aria-hidden="true">·</span>
                      <span>{edge}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {/* Side-by-Side Role Comparison */}
          {comparedItems.length === 2 && (
            <div className="glass-surface rounded-xl p-6 space-y-4 border border-blue-500/25">
              <h2 className="font-display text-base font-semibold text-white">
                Side-by-Side Role Comparison
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                {comparedItems.map((item) => (
                  <div key={item.role} className="rounded-xl bg-slate-950/60 border border-slate-800 p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-white">{item.role}</span>
                      <span className="font-mono text-blue-300 font-bold tabular-nums">{item.fitScore}% fit</span>
                    </div>
                    {item.dayInLifeSummary && (
                      <p className="text-slate-300 leading-relaxed">
                        <strong className="text-slate-200">Day in life:</strong> {item.dayInLifeSummary}
                      </p>
                    )}
                    <p className="text-slate-400">
                      <strong className="text-slate-300">Required:</strong> {item.keySkillsNeeded.join(', ')}
                    </p>
                    <p className="text-slate-400">
                      <strong className="text-slate-300">Outlook:</strong> {item.avgInternshipOutlook}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {result.recommendations.map((rec) => {
              const isAdopted = adoptedRole === rec.role || profile.careerGoal === rec.role;
              const isAlt = profile.alternativeRoles?.includes(rec.role);
              const isCompared = compareRoles.includes(rec.role);
              return (
                <div key={rec.role} className="glass-surface rounded-xl p-6 flex flex-col justify-between gap-4">
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs text-slate-400">
                          {rec.isEmerging ? 'Emerging Career Path' : 'Core Career Track'} · {rec.avgInternshipOutlook}
                        </p>
                        <h3 className="font-display text-lg font-semibold text-white mt-0.5">
                          {rec.role}
                        </h3>
                      </div>
                      <span className="font-mono text-sm font-bold text-blue-400 tabular-nums shrink-0">
                        {rec.fitScore}% fit
                      </span>
                    </div>

                    <p className="text-sm text-slate-300 leading-relaxed">{rec.whyItFits}</p>

                    {rec.dayInLifeSummary && (
                      <p className="text-xs text-slate-300 bg-slate-950/60 border border-slate-800/80 rounded-lg p-3">
                        <strong className="text-slate-200">Day in the life: </strong>
                        {rec.dayInLifeSummary}
                      </p>
                    )}

                    <div className="text-xs text-slate-400">
                      <span className="text-slate-300 font-medium">Key Skills: </span>
                      {rec.keySkillsNeeded.join(' · ')}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => toggleCompare(rec.role)}
                      className={`px-2.5 py-1.5 rounded-lg border text-xs transition-colors ${
                        isCompared
                          ? 'border-blue-500/50 bg-blue-600/15 text-blue-300'
                          : 'border-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      {isCompared ? 'Comparing' : 'Compare'}
                    </button>

                    <div className="flex items-center gap-2">
                      {!isAlt && !isAdopted && (
                        <button
                          type="button"
                          onClick={() => handleAddAlternative(rec.role)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-700 hover:border-slate-500 text-xs text-slate-300"
                        >
                          <Plus className="w-3 h-3" aria-hidden="true" />
                          Backup Role
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleAdoptRole(rec.role)}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                          isAdopted
                            ? 'bg-emerald-600/20 border border-emerald-500/40 text-emerald-300'
                            : 'bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/35 text-blue-300'
                        }`}
                      >
                        {isAdopted ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : <TrendingUp className="w-3.5 h-3.5" aria-hidden="true" />}
                        {isAdopted ? 'Active Goal' : 'Set as Primary Goal'}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
