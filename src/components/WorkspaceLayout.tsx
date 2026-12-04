import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bell,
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
  Moon,
  MoreHorizontal,
  RotateCcw,
  Sun,
  Trophy,
  Undo2,
  UserCircle2,
  WifiOff,
  X,
} from 'lucide-react';
import { useCareer } from '../context/CareerContext';
import type { ModuleKey } from '../types/career';
import { AiSetupNotice, ConfirmDialog } from './StateNotice';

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
    actionBanner,
    clearActionBanner,
    apiHealth,
    recheckApiHealth,
    enterDemoMode,
    resetDemoWorkspace,
    undoDailyTask,
    toggleFirst7DayItem,
    profile,
    activeModule,
    setActiveModule,
    theme,
    toggleTheme,
    notifications,
    markNotificationRead,
    dismissNotification,
    markAllNotificationsRead,
    signInWithGoogle,
    logout,
  } = useCareer();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const unreadCount = notifications.filter((n) => !n.read).length;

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

  const handleBannerUndo = async () => {
    const undo = actionBanner?.undoAction;
    if (!undo) return;
    if (undo.roadmapId && undo.taskId) {
      await undoDailyTask(undo.roadmapId, undo.taskId);
    } else if (typeof undo.dayNumber === 'number') {
      await toggleFirst7DayItem(undo.dayNumber);
    }
  };

  const sidebarContent = (
    <div className="flex flex-col h-full justify-between p-4">
      <div className="space-y-5">
        <div className="flex items-center justify-between px-2 pt-1">
          <button
            type="button"
            onClick={() => handleNav('dashboard')}
            className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 rounded"
          >
            CareerOS
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded"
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
                    ? 'bg-blue-600/15 dark:bg-blue-600/20 text-blue-700 dark:text-white border border-blue-500/40'
                    : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/50 border border-transparent'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${active ? 'text-blue-600 dark:text-blue-400' : 'text-slate-500 dark:text-slate-400'}`}
                    aria-hidden="true"
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.index && (
                  <span className="font-mono text-[11px] tabular-nums text-slate-400 dark:text-slate-500 shrink-0">
                    {item.index}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="pt-4 border-t border-slate-200 dark:border-slate-800/80 space-y-2">
        <button
          type="button"
          onClick={() => handleNav('profile')}
          aria-current={activeModule === 'profile' ? 'page' : undefined}
          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-colors ${
            activeModule === 'profile'
              ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white'
              : 'hover:bg-slate-100 dark:hover:bg-slate-800/50 text-slate-700 dark:text-slate-300'
          }`}
        >
          <img
            src={user?.photoURL || '/src/assets/images/student_profile_avatar_1796311356724.jpg'}
            alt={profile?.name || 'Student avatar'}
            referrerPolicy="no-referrer"
            className="w-8 h-8 rounded-full object-cover border border-slate-300 dark:border-slate-700 shrink-0"
          />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-slate-900 dark:text-white truncate">{profile?.name || 'Student'}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate tabular-nums">
              {profile?.careerGoal || 'Target Role'} · {profile?.readinessScore ?? 0}/100
            </p>
          </div>
          <UserCircle2 className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => logout()}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-300 hover:bg-slate-100 dark:hover:bg-slate-800/40 transition-colors whitespace-nowrap"
        >
          <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
          {isDemoMode ? 'Exit Demo Mode' : 'Sign Out'}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[var(--cos-bg-canvas)] text-[var(--cos-text-primary)] flex transition-colors duration-200">
      <a
        href="#workspace-main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:rounded-lg focus:bg-blue-600 focus:text-white focus:text-sm"
      >
        Skip to workspace content
      </a>

      {/* Desktop Sidebar */}
      <aside
        aria-label="Sidebar navigation"
        className="hidden lg:block w-64 shrink-0 border-r border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0A1020] sticky top-0 h-screen overflow-y-auto"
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
          <aside className="relative z-10 w-72 max-w-[85vw] bg-white dark:bg-[#0A1020] border-r border-slate-200 dark:border-slate-800 h-full overflow-y-auto">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Viewport */}
      <div className="flex-1 min-w-0 flex flex-col pb-16 lg:pb-0">
        {/* Top Bar Contract */}
        <header className="sticky top-0 z-30 border-b border-slate-200 dark:border-slate-800/80 bg-white/90 dark:bg-[#080D1A]/90 backdrop-blur-xl px-4 md:px-8 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-300 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
              aria-label="Open navigation menu"
            >
              <Menu className="w-4 h-4" aria-hidden="true" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-500 dark:text-slate-400 hidden sm:inline">CareerOS</span>
              <span className="text-slate-400 dark:text-slate-600 hidden sm:inline" aria-hidden="true">/</span>
              <span className="font-display font-semibold text-slate-900 dark:text-white truncate">{currentTitle}</span>
              {isDemoMode && (
                <span className="hidden md:inline-block ml-1.5 px-2 py-0.5 rounded border border-amber-500/40 bg-amber-500/10 text-[11px] font-medium text-amber-700 dark:text-amber-200 whitespace-nowrap">
                  Demo Mode
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0 relative">
            {isDemoMode && (
              <button
                type="button"
                onClick={() => signInWithGoogle()}
                className="hidden sm:inline-flex items-center px-3.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:border-blue-500/50 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap"
              >
                Save Plan to Google Account
              </button>
            )}

            <button
              type="button"
              onClick={() => toggleTheme()}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className="p-2 rounded-lg border border-slate-300 dark:border-slate-800 bg-slate-100 dark:bg-slate-900/80 hover:border-blue-500/50 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" aria-hidden="true" />
              ) : (
                <Moon className="w-4 h-4 text-slate-700" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setNotifOpen((v) => !v)}
              aria-label={`Notifications (${unreadCount} unread)`}
              aria-expanded={notifOpen}
              className="relative p-2 rounded-lg border border-slate-300 dark:border-slate-800 bg-slate-100 dark:bg-slate-900/80 hover:border-slate-500 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors"
            >
              <Bell className="w-4 h-4" aria-hidden="true" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-blue-600 text-[10px] font-mono font-bold text-white flex items-center justify-center tabular-nums">
                  {unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div
                role="region"
                aria-label="Notification Center"
                className="absolute right-0 top-12 w-80 sm:w-96 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1222] shadow-2xl p-4 space-y-3 z-50"
              >
                <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
                  <span className="text-xs font-semibold text-slate-900 dark:text-white">
                    Career Notifications ({notifications.length})
                  </span>
                  <div className="flex items-center gap-2">
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={() => markAllNotificationsRead()}
                        className="text-[11px] text-blue-600 dark:text-blue-400 hover:underline"
                      >
                        Mark all read
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        handleNav('profile');
                        setNotifOpen(false);
                      }}
                      className="text-[11px] text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                    >
                      Preferences
                    </button>
                  </div>
                </div>

                {notifications.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400 py-3">
                    All caught up. Adjust alert triggers anytime in Profile preferences.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-72 overflow-y-auto">
                    {notifications.map((n) => (
                      <div
                        key={n.id}
                        className={`rounded-lg border p-3 text-xs space-y-1.5 ${
                          n.read
                            ? 'border-slate-200 dark:border-slate-800/80 bg-slate-50 dark:bg-slate-950/40 text-slate-500 dark:text-slate-400'
                            : 'border-blue-500/35 bg-blue-50 dark:bg-blue-950/20 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-semibold text-slate-900 dark:text-white">{n.title}</span>
                          <button
                            type="button"
                            aria-label={`Dismiss notification ${n.title}`}
                            onClick={() => dismissNotification(n.id)}
                            className="text-slate-500 hover:text-white shrink-0"
                          >
                            <X className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                        <p className="text-[11px] leading-relaxed">{n.message}</p>
                        <div className="flex items-center justify-between pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              markNotificationRead(n.id);
                              handleNav(n.targetModule);
                              setNotifOpen(false);
                            }}
                            className="text-[11px] font-medium text-blue-400 hover:text-blue-300"
                          >
                            {n.actionLabel} →
                          </button>
                          {!n.read && (
                            <button
                              type="button"
                              onClick={() => markNotificationRead(n.id)}
                              className="text-[11px] text-slate-400 hover:text-white"
                            >
                              Mark read
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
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

        {!isDemoMode && !apiHealth.checking && !apiHealth.aiConfigured && (
          <div className="px-4 md:px-8 pt-3 max-w-7xl w-full mx-auto">
            <AiSetupNotice
              aiConfigured={apiHealth.aiConfigured}
              checking={apiHealth.checking}
              isDemoMode={isDemoMode}
              errorDetail={apiHealth.error}
              onRecheck={recheckApiHealth}
              onTryDemo={() => enterDemoMode()}
              compact
            />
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

        {actionBanner && (
          <div
            role="status"
            aria-live="polite"
            className={`border-b px-4 md:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs ${
              actionBanner.variant === 'success'
                ? 'border-emerald-500/35 bg-emerald-950/45 text-emerald-100'
                : actionBanner.variant === 'warning'
                  ? 'border-amber-500/35 bg-amber-950/45 text-amber-100'
                  : 'border-blue-500/35 bg-blue-950/45 text-blue-100'
            }`}
          >
            <span className="flex items-center gap-2 font-medium">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-300" aria-hidden="true" />
              {actionBanner.message}
            </span>
            <div className="flex items-center gap-2">
              {actionBanner.undoAction && (
                <button
                  type="button"
                  onClick={handleBannerUndo}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-emerald-400/40 bg-emerald-500/20 hover:bg-emerald-500/30 text-xs font-semibold text-emerald-100 transition-colors"
                >
                  <Undo2 className="w-3 h-3" aria-hidden="true" />
                  {actionBanner.undoAction.label}
                </button>
              )}
              <button
                type="button"
                onClick={clearActionBanner}
                aria-label="Dismiss status message"
                className="p-1 text-slate-300 hover:text-white"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {isDemoMode && (
          <div className="border-b border-amber-500/20 bg-amber-500/5 px-4 md:px-8 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-200/90">
            <span>
              Demo Mode · Sample data (Demo Data) is saved automatically in your browser. Edits transfer when you sign in.
            </span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setConfirmResetOpen(true)}
                className="inline-flex items-center gap-1 text-xs font-medium text-amber-200 hover:text-white transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                Reset Demo Data
              </button>
              <button
                type="button"
                onClick={() => signInWithGoogle()}
                className="font-medium text-blue-400 hover:text-blue-300 underline underline-offset-4 whitespace-nowrap"
              >
                Sign in with Google to persist in Firestore
              </button>
            </div>
          </div>
        )}

        <main id="workspace-main" className="flex-1 p-4 md:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>

      <ConfirmDialog
        open={confirmResetOpen}
        title="Reset Demo Data?"
        description="This will erase any demo tasks, skills, projects, and chat edits saved in your browser and restore the fresh sample AI Engineer profile."
        confirmLabel="Reset Demo Data"
        onConfirm={() => {
          setConfirmResetOpen(false);
          resetDemoWorkspace();
        }}
        onCancel={() => setConfirmResetOpen(false)}
      />

      {/* Compact Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile quick navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-14 border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#0A1020]/95 backdrop-blur-xl grid grid-cols-5"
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
                active
                  ? 'text-blue-600 dark:text-blue-400'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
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
          className="flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
        >
          <MoreHorizontal className="w-4 h-4" aria-hidden="true" />
          <span>More</span>
        </button>
      </nav>
    </div>
  );
}
