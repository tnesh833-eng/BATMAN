import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Briefcase,
  Code2,
  FolderGit2,
  Globe,
  Layers,
  PhoneCall,
  Presentation,
  UserCheck,
} from 'lucide-react';
import type { BootstrapData, ShowcaseProject } from '../types/platform';
import { VideoCard } from '../components/VideoCard';
import { useLanguage } from '../lib/i18n';

interface HomePageProps {
  data: BootstrapData;
  onNavigate: (path: string) => void;
  onBuildWebsite?: () => void;
}

const HERO_FALLBACK_IMG = '/src/assets/images/hero_bridge_studio_1797313573235.jpg';
const SERVICES_CRAFT_IMG = '/src/assets/images/services_craft_desk_1797313574410.jpg';
const BRIDGE_PAVILION_IMG = '/src/assets/images/bridge_architecture_pavilion_1797313574856.jpg';

const REVEAL_VIEWPORT = { once: true, amount: 0.15 } as const;

export const HomePage: React.FC<HomePageProps> = ({ data, onNavigate }) => {
  const { homepage, videos, services, site } = data;
  const { t } = useLanguage();
  const h = t.home;

  const [showcaseItems, setShowcaseItems] = useState<ShowcaseProject[]>([]);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let active = true;
    fetch('/api/showcase')
      .then((res) => (res.ok ? res.json() : { items: [] }))
      .catch(() => ({ items: [] }))
      .then((scPayload) => {
        if (!active) return;
        if (Array.isArray(scPayload?.items)) {
          setShowcaseItems(scPayload.items);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const markImageFailed = (key: string) => {
    setFailedImages((prev) => ({ ...prev, [key]: true }));
  };

  const heroPhoto =
    homepage.heroImageUrl &&
    !homepage.heroImageUrl.includes('hero-developer-coding') &&
    !homepage.heroImageUrl.includes('neat-developer-desk')
      ? homepage.heroImageUrl
      : HERO_FALLBACK_IMG;

  const servicePriceMap = new Map<string, number>();
  for (const svc of services) {
    servicePriceMap.set(svc.title.toLowerCase(), svc.basePriceInr);
  }

  const icons = [Globe, Briefcase, Presentation, Code2];

  return (
    <div className="-mt-[84px]">
      {/* 1. ATMOSPHERIC OBSIDIAN HERO — IDEA BRIDGE Identity */}
      <section className="hero-aurora relative overflow-hidden text-white pt-32 pb-20 lg:pt-36 lg:pb-24 min-h-[min(760px,96svh)] flex items-center">
        <div className="hero-bridge-grid absolute inset-0 pointer-events-none opacity-65" aria-hidden="true" />

        {/* Subtle Architectural Bridge Span SVG Backdrop */}
        <svg
          viewBox="0 0 1440 420"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="absolute inset-x-0 bottom-0 w-full h-[260px] pointer-events-none opacity-20"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            d="M-40 380C260 150 520 90 720 90C920 90 1180 150 1480 380"
            stroke="url(#bridge-arc-grad)"
            strokeWidth="2"
          />
          <path
            d="M0 320H1440"
            stroke="rgba(148,163,184,0.35)"
            strokeWidth="1.5"
            strokeDasharray="6 6"
          />
          <line x1="360" y1="168" x2="360" y2="320" stroke="rgba(45,212,191,0.35)" strokeWidth="1.2" />
          <line x1="720" y1="90" x2="720" y2="320" stroke="rgba(45,212,191,0.5)" strokeWidth="1.4" />
          <line x1="1080" y1="168" x2="1080" y2="320" stroke="rgba(45,212,191,0.35)" strokeWidth="1.2" />
          <defs>
            <linearGradient id="bridge-arc-grad" x1="0" y1="90" x2="1440" y2="380" gradientUnits="userSpaceOnUse">
              <stop stopColor="#2DD4BF" stopOpacity="0" />
              <stop offset="0.5" stopColor="#2DD4BF" stopOpacity="0.85" />
              <stop offset="1" stopColor="#38BDF8" stopOpacity="0" />
            </linearGradient>
          </defs>
        </svg>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full space-y-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
              className="lg:col-span-7 space-y-6"
            >
              <div className="inline-flex items-center gap-3 text-xs font-semibold tracking-[0.16em] uppercase text-[#2DD4BF]">
                <span className="h-px w-8 bg-[#2DD4BF]" aria-hidden="true" />
                <span>{h.heroEyebrow}</span>
              </div>

              <h1 className="font-display text-[clamp(2.35rem,5vw,4.15rem)] font-bold tracking-[-0.035em] leading-[1.06] text-white">
                {h.heroTitleLine1}{' '}
                <span className="text-[#2DD4BF]">{h.heroTitleHighlight}</span>{' '}
                {h.heroTitleLine2}
              </h1>

              <p className="text-base sm:text-lg text-[#CBD5E1] max-w-2xl leading-relaxed">
                {h.heroSubtitle}
              </p>

              <div className="flex flex-wrap items-center gap-3.5 pt-2">
                <button
                  type="button"
                  onClick={() => onNavigate('/project-requirement')}
                  className="glow-button inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#14B8A6] text-[#06121A] text-sm font-bold tracking-wide hover:bg-[#2DD4BF] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>{h.heroCtaPrimary}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/book-a-call')}
                  className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl border border-[#2DD4BF]/50 bg-[#14B8A6]/12 text-[#2DD4BF] text-sm font-semibold tracking-wide hover:bg-[#14B8A6]/22 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <PhoneCall className="w-4 h-4" aria-hidden="true" />
                  <span>{h.heroCtaBookCall}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/services')}
                  className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl border border-white/25 bg-white/6 text-white text-sm font-semibold tracking-wide hover:bg-white/14 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>{h.heroCtaSecondary}</span>
                </button>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
              className="lg:col-span-5"
            >
              <div className="rounded-2xl overflow-hidden border border-white/15 bg-[#121E30] shadow-2xl aspect-[16/11] relative">
                {!failedImages.hero ? (
                  <img
                    src={heroPhoto}
                    alt={site.brandName}
                    referrerPolicy="no-referrer"
                    onError={() => markImageFailed('hero')}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-[#121E30] text-[#2DD4BF]">
                    <Layers className="w-10 h-10 mb-3 opacity-85" aria-hidden="true" />
                    <p className="font-display text-xl font-semibold text-white">{site.brandName}</p>
                  </div>
                )}
              </div>
            </motion.div>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.2 }}
            className="pt-7 border-t border-white/15 grid grid-cols-1 sm:grid-cols-3 gap-6 text-sm"
          >
            <div>
              <p className="font-semibold text-[#2DD4BF] tabular-nums">{h.summaryFree}</p>
              <p className="text-xs text-[#94A3B8] mt-1">{h.summaryFreeSub}</p>
            </div>
            <div>
              <p className="font-semibold text-white">{h.summaryServices}</p>
              <p className="text-xs text-[#94A3B8] mt-1">{h.summaryServicesSub}</p>
            </div>
            <div>
              <p className="font-semibold text-white">{h.summaryPublic}</p>
              <p className="text-xs text-[#94A3B8] mt-1">{h.summaryPublicSub}</p>
            </div>
          </motion.div>
        </div>
      </section>

      {/* 2. SERVICES & DIGITAL CRAFT BENTO */}
      <section className="bg-[#F7F9FC] py-18 lg:py-24 border-t border-[#DCE3EE]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={REVEAL_VIEWPORT}
            transition={{ duration: 0.45 }}
            className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center"
          >
            <div className="lg:col-span-7 space-y-4">
              <div className="inline-flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.14em] text-[#0F766E]">
                <span className="h-px w-8 bg-[#0F766E]" aria-hidden="true" />
                <span>{t.nav.services}</span>
              </div>
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#0F172A]">
                {h.portfolioTitle}
              </h2>
              <p className="text-sm sm:text-base text-[#475569] max-w-xl leading-relaxed">
                {homepage.welcomeDescription}
              </p>
              <div className="flex flex-wrap gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => onNavigate('/services')}
                  className="px-5 py-2.5 rounded-xl bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#115E59] transition-colors cursor-pointer"
                >
                  {h.allServices}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/portfolio')}
                  className="px-5 py-2.5 rounded-xl border border-[#CBD5E1] bg-white text-[#0F172A] text-xs font-semibold hover:bg-[#EEF3F8] transition-colors cursor-pointer"
                >
                  {h.viewPortfolio}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/request-project')}
                  className="px-5 py-2.5 rounded-xl border border-[#CBD5E1] bg-white text-[#0F172A] text-xs font-semibold hover:bg-[#EEF3F8] transition-colors cursor-pointer"
                >
                  {h.buildMyWebsite}
                </button>
              </div>
            </div>
            <div className="lg:col-span-5">
              <div className="rounded-2xl overflow-hidden border border-[#DCE3EE] aspect-[16/9] bg-[#EEF3F8] shadow-sm">
                {!failedImages.services ? (
                  <img
                    src={SERVICES_CRAFT_IMG}
                    alt={h.portfolioTitle}
                    referrerPolicy="no-referrer"
                    onError={() => markImageFailed('services')}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-[#EEF3F8] text-[#0F172A]">
                    <Layers className="w-8 h-8 mb-2 text-[#0F766E]" aria-hidden="true" />
                    <p className="font-display text-base font-semibold">{h.portfolioTitle}</p>
                  </div>
                )}
              </div>
            </div>
          </motion.div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {h.serviceCards.map((svc, idx) => {
              const Icon = icons[idx] || Globe;
              const price = servicePriceMap.get(svc.categoryParam.toLowerCase()) ?? 600;
              const targetPath =
                svc.categoryParam === 'Portfolio Development'
                  ? '/portfolio'
                  : `/services?highlight=${encodeURIComponent(svc.categoryParam)}`;
              return (
                <motion.article
                  key={svc.categoryParam}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={REVEAL_VIEWPORT}
                  transition={{ duration: 0.4, delay: idx * 0.06 }}
                  className="bg-white border border-[#DCE3EE] rounded-2xl p-6 flex flex-col justify-between gap-6 hover:border-[#0F766E]/55 hover:shadow-md transition-all"
                >
                  <div className="space-y-3">
                    <div className="w-10 h-10 rounded-xl bg-[#EEF3F8] border border-[#DCE3EE] flex items-center justify-center text-[#0F766E]">
                      <Icon className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <h3 className="font-display text-xl font-semibold text-[#0F172A]">
                      {svc.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-[#475569] leading-relaxed">
                      {svc.desc}
                    </p>
                  </div>
                  <div className="pt-4 border-t border-[#EEF3F8] space-y-3">
                    <p className="text-xs font-semibold text-[#0F766E] tabular-nums">
                      {h.firstOrderFree} · {h.repeatOrderPrefix} ₹{price}
                    </p>
                    <button
                      type="button"
                      onClick={() => onNavigate(targetPath)}
                      className="w-full py-2.5 px-4 rounded-xl bg-[#0B1320] text-white text-xs font-semibold hover:bg-[#0F766E] transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                    >
                      <span>{h.exploreService}</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </motion.article>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. PUBLIC PROJECT SHOWCASE & COMMUNITY MOMENTUM (No personal builds on Homepage) */}
      <section className="bg-white py-18 lg:py-24 border-t border-[#DCE3EE]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.14em] text-[#0F766E]">
                <span className="h-px w-8 bg-[#0F766E]" aria-hidden="true" />
                <span>{t.nav.publicShowcase}</span>
              </div>
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#0F172A]">
                {h.livePlatformTitle}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/showcase')}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F766E] hover:text-[#115E59] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{h.openShowcase}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {showcaseItems.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {showcaseItems.slice(0, 3).map((proj, idx) => (
                <motion.article
                  key={proj.id}
                  initial={{ opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={REVEAL_VIEWPORT}
                  transition={{ duration: 0.4, delay: idx * 0.06 }}
                  className="bg-[#F7F9FC] border border-[#DCE3EE] rounded-2xl p-5 flex flex-col justify-between gap-4 hover:border-[#0F766E]/50 transition-colors"
                >
                  <div className="space-y-3">
                    {proj.screenshots?.[0] && (
                      <div className="rounded-xl overflow-hidden border border-[#DCE3EE] aspect-video bg-[#0B1320]">
                        <img
                          src={proj.screenshots[0]}
                          alt={proj.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#0F766E]">
                      {proj.category}
                    </p>
                    <h3 className="font-display text-xl font-semibold text-[#0F172A]">
                      {proj.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-[#475569] leading-relaxed line-clamp-2">
                      {proj.summary}
                    </p>
                  </div>
                  <div className="pt-3 border-t border-[#DCE3EE] flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 text-[#475569] font-medium">
                      <UserCheck className="w-3.5 h-3.5 text-[#0F766E]" aria-hidden="true" />
                      {proj.displayName}
                    </span>
                    <button
                      type="button"
                      onClick={() => onNavigate('/showcase')}
                      className="font-semibold text-[#0F766E] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {h.viewProject} →
                    </button>
                  </div>
                </motion.article>
              ))}
            </div>
          )}

          {/* Share the Build Architectural Feature Banner */}
          <div className="bg-[#EEF3F8] border border-[#DCE3EE] rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-6 aspect-[16/9] lg:aspect-auto bg-[#0B1320]">
              {!failedImages.pavilion ? (
                <img
                  src={BRIDGE_PAVILION_IMG}
                  alt={h.shareBuildTitle}
                  referrerPolicy="no-referrer"
                  onError={() => markImageFailed('pavilion')}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center p-8 bg-[#0B1320] text-[#2DD4BF]">
                  <FolderGit2 className="w-10 h-10" aria-hidden="true" />
                </div>
              )}
            </div>
            <div className="lg:col-span-6 p-7 sm:p-10 flex flex-col justify-center space-y-5">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#0F766E]">
                {t.nav.publicShowcase} · {t.nav.community}
              </p>
              <h3 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A] leading-snug">
                {h.shareBuildTitle}
              </h3>
              <p className="text-sm text-[#475569] leading-relaxed">
                {homepage.whyDescription}
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => onNavigate('/showcase')}
                  className="px-5 py-2.5 rounded-xl bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#115E59] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {t.nav.publicShowcase}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/videos')}
                  className="px-5 py-2.5 rounded-xl border border-[#CBD5E1] bg-white text-[#0F172A] text-xs font-semibold hover:bg-[#F7F9FC] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {t.nav.tutorials}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/community')}
                  className="px-5 py-2.5 rounded-xl border border-[#CBD5E1] bg-white text-[#0F172A] text-xs font-semibold hover:bg-[#F7F9FC] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {h.communityFeed}
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. HOW WE WORK & BOOK A DISCOVERY CALL (Alternative Replacement Section) */}
      <section className="bg-[#F7F9FC] py-18 lg:py-24 border-t border-[#DCE3EE]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.14em] text-[#0F766E]">
                <span className="h-px w-8 bg-[#0F766E]" aria-hidden="true" />
                <span>{h.workflowEyebrow}</span>
              </div>
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#0F172A]">
                {h.workflowTitle}
              </h2>
              <p className="text-sm sm:text-base text-[#475569] leading-relaxed">
                {h.workflowSub}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/book-a-call')}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#115E59] transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start lg:self-auto"
            >
              <PhoneCall className="w-4 h-4" aria-hidden="true" />
              <span>{h.bookCallCta}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {h.workflowSteps.map((item, idx) => (
              <motion.article
                key={item.step}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={REVEAL_VIEWPORT}
                transition={{ duration: 0.4, delay: idx * 0.06 }}
                className="bg-white border border-[#DCE3EE] rounded-2xl p-6 sm:p-7 space-y-3 hover:border-[#0F766E]/45 transition-colors"
              >
                <span className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-[#EEF3F8] border border-[#DCE3EE] font-mono text-sm font-bold text-[#0F766E] tabular-nums">
                  {item.step}
                </span>
                <h3 className="font-display text-xl font-semibold text-[#0F172A]">
                  {item.title}
                </h3>
                <p className="text-sm text-[#475569] leading-relaxed">
                  {item.desc}
                </p>
              </motion.article>
            ))}
          </div>

          {/* Interactive Book a Call Spotlight Banner */}
          <div className="bg-[#0B1320] text-white border border-[#1E293B] rounded-2xl p-7 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#2DD4BF]">
                {h.bookCallBannerEyebrow}
              </p>
              <h3 className="font-display text-2xl sm:text-3xl font-bold text-white leading-snug">
                {h.bookCallBannerTitle}
              </h3>
              <p className="text-sm text-[#CBD5E1] leading-relaxed">
                {h.bookCallBannerDesc}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => onNavigate('/book-a-call')}
                className="glow-button inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#14B8A6] text-[#06121A] text-sm font-bold hover:bg-[#2DD4BF] whitespace-nowrap cursor-pointer"
              >
                <PhoneCall className="w-4 h-4" aria-hidden="true" />
                <span>{h.bookCallCta}</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/project-requirement')}
                className="px-6 py-3.5 rounded-xl border border-white/25 text-white text-sm font-semibold hover:bg-white/10 whitespace-nowrap cursor-pointer"
              >
                {h.submitReqCta}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 5. SHOWCASE TUTORIALS & CONVERSION BANNER */}
      <section className="bg-[#0B1320] text-white py-18 border-t border-[#1E293B]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#2DD4BF]">
                {t.nav.tutorials}
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
                {h.tutorials}
              </h2>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => onNavigate('/book-a-call')}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#14B8A6] text-[#06121A] text-xs font-bold hover:bg-[#2DD4BF] whitespace-nowrap cursor-pointer"
              >
                <PhoneCall className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{h.bookCallCta}</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/videos')}
                className="px-4 py-2.5 rounded-xl border border-white/25 text-white text-xs font-semibold hover:bg-white/10 whitespace-nowrap cursor-pointer"
              >
                {h.watchTutorials}
              </button>
            </div>
          </div>

          {videos.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {videos.slice(0, 3).map((vid) => (
                <VideoCard key={vid.id} video={vid} onNavigate={onNavigate} />
              ))}
            </div>
          )}

          {/* Agency Closing Callout */}
          <div className="rounded-2xl border border-[#1E293B] bg-[#121E30] p-7 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#2DD4BF]">
                {site.brandName}
              </p>
              <h3 className="font-display text-2xl sm:text-3xl font-bold text-white">
                {h.heroTitle}
              </h3>
              <p className="text-sm text-[#94A3B8] leading-relaxed">
                {t.brand.tagline}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => onNavigate('/project-requirement')}
                className="glow-button inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#14B8A6] text-[#06121A] text-sm font-bold hover:bg-[#2DD4BF] whitespace-nowrap cursor-pointer"
              >
                <span>{h.heroCtaPrimary}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/book-a-call')}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl border border-[#2DD4BF]/45 text-[#2DD4BF] text-sm font-semibold hover:bg-[#14B8A6]/15 whitespace-nowrap cursor-pointer"
              >
                <PhoneCall className="w-4 h-4" aria-hidden="true" />
                <span>{h.bookCallCta}</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/services')}
                className="px-6 py-3.5 rounded-xl border border-white/25 text-white text-sm font-semibold hover:bg-white/10 whitespace-nowrap cursor-pointer"
              >
                {h.heroCtaSecondary}
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
