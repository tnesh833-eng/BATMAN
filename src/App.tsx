/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useState } from 'react';
import { MotionConfig } from 'motion/react';
import {
  DEFAULT_AI_AGENT_SETTINGS,
  DEFAULT_FEATURED_PROJECTS_CONFIG,
  DEFAULT_FOUNDER_PUBLIC_PROFILE,
  DEFAULT_HOMEPAGE_CONFIG,
  DEFAULT_SITE_CONFIG,
} from './lib/defaults';
import type { BootstrapData } from './types/platform';
import { LinkedInAuthProvider } from './lib/linkedinAuth';
import { LanguageProvider, useLanguage } from './lib/i18n';
import { Navigation } from './components/Navigation';
import { Footer } from './components/Footer';
import { BridgeMateWidget } from './components/BridgeMateWidget';
import { StartupSplash } from './components/StartupSplash';
import { WelcomeRequirementModal } from './components/WelcomeRequirementModal';
import { HomePage } from './pages/HomePage';
import { LatestProgramsPage } from './pages/LatestProgramsPage';
import { OpportunityDetailPage } from './pages/OpportunityDetailPage';
import { ServicesPage } from './pages/ServicesPage';
import { ProjectRequestPage } from './pages/ProjectRequestPage';
import { ProjectRequirementPage } from './pages/ProjectRequirementPage';
import { BookCallPage } from './pages/BookCallPage';
import { PortfolioPage } from './pages/PortfolioPage';
import { ShowcasePage } from './pages/ShowcasePage';
import { CommunityPage } from './pages/CommunityPage';
import { RathimaProjectPage } from './pages/RathimaProjectPage';
import { RankholderProjectPage } from './pages/RankholderProjectPage';
import { VideosPage } from './pages/VideosPage';
import { AboutPage } from './pages/AboutPage';
import { FounderProfilePage } from './pages/FounderProfilePage';
import { ContactPage } from './pages/ContactPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { DeploymentGuidePage } from './pages/DeploymentGuidePage';
import { UserProfilePage } from './pages/UserProfilePage';

const INITIAL_BOOTSTRAP: BootstrapData = {
  categories: [],
  services: [],
  homepage: DEFAULT_HOMEPAGE_CONFIG,
  site: DEFAULT_SITE_CONFIG,
  founder: DEFAULT_FOUNDER_PUBLIC_PROFILE,
  aiAgentSettings: DEFAULT_AI_AGENT_SETTINGS,
  featuredProjects: DEFAULT_FEATURED_PROJECTS_CONFIG,
  opportunities: [],
  videos: [],
  announcements: [],
  portfolio: [],
};

const ROUTE_TITLES: Record<string, string> = {
  '/': 'IdeaBridge – Connect Ideas. Create Possibilities.',
  '/about': 'About Us – IdeaBridge',
  '/founder': 'Founder Profile – Tharunesh Sakthikumar | IdeaBridge',
  '/showcase': 'Project Showcase – IdeaBridge',
  '/community': 'Community Updates & Feed – IdeaBridge',
  '/projects/rathima': 'RATHIMA AI Automation – IdeaBridge',
  '/projects/rankholder': 'RANKHOLDER Career Preparation – IdeaBridge',
  '/latest-programs': 'Latest Programs – IdeaBridge',
  '/services': 'Digital Services & Pricing – IdeaBridge',
  '/portfolio': 'Portfolio – IdeaBridge',
  '/videos': 'Video Tutorials & Community Demos – IdeaBridge',
  '/contact': 'Contact – IdeaBridge',
  '/request-project': 'Build My Website – IdeaBridge',
  '/project-requirement': 'Submit Project Requirement – IdeaBridge',
  '/book-a-call': 'Book a Call – IdeaBridge',
  '/admin': 'Admin Dashboard – IdeaBridge',
  '/deployment-guide': 'Deployment Guide – IdeaBridge',
};

