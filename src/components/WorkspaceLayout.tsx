import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Briefcase,
  CheckCircle2,
  Compass,
  FileCheck2,
  FolderGit2,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Map,
  Menu,
  MoreHorizontal,
  Trophy,
  UserCircle2,
  WifiOff,
  X,
} from 'lucide-react';
import { useCareer } from '../context/CareerContext';
import type { ModuleKey } from '../types/career';

interface NavItem {
  key: ModuleKey;
  index?: string;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { key: 'dashboard', label: 'Dashboard', shortLabel: 'Home', icon: LayoutDashboard },
  { key: 'discover', index: '01', label: 'Discover', shortLabel: 'Discover', icon: Compass },
  { key: 'roadmap', index: '02', label: 'Roadmap', shortLabel: 'Roadmap', icon: Map },
  { key: 'learn', index: '03', label: 'Learn & Upskill', shortLabel: 'Learn', icon: GraduationCap },
  { key: 'build', index: '04', label: 'Build & Showcase', shortLabel: 'Build', icon: FolderGit2 },
  { key: 'opportunities', index: '05', label: 'Opportunities', shortLabel: 'Events', icon: Trophy },
  { key: 'identity', index: '06', label: 'Identity', shortLabel: 'Identity', icon: FileCheck2 },
  { key: 'jobs', index: '07', label: 'Internships & Jobs', shortLabel: 'Jobs', icon: Briefcase },
  { key: 'agent', index: '08', label: 'AI Career Agent', shortLabel: 'Agent', icon: Bot },
];

const MOBILE_BAR_KEYS: ModuleKey[] = ['dashboard', 'roadmap', 'learn', 'agent'];

export function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  const {
    user,
    isDemoMode,
    isOffline,
    sessionExpired,
    migrationNotice,
    clearMigrationNotice,
    profile,
    activeModule,
    setActiveModule,
    signInWithGoogle,
    logout,
  } = useCareer();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && mobileOpen) setMobileOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileOpen]);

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
      <div className="space-y-5">
        <div className="flex items-center justify-between px-2 pt-1">
          <button
            type="button"
            onClick={() => handleNav('dashboard')}
            className="font-display text-xl font-bold tracking-tight text-white whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 rounded"
          >
            CareerOS
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-1.5 text-slate-400 hover:text-white rounded"
            aria-label="Close navigation drawer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <nav className="space-y-1" aria-label="Workspace modules">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeModule === item.key;
            return (
              <button
                key={item.key}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => handleNav(item.key)}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-blue-600/20 text-white border border-blue-500/40'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800/50 border border-transparent'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${active ? 'text-blue-400' : 'text-slate-400'}`}
                    aria-hidden="true"
                  />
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
          aria-current={activeModule === 'profile' ? 'page' : undefined}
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
            <p className="text-xs text-slate-400 truncate tabular-nums">
              {profile?.careerGoal || 'Target Role'} · {profile?.readinessScore ?? 0}/100
            </p>
          </div>
          <UserCircle2 className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => logout()}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-400 hover:text-rose-300 hover:bg-slate-800/40 transition-colors whitespace-nowrap"
        >
          <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
          {isDemoMode ? 'Exit Demo Mode' : 'Sign Out'}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#080D1A] text-slate-100 flex">
      <a
        href="#workspace-main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:rounded-lg focus:bg-blue-600 focus:text-white focus:text-sm"
      >
        Skip to workspace content
      </a>

      {/* Desktop Sidebar */}
      <aside
        aria-label="Sidebar navigation"
        className="hidden lg:block w-64 shrink-0 border-r border-slate-800/80 bg-[#0A1020] sticky top-0 h-screen overflow-y-auto"
      >
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation menu"
          className="fixed inset-0 z-50 lg:hidden flex"
        >
          <div className="fixed inset-0 bg-black/75" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-[#0A1020] border-r border-slate-800 h-full overflow-y-auto">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Viewport */}
      <div className="flex-1 min-w-0 flex flex-col pb-16 lg:pb-0">
        {/* Top Bar Contract */}
        <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#080D1A]/90 backdrop-blur-xl px-4 md:px-8 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-800 text-slate-300 hover:text-white"
              aria-label="Open navigation menu"
            >
              <Menu className="w-4 h-4" aria-hidden="true" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 hidden sm:inline">CareerOS</span>
              <span className="text-slate-600 hidden sm:inline" aria-hidden="true">/</span>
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
                Save Plan to Google Account
              </button>
            )}
            <button
              type="button"
              onClick={() => handleNav('agent')}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0"
            >
              <Bot className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Ask Agent</span>
            </button>
          </div>
        </header>

        {/* System Status & Migration Notices */}
        {isOffline && (
          <div
            role="status"
            className="border-b border-rose-500/30 bg-rose-950/50 px-4 md:px-8 py-2 flex items-center gap-2 text-xs text-rose-200"
          >
            <WifiOff className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              You are offline. Local changes stay visible, but AI tools and Firestore cloud sync require a connection.
            </span>
          </div>
        )}

        {sessionExpired && (
          <div
            role="alert"
            className="border-b border-amber-500/30 bg-amber-950/50 px-4 md:px-8 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-200"
          >
            <span className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
              Your session expired or lacks permission. Re-authenticate to continue syncing.
            </span>
            <button
              type="button"
              onClick={() => signInWithGoogle()}
              className="px-3 py-1 rounded bg-amber-500/20 border border-amber-400/40 font-medium text-amber-100"
            >
              Sign in again
            </button>
          </div>
        )}

        {migrationNotice && (
          <div
            role="status"
            className="border-b border-emerald-500/30 bg-emerald-950/40 px-4 md:px-8 py-2 flex items-center justify-between gap-3 text-xs text-emerald-200"
          >
            <span className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              {migrationNotice}
            </span>
            <button
              type="button"
              onClick={clearMigrationNotice}
              aria-label="Dismiss migration notice"
              className="p-1 text-emerald-300 hover:text-white"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        {isDemoMode && (
          <div className="border-b border-amber-500/20 bg-amber-500/5 px-4 md:px-8 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-200/90">
            <span>
              Demo Mode · Sample data is clearly marked. Edits made here transfer automatically when you sign in.
            </span>
            <button
              type="button"
              onClick={() => signInWithGoogle()}
              className="font-medium text-blue-400 hover:text-blue-300 underline underline-offset-4 whitespace-nowrap"
            >
              Sign in with Google to persist in Firestore
            </button>
          </div>
        )}

        <main id="workspace-main" className="flex-1 p-4 md:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Compact Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile quick navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-14 border-t border-slate-800 bg-[#0A1020]/95 backdrop-blur-xl grid grid-cols-5"
      >
        {MOBILE_BAR_KEYS.map((key) => {
          const item = NAV_ITEMS.find((i) => i.key === key)!;
          const Icon = item.icon;
          const active = activeModule === key;
          return (
            <button
              key={key}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => handleNav(key)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
                active ? 'text-blue-400' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4" aria-hidden="true" />
              <span>{item.shortLabel}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-slate-400 hover:text-white"
        >
          <MoreHorizontal className="w-4 h-4" aria-hidden="true" />
          <span>More</span>
        </button>
      </nav>
    </div>
  );
}
