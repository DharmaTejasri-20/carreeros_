import React, { useState } from 'react';
import {
  Bot,
  Briefcase,
  Compass,
  FileCheck2,
  FolderGit2,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Map,
  Menu,
  Trophy,
  UserCircle2,
  X,
} from 'lucide-react';
import { useCareer } from '../context/CareerContext';
import type { ModuleKey } from '../types/career';

interface NavItem {
  key: ModuleKey;
  index?: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { key: 'discover', index: '01', label: 'Discover', icon: Compass },
  { key: 'roadmap', index: '02', label: 'Roadmap', icon: Map },
  { key: 'learn', index: '03', label: 'Learn & Upskill', icon: GraduationCap },
  { key: 'build', index: '04', label: 'Build & Showcase', icon: FolderGit2 },
  { key: 'opportunities', index: '05', label: 'Opportunities', icon: Trophy },
  { key: 'identity', index: '06', label: 'Identity', icon: FileCheck2 },
  { key: 'jobs', index: '07', label: 'Internships & Jobs', icon: Briefcase },
  { key: 'agent', index: '08', label: 'AI Career Agent', icon: Bot },
];

export function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  const {
    user,
    isDemoMode,
    profile,
    activeModule,
    setActiveModule,
    signInWithGoogle,
    logout,
  } = useCareer();
  const [mobileOpen, setMobileOpen] = useState(false);

  const currentTitle =
    activeModule === 'profile'
      ? 'Student Profile'
      : NAV_ITEMS.find((i) => i.key === activeModule)?.label || 'Dashboard';

  const handleNav = (key: ModuleKey) => {
    setActiveModule(key);
    setMobileOpen(false);
  };

  const sidebarContent = (
    <div className="flex flex-col h-full justify-between p-4">
      <div className="space-y-6">
        <div className="flex items-center justify-between px-2 pt-1">
          <button
            type="button"
            onClick={() => handleNav('dashboard')}
            className="font-display text-xl font-bold tracking-tight text-white whitespace-nowrap"
          >
            CareerOS
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-1.5 text-slate-400 hover:text-white"
            aria-label="Close navigation"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="space-y-1" aria-label="Primary modules">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeModule === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => handleNav(item.key)}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-blue-600/20 text-white border border-blue-500/35'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800/50 border border-transparent'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-blue-400' : 'text-slate-400'}`} />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.index && (
                  <span className="font-mono text-[11px] tabular-nums text-slate-500 shrink-0">
                    {item.index}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="pt-4 border-t border-slate-800/80 space-y-2">
        <button
          type="button"
          onClick={() => handleNav('profile')}
          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-colors ${
            activeModule === 'profile'
              ? 'bg-slate-800 text-white'
              : 'hover:bg-slate-800/50 text-slate-300'
          }`}
        >
          <img
            src={user?.photoURL || '/src/assets/images/student_profile_avatar_1796311356724.jpg'}
            alt={profile?.name || 'Student avatar'}
            referrerPolicy="no-referrer"
            className="w-8 h-8 rounded-full object-cover border border-slate-700 shrink-0"
          />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-white truncate">{profile?.name || 'Student'}</p>
            <p className="text-xs text-slate-400 truncate">
              {profile?.academicYear || 'Profile'} · {profile?.readinessScore ?? 0}/100
            </p>
          </div>
          <UserCircle2 className="w-4 h-4 text-slate-400 shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => logout()}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-400 hover:text-rose-300 hover:bg-slate-800/40 transition-colors whitespace-nowrap"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          {isDemoMode ? 'Exit Demo Mode' : 'Sign Out'}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#080D1A] text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-slate-800/80 bg-[#0A1020] sticky top-0 h-screen overflow-y-auto">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-[#0A1020] border-r border-slate-800 h-full overflow-y-auto">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Viewport */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract: Breadcrumb + 1-2 Actions */}
        <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#080D1A]/85 backdrop-blur-xl px-4 md:px-8 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-800 text-slate-300 hover:text-white"
              aria-label="Open navigation"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 hidden sm:inline">CareerOS</span>
              <span className="text-slate-600 hidden sm:inline">/</span>
              <span className="font-display font-semibold text-white truncate">{currentTitle}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {isDemoMode && (
              <button
                type="button"
                onClick={() => signInWithGoogle()}
                className="hidden sm:inline-flex items-center px-3.5 py-1.5 rounded-lg border border-slate-700 hover:border-blue-500/50 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap"
              >
                Sign in with Google
              </button>
            )}
            <button
              type="button"
              onClick={() => handleNav('agent')}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0"
            >
              <Bot className="w-3.5 h-3.5" />
              Ask Career Agent
            </button>
          </div>
        </header>

        {isDemoMode && (
          <div className="border-b border-amber-500/20 bg-amber-500/5 px-4 md:px-8 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-200/90">
            <span>
              Demo Sandbox Active · Sample opportunities and internships are clearly labelled as demo data.
            </span>
            <button
              type="button"
              onClick={() => signInWithGoogle()}
              className="font-medium text-blue-400 hover:text-blue-300 underline underline-offset-4 whitespace-nowrap"
            >
              Connect Google Account to Save in Firestore
            </button>
          </div>
        )}

        <main className="flex-1 p-4 md:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
