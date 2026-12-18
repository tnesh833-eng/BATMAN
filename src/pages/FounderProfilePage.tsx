import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Briefcase,
  Code2,
  ExternalLink,
  FolderGit2,
  Globe,
  Linkedin,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Sparkles,
} from 'lucide-react';
import type {
  CommunityPost,
  FeaturedProjectsConfig,
  FounderProfile,
  PortfolioProject,
  ShowcaseProject,
  SiteConfig,
} from '../types/platform';
import { sanitizeHttpUrl } from '../lib/validation';
import { useLanguage } from '../lib/i18n';

interface FounderProfilePageProps {
  founder: FounderProfile;
  site: SiteConfig;
  featuredProjects: FeaturedProjectsConfig;
  portfolio: PortfolioProject[];
  onNavigate: (path: string) => void;
  onBuildWebsite?: () => void;
}

export const FounderProfilePage: React.FC<FounderProfilePageProps> = ({
  founder,
  site,
  featuredProjects,
  portfolio,
  onNavigate,
}) => {
  const { t } = useLanguage();
  const [publishedShowcase, setPublishedShowcase] = useState<ShowcaseProject[]>([]);
  const [publishedPosts, setPublishedPosts] = useState<CommunityPost[]>([]);
  const [loadingLive, setLoadingLive] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch('/api/showcase')
        .then((r) => (r.ok ? r.json() : { items: [] }))
        .catch(() => ({ items: [] })),
      fetch('/api/community/posts')
        .then((r) => (r.ok ? r.json() : { items: [] }))
        .catch(() => ({ items: [] })),
    ])
      .then(([scPayload, postPayload]) => {
        if (!active) return;
        const scItems: ShowcaseProject[] = Array.isArray(scPayload?.items) ? scPayload.items : [];
        const cpItems: CommunityPost[] = Array.isArray(postPayload?.items) ? postPayload.items : [];
        setPublishedShowcase(scItems);
        setPublishedPosts(cpItems);
      })
      .finally(() => {
        if (active) setLoadingLive(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const skillsList =
    founder.skills && founder.skills.length > 0
      ? founder.skills
      : founder.technicalSkills ?? [];

  const experienceList = founder.experience ?? [];

  const completedProjects =
    founder.completedProjects && founder.completedProjects.length > 0
      ? founder.completedProjects
      : [
          {
            title: featuredProjects.rathima.name,
            category: featuredProjects.rathima.category,
            summary: featuredProjects.rathima.shortDescription,
            techStack: featuredProjects.rathima.technologyOverview,
            demoUrl: featuredProjects.rathima.demoUrl || featuredProjects.rathima.websiteUrl,
            repoUrl: '',
            screenshotUrl: featuredProjects.rathima.screenshots?.[0] || '',
          },
          {
            title: featuredProjects.rankholder.name,
            category: featuredProjects.rankholder.category,
            summary: featuredProjects.rankholder.shortDescription,
            techStack: featuredProjects.rankholder.technologyOverview,
            demoUrl: featuredProjects.rankholder.demoUrl || featuredProjects.rankholder.websiteUrl,
            repoUrl: '',
            screenshotUrl: featuredProjects.rankholder.screenshots?.[0] || '',
          },
        ];

  const achievementsList = founder.achievements ?? [];

  const founderFirstName = (founder.fullName || 'Tharunesh').split(' ')[0].toLowerCase();
  const founderShowcaseMatches = publishedShowcase.filter((item) => {
    const name = (item.displayName || '').toLowerCase();
    return name.includes(founderFirstName) || name.includes('idea bridge');
  });
  const livePublishedShowcase =
    founderShowcaseMatches.length > 0 ? founderShowcaseMatches : publishedShowcase.slice(0, 3);

  const founderCommunityPosts = publishedPosts
    .filter((post) => {
      const author = (post.authorName || '').toLowerCase();
      return author.includes(founderFirstName) || author.includes('idea bridge');
    })
    .slice(0, 3);

  const safeLinkedin = sanitizeHttpUrl(founder.linkedinUrl);
  const safeGithub = sanitizeHttpUrl(founder.githubUrl);
  const safeYoutube = sanitizeHttpUrl(founder.youtubeUrl);
  const safeWebsite = sanitizeHttpUrl(founder.websiteUrl);
  const displayEmail = founder.showContactPublicly
    ? founder.publicEmail || site.officialContactEmail || site.adminNotificationEmail || 'db7059858@gmail.com'
    : site.officialContactEmail || site.adminNotificationEmail || 'db7059858@gmail.com';

  return (
    <div className="bg-[#F7F9FC] min-h-screen py-10 lg:py-14">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        {/* Top Breadcrumb */}
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F766E] hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            {t.founder.backHome}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/admin')}
            className="text-xs font-medium text-[#334155]/70 hover:text-[#0F766E] underline"
          >
            {t.founder.editAdmin}
          </button>
        </div>

        {/* Identity Card */}
        <section className="bg-white border border-[#CBD5E1]/35 rounded-2xl p-6 sm:p-10 grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-10 items-center">
          <div className="md:col-span-5 lg:col-span-4">
            <div className="rounded-xl overflow-hidden border border-[#CBD5E1]/30 aspect-[3/4] bg-[#EEF3F8] max-w-xs mx-auto">
              <img
                src={
                  founder.photoUrl ||
                  '/assets/aistudio/WhatsApp_Image_2026-12-14_at_6.49.42_PM_c38f62ac.jpeg'
                }
                alt={`${founder.fullName} — Founder of ${founder.brand}`}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-top"
              />
            </div>
          </div>

          <div className="md:col-span-7 lg:col-span-8 space-y-5">
            <div className="space-y-1.5">
              <p className="text-xs font-semibold uppercase tracking-widest text-[#0F766E]">
                {t.founder.badge} · {founder.brand}
              </p>
              <h1 className="font-display text-3xl sm:text-4xl lg:text-[2.75rem] font-semibold text-[#0F172A] leading-tight [text-wrap:balance]">
                {founder.fullName}
              </h1>
              <p className="text-sm sm:text-base font-medium text-[#0F766E]">
                {founder.designation}
                {founder.publicLocation ? ` · ${founder.publicLocation}` : ''}
              </p>
            </div>

            <p className="text-sm sm:text-base text-[#334155]/85 leading-relaxed">
              {founder.bio}
            </p>

            {founder.brandStatement && (
              <blockquote className="bg-[#F7F9FC] border border-[#CBD5E1]/30 rounded-xl p-4 font-display text-base sm:text-lg text-[#0F172A] leading-relaxed">
                &ldquo;{founder.brandStatement}&rdquo;
              </blockquote>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              {safeLinkedin ? (
                <a
                  href={safeLinkedin}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#0A66C2] text-white text-xs font-semibold hover:bg-[#08539e] whitespace-nowrap shrink-0"
                >
                  <Linkedin className="w-3.5 h-3.5" aria-hidden="true" />
                  LinkedIn
                  <ExternalLink className="w-3 h-3" aria-hidden="true" />
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => onNavigate('/admin')}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-[#CBD5E1]/45 bg-[#F7F9FC]/70 text-xs font-semibold text-[#0F172A] hover:bg-[#E2E8F0]/60 whitespace-nowrap shrink-0"
                >
                  <Linkedin className="w-3.5 h-3.5 text-[#0A66C2]" aria-hidden="true" />
                  {t.founder.addLinkedin}
                </button>
              )}

              {safeGithub ? (
                <a
                  href={safeGithub}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#0B1320] text-white text-xs font-semibold hover:bg-[#115E59] whitespace-nowrap shrink-0"
                >
                  <FolderGit2 className="w-3.5 h-3.5" aria-hidden="true" />
                  GitHub
                  <ExternalLink className="w-3 h-3" aria-hidden="true" />
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => onNavigate('/admin')}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-[#CBD5E1]/45 bg-[#F7F9FC]/70 text-xs font-semibold text-[#0F172A] hover:bg-[#E2E8F0]/60 whitespace-nowrap shrink-0"
                >
                  <FolderGit2 className="w-3.5 h-3.5 text-[#0F766E]" aria-hidden="true" />
                  {t.founder.addGithub}
                </button>
              )}

              {safeYoutube && (
                <a
                  href={safeYoutube}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-[#CBD5E1]/40 text-xs font-semibold text-[#0F172A] hover:bg-[#EEF3F8] whitespace-nowrap shrink-0"
                >
                  YouTube
                  <ExternalLink className="w-3 h-3" aria-hidden="true" />
                </a>
              )}

              {safeWebsite && (
                <a
                  href={safeWebsite}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-[#CBD5E1]/40 text-xs font-semibold text-[#0F172A] hover:bg-[#EEF3F8] whitespace-nowrap shrink-0"
                >
                  <Globe className="w-3.5 h-3.5" aria-hidden="true" />
                  {t.founder.personalSite}
                </a>
              )}

              <button
                type="button"
                onClick={() => onNavigate('/project-requirement')}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#115E59] whitespace-nowrap shrink-0"
              >
                {t.founder.workWithMe}
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </section>

        {/* About & Vision */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white border border-[#CBD5E1]/30 rounded-2xl p-6 sm:p-8 space-y-4">
            <h2 className="font-display text-2xl font-semibold text-[#0F172A]">
              {t.founder.aboutTitle}
            </h2>
            <p className="text-sm sm:text-base text-[#334155]/85 leading-relaxed whitespace-pre-line">
              {founder.aboutMe || founder.developmentJourney}
            </p>
            {founder.developmentJourney && founder.aboutMe && (
              <p className="text-sm text-[#334155]/80 leading-relaxed pt-2 border-t border-[#DCE3EE]">
                {founder.developmentJourney}
              </p>
            )}
          </div>

          <div className="lg:col-span-5 bg-[#0B1320] text-white rounded-2xl p-6 sm:p-8 flex flex-col justify-between space-y-5">
            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-widest text-[#2DD4BF]">
                {t.founder.visionEyebrow}
              </p>
              <h2 className="font-display text-2xl font-semibold">
                {t.founder.visionTitle}
              </h2>
              <p className="text-sm text-[#2DD4BF]/90 leading-relaxed">
                {founder.vision}
              </p>
            </div>

            <div className="pt-4 border-t border-[#DCE3EE]/20 space-y-2.5 text-sm">
              {displayEmail && (
                <a
                  href={`mailto:${displayEmail}`}
                  className="flex items-center gap-2 text-white hover:underline"
                >
                  <Mail className="w-4 h-4 text-[#2DD4BF] shrink-0" aria-hidden="true" />
                  <span>{displayEmail}</span>
                </a>
              )}
              {founder.showContactPublicly && founder.publicPhone && (
                <p className="flex items-center gap-2 text-[#2DD4BF] tabular-nums">
                  <Phone className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{founder.publicPhone}</span>
                </p>
              )}
              {founder.publicLocation && (
                <p className="flex items-center gap-2 text-[#2DD4BF]/90">
                  <MapPin className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{founder.publicLocation}</span>
                </p>
              )}
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => onNavigate('/contact')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2DD4BF] hover:text-white underline"
                >
                  {t.founder.sendMsgBtn}
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Skills */}
        <section className="bg-white border border-[#CBD5E1]/30 rounded-2xl p-6 sm:p-8 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-[#0F766E]">
                {t.founder.skillsEyebrow}
              </p>
              <h2 className="font-display text-2xl font-semibold text-[#0F172A] mt-1">
                {t.founder.skillsTitle}
              </h2>
            </div>
            <p className="text-xs text-[#334155]/65">
              {t.founder.skillsSub}
            </p>
          </div>

          {skillsList.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {skillsList.map((skill, idx) => (
                <div
                  key={`${skill}-${idx}`}
                  className="flex items-center gap-3 bg-[#F7F9FC]/70 border border-[#CBD5E1]/25 rounded-xl px-4 py-3"
                >
                  <Code2 className="w-4 h-4 text-[#0F766E] shrink-0" aria-hidden="true" />
                  <span className="text-sm font-medium text-[#0F172A]">{skill}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-[#334155]/70">
              {t.founder.skillsEmpty}
            </p>
          )}
        </section>

        {/* Experience */}
        <section className="bg-white border border-[#CBD5E1]/30 rounded-2xl p-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-2.5">
            <Briefcase className="w-5 h-5 text-[#0F766E]" aria-hidden="true" />
            <h2 className="font-display text-2xl font-semibold text-[#0F172A]">
              {t.founder.expTitle}
            </h2>
          </div>

          {experienceList.length > 0 ? (
            <div className="divide-y divide-[#DCE3EE]">
              {experienceList.map((item, idx) => (
                <div
                  key={`${item.role}-${idx}`}
                  className="py-5 first:pt-1 last:pb-1 grid grid-cols-1 md:grid-cols-12 gap-3"
                >
                  <div className="md:col-span-4 space-y-0.5">
                    <p className="font-display text-lg font-semibold text-[#0F172A]">
                      {item.role}
                    </p>
                    <p className="text-xs font-semibold text-[#0F766E]">
                      {item.organization}
                      {item.period ? ` · ${item.period}` : ''}
                    </p>
                  </div>
                  <div className="md:col-span-8">
                    <p className="text-sm text-[#334155]/85 leading-relaxed">
                      {item.summary}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-[#334155]/70">
              {t.founder.expEmpty}
            </p>
          )}
        </section>

        {/* Flagship Projects */}
        <section className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-[#0F766E]">
                {t.founder.projectsEyebrow}
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#0F172A] mt-1">
                {t.founder.projectsTitle}
              </h2>
              <p className="text-sm text-[#334155]/75 mt-1">
                {t.founder.projectsSub}
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => onNavigate('/projects/rathima')}
                className="text-xs font-semibold text-[#0F766E] hover:underline"
              >
                {t.founder.exploreRathima}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/projects/rankholder')}
                className="text-xs font-semibold text-[#0F766E] hover:underline"
              >
                {t.founder.exploreRankholder}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {completedProjects.map((proj, idx) => {
              const safeDemo = sanitizeHttpUrl(proj.demoUrl);
              const safeRepo = sanitizeHttpUrl(proj.repoUrl);
              const isRathima = proj.title.toUpperCase().includes('RATHIMA');
              const isRankholder = proj.title.toUpperCase().includes('RANKHOLDER');
              const internalRoute = isRathima
                ? '/projects/rathima'
                : isRankholder
                  ? '/projects/rankholder'
                  : '';

              return (
                <article
                  key={`${proj.title}-${idx}`}
                  className="bg-white border border-[#CBD5E1]/35 rounded-2xl overflow-hidden flex flex-col justify-between"
                >
                  <div className="p-6 space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#0F766E]">
                          {proj.category || 'Web Project'}
                        </p>
                        <h3 className="font-display text-2xl font-semibold text-[#0F172A] mt-0.5">
                          {proj.title}
                        </h3>
                      </div>
                      <Sparkles className="w-5 h-5 text-[#0F766E] shrink-0" aria-hidden="true" />
                    </div>

                    {proj.screenshotUrl && (
                      <div className="rounded-xl overflow-hidden border border-[#CBD5E1]/30 aspect-video bg-[#0B1320]">
                        <img
                          src={proj.screenshotUrl}
                          alt={`${proj.title} preview`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover object-top"
                        />
                      </div>
                    )}

                    <p className="text-sm text-[#334155]/85 leading-relaxed">
                      {proj.summary}
                    </p>

                    {proj.techStack && (
                      <p className="font-mono text-xs text-[#0F766E] bg-[#F7F9FC] px-3 py-2 rounded-lg border border-[#CBD5E1]/25">
                        {proj.techStack}
                      </p>
                    )}
                  </div>

                  <div className="px-6 py-4 bg-[#F7F9FC]/60 border-t border-[#DCE3EE] flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-4">
                      {safeDemo && (
                        <a
                          href={safeDemo}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F766E] hover:underline"
                        >
                          {t.founder.liveDemo}
                          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                        </a>
                      )}
                      {safeRepo && (
                        <a
                          href={safeRepo}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F766E] hover:underline"
                        >
                          {t.founder.githubCode}
                          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                        </a>
                      )}
                    </div>

                    {internalRoute && (
                      <button
                        type="button"
                        onClick={() => onNavigate(internalRoute)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#115E59]"
                      >
                        {t.founder.viewProject}
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Published Projects */}
        <section className="bg-white border border-[#CBD5E1]/30 rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-[#0F766E]">
                {t.founder.publishedEyebrow}
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#0F172A] mt-1">
                {t.founder.publishedTitle}
              </h2>
              <p className="text-sm text-[#334155]/75 mt-1">
                {t.founder.publishedSub}
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => onNavigate('/showcase')}
                className="px-4 py-2 rounded-lg bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#115E59] whitespace-nowrap shrink-0"
              >
                {t.founder.openShowcase}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/community')}
                className="px-4 py-2 rounded-lg border border-[#0F766E]/35 text-xs font-semibold text-[#0F766E] hover:bg-[#EEF3F8] whitespace-nowrap shrink-0"
              >
                {t.founder.openCommunity}
              </button>
            </div>
          </div>

          {loadingLive ? (
            <p className="text-sm text-[#334155]/65">{t.founder.loadingLive}</p>
          ) : livePublishedShowcase.length === 0 && portfolio.length === 0 && founderCommunityPosts.length === 0 ? (
            <div className="bg-[#F7F9FC]/70 border border-[#CBD5E1]/30 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <p className="text-sm text-[#334155]/80">
                {t.founder.emptyPublished}
              </p>
              <button
                type="button"
                onClick={() => onNavigate('/showcase')}
                className="px-4 py-2 rounded-lg bg-[#0F766E] text-white text-xs font-semibold whitespace-nowrap shrink-0"
              >
                {t.founder.publishNow}
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              {livePublishedShowcase.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  {livePublishedShowcase.map((item) => (
                    <article
                      key={`sc-${item.id}`}
                      className="bg-[#F7F9FC]/60 border border-[#CBD5E1]/25 rounded-xl p-4 flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-2.5">
                        {item.screenshots?.[0] && (
                          <div className="rounded-lg overflow-hidden aspect-video bg-[#0B1320] border border-[#CBD5E1]/20">
                            <img
                              src={item.screenshots[0]}
                              alt={`${item.title} preview`}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          </div>
                        )}
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#0F766E]">
                          {t.founder.openShowcase} · {item.category}
                        </p>
                        <h3 className="font-display text-lg font-semibold text-[#0F172A]">
                          {item.title}
                        </h3>
                        <p className="text-xs text-[#334155]/80 line-clamp-2 leading-relaxed">
                          {item.summary}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onNavigate('/showcase')}
                        className="text-xs font-semibold text-[#0F766E] hover:underline text-left"
                      >
                        {t.founder.viewInShowcase}
                      </button>
                    </article>
                  ))}
                </div>
              )}

              {portfolio.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {portfolio.slice(0, 4).map((item) => (
                    <article
                      key={`pf-${item.id}`}
                      className="border border-[#CBD5E1]/25 rounded-xl p-4 flex items-center justify-between gap-4"
                    >
                      <div className="min-w-0 space-y-1">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#0F766E]">
                          {item.category} · {item.deliveryYear}
                        </p>
                        <h3 className="font-display text-lg font-semibold text-[#0F172A] truncate">
                          {item.title}
                        </h3>
                        <p className="text-xs text-[#334155]/75 line-clamp-2">{item.summary}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onNavigate('/portfolio')}
                        className="px-3 py-2 rounded-lg border border-[#0F766E]/30 text-xs font-semibold text-[#0F766E] shrink-0 hover:bg-[#EEF3F8]"
                      >
                        {t.founder.viewBtn}
                      </button>
                    </article>
                  ))}
                </div>
              )}

              {founderCommunityPosts.length > 0 && (
                <div className="space-y-3 pt-2 border-t border-[#DCE3EE]">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#0F766E]">
                    {t.founder.recentPosts}
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {founderCommunityPosts.map((post) => (
                      <article
                        key={`cp-${post.id}`}
                        className="bg-[#F7F9FC]/55 border border-[#CBD5E1]/25 rounded-xl p-4 space-y-2"
                      >
                        <div className="flex items-center gap-2 text-xs text-[#0F766E] font-semibold">
                          <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{post.category}</span>
                        </div>
                        <p className="text-xs text-[#334155]/85 line-clamp-3 leading-relaxed">
                          {post.content}
                        </p>
                        <button
                          type="button"
                          onClick={() => onNavigate('/community')}
                          className="text-xs font-semibold text-[#0F766E] hover:underline"
                        >
                          {t.founder.readCommunity}
                        </button>
                      </article>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Achievements */}
        <section className="bg-white border border-[#CBD5E1]/30 rounded-2xl p-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-2.5">
            <Award className="w-5 h-5 text-[#0F766E]" aria-hidden="true" />
            <h2 className="font-display text-2xl font-semibold text-[#0F172A]">
              {t.founder.achievementsTitle}
            </h2>
          </div>

          {achievementsList.length > 0 ? (
            <ul className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {achievementsList.map((ach, idx) => (
                <li
                  key={`${ach}-${idx}`}
                  className="bg-[#F7F9FC]/65 border border-[#CBD5E1]/25 rounded-xl p-4 flex items-start gap-3 text-sm text-[#0F172A]"
                >
                  <span className="font-mono text-xs font-semibold text-[#0F766E] mt-0.5 tabular-nums">
                    {idx + 1}.
                  </span>
                  <span className="leading-relaxed">{ach}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-[#334155]/75">
              {t.founder.achievementsEmpty}
            </p>
          )}
        </section>
      </div>
    </div>
  );
};
