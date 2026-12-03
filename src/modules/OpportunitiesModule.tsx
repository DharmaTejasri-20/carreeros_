import React, { useMemo, useState } from 'react';
import { Bookmark, BookmarkCheck, Calendar, ExternalLink, Plus, Sparkles } from 'lucide-react';
import { useCareer } from '../context/CareerContext';
import type { OpportunityDoc } from '../types/career';

const TYPES: Array<'All' | OpportunityDoc['type']> = [
  'All',
  'Hackathon',
  'Competition',
  'Workshop',
  'Tech Event',
];

export function OpportunitiesModule() {
  const { profile, opportunities, toggleOpportunitySaved, addOpportunity } = useCareer();
  const [filterType, setFilterType] = useState<'All' | OpportunityDoc['type']>('All');
  const [savedOnly, setSavedOnly] = useState(false);
  const [eligibilityFilter, setEligibilityFilter] = useState('');
  const [showAdd, setShowAdd] = useState(false);

  const [title, setTitle] = useState('');
  const [organizer, setOrganizer] = useState('');
  const [type, setType] = useState<OpportunityDoc['type']>('Hackathon');
  const [deadline, setDeadline] = useState('2027-01-20');
  const [eligibility, setEligibility] = useState('Undergraduate & Graduate Students');
  const [tags, setTags] = useState('AI Engineering, Python');
  const [url, setUrl] = useState('');

  if (!profile) return null;

  const profileTokens = useMemo(() => {
    return [...profile.technicalSkills, ...profile.interests, profile.careerGoal]
      .join(' ')
      .toLowerCase();
  }, [profile]);

  const computeMatch = (opp: OpportunityDoc) => {
    let hits = 0;
    opp.tags.forEach((t) => {
      if (profileTokens.includes(t.toLowerCase())) hits += 1;
    });
    return Math.min(98, 62 + hits * 12);
  };

  const filtered = opportunities.filter((opp) => {
    if (filterType !== 'All' && opp.type !== filterType) return false;
    if (savedOnly && !opp.saved) return false;
    if (
      eligibilityFilter.trim() &&
      !opp.eligibility.toLowerCase().includes(eligibilityFilter.trim().toLowerCase()) &&
      !opp.title.toLowerCase().includes(eligibilityFilter.trim().toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !organizer.trim()) return;
    await addOpportunity({
      title: title.trim(),
      organizer: organizer.trim(),
      type,
      deadline,
      eligibility: eligibility.trim() || 'Open to Students',
      tags: tags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 10),
      url: url.trim(),
      isDemo: false,
      saved: true,
    });
    setTitle('');
    setOrganizer('');
    setUrl('');
    setShowAdd(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono text-blue-400">05. Opportunities</p>
          <h1 className="font-display text-2xl font-bold text-white mt-1">
            Smart Opportunity Matcher
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Hackathons, coding competitions, workshops, and events ranked by fit to your profile. Sample listings are marked as Demo Data.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-700 hover:border-slate-500 text-xs font-medium text-white whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Opportunity
        </button>
      </div>

      {showAdd && (
        <form onSubmit={handleAdd} className="glass-surface rounded-xl p-6 space-y-4">
          <h2 className="font-display text-base font-semibold text-white">Track Custom Opportunity</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Event Title"
              className="px-3.5 py-2 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white"
            />
            <input
              type="text"
              required
              value={organizer}
              onChange={(e) => setOrganizer(e.target.value)}
              placeholder="Organizer"
              className="px-3.5 py-2 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white"
            />
            <select
              value={type}
              onChange={(e) => setType(e.target.value as OpportunityDoc['type'])}
              className="px-3.5 py-2 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white"
            >
              <option value="Hackathon">Hackathon</option>
              <option value="Competition">Competition</option>
              <option value="Workshop">Workshop</option>
              <option value="Tech Event">Tech Event</option>
            </select>
            <input
              type="date"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              className="px-3.5 py-2 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white"
            />
            <input
              type="text"
              value={eligibility}
              onChange={(e) => setEligibility(e.target.value)}
              placeholder="Eligibility"
              className="px-3.5 py-2 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white"
            />
            <input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="Registration URL (optional)"
              className="px-3.5 py-2 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white"
            />
          </div>
          <input
            type="text"
            value={tags}
            onChange={(e) => setTags(e.target.value)}
            placeholder="Tags (comma separated)"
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
              Save Opportunity
            </button>
          </div>
        </form>
      )}

      {/* Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-900 border border-slate-800">
          {TYPES.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setFilterType(t)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                filterType === t ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3">
          <input
            type="text"
            value={eligibilityFilter}
            onChange={(e) => setEligibilityFilter(e.target.value)}
            placeholder="Filter eligibility or keyword..."
            className="px-3.5 py-2 rounded-lg bg-slate-950/80 border border-slate-700 text-xs text-white"
          />
          <button
            type="button"
            onClick={() => setSavedOnly((v) => !v)}
            className={`px-3.5 py-2 rounded-lg border text-xs font-medium whitespace-nowrap ${
              savedOnly
                ? 'bg-blue-600/20 border-blue-500 text-blue-300'
                : 'border-slate-700 text-slate-300 hover:text-white'
            }`}
          >
            Saved Only
          </button>
        </div>
      </div>

      {/* Opportunity Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {filtered.length === 0 ? (
          <div className="md:col-span-2 glass-surface rounded-xl p-8 text-center text-sm text-slate-400">
            No opportunities match your current filters.
          </div>
        ) : (
          filtered.map((opp) => {
            const matchScore = computeMatch(opp);
            return (
              <div key={opp.id} className="glass-surface rounded-xl p-6 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs text-slate-400">
                        {opp.type} · {opp.organizer}
                        {opp.isDemo ? ' · Demo Data' : ''}
                      </p>
                      <h2 className="font-display text-lg font-semibold text-white mt-0.5">
                        {opp.title}
                      </h2>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleOpportunitySaved(opp.id)}
                      aria-label={opp.saved ? 'Remove bookmark' : 'Save opportunity'}
                      className="p-2 rounded-lg border border-slate-800 hover:border-slate-600 text-slate-300"
                    >
                      {opp.saved ? (
                        <BookmarkCheck className="w-4 h-4 text-blue-400" />
                      ) : (
                        <Bookmark className="w-4 h-4" />
                      )}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300">
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      Deadline: <span className="font-mono tabular-nums">{opp.deadline}</span>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 text-blue-400 font-mono tabular-nums">
                      <Sparkles className="w-3.5 h-3.5" />
                      {matchScore}% Profile Match
                    </span>
                  </div>

                  <p className="text-xs text-slate-400">Eligibility: {opp.eligibility}</p>
                  <p className="text-xs text-slate-300">Focus: {opp.tags.join(' · ')}</p>
                </div>

                <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between gap-3">
                  <span className="text-xs text-slate-400">
                    {opp.saved ? 'Saved to your shortlist' : 'Matched via Career DNA'}
                  </span>
                  {opp.url && (
                    <a
                      href={opp.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/35 text-xs font-medium text-blue-300 whitespace-nowrap"
                    >
                      View Details
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
