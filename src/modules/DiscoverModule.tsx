import React, { useState } from 'react';
import { Check, Compass, Loader2, Sparkles, TrendingUp } from 'lucide-react';
import { useCareer } from '../context/CareerContext';
import { runCareerDiscovery } from '../lib/api';
import type { CareerDiscoveryResult } from '../types/career';

export function DiscoverModule() {
  const { profile, updateProfileFields, addAchievement } = useCareer();
  const [focusPrompt, setFocusPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CareerDiscoveryResult | null>(null);
  const [adoptedRole, setAdoptedRole] = useState<string | null>(null);

  if (!profile) return null;

  const handleAssess = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setLoading(true);
    setError(null);
    setAdoptedRole(null);
    try {
      const data = await runCareerDiscovery(profile, focusPrompt);
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Discovery analysis failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleAdoptRole = async (role: string) => {
    await updateProfileFields({ careerGoal: `I want to become a ${role}` });
    setAdoptedRole(role);
    await addAchievement({
      title: `Goal Aligned: ${role}`,
      category: 'Discover',
      description: `Selected ${role} as primary CareerOS target trajectory.`,
      points: 40,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono text-blue-400">01. Discover</p>
          <h1 className="font-display text-2xl font-bold text-white mt-1">
            AI Career Assessment & Path Discovery
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Analyze your skills, interests, and academic background to uncover high-fit and emerging career paths.
          </p>
        </div>
      </div>

      <form onSubmit={handleAssess} className="glass-surface rounded-xl p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-slate-300 pb-2 border-b border-slate-800/80">
          <div>
            <span className="text-slate-400 block">Current Goal</span>
            <span className="font-medium text-white">{profile.careerGoal}</span>
          </div>
          <div>
            <span className="text-slate-400 block">Skills Tracked</span>
            <span className="font-medium text-white">{profile.technicalSkills.join(', ')}</span>
          </div>
          <div>
            <span className="text-slate-400 block">Interests</span>
            <span className="font-medium text-white">{profile.interests.join(', ')}</span>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={focusPrompt}
            onChange={(e) => setFocusPrompt(e.target.value)}
            placeholder="Optional: Ask about specific industries (e.g., AI research, FinTech backend, robotics)..."
            className="flex-1 px-4 py-2.5 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white focus:outline-none focus:border-blue-500"
          />
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-sm font-semibold text-white transition-colors whitespace-nowrap shrink-0"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Compass className="w-4 h-4" />}
            {loading ? 'Analyzing Career Fit...' : 'Run AI Discovery'}
          </button>
        </div>

        {error && (
          <div className="rounded-lg bg-rose-950/60 border border-rose-500/40 px-4 py-3 text-sm text-rose-200">
            {error}
          </div>
        )}
      </form>

      {!result && !loading && (
        <div className="glass-surface rounded-xl p-8 text-center space-y-3">
          <Sparkles className="w-8 h-8 text-blue-400 mx-auto" />
          <h2 className="font-display text-lg font-semibold text-white">Ready to evaluate your career trajectory</h2>
          <p className="text-sm text-slate-400 max-w-lg mx-auto">
            Click &ldquo;Run AI Discovery&rdquo; to generate personalized role recommendations, emerging AI/tech tracks, and suitability insights powered by Google Gemini.
          </p>
        </div>
      )}

      {result && (
        <div className="space-y-6">
          <div className="glass-elevated rounded-xl p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold text-white">Assessment Summary</h2>
            <p className="text-sm text-slate-200 leading-relaxed">{result.headlineSummary}</p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-emerald-400">Strength Signals</h3>
                <ul className="space-y-1.5 text-sm text-slate-300">
                  {result.strengthSignals.map((sig, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="text-emerald-400 mt-1">·</span>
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
                      <span className="text-amber-400 mt-1">·</span>
                      <span>{edge}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {result.recommendations.map((rec) => {
              const isAdopted = adoptedRole === rec.role;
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

                    <div className="text-xs text-slate-400">
                      <span className="text-slate-300 font-medium">Key Skills: </span>
                      {rec.keySkillsNeeded.join(' · ')}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-1.5 text-xs text-slate-400">
                      <TrendingUp className="w-3.5 h-3.5 text-blue-400" />
                      High CareerOS Alignment
                    </span>
                    <button
                      type="button"
                      onClick={() => handleAdoptRole(rec.role)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                        isAdopted
                          ? 'bg-emerald-600/20 border border-emerald-500/40 text-emerald-300'
                          : 'bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/35 text-blue-300'
                      }`}
                    >
                      {isAdopted && <Check className="w-3.5 h-3.5" />}
                      {isAdopted ? 'Active Target Goal' : 'Set as Target Goal'}
                    </button>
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
