import React from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Bot,
  Briefcase,
  Compass,
  FileCheck2,
  FolderGit2,
  GraduationCap,
  Map,
  Trophy,
} from 'lucide-react';

interface LandingPageProps {
  onGetStarted: () => void;
  onStartDemo: () => void;
}

const FEATURES = [
  {
    index: '01',
    title: 'Discover',
    desc: 'AI career assessment, interest-skill alignment, and emerging role suitability insights.',
    icon: Compass,
  },
  {
    index: '02',
    title: 'Roadmap',
    desc: 'Personalized 3-month, 6-month, and 12-month roadmaps with weekly milestones and daily tasks.',
    icon: Map,
  },
  {
    index: '03',
    title: 'Learn & Upskill',
    desc: 'Career Gap Detector, targeted course recommendations, and AI-generated technical quizzes.',
    icon: GraduationCap,
  },
  {
    index: '04',
    title: 'Build & Showcase',
    desc: 'AI project blueprints, curated tech stacks, build steps, and GitHub portfolio tracking.',
    icon: FolderGit2,
  },
  {
    index: '05',
    title: 'Opportunities',
    desc: 'Smart Matcher for hackathons, coding competitions, workshops, and technical events.',
    icon: Trophy,
  },
  {
    index: '06',
    title: 'Professional Identity',
    desc: 'ATS resume audit, LinkedIn optimization, GitHub insights, and professional bio generator.',
    icon: FileCheck2,
  },
  {
    index: '07',
    title: 'Internships & Jobs',
    desc: 'Skill-matched roles, resume-based interview questions, AI mock interviews, and tracker.',
    icon: Briefcase,
  },
  {
    index: '08',
    title: 'AI Career Agent',
    desc: 'Central Google Gemini assistant grounded in your live profile, skills, projects, and progress.',
    icon: Bot,
  },
];

const JOURNEY_STEPS = [
  {
    step: '01',
    title: 'Define Your Goal & Profile',
    detail:
      'Complete a 2-minute onboarding profile with your degree, branch, technical skills, and target goal such as "I want to become an AI Engineer".',
  },
  {
    step: '02',
    title: 'Sync Your Career DNA & Roadmap',
    detail:
      'CareerOS detects missing skills against industry expectations, generates an adaptive 6-month roadmap, and prescribes daily high-leverage tasks.',
  },
  {
    step: '03',
    title: 'Build Proof, Pass Mock Interviews & Launch',
    detail:
      'Ship AI-architected projects, optimize your resume for ATS scoring, enter matched hackathons, and rehearse with your AI Career Agent.',
  },
];

