import React from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Compass,
  ExternalLink,
  Globe,
  Handshake,
  Layers,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Sparkles,
  Target,
} from 'lucide-react';
import type {
  FeaturedProjectItem,
  FeaturedProjectsConfig,
  FounderProfile,
  SiteConfig,
} from '../types/platform';
import { sanitizeHttpUrl } from '../lib/validation';
import { useLanguage } from '../lib/i18n';

interface AboutPageProps {
  founder: FounderProfile;
  site: SiteConfig;
  featuredProjects: FeaturedProjectsConfig;
  onNavigate: (path: string) => void;
  onBuildWebsite?: () => void;
}

export const AboutPage: React.FC<AboutPageProps> = ({
  founder,
  site,
  featuredProjects,
  onNavigate,
}) => {
  const { lang, t } = useLanguage();
  const brandStatement =
    founder.brandStatement ||
    'IDEA BRIDGE is built around a simple belief: every good idea deserves the opportunity to become something meaningful.';

  const featuredCards: Array<{ project: FeaturedProjectItem; route: string }> = [
    { project: featuredProjects.rathima, route: '/projects/rathima' },
    { project: featuredProjects.rankholder, route: '/projects/rankholder' },
  ];

  const serviceList =
    lang === 'ta'
      ? [
          t.services.translatedServices['project-development'].title,
          t.services.translatedServices['website-development'].title,
          t.services.translatedServices['portfolio-development'].title,
          t.services.translatedServices['ppt-presentation'].title,
          t.services.translatedServices['document-creation'].title,
          t.services.translatedServices['custom-website'].title,
        ]
      : [
          'Project Development',
          'Website Development',
          'Portfolio Development',
          'PPT Presentation Creation (8–16 Slides)',
          'Document Creation',
          'Custom Website Development',
        ];

  return (
    <div className="bg-[#F7F9FC] min-h-screen py-12 lg:py-16">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14">
        {/* About IDEA BRIDGE */}
        <section className="space-y-5">
          <p className="text-xs font-semibold tracking-widest uppercase text-[#0F766E]">
            {t.brand.tagline}
          </p>
          <h1 className="font-display text-3xl sm:text-5xl font-semibold text-[#0F172A]">
            {t.about.title}
          </h1>
          <p className="text-base text-[#334155]/85 leading-relaxed max-w-3xl">
            {t.about.subtitle}
          </p>
          <blockquote className="bg-[#0B1320] text-white rounded-2xl p-6 sm:p-8 font-display text-xl sm:text-2xl leading-relaxed border border-[#0F766E]">
            &ldquo;{brandStatement}&rdquo;
          </blockquote>
        </section>

        {/* Mission & Vision */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white border border-[#CBD5E1]/30 rounded-2xl p-6 space-y-3">
            <Target className="w-5 h-5 text-[#0F766E]" aria-hidden="true" />
            <h2 className="font-display text-xl font-semibold text-[#0F172A]">
              {t.about.missionTitle}
            </h2>
            <p className="text-sm text-[#334155]/85 leading-relaxed">
              {t.about.missionText}
            </p>
          </div>
          <div className="bg-white border border-[#CBD5E1]/30 rounded-2xl p-6 space-y-3">
            <Sparkles className="w-5 h-5 text-[#0F766E]" aria-hidden="true" />
            <h2 className="font-display text-xl font-semibold text-[#0F172A]">
              {t.about.visionTitle}
            </h2>
            <p className="text-sm text-[#334155]/85 leading-relaxed whitespace-pre-line">
              {founder.vision}
            </p>
          </div>
        </section>

        {/* Services + How It Works */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white border border-[#CBD5E1]/30 rounded-2xl p-6 sm:p-7 space-y-4">
            <div className="flex items-center gap-2 text-[#0F766E]">
              <Layers className="w-5 h-5" aria-hidden="true" />
              <h2 className="font-display text-xl font-semibold text-[#0F172A]">
                {t.about.servicesTitle}
              </h2>
            </div>
            <p className="text-sm text-[#334155]/80 leading-relaxed">
              {t.about.servicesSub}
            </p>
            <ul className="space-y-2 text-sm text-[#0F172A]">
              {serviceList.map((svc) => (
                <li key={svc} className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#0F766E] shrink-0" aria-hidden="true" />
                  <span>{svc}</span>
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() => onNavigate('/services')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F766E] hover:underline pt-1"
            >
              {t.about.servicesLink}
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="bg-white border border-[#CBD5E1]/30 rounded-2xl p-6 sm:p-7 space-y-4">
            <div className="flex items-center gap-2 text-[#0F766E]">
              <ShieldCheck className="w-5 h-5" aria-hidden="true" />
              <h2 className="font-display text-xl font-semibold text-[#0F172A]">
                {t.about.howTitle}
              </h2>
            </div>
            <ol className="space-y-3 text-sm text-[#334155]/85 leading-relaxed">
              <li>
                <strong className="text-[#0F172A]">{t.about.how1Title}</strong> {t.about.how1Text}
              </li>
              <li>
                <strong className="text-[#0F172A]">{t.about.how2Title}</strong> {t.about.how2Text}
              </li>
              <li>
                <strong className="text-[#0F172A]">{t.about.how3Title}</strong> {t.about.how3Text}
              </li>
            </ol>
          </div>
        </section>

        {/* Build & Share Openly */}
        <section className="bg-[#0B1320] text-white rounded-2xl p-6 sm:p-8 space-y-4">
          <div className="flex items-center gap-2 text-[#2DD4BF]">
            <Handshake className="w-5 h-5" aria-hidden="true" />
            <h2 className="font-display text-2xl font-semibold">
              {t.about.connectTitle}
            </h2>
          </div>
          <p className="text-sm text-[#2DD4BF]/90 leading-relaxed max-w-3xl">
            {t.about.connectText}
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <button
              type="button"
              onClick={() => onNavigate('/showcase')}
              className="px-4 py-2 rounded-lg bg-[#EEF3F8] text-[#0F172A] text-xs font-semibold hover:bg-white"
            >
              {t.about.showcaseCta}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/community')}
              className="px-4 py-2 rounded-lg border border-[#DCE3EE]/45 text-white text-xs font-semibold hover:bg-[#115E59]"
            >
              {t.about.communityCta}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/project-requirement')}
              className="px-4 py-2 rounded-lg border border-[#DCE3EE]/45 text-white text-xs font-semibold hover:bg-[#115E59]"
            >
              {t.about.requestCta}
            </button>
          </div>
        </section>

        {/* Founder */}
        <section className="bg-white border border-[#CBD5E1]/30 rounded-2xl p-6 sm:p-10 grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
          <div className="md:col-span-5 space-y-2">
            <div className="rounded-xl overflow-hidden border border-[#CBD5E1]/30 aspect-[3/4] bg-[#0B1320]">
              <img
                src={founder.photoUrl || '/assets/aistudio/WhatsApp_Image_2026-12-14_at_6.49.42_PM_c38f62ac.jpeg'}
                alt={`${founder.fullName} — ${founder.designation}`}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-top"
              />
            </div>
          </div>
          <div className="md:col-span-7 space-y-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#0F766E]">
                {t.about.founderHeading}
              </p>
              <h2 className="font-display text-3xl font-semibold text-[#0F172A] mt-1">
                {founder.fullName}
              </h2>
              <p className="text-sm font-medium text-[#0F766E] mt-1">
                {founder.designation} · {founder.brand}
              </p>
            </div>

            <p className="text-sm sm:text-base text-[#334155]/85 leading-relaxed whitespace-pre-line">
              {founder.bio}
            </p>

            {founder.showContactPublicly &&
              (founder.publicEmail || founder.publicPhone || founder.publicLocation) && (
                <div className="bg-[#F7F9FC] border border-[#CBD5E1]/30 rounded-xl p-4 space-y-2 text-sm text-[#334155]">
                  {founder.publicEmail && (
                    <p className="flex items-center gap-2">
                      <Mail className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
                      <span>{founder.publicEmail}</span>
                    </p>
                  )}
                  {founder.publicPhone && (
                    <p className="flex items-center gap-2 tabular-nums">
                      <Phone className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
                      <span>{founder.publicPhone}</span>
                    </p>
                  )}
                  {founder.publicLocation && (
                    <p className="flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
                      <span>{founder.publicLocation}</span>
                    </p>
                  )}
                </div>
              )}

            <div className="flex flex-wrap gap-3 pt-1">
              <button
                type="button"
                onClick={() => onNavigate('/founder')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#115E59]"
              >
                {t.about.openFounderBtn}
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              {founder.githubUrl && (
                <a
                  href={sanitizeHttpUrl(founder.githubUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#CBD5E1]/40 text-xs font-semibold text-[#0F172A] hover:bg-[#EEF3F8]"
                >
                  GitHub
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              )}
              {founder.linkedinUrl && (
                <a
                  href={sanitizeHttpUrl(founder.linkedinUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#CBD5E1]/40 text-xs font-semibold text-[#0F172A] hover:bg-[#EEF3F8]"
                >
                  LinkedIn
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              )}
              {founder.youtubeUrl && (
                <a
                  href={sanitizeHttpUrl(founder.youtubeUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#CBD5E1]/40 text-xs font-semibold text-[#0F172A] hover:bg-[#EEF3F8]"
                >
                  YouTube
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              )}
              {founder.websiteUrl && (
                <a
                  href={sanitizeHttpUrl(founder.websiteUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#CBD5E1]/40 text-xs font-semibold text-[#0F172A] hover:bg-[#EEF3F8]"
                >
                  <Globe className="w-3.5 h-3.5" aria-hidden="true" />
                  {t.about.websiteBtn}
                </a>
              )}
            </div>
          </div>
        </section>

        {/* Live Platform Builds */}
        <section className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-[#0F766E]">
                {t.about.flagshipEyebrow}
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#0F172A] mt-1">
                {t.about.flagshipTitle}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/showcase')}
              className="text-xs font-semibold text-[#0F766E] hover:underline inline-flex items-center gap-1"
            >
              {t.about.exploreShowcaseLink}
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {featuredCards.map(({ project, route }) => {
              const safeDemoUrl = sanitizeHttpUrl(project.demoUrl || project.websiteUrl);
              const screenshots = Array.isArray(project.screenshots) ? project.screenshots : [];

              return (
                <article
                  key={project.id}
                  className="bg-white border border-[#CBD5E1]/35 rounded-2xl overflow-hidden flex flex-col justify-between shadow-xs"
                >
                  <div className="p-6 sm:p-7 space-y-5">
                    <div className="flex items-start gap-4">
                      <div className="w-14 h-14 rounded-xl border border-[#CBD5E1]/30 bg-[#F7F9FC] overflow-hidden shrink-0 flex items-center justify-center">
                        {project.logoUrl ? (
                          <img
                            src={project.logoUrl}
                            alt={`${project.name} logo`}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-contain p-1"
                          />
                        ) : (
                          <Sparkles className="w-6 h-6 text-[#0F766E]" aria-hidden="true" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#0F766E]">
                          {project.category}
                        </p>
                        <h3 className="font-display text-2xl font-semibold text-[#0F172A] mt-0.5">
                          {project.name}
                        </h3>
                      </div>
                    </div>

                    <p className="text-sm text-[#334155]/85 leading-relaxed">
                      {project.shortDescription}
                    </p>

                    {screenshots.length > 0 && (
                      <div className="space-y-2">
                        <div className="rounded-xl overflow-hidden border border-[#CBD5E1]/30 aspect-[16/9] bg-[#0B1320]">
                          <img
                            src={screenshots[0]}
                            alt={`${project.name} preview`}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover object-top"
                          />
                        </div>
                        {screenshots.length > 1 && (
                          <div className="grid grid-cols-3 gap-2">
                            {screenshots.slice(0, 3).map((shot, idx) => (
                              <div
                                key={idx}
                                className="rounded-lg overflow-hidden border border-[#CBD5E1]/25 aspect-video bg-[#0B1320]"
                              >
                                <img
                                  src={shot}
                                  alt={`${project.name} screenshot ${idx + 1}`}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover object-top"
                                />
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    <div className="bg-[#F7F9FC]/75 border border-[#CBD5E1]/25 rounded-xl p-3.5">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#0F766E] mb-1">
                        {t.about.techOverview}
                      </p>
                      <p className="font-mono text-xs text-[#0F172A] leading-relaxed">
                        {project.technologyOverview}
                      </p>
                    </div>
                  </div>

                  <div className="px-6 sm:px-7 py-4 bg-[#F7F9FC]/50 border-t border-[#DCE3EE] flex flex-wrap items-center justify-between gap-3">
                    {safeDemoUrl ? (
                      <a
                        href={safeDemoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F766E] hover:underline"
                      >
                        {t.about.liveDemo}
                        <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                      </a>
                    ) : (
                      <span className="text-xs text-[#334155]/60">{t.about.interactiveInside}</span>
                    )}

                    <button
                      type="button"
                      onClick={() => onNavigate(route)}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#115E59] transition-colors"
                    >
                      {t.about.viewProject}
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Development Journey & Verification Policy */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white border border-[#CBD5E1]/30 rounded-xl p-6 space-y-3">
            <Compass className="w-5 h-5 text-[#0F766E]" aria-hidden="true" />
            <h2 className="font-display text-xl font-semibold text-[#0F172A]">
              {t.about.journeyTitle}
            </h2>
            <p className="text-sm text-[#334155]/85 leading-relaxed whitespace-pre-line">
              {founder.developmentJourney}
            </p>
          </div>
          <div className="bg-white border border-[#CBD5E1]/30 rounded-xl p-6 space-y-3">
            <ShieldCheck className="w-5 h-5 text-[#0F766E]" aria-hidden="true" />
            <h2 className="font-display text-xl font-semibold text-[#0F172A]">
              {t.about.policyTitle}
            </h2>
            <p className="text-sm text-[#334155]/80 leading-relaxed">
              {site.independentDisclaimer}
            </p>
          </div>
        </section>
      </div>
    </div>
  );
};
