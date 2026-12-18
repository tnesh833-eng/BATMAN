import React from 'react';
import { ArrowUpRight, ExternalLink } from 'lucide-react';
import type { PortfolioProject } from '../types/platform';
import { sanitizeHttpUrl } from '../lib/validation';
import { useLanguage } from '../lib/i18n';

interface PortfolioPageProps {
  projects: PortfolioProject[];
  onNavigate: (path: string) => void;
  onBuildWebsite?: () => void;
}

function getSafeImageSrc(val: string | undefined | null): string {
  if (!val) return '';
  if (val.startsWith('/')) return val;
  if (/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i.test(val)) return val;
  return sanitizeHttpUrl(val);
}

export const PortfolioPage: React.FC<PortfolioPageProps> = ({
  projects,
  onNavigate,
  onBuildWebsite,
}) => {
  const { t } = useLanguage();
  const triggerBuildWebsite = () => {
    if (onBuildWebsite) {
      onBuildWebsite();
    } else {
      onNavigate('/request-project');
    }
  };

  return (
    <div className="bg-[#F7F9FC] min-h-screen py-12 lg:py-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6 space-y-4">
            <p className="text-xs font-semibold tracking-widest uppercase text-[#0F766E]">
              {t.portfolio.eyebrow}
            </p>
            <h1 className="font-display text-3xl sm:text-5xl font-semibold text-[#0F172A]">
              {t.portfolio.title}
            </h1>
            <p className="text-base text-[#334155]/80 leading-relaxed">
              {t.portfolio.subtitle}
            </p>
            <button
              type="button"
              onClick={triggerBuildWebsite}
              className="px-6 py-3 rounded-lg bg-[#0F766E] text-white text-sm font-semibold hover:bg-[#115E59]"
            >
              {t.portfolio.buildBtn}
            </button>
          </div>
          <div className="lg:col-span-6">
            <div className="rounded-2xl overflow-hidden border border-[#CBD5E1]/30 aspect-[16/9]">
              <img
                src="/src/assets/images/portfolio_showcase_cover_1797251771408.jpg"
                alt="Responsive desktop and tablet website presentation on travertine stone"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>

        {projects.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {projects.map((proj) => {
              const live = sanitizeHttpUrl(proj.liveUrl);
              const demo = sanitizeHttpUrl(proj.demoUrl);
              const img = getSafeImageSrc(proj.imageUrl);
              return (
                <article
                  key={proj.id}
                  className="bg-white border border-[#CBD5E1]/30 rounded-xl overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    {img ? (
                      <div className="aspect-[16/10] bg-[#0B1320]">
                        <img
                          src={img}
                          alt={`${proj.title} preview`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    ) : (
                      <div className="aspect-[16/10] bg-[#EEF3F8]/50 flex items-center justify-center p-6">
                        <span className="font-display text-xl text-[#0F172A] text-center">
                          {proj.title}
                        </span>
                      </div>
                    )}
                    <div className="p-6 space-y-2">
                      <div className="flex items-center gap-2 text-xs text-[#334155]/65 tabular-nums">
                        <span>{proj.category}</span>
                        {proj.deliveryYear && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{proj.deliveryYear}</span>
                          </>
                        )}
                      </div>
                      <h2 className="font-display text-xl font-semibold text-[#0F172A]">
                        {proj.title}
                      </h2>
                      {proj.clientName && (
                        <p className="text-xs font-medium text-[#334155]/70">
                          {t.portfolio.clientLabel} {proj.clientName}
                        </p>
                      )}
                      <p className="text-sm text-[#334155]/80 leading-relaxed">{proj.summary}</p>
                      {proj.techStack && (
                        <p className="text-xs font-mono text-[#0F766E] pt-1">{proj.techStack}</p>
                      )}
                    </div>
                  </div>
                  {(live || demo) && (
                    <div className="px-6 py-4 border-t border-[#DCE3EE] flex flex-wrap items-center gap-4">
                      {live && (
                        <a
                          href={live}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F766E] hover:underline"
                        >
                          {t.portfolio.projectUrl}
                          <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </a>
                      )}
                      {demo && (
                        <a
                          href={demo}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F172A] hover:underline"
                        >
                          {t.portfolio.liveDemo}
                          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        ) : (
          <div className="bg-white border border-[#CBD5E1]/30 rounded-xl p-10 text-center max-w-2xl mx-auto space-y-4">
            <h2 className="font-display text-2xl font-semibold text-[#0F172A]">
              {t.portfolio.emptyTitle}
            </h2>
            <p className="text-sm text-[#334155]/75 leading-relaxed">
              {t.portfolio.emptyDesc}
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={triggerBuildWebsite}
                className="px-5 py-2.5 rounded-lg bg-[#0F766E] text-white text-sm font-semibold"
              >
                {t.portfolio.startFirstBtn}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/admin')}
                className="px-5 py-2.5 rounded-lg border border-[#0F766E]/35 text-sm font-semibold text-[#0F766E]"
              >
                {t.portfolio.manageBtn}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