function FloatingRequirementButton({
  pathname,
  onOpen,
}: {
  pathname: string;
  onOpen: () => void;
}) {
  const { t } = useLanguage();
  if (pathname === '/admin' || pathname === '/project-requirement') return null;
  return (
    <button
      type="button"
      onClick={onOpen}
      className="fixed bottom-4 left-4 sm:bottom-6 sm:left-6 z-40 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0B1320] text-white border border-[#2DD4BF]/35 shadow-lg text-xs font-semibold hover:bg-[#121E30] transition-colors cursor-pointer"
    >
      <span>{t.nav.submitRequirement}</span>
    </button>
  );
}

export function App() {
  const [currentPath, setCurrentPath] = useState<string>(() => {
    return `${window.location.pathname || '/'}${window.location.search || ''}`;
  });
  const [bootstrap, setBootstrap] = useState<BootstrapData>(INITIAL_BOOTSTRAP);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Global BridgeMate drawer state
  const [bridgeOpen, setBridgeOpen] = useState(false);
  const [bridgeMode, setBridgeMode] = useState<'chat' | 'website'>('chat');

  const pathname = currentPath.split('?')[0] || '/';

  const fetchBootstrap = useCallback(async () => {
    try {
      const res = await fetch('/api/bootstrap');
      if (!res.ok) throw new Error('Unable to load platform data.');
      const data = await res.json();
      setBootstrap(data);
      setLoadError('');
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to connect to server.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBootstrap();
  }, [fetchBootstrap]);

  useEffect(() => {
    const onPopState = () => {
      setCurrentPath(`${window.location.pathname || '/'}${window.location.search || ''}`);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    document.title =
      ROUTE_TITLES[pathname] || 'IdeaBridge – Connect Ideas. Create Possibilities.';
    fetch('/api/visit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pagePath: pathname }),
    }).catch(() => {});
  }, [pathname]);

  const navigate = useCallback((path: string) => {
    const clean = path.startsWith('/') ? path : `/${path}`;
    const currentFull = `${window.location.pathname}${window.location.search}`;
    if (currentFull !== clean) {
      window.history.pushState({}, '', clean);
    }
    setCurrentPath(clean);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const openBridgeMateWebsiteFlow = useCallback(() => {
    setBridgeMode('website');
    setBridgeOpen(true);
  }, []);

  const renderPage = () => {
    if (pathname === '/') {
      return (
        <HomePage
          data={bootstrap}
          onNavigate={navigate}
          onBuildWebsite={openBridgeMateWebsiteFlow}
        />
      );
    }
    if (pathname === '/about') {
      return (
        <AboutPage
          founder={bootstrap.founder}
          site={bootstrap.site}
          featuredProjects={bootstrap.featuredProjects}
          onNavigate={navigate}
          onBuildWebsite={openBridgeMateWebsiteFlow}
        />
      );
    }
    if (pathname === '/founder') {
      return (
        <FounderProfilePage
          founder={bootstrap.founder}
          site={bootstrap.site}
          featuredProjects={bootstrap.featuredProjects}
          portfolio={bootstrap.portfolio}
          onNavigate={navigate}
          onBuildWebsite={openBridgeMateWebsiteFlow}
        />
      );
    }
    if (pathname === '/showcase') {
      return <ShowcasePage onNavigate={navigate} />;
    }
    if (pathname.startsWith('/profile/')) {
      const identifier = decodeURIComponent(pathname.replace('/profile/', ''));
      return <UserProfilePage identifier={identifier} onNavigate={navigate} />;
    }
    if (pathname === '/community') {
      return <CommunityPage onNavigate={navigate} />;
    }
    if (pathname === '/projects/rathima') {
      return (
        <RathimaProjectPage
          project={bootstrap.featuredProjects.rathima}
          onNavigate={navigate}
        />
      );
    }
    if (pathname === '/projects/rankholder') {
      return (
        <RankholderProjectPage
          config={bootstrap.featuredProjects}
          onNavigate={navigate}
        />
      );
    }
    if (pathname === '/latest-programs') {
      return (
        <LatestProgramsPage
          announcements={bootstrap.announcements}
          onNavigate={navigate}
        />
      );
    }
    if (pathname.startsWith('/opportunities/')) {
      const slug = decodeURIComponent(pathname.replace('/opportunities/', ''));
      return (
        <OpportunityDetailPage
          slug={slug}
          categories={bootstrap.categories}
          onNavigate={navigate}
        />
      );
    }
    if (pathname === '/services') {
      return (
        <ServicesPage
          services={bootstrap.services}
          site={bootstrap.site}
          onNavigate={navigate}
          onBuildWebsite={openBridgeMateWebsiteFlow}
        />
      );
    }
    if (pathname === '/request-project') {
      return (
        <ProjectRequestPage
          services={bootstrap.services}
          onNavigate={navigate}
          onBuildWebsite={openBridgeMateWebsiteFlow}
        />
      );
    }
    if (pathname === '/project-requirement') {
      return <ProjectRequirementPage onNavigate={navigate} />;
    }
    if (pathname === '/book-a-call') {
      return <BookCallPage onNavigate={navigate} />;
    }
    if (pathname === '/portfolio') {
      return (
        <PortfolioPage
          projects={bootstrap.portfolio}
          onNavigate={navigate}
          onBuildWebsite={openBridgeMateWebsiteFlow}
        />
      );
    }
    if (pathname === '/videos') {
      return <VideosPage onNavigate={navigate} />;
    }
    if (pathname === '/contact') {
      return (
        <ContactPage
          founder={bootstrap.founder}
          site={bootstrap.site}
          onNavigate={navigate}
        />
      );
    }
    if (pathname === '/deployment-guide') {
      return <DeploymentGuidePage site={bootstrap.site} />;
    }
    if (pathname === '/admin') {
      return (
        <AdminDashboardPage
          bootstrap={bootstrap}
          onRefreshPublic={fetchBootstrap}
          onNavigate={navigate}
        />
      );
    }

    return (
      <HomePage
        data={bootstrap}
        onNavigate={navigate}
        onBuildWebsite={openBridgeMateWebsiteFlow}
      />
    );
  };

  return (
    <MotionConfig reducedMotion="user">
      <LanguageProvider>
        <LinkedInAuthProvider>
          <StartupSplash />
          <div className="min-h-screen flex flex-col bg-[#F7F9FC] text-[#0F172A]">
            <Navigation
              currentPath={pathname}
              onNavigate={navigate}
              onBuildWebsite={openBridgeMateWebsiteFlow}
            />

            {loadError && (
              <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2 text-xs text-center">
                {loadError}
              </div>
            )}

            <main className="flex-1">
              {loading && pathname === '/' ? (
                <div className="max-w-7xl mx-auto px-4 py-16 space-y-6">
                  <div className="h-72 rounded-2xl bg-[#EEF3F8] animate-pulse" />
                  <div className="h-48 rounded-2xl bg-white/80 animate-pulse" />
                </div>
              ) : (
                renderPage()
              )}
            </main>

            <Footer
              site={bootstrap.site}
              founder={bootstrap.founder}
              onNavigate={navigate}
              onBuildWebsite={openBridgeMateWebsiteFlow}
            />

            <BridgeMateWidget
              settings={bootstrap.aiAgentSettings}
              services={bootstrap.services}
              isOpen={bridgeOpen}
              mode={bridgeMode}
              onOpenChange={setBridgeOpen}
              onModeChange={setBridgeMode}
              onNavigate={navigate}
            />

            <WelcomeRequirementModal
              currentPath={pathname}
              onSubmitRequirement={() => navigate('/project-requirement')}
            />

            <FloatingRequirementButton
              pathname={pathname}
              onOpen={() => navigate('/project-requirement')}
            />
          </div>
        </LinkedInAuthProvider>
      </LanguageProvider>
    </MotionConfig>
  );
}

export default App;
