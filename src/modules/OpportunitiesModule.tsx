import React, { useMemo, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  Calendar,
  ExternalLink,
  MapPin,
  Plus,
  Sparkles,
} from 'lucide-react';
import { useCareer } from '../context/CareerContext';
import { EmptyStateCard } from '../components/StateNotice';
import type { OpportunityDoc } from '../types/career';

const TYPES: Array<'All' | OpportunityDoc['type']> = [
  'All',
  'Hackathon',
  'Competition',
  'Workshop',
  'Tech Event',
];

const DIFFICULTIES: Array<'All' | NonNullable<OpportunityDoc['difficulty']>> = [
  'All',
  'Beginner',
  'Intermediate',
  'Advanced',
];

const OPP_STATUSES: Array<'All' | NonNullable<OpportunityDoc['status']>> = [
  'All',
  'New',
  'Saved',
  'Applied',
];

export function OpportunitiesModule() {
  const {
    profile,
    opportunities,
    toggleOpportunitySaved,
    updateOpportunityStatus,
    updateOpportunity,
    addOpportunity,
  } = useCareer();

  const [filterType, setFilterType] = useState<'All' | OpportunityDoc['type']>('All');
  const [filterDifficulty, setFilterDifficulty] =
    useState<'All' | NonNullable<OpportunityDoc['difficulty']>>('All');
  const [filterStatus, setFilterStatus] =
    useState<'All' | NonNullable<OpportunityDoc['status']>>('All');
  const [deadlineFilter, setDeadlineFilter] = useState<'All' | 'Upcoming30'>('All');
  const [savedOnly, setSavedOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showAdd, setShowAdd] = useState(false);

  const [title, setTitle] = useState('');
  const [organizer, setOrganizer] = useState('');
  const [type, setType] = useState<OpportunityDoc['type']>('Hackathon');
  const [difficulty, setDifficulty] =
    useState<NonNullable<OpportunityDoc['difficulty']>>('Intermediate');
  const [location, setLocation] = useState('Remote');
  const [deadline, setDeadline] = useState('2027-01-20');
  const [eligibility, setEligibility] = useState('Undergraduate & Graduate Students');
  const [tags, setTags] = useState('AI Engineering, Python');
  const [url, setUrl] = useState('');

  const profileTokens = useMemo(() => {
    if (!profile) return '';
    return [...profile.technicalSkills, ...profile.interests, profile.careerGoal]
      .join(' ')
      .toLowerCase();
  }, [profile]);

  if (!profile) return null;

  const computeMatch = (opp: OpportunityDoc) => {
    let hits = 0;
    opp.tags.forEach((t) => {
      if (profileTokens.includes(t.toLowerCase())) hits += 1;
    });
    return Math.min(98, 62 + hits * 12);
  };

  const resetFilters = () => {
    setFilterType('All');
    setFilterDifficulty('All');
    setFilterStatus('All');
    setDeadlineFilter('All');
    setSavedOnly(false);
    setSearchQuery('');
  };

  const filtered = opportunities.filter((opp) => {
    if (filterType !== 'All' && opp.type !== filterType) return false;
    if (filterDifficulty !== 'All' && (opp.difficulty || 'Intermediate') !== filterDifficulty) {
      return false;
    }
    const currentStatus = opp.status || (opp.saved ? 'Saved' : 'New');
    if (filterStatus !== 'All' && currentStatus !== filterStatus) return false;
    if (savedOnly && !opp.saved) return false;
    if (deadlineFilter === 'Upcoming30') {
      const parsed = Date.parse(opp.deadline);
      if (!Number.isNaN(parsed)) {
        const diffDays = (parsed - Date.now()) / (1000 * 60 * 60 * 24);
        if (diffDays < 0 || diffDays > 30) return false;
      }
    }
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      const hay = [
        opp.title,
        opp.organizer,
        opp.eligibility,
        opp.location || '',
        ...opp.tags,
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !organizer.trim()) return;
    const today = new Date().toISOString().slice(0, 10);
    await addOpportunity({
      title: title.trim(),
      organizer: organizer.trim(),
      type,
      difficulty,
      location: location.trim() || 'Remote',
      deadline,
      eligibility: eligibility.trim() || 'Open to Students',
      lastUpdated: today,
      freshnessLabel: 'Added by you',
      status: 'Saved',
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
          <p className="text-sm text-slate-300 mt-1">
            Filter hackathons, competitions, and workshops by skill fit, difficulty, location, and deadline. Sample entries are clearly tagged as Demo Data.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-700 hover:border-slate-500 text-xs font-medium text-white whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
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
              aria-label="Event Title"
              className="px-3.5 py-2 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white"
            />
            <input
              type="text"
              required
              value={organizer}
              onChange={(e) => setOrganizer(e.target.value)}
              placeholder="Organizer"
              aria-label="Organizer"
              className="px-3.5 py-2 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white"
            />
            <select
              value={type}
              onChange={(e) => setType(e.target.value as OpportunityDoc['type'])}
              aria-label="Opportunity Type"
              className="px-3.5 py-2 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white"
            >
              <option value="Hackathon">Hackathon</option>
              <option value="Competition">Competition</option>
              <option value="Workshop">Workshop</option>
              <option value="Tech Event">Tech Event</option>
            </select>
            <select
              value={difficulty}
              onChange={(e) =>
                setDifficulty(e.target.value as NonNullable<OpportunityDoc['difficulty']>)
              }
              aria-label="Difficulty"
              className="px-3.5 py-2 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white"
            >
              <option value="Beginner">Beginner</option>
              <option value="Intermediate">Intermediate</option>
              <option value="Advanced">Advanced</option>
            </select>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Location (e.g. Remote, Hybrid)"
              aria-label="Location"
              className="px-3.5 py-2 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white"
            />
            <input
              type="date"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              aria-label="Deadline"
              className="px-3.5 py-2 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white"
            />
            <input
              type="text"
              value={eligibility}
              onChange={(e) => setEligibility(e.target.value)}
              placeholder="Eligibility"
              aria-label="Eligibility"
              className="px-3.5 py-2 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white"
            />
            <input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="Registration URL (optional)"
              aria-label="Registration URL"
              className="px-3.5 py-2 rounded-lg bg-slate-950/80 border border-slate-700 text-sm text-white md:col-span-2"
            />
          </div>
          <input
            type="text"
            value={tags}
            onChange={(e) => setTags(e.target.value)}
            placeholder="Tags (comma separated)"
            aria-label="Tags"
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

      {/* Multi-Faceted Filters */}
      <div className="glass-surface rounded-xl p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-900 border border-slate-800">
            {TYPES.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setFilterType(t)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  filterType === t ? 'bg-blue-600 text-white' : 'text-slate-300 hover:text-white'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Location, remote, eligibility, or keyword..."
              aria-label="Filter opportunities by location, eligibility, or keyword"
              className="px-3.5 py-2 rounded-lg bg-slate-950/80 border border-slate-700 text-xs text-white min-w-[230px]"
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

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <label className="flex items-center gap-1.5 text-slate-300">
            <span className="text-slate-400">Difficulty:</span>
            <select
              value={filterDifficulty}
              onChange={(e) =>
                setFilterDifficulty(
                  e.target.value as 'All' | NonNullable<OpportunityDoc['difficulty']>
                )
              }
              className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
            >
              {DIFFICULTIES.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </label>

          <label className="flex items-center gap-1.5 text-slate-300">
            <span className="text-slate-400">Deadline:</span>
            <select
              value={deadlineFilter}
              onChange={(e) => setDeadlineFilter(e.target.value as 'All' | 'Upcoming30')}
              className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
            >
              <option value="All">All Dates</option>
              <option value="Upcoming30">Upcoming 30 Days</option>
            </select>
          </label>

          <label className="flex items-center gap-1.5 text-slate-300">
            <span className="text-slate-400">Status:</span>
            <select
              value={filterStatus}
              onChange={(e) =>
                setFilterStatus(
                  e.target.value as 'All' | NonNullable<OpportunityDoc['status']>
                )
              }
              className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
            >
              {OPP_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {/* Opportunity Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {filtered.length === 0 ? (
          <div className="md:col-span-2">
            <EmptyStateCard
              title="No opportunities match your filters"
              description="Try clearing your search or difficulty filter, or track a custom hackathon or workshop you want to prepare for."
              actionLabel="Reset Filters"
              onAction={resetFilters}
            />
          </div>
        ) : (
          filtered.map((opp) => {
            const matchScore = computeMatch(opp);
            const currentStatus = opp.status || (opp.saved ? 'Saved' : 'New');
            return (
              <div
                key={opp.id}
                className="glass-surface rounded-xl p-6 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                        <span>
                          {opp.type} · {opp.organizer}
                        </span>
                        {opp.difficulty && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-slate-300">{opp.difficulty}</span>
                          </>
                        )}
                        {opp.isDemo && (
                          <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-[11px] font-medium text-amber-300">
                            Demo Data
                          </span>
                        )}
                      </div>
                      <h2 className="font-display text-lg font-semibold text-white mt-1">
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
                        <BookmarkCheck className="w-4 h-4 text-blue-400" aria-hidden="true" />
                      ) : (
                        <Bookmark className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300">
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                      Deadline: <span className="font-mono tabular-nums">{opp.deadline}</span>
                    </span>
                    {opp.location && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                          {opp.location}
                        </span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 text-blue-400 font-mono tabular-nums">
                      <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                      {matchScore}% Profile Match
                    </span>
                  </div>

                  <p className="text-xs text-slate-400">
                    Eligibility: {opp.eligibility}
                    {opp.workMode ? ` · ${opp.workMode}` : ''}
                  </p>
                  <p className="text-xs text-slate-300">Focus: {opp.tags.join(' · ')}</p>

                  {opp.matchReason && (
                    <p className="text-xs text-emerald-300">Why it fits: {opp.matchReason}</p>
                  )}
                  {opp.requiredSkills && opp.requiredSkills.length > 0 && (
                    <p className="text-[11px] text-slate-300">
                      Required: {opp.requiredSkills.join(', ')}
                      {opp.preferredSkills?.length ? ` · Preferred: ${opp.preferredSkills.join(', ')}` : ''}
                    </p>
                  )}
                  {opp.missingRequirements && opp.missingRequirements.length > 0 && (
                    <p className="text-[11px] text-amber-300">
                      Missing prep: {opp.missingRequirements.join(' · ')}
                    </p>
                  )}
                  {opp.recommendedPrepTasks && opp.recommendedPrepTasks.length > 0 && (
                    <p className="text-[11px] text-blue-300">
                      Prep task: {opp.recommendedPrepTasks[0]}
                    </p>
                  )}

                  {(opp.freshnessLabel || opp.lastUpdated || opp.lastVerifiedDate) && (
                    <p className="text-[11px] text-slate-400">
                      Freshness: {opp.freshnessLabel || 'Updated'}{' '}
                      {opp.lastVerifiedDate || opp.lastUpdated
                        ? `(Verified ${opp.lastVerifiedDate || opp.lastUpdated})`
                        : ''}
                    </p>
                  )}

                  {/* Notes & Reminder Date */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    <input
                      type="text"
                      aria-label={`Notes for ${opp.title}`}
                      value={opp.notes || ''}
                      onChange={(e) => updateOpportunity(opp.id, { notes: e.target.value })}
                      placeholder="Add personal prep note..."
                      className="px-2.5 py-1.5 rounded-md bg-slate-950/80 border border-slate-800 text-xs text-slate-200"
                    />
                    <input
                      type="date"
                      aria-label={`Reminder date for ${opp.title}`}
                      value={opp.reminderDate || ''}
                      onChange={(e) => updateOpportunity(opp.id, { reminderDate: e.target.value })}
                      className="px-2.5 py-1.5 rounded-md bg-slate-950/80 border border-slate-800 text-xs text-slate-200"
                    />
                  </div>
                  {currentStatus === 'Rejected' && (
                    <input
                      type="text"
                      aria-label={`Reject reason for ${opp.title}`}
                      value={opp.rejectReason || ''}
                      onChange={(e) => updateOpportunity(opp.id, { rejectReason: e.target.value })}
                      placeholder="Optional reason skipped (e.g. deadline conflict, wrong stack)"
                      className="w-full px-2.5 py-1.5 rounded-md bg-slate-950/80 border border-slate-800 text-xs text-slate-300"
                    />
                  )}
                </div>

                <div className="pt-3 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
                  <label className="flex items-center gap-2 text-xs text-slate-400">
                    <span>Status:</span>
                    <select
                      aria-label={`Status for ${opp.title}`}
                      value={currentStatus}
                      onChange={(e) =>
                        updateOpportunityStatus(
                          opp.id,
                          e.target.value as NonNullable<OpportunityDoc['status']>
                        )
                      }
                      className="px-2.5 py-1 rounded-md bg-slate-900 border border-slate-700 text-xs text-slate-200"
                    >
                      <option value="New">New</option>
                      <option value="Saved">Saved</option>
                      <option value="Applied">Applied</option>
                      <option value="Rejected">Rejected</option>
                    </select>
                  </label>

                  {opp.url && (
                    <a
                      href={opp.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/35 text-xs font-medium text-blue-300 whitespace-nowrap"
                    >
                      View Details
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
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
