import React, { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowUpRight, CalendarClock, Network, Table2 } from 'lucide-react';
import type {
  AchievementDoc,
  CourseDoc,
  ModuleKey,
  OpportunityDoc,
  ProjectDoc,
  SkillDoc,
  StudentProfile,
} from '../types/career';

type NodeCategory = 'Goal' | 'Skill' | 'Course' | 'Project' | 'Opportunity' | 'Achievement';
type FilterCategory = 'All' | 'Skill' | 'Course' | 'Project' | 'Opportunity' | 'Achievement';

interface DnaNode {
  id: string;
  label: string;
  category: NodeCategory;
  statusText: string;
  detail: string;
  goalRelation: string;
  improvingAction: string;
  timelineLabel: string;
  targetModule: ModuleKey;
  x: number;
  y: number;
  color: string;
  skillRef?: SkillDoc;
}

interface CareerDnaGraphProps {
  profile: StudentProfile;
  skills: SkillDoc[];
  courses: CourseDoc[];
  projects: ProjectDoc[];
  opportunities: OpportunityDoc[];
  achievements: AchievementDoc[];
  onNavigate?: (mod: ModuleKey) => void;
  compact?: boolean;
}

const FILTER_CATEGORIES: FilterCategory[] = [
  'All',
  'Skill',
  'Course',
  'Project',
  'Opportunity',
  'Achievement',
];

