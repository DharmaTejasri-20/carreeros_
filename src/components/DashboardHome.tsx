import React, { useMemo } from 'react';
import {
  ArrowUpRight,
  Award,
  Bot,
  CheckCircle2,
  Circle,
  Compass,
  FolderGit2,
  Map,
  Target,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useCareer } from '../context/CareerContext';
import { CareerDnaGraph } from './CareerDnaGraph';

export function DashboardHome() {
  const {
    profile,
    roadmaps,
    skills,
    courses,
    projects,
    opportunities,
    applications,
    achievements,
    setActiveModule,
    toggleDailyTask,
  } = useCareer();

  if (!profile) return null;

  const activeRoadmap = roadmaps[0];
  const roadmapProgress = activeRoadmap?.progressPercent ?? 0;
  const acquiredSkills = skills.filter((s) => s.status === 'Acquired');
  const missingSkills = skills.filter((s) => s.status === 'Missing');
  const todaysTasks = (activeRoadmap?.dailyTasks || []).slice(0, 3);
  const upcomingHackathons = opportunities.slice(0, 3);
  const recommendedJobs = applications.slice(0, 3);
  const recentAchievements = achievements.slice(0, 4);

  const skillChartData = useMemo(
    () =>
      skills.slice(0, 6).map((s) => ({
        name: s.name.length > 14 ? `${s.name.slice(0, 14)}…` : s.name,
        proficiency: s.proficiency,
      })),
    [skills]
  );

  return (
    <div className="space-y-8">
      {/* Welcome Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-sm text-blue-400 font-medium">
            {profile.college} · {profile.degree} {profile.branch} · {profile.academicYear}
          </p>
          <h1 className="font-display text-2xl md:text-3xl font-bold text-white tracking-tight">
            Welcome back, {profile.name}
          </h1>
          <p className="text-sm text-slate-300">
            Target Goal: <span className="text-white font-medium">{profile.careerGoal}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setActiveModule('discover')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-700 hover:border-slate-500 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap"
          >
            <Compass className="w-3.5 h-3.5 text-blue-400" />
            Run Discovery Audit
          </button>
          <button
            type="button"
            onClick={() => setActiveModule('agent')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white transition-colors whitespace-nowrap"
          >
            <Bot className="w-3.5 h-3.5" />
            Plan Today with AI Agent
          </button>
        </div>
      </div>

      {/* Top KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="glass-surface rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Career Readiness Score</span>
            <TrendingUp className="w-4 h-4 text-blue-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-mono text-3xl font-bold text-white tabular-nums">
              {profile.readinessScore}
            </span>
            <span className="font-mono text-sm text-slate-400 tabular-nums">/ 100</span>
          </div>
          <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-blue-500 to-violet-500 transition-all duration-300"
              style={{ width: `${profile.readinessScore}%` }}
            />
          </div>
        </div>

        <div className="glass-surface rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Roadmap Progress</span>
            <Map className="w-4 h-4 text-violet-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-mono text-3xl font-bold text-white tabular-nums">
              {roadmapProgress}%
            </span>
            <span className="text-xs text-slate-400">{activeRoadmap?.timeframe || '6-Month'}</span>
          </div>
          <p className="text-xs text-slate-400 tabular-nums">
            {activeRoadmap?.milestones.filter((m) => m.completed).length ?? 0} of{' '}
            {activeRoadmap?.milestones.length ?? 0} milestones completed
          </p>
        </div>

        <div className="glass-surface rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Skills Acquired</span>
            <Target className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-mono text-3xl font-bold text-white tabular-nums">
              {acquiredSkills.length}
            </span>
            <span className="text-xs text-slate-400 tabular-nums">
              · {missingSkills.length} gaps detected
            </span>
          </div>
          <button
            type="button"
            onClick={() => setActiveModule('learn')}
            className="text-xs text-blue-400 hover:text-blue-300 font-medium"
          >
            Inspect Career Gap Detector →
          </button>
        </div>

        <div className="glass-surface rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Portfolio & Readiness</span>
            <FolderGit2 className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-mono text-3xl font-bold text-white tabular-nums">
              {projects.length}
            </span>
            <span className="text-xs text-slate-400">
              {projects.filter((p) => p.status === 'Showcased').length} showcased
            </span>
          </div>
          <button
            type="button"
            onClick={() => setActiveModule('build')}
            className="text-xs text-blue-400 hover:text-blue-300 font-medium"
          >
            Generate AI Project Ideas →
          </button>
        </div>
      </div>

      {/* Career DNA + Today's Action */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 glass-surface rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-white">Career DNA Network</h2>
              <p className="text-xs text-slate-400">
                Click any node to inspect links between your goal, skills, courses, projects, and opportunities.
              </p>
            </div>
          </div>
          <CareerDnaGraph
            profile={profile}
            skills={skills}
            courses={courses}
            projects={projects}
            opportunities={opportunities}
            achievements={achievements}
            onNavigate={setActiveModule}
            compact
          />
        </div>

        <div className="lg:col-span-5 glass-surface rounded-xl p-6 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-semibold text-white">Today&apos;s Action</h2>
                <p className="text-xs text-slate-400">Three personalized focus tasks for today</p>
              </div>
              <button
                type="button"
                onClick={() => setActiveModule('roadmap')}
                className="text-xs font-medium text-blue-400 hover:text-blue-300 whitespace-nowrap"
              >
                Full Roadmap
              </button>
            </div>

            {todaysTasks.length === 0 ? (
              <div className="p-4 rounded-lg border border-slate-800 text-sm text-slate-400">
                No tasks scheduled yet. Generate a roadmap in Module 02 to populate Today&apos;s Action.
              </div>
            ) : (
              <div className="divide-y divide-slate-800/80 border border-slate-800/80 rounded-xl overflow-hidden">
                {todaysTasks.map((task) => (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => activeRoadmap && toggleDailyTask(activeRoadmap.id, task.id)}
                    className="w-full p-4 bg-slate-900/40 hover:bg-slate-900/80 flex items-start gap-3 text-left transition-colors"
                  >
                    {task.completed ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                    ) : (
                      <Circle className="w-5 h-5 text-slate-500 shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-sm font-medium ${
                          task.completed ? 'line-through text-slate-500' : 'text-slate-100'
                        }`}
                      >
                        {task.title}
                      </p>
                      <p className="text-xs text-slate-400 mt-1">
                        {task.moduleTag} · <span className="font-mono tabular-nums">{task.estimatedMinutes} min</span>
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl bg-[#0B1222] border border-slate-800/90 p-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src="/src/assets/images/ai_career_agent_core_1796311355626.jpg"
                alt="AI Career Agent"
                referrerPolicy="no-referrer"
                className="w-10 h-10 rounded-lg object-cover border border-blue-500/30 shrink-0"
              />
              <div className="min-w-0">
                <p className="text-xs font-medium text-blue-400">Central AI Career Agent</p>
                <p className="text-xs text-slate-300 truncate">Ready to adapt your plan to today&apos;s progress</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActiveModule('agent')}
              className="px-3 py-1.5 rounded-lg bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/30 text-xs font-medium text-blue-300 whitespace-nowrap shrink-0"
            >
              Open Agent
            </button>
          </div>
        </div>
      </div>

      {/* Skills Proficiency Bar Chart + Achievements */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 glass-surface rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-semibold text-white">Skill Readiness Profile</h2>
              <p className="text-xs text-slate-400">Current proficiency across tracked technical skills</p>
            </div>
            <button
              type="button"
              onClick={() => setActiveModule('learn')}
              className="text-xs font-medium text-blue-400 hover:text-blue-300"
            >
              Upskill & Quizzes
            </button>
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={skillChartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <XAxis dataKey="name" stroke="#94A3B8" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="#94A3B8" fontSize={12} tickLine={false} axisLine={false} domain={[0, 100]} />
                <Tooltip
                  cursor={{ fill: 'rgba(59, 130, 246, 0.08)' }}
                  contentStyle={{
                    backgroundColor: '#0F172A',
                    border: '1px solid rgba(148, 163, 184, 0.2)',
                    borderRadius: '8px',
                    color: '#F1F5F9',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="proficiency" fill="#3B82F6" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 glass-surface rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-white">Recent Achievements</h2>
            <Award className="w-4 h-4 text-amber-400" />
          </div>

          <div className="divide-y divide-slate-800/80">
            {recentAchievements.map((ach) => (
              <div key={ach.id} className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-white truncate">{ach.title}</p>
                  <p className="text-xs text-slate-400 mt-0.5">{ach.description}</p>
                </div>
                <span className="font-mono text-xs font-semibold text-emerald-400 tabular-nums shrink-0">
                  +{ach.points} pts
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Upcoming Hackathons & Recommended Internships */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-surface rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-semibold text-white">Upcoming Hackathons & Events</h2>
              <p className="text-xs text-slate-400">Matched to your profile · Sample listings clearly labelled</p>
            </div>
            <button
              type="button"
              onClick={() => setActiveModule('opportunities')}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-400 hover:text-blue-300 whitespace-nowrap"
            >
              View All
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="divide-y divide-slate-800/80">
            {upcomingHackathons.map((opp) => (
              <div key={opp.id} className="py-3.5 first:pt-0 last:pb-0 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-white truncate">{opp.title}</p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {opp.type} · Deadline {opp.deadline}
                    {opp.isDemo ? ' · Demo Data' : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveModule('opportunities')}
                  className="px-3 py-1.5 rounded-lg border border-slate-700 hover:border-blue-500/50 text-xs font-medium text-slate-200 whitespace-nowrap shrink-0"
                >
                  Inspect
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="glass-surface rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-semibold text-white">Recommended Internships & Roles</h2>
              <p className="text-xs text-slate-400">Skill-aligned tracker · Demo opportunities labelled</p>
            </div>
            <button
              type="button"
              onClick={() => setActiveModule('jobs')}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-400 hover:text-blue-300 whitespace-nowrap"
            >
              Open Tracker
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="divide-y divide-slate-800/80">
            {recommendedJobs.map((job) => (
              <div key={job.id} className="py-3.5 first:pt-0 last:pb-0 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-white truncate">{job.role}</p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {job.company} · {job.status}
                    {job.isDemo ? ' · Demo Data' : ''}
                  </p>
                </div>
                <span className="font-mono text-xs font-semibold text-blue-400 tabular-nums shrink-0">
                  {job.matchScore}% match
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
