import React, { useState } from 'react';
import { ArrowRight, ChevronDown, Linkedin, Menu, PhoneCall, X } from 'lucide-react';
import { BrandMark } from './BrandMark';
import { PWAInstallButton } from './PWAInstallButton';
import { useLinkedInAuth } from '../lib/linkedinAuth';
import { useLanguage } from '../lib/i18n';

interface NavigationProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  onBuildWebsite?: () => void;
}

type DropdownKey = 'services' | 'showcase' | 'about' | null;

export const Navigation: React.FC<NavigationProps> = ({
  currentPath,
  onNavigate,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<DropdownKey>(null);
  const { connected, oauthConfigured, startLinkedInAuth } = useLinkedInAuth();
  const { t } = useLanguage();

  const navigateTo = (path: string) => {
    setMobileOpen(false);
    setOpenDropdown(null);
    onNavigate(path);
  };

  const isProgramsActive =
    currentPath === '/latest-programs' || currentPath.startsWith('/opportunities/');

  const isServicesActive =
    currentPath === '/services' ||
    currentPath === '/portfolio' ||
    currentPath === '/request-project' ||
    currentPath === '/project-requirement' ||
    currentPath === '/book-a-call';

  const isShowcaseActive =
    currentPath === '/showcase' ||
    currentPath === '/videos' ||
    currentPath === '/community';

  const isAboutActive =
    currentPath === '/about' ||
    currentPath === '/founder';

  const navLinkClass = (active: boolean) =>
    `whitespace-nowrap shrink-0 px-2.5 py-1.5 rounded-lg text-sm font-medium transition-colors duration-150 ${
      active
        ? 'text-[#0F766E] bg-[#EEF3F8] font-semibold'
        : 'text-[#334155] hover:text-[#0F172A] hover:bg-[#F7F9FC]'
    }`;

  const dropdownItemClass = (active: boolean) =>
    `w-full text-left px-4 py-2.5 text-sm transition-colors flex items-center justify-between gap-3 rounded-lg ${
      active
        ? 'bg-[#EEF3F8] text-[#0F766E] font-semibold'
        : 'text-[#334155] hover:bg-[#F7F9FC] hover:text-[#0F172A]'
    }`;



  return (
    <header className="sticky top-0 z-40 px-3 sm:px-6 pt-3 pb-2 pointer-events-none">
      <div className="max-w-7xl mx-auto pointer-events-auto rounded-2xl bg-white/92 backdrop-blur-xl border border-[#DCE3EE] shadow-[0_12px_36px_-22px_rgba(11,19,32,0.28)] px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        {/* Zone 1: Brand Wordmark */}
        <button
          type="button"
          onClick={() => navigateTo('/')}
          className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] rounded-lg py-1 cursor-pointer"
        >
          <BrandMark className="w-8 h-8" variant="light" />
          <span className="font-display text-lg font-bold tracking-tight text-[#0B1320]">
            {t.brand.name}
          </span>
        </button>

        {/* Zone 2: Exact Ordered Single-Line Navigation Links */}
        <nav
          className="hidden lg:flex items-center gap-1.5"
          aria-label="Main navigation"
        >
          {/* 1. Home */}
          <button
            type="button"
            onClick={() => navigateTo('/')}
            className={`${navLinkClass(currentPath === '/')} cursor-pointer`}
          >
            {t.nav.home}
          </button>

          {/* 2. Latest Programming */}
          <button
            type="button"
            onClick={() => navigateTo('/latest-programs')}
            className={`${navLinkClass(isProgramsActive)} cursor-pointer`}
          >
            {t.nav.programs}
          </button>

          {/* 3. Services (Web Development Services, Portfolio, Build My Website, Project Requirement) */}
          <div
            className="relative"
            onMouseEnter={() => setOpenDropdown('services')}
            onMouseLeave={() => setOpenDropdown(null)}
          >
            <button
              type="button"
              onClick={() =>
                setOpenDropdown(openDropdown === 'services' ? null : 'services')
              }
              aria-expanded={openDropdown === 'services'}
              className={`inline-flex items-center gap-1 cursor-pointer ${navLinkClass(isServicesActive)}`}
            >
              <span>{t.nav.services}</span>
              <ChevronDown className="w-3.5 h-3.5 opacity-75" aria-hidden="true" />
            </button>
            {openDropdown === 'services' && (
              <div className="absolute left-0 top-full pt-2.5 w-64">
                <div className="bg-white border border-[#DCE3EE] rounded-2xl shadow-xl p-1.5 space-y-0.5">
                  <button
                    type="button"
                    onClick={() => navigateTo('/services')}
                    className={dropdownItemClass(currentPath === '/services')}
                  >
                    <span>{t.nav.allServices}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateTo('/portfolio')}
                    className={dropdownItemClass(currentPath === '/portfolio')}
                  >
                    <span>{t.nav.portfolio}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateTo('/request-project')}
                    className={dropdownItemClass(currentPath === '/request-project')}
                  >
                    <span>{t.nav.buildWebsite}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateTo('/project-requirement')}
                    className={dropdownItemClass(currentPath === '/project-requirement')}
                  >
                    <span>{t.nav.projectRequirement}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateTo('/book-a-call')}
                    className={dropdownItemClass(currentPath === '/book-a-call')}
                  >
                    <span>{t.nav.bookCall}</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* 4. Showcase (Project Showcase, Showcase Tutorial, Community) */}
          <div
            className="relative"
            onMouseEnter={() => setOpenDropdown('showcase')}
            onMouseLeave={() => setOpenDropdown(null)}
          >
            <button
              type="button"
              onClick={() =>
                setOpenDropdown(openDropdown === 'showcase' ? null : 'showcase')
              }
              aria-expanded={openDropdown === 'showcase'}
              className={`inline-flex items-center gap-1 cursor-pointer ${navLinkClass(isShowcaseActive)}`}
            >
              <span>{t.nav.showcase}</span>
              <ChevronDown className="w-3.5 h-3.5 opacity-75" aria-hidden="true" />
            </button>
            {openDropdown === 'showcase' && (
              <div className="absolute left-0 top-full pt-2.5 w-60">
                <div className="bg-white border border-[#DCE3EE] rounded-2xl shadow-xl p-1.5 space-y-0.5">
                  <button
                    type="button"
                    onClick={() => navigateTo('/showcase')}
                    className={dropdownItemClass(currentPath === '/showcase')}
                  >
                    <span>{t.nav.publicShowcase}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateTo('/videos')}
                    className={dropdownItemClass(currentPath === '/videos')}
                  >
                    <span>{t.nav.tutorials}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateTo('/community')}
                    className={dropdownItemClass(currentPath === '/community')}
                  >
                    <span>{t.nav.community}</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* 5. About (About IDEA BRIDGE, Founder Profile) */}
          <div
            className="relative"
            onMouseEnter={() => setOpenDropdown('about')}
            onMouseLeave={() => setOpenDropdown(null)}
          >
            <button
              type="button"
              onClick={() =>
                setOpenDropdown(openDropdown === 'about' ? null : 'about')
              }
              aria-expanded={openDropdown === 'about'}
              className={`inline-flex items-center gap-1 cursor-pointer ${navLinkClass(isAboutActive)}`}
            >
              <span>{t.nav.about}</span>
              <ChevronDown className="w-3.5 h-3.5 opacity-75" aria-hidden="true" />
            </button>
            {openDropdown === 'about' && (
              <div className="absolute left-0 top-full pt-2.5 w-56">
                <div className="bg-white border border-[#DCE3EE] rounded-2xl shadow-xl p-1.5 space-y-0.5">
                  <button
                    type="button"
                    onClick={() => navigateTo('/about')}
                    className={dropdownItemClass(currentPath === '/about')}
                  >
                    <span>{t.nav.about}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateTo('/founder')}
                    className={dropdownItemClass(currentPath === '/founder')}
                  >
                    <span>{t.nav.founder}</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* 6. Contact */}
          <button
            type="button"
            onClick={() => navigateTo('/contact')}
            className={`${navLinkClass(currentPath === '/contact')} cursor-pointer`}
          >
            {t.nav.contact}
          </button>
        </nav>

        {/* Zone 3: Start Your Project CTA + Mobile Menu */}
        <div className="flex items-center gap-2.5 shrink-0">

          <button
            type="button"
            onClick={() => navigateTo('/book-a-call')}
            className="hidden xl:inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold tracking-wide text-[#0F766E] border border-[#0F766E]/35 bg-[#EEF3F8] rounded-xl hover:bg-[#DCE3EE]/70 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <PhoneCall className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.nav.bookCall}</span>
          </button>

          <button
            type="button"
            onClick={() => navigateTo('/project-requirement')}
            className="hidden sm:inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold tracking-wide text-white bg-[#0F766E] rounded-xl hover:bg-[#115E59] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] cursor-pointer"
          >
            <span>{t.nav.submitRequirement}</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          <PWAInstallButton />

          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label={mobileOpen ? t.nav.closeMenu : t.nav.openMenu}
            aria-expanded={mobileOpen}
            className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-xl border border-[#DCE3EE] text-[#0F172A] hover:bg-[#EEF3F8]"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Ordered Drawer */}
      {mobileOpen && (
        <div className="lg:hidden max-w-7xl mx-auto mt-2 pointer-events-auto rounded-2xl bg-white border border-[#DCE3EE] shadow-xl px-4 py-4 max-h-[80vh] overflow-y-auto">
          <div className="space-y-1">
            {[
              { label: t.nav.home, path: '/' },
              { label: t.nav.programs, path: '/latest-programs' },
              { label: t.nav.allServices, path: '/services' },
              { label: t.nav.portfolio, path: '/portfolio' },
              { label: t.nav.buildWebsite, path: '/request-project' },
              { label: t.nav.projectRequirement, path: '/project-requirement' },
              { label: t.nav.bookCall, path: '/book-a-call' },
              { label: t.nav.publicShowcase, path: '/showcase' },
              { label: t.nav.tutorials, path: '/videos' },
              { label: t.nav.community, path: '/community' },
              { label: t.nav.about, path: '/about' },
              { label: t.nav.founder, path: '/founder' },
              { label: t.nav.contact, path: '/contact' },
            ].map((item) => (
              <button
                key={item.path}
                type="button"
                onClick={() => navigateTo(item.path)}
                className={`w-full text-left px-3.5 py-3 rounded-xl text-sm font-medium min-h-[44px] ${
                  currentPath === item.path
                    ? 'bg-[#0F766E] text-white'
                    : 'text-[#334155] hover:bg-[#EEF3F8]'
                }`}
              >
                {item.label}
              </button>
            ))}
            <div className="pt-3 flex flex-col gap-2">
              {oauthConfigured && !connected && (
                <button
                  type="button"
                  onClick={startLinkedInAuth}
                  className="w-full py-3 px-4 rounded-xl bg-[#0A66C2] text-white text-sm font-semibold min-h-[44px] inline-flex items-center justify-center gap-2"
                >
                  <Linkedin className="w-4 h-4" />
                  {t.nav.signInLinkedIn}
                </button>
              )}
              <button
                type="button"
                onClick={() => navigateTo('/project-requirement')}
                className="w-full py-3 px-4 rounded-xl bg-[#0B1320] text-white text-sm font-semibold min-h-[44px]"
              >
                {t.nav.submitRequirement}
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
};
