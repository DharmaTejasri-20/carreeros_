import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Bot,
  Briefcase,
  CheckCircle2,
  Compass,
  FileCheck2,
  FolderGit2,
  GraduationCap,
  Map,
  Moon,
  ShieldCheck,
  Sun,
  Trophy,
} from 'lucide-react';

interface LandingPageProps {
  onGetStarted: () => void;
  onStartDemo: () => void;
  theme?: 'dark' | 'light';
  onToggleTheme?: () => void;
}

interface RolePreview {
  id: string;
  role: string;
  gap: string;
  todayAction: string;
  timeEstimate: string;
  expectedProof: string;
  readinessDelta: string;
}

const PREVIEW_ROLES: RolePreview[] = [
  {
    id: 'ai',
    role: 'AI Engineer',
    gap: 'RAG & Vector Databases (currently 20% vs 75% intern bar)',
    todayAction: 'Run Career Gap Detector & scope an evaluated PDF citation copilot',
    timeEstimate: '25 min today',
    expectedProof: 'GitHub repo with retrieval precision >= 85% benchmark table',
    readinessDelta: '64 -> 72 Readiness',
  },
  {
    id: 'swe',
    role: 'Backend / Full-Stack Intern',
    gap: 'Docker & Automated API Testing (Missing)',
    todayAction: 'Containerize Express API and add Vitest integration checks',
    timeEstimate: '30 min today',
    expectedProof: 'Passing CI workflow + documented API health contract',
    readinessDelta: '58 -> 67 Readiness',
  },
  {
    id: 'data',
    role: 'Applied ML & Data Analyst',
    gap: 'SQL Window Functions & Experiment Tracking',
    todayAction: 'Complete 4-question diagnostic quiz and publish notebook summary',
    timeEstimate: '20 min today',
    expectedProof: 'Verified quiz score + quantified ATS resume project bullet',
    readinessDelta: '61 -> 69 Readiness',
  },
];

const OUTCOME_PILLARS = [
  {
    step: '01',
    outcome: 'Discover your direction',
    summary: 'Replace guesswork with a grounded target role and realistic weekly timeline.',
    modules: [
      {
        num: '01',
        name: 'Discover',
        desc: 'Career fit assessment, hiring outlook, day-in-life summary, and skill alignment.',
        icon: Compass,
      },
      {
        num: '02',
        name: 'Roadmap',
        desc: '3, 6, or 12-month milestone plan paced to your weekly hours with definitions of done.',
        icon: Map,
      },
    ],
  },
  {
    step: '02',
    outcome: 'Build the right skills',
    summary: 'Study only what closes real role gaps, reinforced by diagnostics and an ecosystem agent.',
    modules: [
      {
        num: '03',
        name: 'Learn & Upskill',
        desc: 'Gap detector against industry bars, targeted courses, and AI skill verification quizzes.',
        icon: GraduationCap,
      },
      {
        num: '08',
        name: 'AI Career Agent',
        desc: 'Cross-module Gemini assistant that turns advice directly into roadmap milestones or tasks.',
        icon: Bot,
      },
    ],
  },
  {
    step: '03',
    outcome: 'Prove your ability',
    summary: 'Recruiters trust shipped code and measurable results more than course lists.',
    modules: [
      {
        num: '04',
        name: 'Build & Showcase',
        desc: 'Portfolio blueprints with acceptance criteria, GitHub checklists, and live demo tracking.',
        icon: FolderGit2,
      },
      {
        num: '05',
        name: 'Opportunities',
        desc: 'Filterable hackathons, competitions, and workshops matched to your active skill stack.',
        icon: Trophy,
      },
    ],
  },
  {
    step: '04',
    outcome: 'Launch your career',
    summary: 'Package your work for ATS screens and rehearse interviews grounded in your own projects.',
    modules: [
      {
        num: '06',
        name: 'Professional Identity',
        desc: 'Resume audit, ATS keyword match explanation, LinkedIn summary, and Markdown export.',
        icon: FileCheck2,
      },
      {
        num: '07',
        name: 'Internships & Jobs',
        desc: 'Role-specific resume tailoring, cover letter drafting, mock interview scoring, and tracker.',
        icon: Briefcase,
      },
    ],
  },
];

