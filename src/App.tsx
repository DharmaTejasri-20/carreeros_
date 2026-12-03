import React from 'react';
import { Loader2 } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { CareerProvider, useCareer } from './context/CareerContext';
import { LandingPage } from './components/LandingPage';
import { AuthOnboarding } from './components/AuthOnboarding';
import { WorkspaceLayout } from './components/WorkspaceLayout';
import { DashboardHome } from './components/DashboardHome';
import { ProfileView } from './components/ProfileView';
import { DiscoverModule } from './modules/DiscoverModule';
import { RoadmapModule } from './modules/RoadmapModule';
import { LearnModule } from './modules/LearnModule';
import { BuildModule } from './modules/BuildModule';
import { OpportunitiesModule } from './modules/OpportunitiesModule';
import { IdentityModule } from './modules/IdentityModule';
import { JobsModule } from './modules/JobsModule';
import { AgentModule } from './modules/AgentModule';

function CareerOSRouter() {
  const {
    user,
    isDemoMode,
    authLoading,
    profile,
    needsOnboarding,
    activeModule,
    showLanding,
    setShowLanding,
    enterDemoMode,
  } = useCareer();

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#080D1A] flex items-center justify-center text-slate-300 gap-3">
        <Loader2 className="w-5 h-5 animate-spin text-blue-500" />
        <span className="text-sm font-medium">Initializing CareerOS...</span>
      </div>
    );
  }

  if (showLanding && !user && !isDemoMode) {
    return (
      <LandingPage
        onGetStarted={() => setShowLanding(false)}
        onStartDemo={() => enterDemoMode()}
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

  return <WorkspaceLayout>{renderModule()}</WorkspaceLayout>;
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
