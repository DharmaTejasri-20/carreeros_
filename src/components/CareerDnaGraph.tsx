import React, { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowUpRight, Table2, Network } from 'lucide-react';
import type {
  AchievementDoc,
  CourseDoc,
  ModuleKey,
  OpportunityDoc,
  ProjectDoc,
  SkillDoc,
  StudentProfile,
} from '../types/career';

interface DnaNode {
  id: string;
  label: string;
  category: 'Goal' | 'Skill' | 'Course' | 'Project' | 'Opportunity' | 'Achievement';
  detail: string;
  targetModule: ModuleKey;
  x: number;
  y: number;
  color: string;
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
  const [viewMode, setViewMode] = useState<'graph' | 'table'>('graph');
  const prefersReducedMotion = useReducedMotion();

  const nodes = useMemo<DnaNode[]>(() => {
    const list: DnaNode[] = [
      {
        id: 'goal-hub',
        label: profile.careerGoal.length > 26 ? `${profile.careerGoal.slice(0, 26)}...` : profile.careerGoal,
        category: 'Goal',
        detail: `${profile.careerGoal} · ${profile.experienceLevel} · Readiness ${profile.readinessScore}/100`,
        targetModule: 'discover',
        x: 320,
        y: 165,
        color: '#3B82F6',
      },
    ];

    const ringNodes: Array<Omit<DnaNode, 'x' | 'y'>> = [];

    skills.slice(0, 3).forEach((s) => {
      ringNodes.push({
        id: `skill-${s.id}`,
        label: s.name,
        category: 'Skill',
        detail: `${s.status} · ${s.proficiency}% proficiency (${s.category})`,
        targetModule: 'learn',
        color: s.status === 'Acquired' ? '#10B981' : s.status === 'In Progress' ? '#60A5FA' : '#F59E0B',
      });
    });

    courses.slice(0, 2).forEach((c) => {
      ringNodes.push({
        id: `course-${c.id}`,
        label: c.title.length > 20 ? `${c.title.slice(0, 20)}...` : c.title,
        category: 'Course',
        detail: `${c.status} · ${c.progressPercent}% complete · ${c.provider}`,
        targetModule: 'learn',
        color: '#8B5CF6',
      });
    });

    projects.slice(0, 2).forEach((p) => {
      ringNodes.push({
        id: `proj-${p.id}`,
        label: p.title.length > 20 ? `${p.title.slice(0, 20)}...` : p.title,
        category: 'Project',
        detail: `${p.status} · Stack: ${p.techStack.slice(0, 3).join(', ')}`,
        targetModule: 'build',
        color: '#06B6D4',
      });
    });

    opportunities.slice(0, 1).forEach((o) => {
      ringNodes.push({
        id: `opp-${o.id}`,
        label: o.title.length > 20 ? `${o.title.slice(0, 20)}...` : o.title,
        category: 'Opportunity',
        detail: `${o.type} · Deadline ${o.deadline}${o.isDemo ? ' · Demo Data' : ''}`,
        targetModule: 'opportunities',
        color: '#A855F7',
      });
    });

    achievements.slice(0, 1).forEach((a) => {
      ringNodes.push({
        id: `ach-${a.id}`,
        label: a.title.length > 20 ? `${a.title.slice(0, 20)}...` : a.title,
        category: 'Achievement',
        detail: `${a.category} · +${a.points} pts`,
        targetModule: 'dashboard',
        color: '#38BDF8',
      });
    });

    const total = Math.max(1, ringNodes.length);
    ringNodes.forEach((node, idx) => {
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
  }, [profile, skills, courses, projects, opportunities, achievements]);

  const selectedNode = nodes.find((n) => n.id === selectedId) || nodes[0];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={() => setViewMode(viewMode === 'graph' ? 'table' : 'graph')}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-slate-700 hover:border-slate-500 text-xs text-slate-300 hover:text-white transition-colors"
        >
          {viewMode === 'graph' ? (
            <>
              <Table2 className="w-3.5 h-3.5" aria-hidden="true" />
              Accessible Table View
            </>
          ) : (
            <>
              <Network className="w-3.5 h-3.5" aria-hidden="true" />
              Network View
            </>
          )}
        </button>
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
              {nodes.map((node) => (
                <tr key={node.id} className="hover:bg-slate-900/50">
                  <td className="py-2.5 px-3 font-medium text-blue-300">{node.category}</td>
                  <td className="py-2.5 px-3 text-white font-medium">{node.label}</td>
                  <td className="py-2.5 px-3 text-slate-300">{node.detail}</td>
                  <td className="py-2.5 px-3 text-right">
                    {onNavigate && (
                      <button
                        type="button"
                        onClick={() => onNavigate(node.targetModule)}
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
      ) : (
        <div className="relative rounded-xl bg-[#070B16] border border-slate-800/80 overflow-hidden">
          <svg
            viewBox="0 0 640 330"
            className={`w-full ${compact ? 'h-60' : 'h-72 md:h-80'} select-none`}
            role="img"
            aria-label={`Career DNA graph connecting target goal ${profile.careerGoal} with ${nodes.length - 1} skills, courses, projects, and opportunities`}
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

            {nodes.slice(1).map((node, idx) => {
              const isSelected = selectedNode?.id === node.id || selectedNode?.id === 'goal-hub';
              return (
                <motion.line
                  key={`edge-${node.id}`}
                  x1={320}
                  y1={165}
                  x2={node.x}
                  y2={node.y}
                  stroke={node.color}
                  strokeOpacity={isSelected ? 0.5 : 0.2}
                  strokeWidth={isSelected ? 1.75 : 1}
                  initial={prefersReducedMotion ? false : { pathLength: 0, opacity: 0 }}
                  animate={{ pathLength: 1, opacity: 1 }}
                  transition={{ duration: prefersReducedMotion ? 0 : 0.4, delay: prefersReducedMotion ? 0 : idx * 0.04 }}
                />
              );
            })}

            {nodes.slice(1).map((node, idx, arr) => {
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

            {nodes.map((node) => {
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

      {selectedNode && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-xl bg-slate-900/70 border border-slate-800/80">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <span className="font-medium text-blue-400">{selectedNode.category}</span>
              <span aria-hidden="true">·</span>
              <span className="truncate text-slate-300">{selectedNode.label}</span>
            </div>
            <p className="text-sm text-slate-200 mt-0.5 truncate">{selectedNode.detail}</p>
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
      )}
    </div>
  );
}