const COMPARISON_ROWS = [
  {
    dimension: 'Memory & Context',
    chatbot: 'Forgets your degree, skill confidence, and completed tasks each new thread.',
    careeros: 'Reads one shared Career DNA profile synced across every module in Firestore.',
  },
  {
    dimension: 'Next Action Clarity',
    chatbot: 'Returns generic 10-bullet lists without time bounds or completion criteria.',
    careeros: 'Prescribes 1 highest-impact action for today with time, reason, and proof expected.',
  },
  {
    dimension: 'Proof of Skill',
    chatbot: 'Stops at text advice—no tracking of projects, GitHub checklists, or quizzes.',
    careeros: 'Tracks shipped repositories, acceptance criteria, ATS scores, and mock interview feedback.',
  },
];

export function LandingPage({
  onGetStarted,
  onStartDemo,
  theme = 'dark',
  onToggleTheme,
}: LandingPageProps) {
  const [selectedPreviewId, setSelectedPreviewId] = useState('ai');
  const activePreview =
    PREVIEW_ROLES.find((r) => r.id === selectedPreviewId) || PREVIEW_ROLES[0];

  return (
    <div className="min-h-screen bg-[var(--cos-bg-canvas)] text-[var(--cos-text-primary)] transition-colors duration-200">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:rounded-lg focus:bg-blue-600 focus:text-white focus:text-sm focus:font-medium"
      >
        Skip to main content
      </a>

      {/* Top Bar Contract: 3 clean zones */}
      <header className="sticky top-0 z-40 border-b border-slate-200 dark:border-slate-800/80 bg-white/90 dark:bg-[#080D1A]/90 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 rounded"
          >
            CareerOS
          </a>

          <nav aria-label="Landing navigation" className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a href="#outcomes" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Outcomes &amp; Modules
            </a>
            <a href="#why-careeros" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Why CareerOS
            </a>
            <a href="#trust" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Trust &amp; Transparency
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            {onToggleTheme && (
              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                className="p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-900/70 text-slate-700 dark:text-slate-200 hover:border-blue-500/50 transition-colors"
              >
                {theme === 'dark' ? (
                  <Sun className="w-4 h-4 text-amber-400" aria-hidden="true" />
                ) : (
                  <Moon className="w-4 h-4 text-slate-700" aria-hidden="true" />
                )}
              </button>
            )}
            <button
              type="button"
              onClick={onStartDemo}
              className="hidden sm:inline-flex px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 hover:border-slate-500 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap"
            >
              Try Interactive Demo
            </button>
            <button
              type="button"
              onClick={onGetStarted}
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-sm font-medium text-white transition-colors whitespace-nowrap shrink-0"
            >
              Build My Career Plan
            </button>
          </div>
        </div>
      </header>

      <main id="main-content">
        {/* Hero Section */}
        <section id="top" className="max-w-7xl mx-auto px-6 pt-14 pb-16 lg:pt-20 lg:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
              <p className="text-sm font-medium text-blue-600 dark:text-blue-400 tracking-wide">
                Personal AI Career Execution System for College Students
              </p>
              <h1
                className="font-display font-bold tracking-tight text-slate-900 dark:text-white leading-[1.08]"
                style={{ fontSize: 'clamp(2.2rem, 3.8vw, 3.5rem)', textWrap: 'balance' }}
              >
                Turn your target career into a personalized weekly plan, visible proof of skill, and job-ready confidence.
              </h1>
              <p className="text-base md:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                Connect your degree, current skills, missing gaps, portfolio builds, ATS resume audit, and mock interview practice in one shared workspace—so every study hour moves you closer to an internship or offer.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <button
                  type="button"
                  onClick={onGetStarted}
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-sm font-semibold text-white transition-colors whitespace-nowrap shrink-0"
                >
                  Build My Career Plan
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={onStartDemo}
                  className="inline-flex items-center gap-2 px-5 py-3.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:border-blue-500/60 bg-white dark:bg-slate-900/70 text-sm font-medium text-slate-800 dark:text-slate-100 transition-colors whitespace-nowrap shrink-0"
                >
                  Try Interactive Demo
                </button>
              </div>

              <p className="text-xs text-slate-500 dark:text-slate-400">
                Takes under 3 minutes to set up · Sample demo workspace available with zero sign-in required.
              </p>
            </div>

            {/* Interactive Visual Outcome Preview */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className="lg:col-span-6 relative rounded-2xl overflow-hidden border border-slate-800 bg-[#0B1222] p-6 flex flex-col justify-between gap-5"
            >
              <img
                src="/src/assets/images/hero_career_dna_1796311355591.jpg"
                alt="CareerOS Career DNA interconnected visualization background"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover absolute inset-0 opacity-25 pointer-events-none"
              />
              <div className="relative z-10 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-blue-300">
                    Interactive Outcome Preview · Sample Demo Data
                  </span>
                  <div className="flex flex-wrap gap-1.5" role="group" aria-label="Preview target role">
                    {PREVIEW_ROLES.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSelectedPreviewId(item.id)}
                        className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                          selectedPreviewId === item.id
                            ? 'bg-blue-600 text-white'
                            : 'bg-slate-900/80 border border-slate-700 text-slate-300 hover:text-white'
                        }`}
                      >
                        {item.role}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl bg-slate-900/90 backdrop-blur-md border border-slate-700/80 p-5 space-y-4">
                  <div>
                    <span className="text-xs text-slate-400 block">1. Target Goal</span>
                    <p className="font-display text-lg font-semibold text-white mt-0.5">
                      {activePreview.role}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-800/80">
                    <span className="text-xs text-amber-300 block">2. Detected Skill Gap</span>
                    <p className="text-sm text-slate-200 mt-0.5">{activePreview.gap}</p>
                  </div>

                  <div className="pt-3 border-t border-slate-800/80">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-blue-300">3. Today&apos;s Recommended Action</span>
                      <span className="font-mono tabular-nums text-slate-400">
                        {activePreview.timeEstimate}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-white mt-0.5">{activePreview.todayAction}</p>
                  </div>

                  <div className="pt-3 border-t border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <span className="text-xs text-emerald-300 block">4. Proof Created</span>
                      <p className="text-xs text-slate-200 mt-0.5">{activePreview.expectedProof}</p>
                    </div>
                    <span className="font-mono tabular-nums text-xs font-semibold text-blue-300 shrink-0">
                      {activePreview.readinessDelta}
                    </span>
                  </div>
                </div>
              </div>

              <div className="relative z-10 flex items-center justify-between text-xs text-slate-400 pt-2 border-t border-slate-800/80">
                <span>All 8 modules sync from your single student profile</span>
                <button
                  type="button"
                  onClick={onStartDemo}
                  className="text-blue-300 hover:text-blue-200 font-medium inline-flex items-center gap-1"
                >
                  Explore live demo
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </motion.div>
          </div>
        </section>

        {/* How CareerOS Differs from a Generic Chatbot */}
        <section id="why-careeros" className="border-t border-slate-200 dark:border-slate-800/80 py-16 bg-slate-100/70 dark:bg-[#0A1020]">
          <div className="max-w-7xl mx-auto px-6 space-y-8">
            <div className="max-w-2xl space-y-2">
              <p className="text-sm font-medium text-blue-600 dark:text-blue-400">Why CareerOS</p>
              <h2 className="font-display text-2xl md:text-3xl font-bold tracking-tight text-slate-900 dark:text-white" style={{ textWrap: 'balance' }}>
                A structured career operating system—not another generic AI chat box.
              </h2>
            </div>

            <div className="glass-surface rounded-2xl overflow-hidden">
              <div className="grid grid-cols-1 md:grid-cols-12 border-b border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900/60 px-5 py-3 text-xs font-semibold text-slate-700 dark:text-slate-300">
                <div className="md:col-span-3">Dimension</div>
                <div className="md:col-span-4 text-slate-500 dark:text-slate-400">Generic AI Chatbot</div>
                <div className="md:col-span-5 text-blue-600 dark:text-blue-300">CareerOS Execution System</div>
              </div>
              {COMPARISON_ROWS.map((row) => (
                <div
                  key={row.dimension}
                  className="grid grid-cols-1 md:grid-cols-12 gap-3 px-5 py-4 border-b last:border-b-0 border-slate-200 dark:border-slate-800/70 text-sm"
                >
                  <div className="md:col-span-3 font-medium text-slate-900 dark:text-white">{row.dimension}</div>
                  <div className="md:col-span-4 text-slate-600 dark:text-slate-400">{row.chatbot}</div>
                  <div className="md:col-span-5 text-slate-800 dark:text-slate-100 flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 dark:text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{row.careeros}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 8 Modules Grouped into 4 Clear Outcomes */}
        <section id="outcomes" className="border-t border-slate-200 dark:border-slate-800/80 py-16">
          <div className="max-w-7xl mx-auto px-6 space-y-10">
            <div className="max-w-2xl space-y-2">
              <p className="text-sm font-medium text-violet-600 dark:text-violet-400">Eight Integrated Modules</p>
              <h2 className="font-display text-2xl md:text-3xl font-bold tracking-tight text-slate-900 dark:text-white" style={{ textWrap: 'balance' }}>
                Four execution stages built around your shared Career DNA.
              </h2>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {OUTCOME_PILLARS.map((pillar) => (
                <div key={pillar.step} className="glass-surface rounded-2xl p-6 space-y-5">
                  <div className="space-y-1">
                    <span className="font-mono text-xs font-semibold text-blue-600 dark:text-blue-400 tabular-nums">
                      Outcome {pillar.step}
                    </span>
                    <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white">{pillar.outcome}</h3>
                    <p className="text-sm text-slate-600 dark:text-slate-300">{pillar.summary}</p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {pillar.modules.map((mod) => {
                      const Icon = mod.icon;
                      return (
                        <div
                          key={mod.num}
                          className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800/90 p-4 space-y-2"
                        >
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-mono text-blue-600 dark:text-blue-400 font-medium tabular-nums">
                              {mod.num} · {mod.name}
                            </span>
                            <Icon className="w-4 h-4 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                          </div>
                          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{mod.desc}</p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Trust & Transparency */}
        <section id="trust" className="border-t border-slate-200 dark:border-slate-800/80 py-16 bg-slate-100/70 dark:bg-[#0A1020]">
          <div className="max-w-7xl mx-auto px-6 space-y-8">
            <div className="flex items-center gap-2 text-sm font-medium text-emerald-600 dark:text-emerald-400">
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              <span>Trust &amp; Transparency</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
              <div className="glass-surface rounded-xl p-5 space-y-2">
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">Open Readiness Formula</h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Readiness (0–100) sums verified Skills (30 pts), Roadmap completion (25 pts), Shipped Projects (25 pts), and Identity completeness (20 pts).
                </p>
              </div>
              <div className="glass-surface rounded-xl p-5 space-y-2">
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">Transparent AI Grounding</h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Every AI output lists which profile signals were used, why an action was chosen, and reminds you to review AI suggestions before applying.
                </p>
              </div>
              <div className="glass-surface rounded-xl p-5 space-y-2">
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">Clearly Labeled Demo Data</h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Sample internships, hackathons, and starter metrics in Demo Mode are explicitly marked as Demo Data—never disguised as live job feeds.
                </p>
              </div>
              <div className="glass-surface rounded-xl p-5 space-y-2">
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">Your Data, Your Account</h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Authenticated accounts store records strictly per user UID in Cloud Firestore. You can export your resume/profile summary anytime.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-4">
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Ready to see your personalized First 7 Days plan?
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onGetStarted}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-sm font-semibold text-white transition-colors"
                >
                  Build My Career Plan
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={onStartDemo}
                  className="px-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:border-slate-500 text-sm font-medium text-slate-700 dark:text-slate-200 transition-colors"
                >
                  Try Interactive Demo
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 dark:border-slate-800/80 py-10">
        <div className="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-3">
            <span className="font-display font-bold text-slate-900 dark:text-white">CareerOS</span>
            <span aria-hidden="true">·</span>
            <span>Personalized career plans, visible skill proof, job-ready execution.</span>
          </div>
          <div className="flex items-center gap-6">
            <a href="#outcomes" className="hover:text-slate-900 dark:hover:text-white transition-colors">Modules</a>
            <a href="#trust" className="hover:text-slate-900 dark:hover:text-white transition-colors">Transparency</a>
            <button type="button" onClick={onGetStarted} className="hover:text-slate-900 dark:hover:text-white transition-colors">
              Sign In
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
