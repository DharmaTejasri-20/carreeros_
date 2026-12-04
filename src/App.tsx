import React, { Suspense, lazy } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ModuleErrorBoundary } from './components/ModuleErrorBoundary';
import { ModuleSkeleton, WorkspaceInitSkeleton } from './components/StateNotice';
import { CareerProvider, useCareer } from './context/CareerContext';
import { LandingPage } from './components/LandingPage';
import { AuthOnboarding } from './components/AuthOnboarding';
import { WorkspaceLayout } from './components/WorkspaceLayout';

const DashboardHome = lazy(() =>
  import('./components/DashboardHome').then((m) => ({ default: m.DashboardHome }))
);
const ProfileView = lazy(() =>
  import('./components/ProfileView').then((m) => ({ default: m.ProfileView }))
);
const DiscoverModule = lazy(() =>
  import('./modules/DiscoverModule').then((m) => ({ default: m.DiscoverModule }))
);
const RoadmapModule = lazy(() =>
  import('./modules/RoadmapModule').then((m) => ({ default: m.RoadmapModule }))
);
const LearnModule = lazy(() =>
  import('./modules/LearnModule').then((m) => ({ default: m.LearnModule }))
);
const BuildModule = lazy(() =>
  import('./modules/BuildModule').then((m) => ({ default: m.BuildModule }))
);
const OpportunitiesModule = lazy(() =>
  import('./modules/OpportunitiesModule').then((m) => ({ default: m.OpportunitiesModule }))
);
const IdentityModule = lazy(() =>
  import('./modules/IdentityModule').then((m) => ({ default: m.IdentityModule }))
);
const JobsModule = lazy(() =>
  import('./modules/JobsModule').then((m) => ({ default: m.JobsModule }))
);
const AgentModule = lazy(() =>
  import('./modules/AgentModule').then((m) => ({ default: m.AgentModule }))
);

const MODULE_LABELS: Record<string, string> = {
  dashboard: 'Dashboard',
  discover: 'Discover',
  roadmap: 'Roadmap',
  learn: 'Learn & Upskill',
  build: 'Build & Showcase',
  opportunities: 'Opportunities',
  identity: 'Professional Identity',
  jobs: 'Internships & Jobs',
  agent: 'AI Career Agent',
  profile: 'Profile',
};

function CareerOSRouter() {
  const {
    user,
    isDemoMode,
    authLoading,
    initTimedOut,
    initError,
    retryInitialization,
    profile,
    needsOnboarding,
    activeModule,
    showLanding,
    setShowLanding,
    enterDemoMode,
    theme,
    toggleTheme,
  } = useCareer();

  const hasSessionHint = (() => {
    try {
      return localStorage.getItem('careeros_has_session') === '1';
    } catch {
      return false;
    }
  })();

  if (initTimedOut || initError) {
    if (!user && !isDemoMode && (!showLanding || hasSessionHint)) {
      return (
        <WorkspaceInitSkeleton
          timedOut={initTimedOut}
          error={initError}
          onRetry={retryInitialization}
          onTryDemo={() => enterDemoMode()}
          onBackToLanding={() => setShowLanding(true)}
        />
      );
    }
  }

  if (authLoading && (!showLanding || hasSessionHint)) {
    return (
      <WorkspaceInitSkeleton
        timedOut={initTimedOut}
        error={initError}
        onRetry={retryInitialization}
        onTryDemo={() => enterDemoMode()}
        onBackToLanding={() => setShowLanding(true)}
      />
    );
  }

  if (showLanding && !user && !isDemoMode) {
    return (
      <LandingPage
        onGetStarted={() => setShowLanding(false)}
        onStartDemo={() => enterDemoMode()}
        theme={theme}
        onToggleTheme={toggleTheme}
      />
    );
  }

  if ((!user && !isDemoMode) || needsOnboarding || !profile) {
    return <AuthOnboarding onBackToLanding={() => setShowLanding(true)} />;
  }

  const renderModule = () => {
    switch (activeModule) {
      case 'discover':
        return <DiscoverModule />;
      case 'roadmap':
        return <RoadmapModule />;
      case 'learn':
        return <LearnModule />;
      case 'build':
        return <BuildModule />;
      case 'opportunities':
        return <OpportunitiesModule />;
      case 'identity':
        return <IdentityModule />;
      case 'jobs':
        return <JobsModule />;
      case 'agent':
        return <AgentModule />;
      case 'profile':
        return <ProfileView />;
      case 'dashboard':
      default:
        return <DashboardHome />;
    }
  };

  return (
    <WorkspaceLayout>
      <ModuleErrorBoundary moduleName={MODULE_LABELS[activeModule] || 'Workspace'}>
        <Suspense fallback={<ModuleSkeleton rows={4} />}>{renderModule()}</Suspense>
      </ModuleErrorBoundary>
    </WorkspaceLayout>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <CareerProvider>
        <CareerOSRouter />
      </CareerProvider>
    </ErrorBoundary>
  );
}