export function LandingPage({ onGetStarted, onStartDemo }: LandingPageProps) {
  return (
    <div className="min-h-screen bg-[#080D1A] text-slate-100">
      {/* Top Bar Contract: 3 clean zones */}
      <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-[#080D1A]/85 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            CareerOS
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-300">
            <a href="#features" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              How It Works
            </a>
            <a href="#career-dna" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Career DNA
            </a>
            <a href="#ai-agent" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              AI Agent
            </a>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={onGetStarted}
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-sm font-medium text-white transition-colors whitespace-nowrap shrink-0"
            >
              Get Started
            </button>
          </div>
        </div>
      </header>

      <main id="top">
        {/* Hero Section */}
        <section className="max-w-7xl mx-auto px-6 pt-14 pb-20 lg:pt-20 lg:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
              <p className="text-sm font-medium text-blue-400 tracking-wide">
                Personal AI Career Operating System
              </p>
              <h1
                className="font-display font-bold tracking-tight text-white leading-[1.08]"
                style={{ fontSize: 'clamp(2.25rem, 4vw, 3.75rem)', textWrap: 'balance' }}
              >
                Your Future Doesn&apos;t Need Guesswork.
              </h1>
              <p className="text-base md:text-lg text-slate-300 leading-relaxed max-w-xl">
                One intelligent AI-powered ecosystem to discover, learn, build, showcase, and launch your career.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <button
                  type="button"
                  onClick={onGetStarted}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-blue-600 hover:bg-blue-500 text-sm font-semibold text-white transition-colors whitespace-nowrap shrink-0"
                >
                  Get Started
                  <ArrowRight className="w-4 h-4" />
                </button>
                <a
                  href="#features"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-lg border border-slate-700 hover:border-slate-500 bg-slate-900/60 text-sm font-medium text-slate-200 transition-colors whitespace-nowrap shrink-0"
                >
                  Explore Features
                </a>
                <button
                  type="button"
                  onClick={onStartDemo}
                  className="text-sm font-medium text-blue-400 hover:text-blue-300 underline underline-offset-4 whitespace-nowrap shrink-0"
                >
                  Try AI Engineer Demo
                </button>
              </div>
            </div>

            {/* Animated Career DNA Hero Graphic */}
            <motion.div
              id="career-dna"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="lg:col-span-6 relative rounded-2xl overflow-hidden border border-slate-800 bg-[#0B1222] flex flex-col justify-between min-h-[340px]"
            >
              <img
                src="/src/assets/images/hero_career_dna_1796311355591.jpg"
                alt="CareerOS Career DNA interconnected neural network visualization"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover absolute inset-0 opacity-85"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#080D1A] via-[#080D1A]/45 to-transparent" />

              {/* Animated SVG helix pulse overlay */}
              <div className="relative z-10 p-6 flex flex-col justify-end h-full">
                <div className="glass-surface rounded-xl p-5 space-y-3">
                  <div className="flex items-center justify-between gap-4 text-xs text-slate-300">
                    <span className="font-medium text-blue-300">Career DNA Graph</span>
                    <span className="font-mono tabular-nums text-slate-400">8 Connected Modules</span>
                  </div>
                  <p className="text-sm text-slate-100 font-medium">
                    Target: AI Engineer · Python, PyTorch, RAG Systems · 6-Month Adaptive Plan
                  </p>
                  <div className="grid grid-cols-3 gap-3 pt-1 border-t border-slate-800/80 text-xs">
                    <div>
                      <span className="text-slate-400 block">Readiness</span>
                      <span className="font-mono tabular-nums text-white font-semibold">Dynamic 0–100</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Gap Detector</span>
                      <span className="text-white font-semibold">Live Role Sync</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Today&apos;s Actions</span>
                      <span className="text-white font-semibold">3 Daily Focus</span>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* Eight Feature Highlights */}
        <section id="features" className="border-t border-slate-800/80 py-20 bg-[#0A1020]">
          <div className="max-w-7xl mx-auto px-6 space-y-12">
            <div className="max-w-2xl space-y-3">
              <p className="text-sm font-medium text-blue-400">Unified Career Architecture</p>
              <h2 className="font-display text-3xl md:text-4xl font-bold tracking-tight text-white" style={{ textWrap: 'balance' }}>
                Eight intelligent modules built around one shared student profile.
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
              {FEATURES.map((feat) => {
                const Icon = feat.icon;
                return (
                  <div
                    key={feat.index}
                    className="glass-surface rounded-xl p-6 flex flex-col justify-between gap-4 hover:border-blue-500/40 transition-colors"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between text-xs text-slate-400">
                        <span className="font-mono tabular-nums text-blue-400 font-medium">
                          {feat.index}.
                        </span>
                        <Icon className="w-4 h-4 text-slate-400" />
                      </div>
                      <h3 className="font-display text-lg font-semibold text-white">
                        {feat.title}
                      </h3>
                      <p className="text-sm text-slate-300 leading-relaxed">{feat.desc}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="border-t border-slate-800/80 py-20">
          <div className="max-w-7xl mx-auto px-6 space-y-12">
            <div className="max-w-2xl space-y-3">
              <p className="text-sm font-medium text-violet-400">How CareerOS Works</p>
              <h2 className="font-display text-3xl md:text-4xl font-bold tracking-tight text-white" style={{ textWrap: 'balance' }}>
                From career confusion to interview-ready execution in three stages.
              </h2>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              {JOURNEY_STEPS.map((item) => (
                <div
                  key={item.step}
                  className="p-6 rounded-xl bg-slate-900/50 border border-slate-800 space-y-3"
                >
                  <span className="font-mono text-sm font-semibold text-blue-400 tabular-nums">
                    Step {item.step}
                  </span>
                  <h3 className="font-display text-xl font-semibold text-white">{item.title}</h3>
                  <p className="text-sm text-slate-300 leading-relaxed">{item.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* AI Career Agent Preview */}
        <section id="ai-agent" className="border-t border-slate-800/80 py-20 bg-[#0A1020]">
          <div className="max-w-7xl mx-auto px-6">
            <div className="glass-elevated rounded-2xl p-8 md:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-4 flex justify-center">
                <div className="w-52 h-52 rounded-2xl overflow-hidden border border-blue-500/30 bg-[#080D1A]">
                  <img
                    src="/src/assets/images/ai_career_agent_core_1796311355626.jpg"
                    alt="CareerOS AI Career Agent geometric core"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>

              <div className="lg:col-span-8 space-y-5">
                <p className="text-sm font-medium text-blue-400">Module 08 · Powered by Google Gemini</p>
                <h2 className="font-display text-2xl md:text-3xl font-bold text-white" style={{ textWrap: 'balance' }}>
                  Meet your central AI Career Agent.
                </h2>
                <p className="text-sm md:text-base text-slate-300 leading-relaxed max-w-2xl">
                  Unlike generic chat boxes, the CareerOS Agent reads your live Firestore profile, missing skill gaps, completed roadmap milestones, GitHub portfolio, and internship pipeline—recommending the exact next best action across all eight modules.
                </p>

                <div className="rounded-xl bg-[#080D1A] border border-slate-800 p-4 space-y-2 text-sm">
                  <p className="text-slate-400 text-xs">Sample Agent Prompt</p>
                  <p className="text-slate-100 font-medium">
                    &ldquo;I want to become an AI Engineer. Based on my Python and React skills, what skill gap should I close this week and which project should I build?&rdquo;
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-4 pt-1">
                  <button
                    type="button"
                    onClick={onGetStarted}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-sm font-semibold text-white transition-colors whitespace-nowrap"
                  >
                    Launch Your Workspace
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={onStartDemo}
                    className="px-4 py-2.5 rounded-lg border border-slate-700 hover:border-slate-500 text-sm font-medium text-slate-200 transition-colors whitespace-nowrap"
                  >
                    Open Interactive Demo
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-800/80 py-10">
        <div className="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-slate-400">
          <div className="flex items-center gap-3">
            <span className="font-display font-bold text-white">CareerOS</span>
            <span aria-hidden="true">·</span>
            <span>Your Career. Your Roadmap. Your AI.</span>
          </div>
          <div className="flex items-center gap-6">
            <a href="#features" className="hover:text-white transition-colors">Features</a>
            <a href="#how-it-works" className="hover:text-white transition-colors">Workflow</a>
            <button type="button" onClick={onGetStarted} className="hover:text-white transition-colors">
              Sign In
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