export function CareerDnaGraph({
  profile,
  skills,
  courses,
  projects,
  opportunities,
  achievements,
  onNavigate,
  compact = false,
}: CareerDnaGraphProps) {
  const [selectedId, setSelectedId] = useState<string>('goal-hub');
  const [viewMode, setViewMode] = useState<'graph' | 'table' | 'timeline'>('graph');
  const [categoryFilter, setCategoryFilter] = useState<FilterCategory>('All');
  const prefersReducedMotion = useReducedMotion();

  const allNodes = useMemo<DnaNode[]>(() => {
    const hub: DnaNode = {
      id: 'goal-hub',
      label: profile.careerGoal.length > 26 ? `${profile.careerGoal.slice(0, 26)}...` : profile.careerGoal,
      category: 'Goal',
      statusText: `Readiness ${profile.readinessScore}/100`,
      detail: `${profile.careerGoal} · ${profile.goalType || 'Internship'} · ${profile.experienceLevel}`,
      goalRelation: 'Central CareerOS anchor connecting every skill, project, and opportunity.',
      improvingAction: 'Complete Today’s Highest-Impact Action or close a Missing skill.',
      timelineLabel: profile.graduationTimeline || 'Active Track',
      targetModule: 'discover',
      x: 320,
      y: 165,
      color: '#3B82F6',
    };

    const ringNodes: Array<Omit<DnaNode, 'x' | 'y'>> = [];

    skills.slice(0, 4).forEach((s) => {
      ringNodes.push({
        id: `skill-${s.id}`,
        label: s.name,
        category: 'Skill',
        statusText: `${s.status} (${s.proficiency}%)`,
        detail: `${s.status} · ${s.proficiency}% / ${s.targetLevel ?? 80}% target (${s.category})`,
        goalRelation: s.relatedJobRequirement || s.whyMatters || `Required capability for ${profile.careerGoal}.`,
        improvingAction: s.recommendedActivity || `Take a verification quiz or apply ${s.name} in a project.`,
        timelineLabel: s.history?.[s.history.length - 1]?.date || 'Active Skill',
        targetModule: 'learn',
        color: s.status === 'Acquired' ? '#10B981' : s.status === 'In Progress' ? '#60A5FA' : '#F59E0B',
        skillRef: s,
      });
    });

    courses.slice(0, 2).forEach((c) => {
      ringNodes.push({
        id: `course-${c.id}`,
        label: c.title.length > 20 ? `${c.title.slice(0, 20)}...` : c.title,
        category: 'Course',
        statusText: `${c.status} (${c.progressPercent}%)`,
        detail: `${c.status} · ${c.progressPercent}% complete · ${c.provider}`,
        goalRelation: `Builds target competency in ${c.skillTarget}.`,
        improvingAction: `Advance course progress or pass module quiz for ${c.skillTarget}.`,
        timelineLabel: c.duration || 'Self-paced',
        targetModule: 'learn',
        color: '#8B5CF6',
      });
    });

    projects.slice(0, 2).forEach((p) => {
      ringNodes.push({
        id: `proj-${p.id}`,
        label: p.title.length > 20 ? `${p.title.slice(0, 20)}...` : p.title,
        category: 'Project',
        statusText: `${p.status} (${p.proofStrengthScore ?? 55}/100 proof)`,
        detail: `${p.status} · Stack: ${p.techStack.slice(0, 3).join(', ')}`,
        goalRelation: p.careerPurpose || `Verifiable portfolio proof for ${profile.careerGoal}.`,
        improvingAction: 'Verify README, tests, and live demo checklists before marking Showcased.',
        timelineLabel: p.estimatedTimeline || 'Active Build',
        targetModule: 'build',
        color: '#06B6D4',
      });
    });

    opportunities.slice(0, 2).forEach((o) => {
      ringNodes.push({
        id: `opp-${o.id}`,
        label: o.title.length > 20 ? `${o.title.slice(0, 20)}...` : o.title,
        category: 'Opportunity',
        statusText: o.status || (o.saved ? 'Saved' : 'New'),
        detail: `${o.type} · Deadline ${o.deadline}${o.isDemo ? ' · Demo Data' : ''}`,
        goalRelation: o.matchReason || `Matches ${profile.careerGoal} target track.`,
        improvingAction: o.recommendedPrepTasks?.[0] || 'Review eligibility and complete prep task.',
        timelineLabel: `Due ${o.deadline}`,
        targetModule: 'opportunities',
        color: '#A855F7',
      });
    });

    achievements.slice(0, 1).forEach((a) => {
      ringNodes.push({
        id: `ach-${a.id}`,
        label: a.title.length > 20 ? `${a.title.slice(0, 20)}...` : a.title,
        category: 'Achievement',
        statusText: `+${a.points} pts`,
        detail: `${a.category} · +${a.points} pts`,
        goalRelation: `Verified execution milestone toward ${profile.careerGoal}.`,
        improvingAction: 'Unlock next Career Milestone on your Dashboard.',
        timelineLabel: typeof a.createdAt === 'string' ? a.createdAt.slice(0, 10) : 'Unlocked',
        targetModule: 'dashboard',
        color: '#38BDF8',
      });
    });

    const filteredRing =
      categoryFilter === 'All'
        ? ringNodes
        : ringNodes.filter((n) => n.category === categoryFilter);

    const list: DnaNode[] = [hub];
    const total = Math.max(1, filteredRing.length);
    filteredRing.forEach((node, idx) => {
      const angle = (idx / total) * Math.PI * 2 - Math.PI / 2;
      const rx = 215;
      const ry = 118;
      list.push({
        ...node,
        x: Math.round(320 + Math.cos(angle) * rx),
        y: Math.round(165 + Math.sin(angle) * ry),
      });
    });

    return list;
  }, [profile, skills, courses, projects, opportunities, achievements, categoryFilter]);

  const selectedNode = allNodes.find((n) => n.id === selectedId) || allNodes[0];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Career DNA category filter">
          {FILTER_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              aria-pressed={categoryFilter === cat}
              onClick={() => setCategoryFilter(cat)}
              className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors ${
                categoryFilter === cat
                  ? 'bg-blue-600/25 border-blue-500 text-white'
                  : 'bg-slate-900/70 border-slate-800 text-slate-300 hover:text-white'
              }`}
            >
              {cat === 'All' ? 'All' : `${cat}s`}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5" role="group" aria-label="Career DNA view mode">
          <button
            type="button"
            aria-pressed={viewMode === 'graph'}
            onClick={() => setViewMode('graph')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs transition-colors ${
              viewMode === 'graph'
                ? 'border-blue-500 bg-blue-600/20 text-white'
                : 'border-slate-700 text-slate-300 hover:text-white'
            }`}
          >
            <Network className="w-3.5 h-3.5" aria-hidden="true" />
            Network
          </button>
          <button
            type="button"
            aria-pressed={viewMode === 'table'}
            onClick={() => setViewMode('table')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs transition-colors ${
              viewMode === 'table'
                ? 'border-blue-500 bg-blue-600/20 text-white'
                : 'border-slate-700 text-slate-300 hover:text-white'
            }`}
          >
            <Table2 className="w-3.5 h-3.5" aria-hidden="true" />
            Table
          </button>
          <button
            type="button"
            aria-pressed={viewMode === 'timeline'}
            onClick={() => setViewMode('timeline')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs transition-colors ${
              viewMode === 'timeline'
                ? 'border-blue-500 bg-blue-600/20 text-white'
                : 'border-slate-700 text-slate-300 hover:text-white'
            }`}
          >
            <CalendarClock className="w-3.5 h-3.5" aria-hidden="true" />
            Timeline
          </button>
        </div>
      </div>

      {viewMode === 'table' ? (
        <div className="overflow-x-auto rounded-xl border border-slate-800 bg-[#070B16]">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-800 text-slate-400">
              <tr>
                <th className="py-2.5 px-3">Type</th>
                <th className="py-2.5 px-3">Node</th>
                <th className="py-2.5 px-3">Status &amp; Connection</th>
                <th className="py-2.5 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {allNodes.map((node) => (
                <tr
                  key={node.id}
                  onClick={() => setSelectedId(node.id)}
                  className={`cursor-pointer hover:bg-slate-900/50 ${
                    selectedNode?.id === node.id ? 'bg-blue-950/20' : ''
                  }`}
                >
                  <td className="py-2.5 px-3 font-medium text-blue-300">{node.category}</td>
                  <td className="py-2.5 px-3 text-white font-medium">{node.label}</td>
                  <td className="py-2.5 px-3 text-slate-300">{node.detail}</td>
                  <td className="py-2.5 px-3 text-right">
                    {onNavigate && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onNavigate(node.targetModule);
                        }}
                        className="text-blue-400 hover:text-blue-300 font-medium"
                      >
                        Open
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : viewMode === 'timeline' ? (
        <div className="rounded-xl border border-slate-800 bg-[#070B16] p-4 space-y-2.5 max-h-72 overflow-y-auto">
          {allNodes.map((node) => (
            <button
              key={node.id}
              type="button"
              onClick={() => setSelectedId(node.id)}
              className={`w-full text-left rounded-lg border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs transition-colors ${
                selectedNode?.id === node.id
                  ? 'border-blue-500/60 bg-blue-950/25'
                  : 'border-slate-800/80 bg-slate-950/60 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: node.color }}
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="text-white font-medium truncate">
                    {node.category}: {node.label}
                  </p>
                  <p className="text-[11px] text-slate-400 truncate">{node.goalRelation}</p>
                </div>
              </div>
              <span className="font-mono text-[11px] text-slate-300 tabular-nums shrink-0">
                {node.timelineLabel}
              </span>
            </button>
          ))}
        </div>
      ) : (
        <div className="relative rounded-xl bg-[#070B16] border border-slate-800/80 overflow-hidden">
          <svg
            viewBox="0 0 640 330"
            className={`w-full ${compact ? 'h-60' : 'h-72 md:h-80'} select-none`}
            role="img"
            aria-label={`Career DNA graph connecting target goal ${profile.careerGoal} with ${allNodes.length - 1} nodes`}
          >
            <defs>
              <radialGradient id="dnaGlow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.22" />
                <stop offset="65%" stopColor="#7C3AED" stopOpacity="0.06" />
                <stop offset="100%" stopColor="#080D1A" stopOpacity="0" />
              </radialGradient>
            </defs>

            <rect width="640" height="330" fill="url(#dnaGlow)" />

            <ellipse
              cx="320"
              cy="165"
              rx="215"
              ry="118"
              fill="none"
              stroke="rgba(148, 163, 184, 0.12)"
              strokeDasharray="4 6"
            />

            {allNodes.slice(1).map((node, idx) => {
              const isSelected = selectedNode?.id === node.id || selectedNode?.id === 'goal-hub';
              return (
                <motion.line
                  key={`edge-${node.id}`}
                  x1={320}
                  y1={165}
                  x2={node.x}
                  y2={node.y}
                  stroke={node.color}
                  strokeOpacity={isSelected ? 0.55 : 0.2}
                  strokeWidth={isSelected ? 1.75 : 1}
                  initial={prefersReducedMotion ? false : { pathLength: 0, opacity: 0 }}
                  animate={{ pathLength: 1, opacity: 1 }}
                  transition={{
                    duration: prefersReducedMotion ? 0 : 0.4,
                    delay: prefersReducedMotion ? 0 : idx * 0.04,
                  }}
                />
              );
            })}

            {allNodes.slice(1).map((node, idx, arr) => {
              const next = arr[(idx + 1) % arr.length];
              if (!next || arr.length < 3) return null;
              return (
                <line
                  key={`ring-${node.id}-${next.id}`}
                  x1={node.x}
                  y1={node.y}
                  x2={next.x}
                  y2={next.y}
                  stroke="rgba(148, 163, 184, 0.14)"
                  strokeWidth="1"
                />
              );
            })}

            {allNodes.map((node) => {
              const isHub = node.id === 'goal-hub';
              const isActive = selectedNode?.id === node.id;
              return (
                <g
                  key={node.id}
                  tabIndex={0}
                  role="button"
                  aria-label={`${node.category}: ${node.label}. ${node.detail}`}
                  onClick={() => setSelectedId(node.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedId(node.id);
                    }
                  }}
                  className="cursor-pointer focus:outline-none"
                >
                  <circle
                    cx={node.x}
                    cy={node.y}
                    r={isHub ? 28 : isActive ? 17 : 13}
                    fill="#0B1222"
                    stroke={node.color}
                    strokeWidth={isActive ? 2.5 : 1.5}
                  />
                  <circle cx={node.x} cy={node.y} r={isHub ? 9 : 5} fill={node.color} />
                  <text
                    x={node.x}
                    y={node.y + (isHub ? 44 : 28)}
                    textAnchor="middle"
                    className="fill-slate-200 text-[11px] font-medium"
                  >
                    {node.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      )}

      {/* Selected Node Inspector (+ Deep Skill Inspector) */}
      {selectedNode && (
        <div className="rounded-xl bg-slate-900/75 border border-slate-800/80 p-4 space-y-3 text-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0 space-y-0.5">
              <div className="flex flex-wrap items-center gap-2 text-slate-400">
                <span className="font-semibold text-blue-400">{selectedNode.category}</span>
                <span aria-hidden="true">·</span>
                <span className="text-white font-medium">{selectedNode.label}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-slate-300 tabular-nums">{selectedNode.statusText}</span>
              </div>
              <p className="text-slate-200">{selectedNode.goalRelation}</p>
              <p className="text-emerald-300">Next improving action: {selectedNode.improvingAction}</p>
            </div>
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate(selectedNode.targetModule)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/30 text-xs font-medium text-blue-300 transition-colors whitespace-nowrap shrink-0"
              >
                Open Module
                <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          {selectedNode.skillRef && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-slate-800/80">
              <div>
                <span className="text-slate-400 block">Current vs Target Level</span>
                <span className="font-mono text-white font-semibold tabular-nums">
                  {selectedNode.skillRef.proficiency}% / {selectedNode.skillRef.targetLevel ?? 80}% target
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">Supporting Evidence</span>
                <span className="text-slate-200">
                  {selectedNode.skillRef.supportingEvidence || 'Tracked in CareerOS skill log.'}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">Related Project</span>
                <span className="text-cyan-300">
                  {selectedNode.skillRef.relatedProjectTitle || projects[0]?.title || 'Flagship Capstone'}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">Related Job Requirement</span>
                <span className="text-slate-200">
                  {selectedNode.skillRef.relatedJobRequirement || `${profile.careerGoal} core requirement`}
                </span>
              </div>
              {selectedNode.skillRef.history && selectedNode.skillRef.history.length > 0 && (
                <div className="sm:col-span-2">
                  <span className="text-slate-400 block">Progress History</span>
                  <span className="font-mono text-[11px] text-slate-300 tabular-nums">
                    {selectedNode.skillRef.history
                      .map((h) => `${h.date}: ${h.proficiency}%`)
                      .join(' → ')}
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
