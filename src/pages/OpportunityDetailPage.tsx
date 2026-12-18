import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  ExternalLink,
  FileText,
  MapPin,
  ShieldCheck,
} from 'lucide-react';
import type { Opportunity, OpportunityCategory, VideoTutorial } from '../types/platform';
import { getYouTubeEmbedUrl, sanitizeHttpUrl } from '../lib/validation';
import { OpportunityCard } from '../components/OpportunityCard';
import { useLanguage } from '../lib/i18n';

interface OpportunityDetailPageProps {
  slug: string;
  categories: OpportunityCategory[];
  onNavigate: (path: string) => void;
}

export const OpportunityDetailPage: React.FC<OpportunityDetailPageProps> = ({
  slug,
  categories,
  onNavigate,
}) => {
  const { t } = useLanguage();
  const [opportunity, setOpportunity] = useState<Opportunity | null>(null);
  const [videos, setVideos] = useState<VideoTutorial[]>([]);
  const [related, setRelated] = useState<Opportunity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const loadDetail = async () => {
      setLoading(true);
      setError('');
      try {
        const res = await fetch(`/api/opportunities/${encodeURIComponent(slug)}`);
        if (!res.ok) {
          throw new Error(res.status === 404 ? 'Opportunity not found.' : 'Failed to load details.');
        }
        const data = await res.json();
        if (!active) return;
        setOpportunity(data.opportunity);
        setVideos(data.videos || []);
        setRelated(data.related || []);
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load opportunity.');
      } finally {
        if (active) setLoading(false);
      }
    };
    loadDetail();
    return () => {
      active = false;
    };
  }, [slug]);

  const categoryNameMap = new Map(categories.map((c) => [c.slug, c.name]));

  if (loading) {
    return (
      <div className="bg-[#F7F9FC] min-h-screen py-16">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="h-10 w-48 bg-white/70 rounded animate-pulse" />
          <div className="h-64 bg-white/70 rounded-xl animate-pulse" />
        </div>
      </div>
    );
  }

  if (error || !opportunity) {
    return (
      <div className="bg-[#F7F9FC] min-h-screen py-20">
        <div className="max-w-xl mx-auto px-4 text-center space-y-4">
          <h1 className="font-display text-3xl font-semibold text-[#0F172A]">
            {error || t.opportunityDetail.notFoundTitle}
          </h1>
          <p className="text-sm text-[#334155]/75">
            {t.opportunityDetail.notFoundDesc}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('/latest-programs')}
            className="px-5 py-2.5 rounded-lg bg-[#0F766E] text-white text-sm font-semibold"
          >
            {t.opportunityDetail.backBtn}
          </button>
        </div>
      </div>
    );
  }

  const applyUrl = sanitizeHttpUrl(opportunity.officialApplicationUrl);
  const sourceUrl = sanitizeHttpUrl(opportunity.officialSourceUrl);
  const safeLogo = sanitizeHttpUrl(opportunity.organizationLogo);

  return (
    <div className="bg-[#F7F9FC] min-h-screen py-10 lg:py-16">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={() => onNavigate('/latest-programs')}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#0F766E] hover:underline mb-8"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          {t.opportunityDetail.backBtn}
        </button>

        {/* Main Header Card */}
        <article className="bg-white border border-[#CBD5E1]/30 rounded-2xl p-6 sm:p-10 space-y-8">
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-6 pb-8 border-b border-[#DCE3EE]">
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                {safeLogo ? (
                  <img
                    src={safeLogo}
                    alt={`${opportunity.organizationName} logo`}
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 rounded-xl object-contain border border-[#DCE3EE] p-1"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-xl bg-[#EEF3F8]/60 flex items-center justify-center font-semibold text-[#0F766E]">
                    {opportunity.organizationName.slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div>
                  <p className="text-sm font-semibold text-[#0F172A]">
                    {opportunity.organizationName}
                  </p>
                  <p className="text-xs text-[#334155]/65">
                    {categoryNameMap.get(opportunity.categorySlug) || opportunity.categorySlug} ·{' '}
                    {opportunity.status}
                  </p>
                </div>
              </div>

              <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#0F172A] leading-tight">
                {opportunity.title}
              </h1>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#334155]/75">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
                  {opportunity.location} ({opportunity.applicationMode})
                </span>
                {opportunity.openingDate && (
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <Calendar className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
                    {t.opportunityDetail.opened} {opportunity.openingDate}
                  </span>
                )}
                {opportunity.deadline && (
                  <span className="inline-flex items-center gap-1.5 tabular-nums font-medium text-[#0F172A]">
                    <Calendar className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
                    {t.opportunityDetail.deadline} {opportunity.deadline}
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-3 shrink-0">
              {applyUrl && (
                <a
                  href={applyUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg bg-[#0F766E] text-white text-sm font-semibold hover:bg-[#115E59] transition-colors whitespace-nowrap"
                >
                  {t.opportunityDetail.applyNow}
                  <ExternalLink className="w-4 h-4" aria-hidden="true" />
                </a>
              )}
              {sourceUrl && (
                <a
                  href={sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg border border-[#CBD5E1]/40 text-xs font-medium text-[#334155] hover:bg-[#EEF3F8]"
                >
                  {t.opportunityDetail.officialSource}
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              )}
            </div>
          </div>

          {/* Source Verification Notice */}
          <div className="bg-[#F7F9FC] border border-[#CBD5E1]/30 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#334155]/80">
            <span className="inline-flex items-center gap-2 font-medium text-[#0F172A]">
              <ShieldCheck className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
              {t.opportunityDetail.lastVerified} <span className="font-mono tabular-nums">{opportunity.lastVerifiedDate}</span>
            </span>
            <span>
              {t.opportunityDetail.disclaimerPrefix} {opportunity.organizationName}.
            </span>
          </div>

          {/* Attached Step-by-Step Video Application Guides */}
          {videos.length > 0 && (
            <section className="space-y-4">
              <h2 className="font-display text-2xl font-semibold text-[#0F172A]">
                {t.opportunityDetail.videoGuideTitle}
              </h2>
              <div className="space-y-6">
                {videos.map((vid) => {
                  const embed = getYouTubeEmbedUrl(vid.youtubeUrl);
                  return (
                    <div
                      key={vid.id}
                      className="bg-[#F7F9FC]/70 border border-[#CBD5E1]/30 rounded-xl overflow-hidden"
                    >
                      {embed && (
                        <div className="aspect-video bg-[#0B1320]">
                          <iframe
                            src={embed}
                            title={vid.title}
                            className="w-full h-full border-0"
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                            allowFullScreen
                          />
                        </div>
                      )}
                      <div className="p-5 space-y-2">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#334155]/65 tabular-nums">
                          <span>{vid.category}</span>
                          {vid.duration && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{vid.duration}</span>
                            </>
                          )}
                          {vid.publishedDate && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>Published {vid.publishedDate}</span>
                            </>
                          )}
                        </div>
                        <h3 className="font-display text-xl font-medium text-[#0F172A]">
                          {vid.title}
                        </h3>
                        <p className="text-sm text-[#334155]/80 leading-relaxed whitespace-pre-line">
                          {vid.description}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Structured Sections */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-2">
            <div className="space-y-3 md:col-span-2">
              <h2 className="font-display text-xl font-semibold text-[#0F172A]">
                {t.opportunityDetail.overviewTitle}
              </h2>
              <p className="text-sm sm:text-base text-[#334155]/85 leading-relaxed whitespace-pre-line">
                {opportunity.overview || opportunity.shortDescription}
              </p>
            </div>

            <div className="space-y-2">
              <h3 className="font-display text-lg font-semibold text-[#0F172A]">
                {t.opportunityDetail.eligibilityTitle}
              </h3>
              <p className="text-sm text-[#334155]/85 leading-relaxed whitespace-pre-line">
                {opportunity.eligibility}
              </p>
            </div>

            {opportunity.qualification && (
              <div className="space-y-2">
                <h3 className="font-display text-lg font-semibold text-[#0F172A]">
                  {t.opportunityDetail.qualificationTitle}
                </h3>
                <p className="text-sm text-[#334155]/85 leading-relaxed whitespace-pre-line">
                  {opportunity.qualification}
                </p>
              </div>
            )}

            {opportunity.requiredSkills && (
              <div className="space-y-2">
                <h3 className="font-display text-lg font-semibold text-[#0F172A]">
                  {t.opportunityDetail.skillsTitle}
                </h3>
                <p className="text-sm text-[#334155]/85 leading-relaxed whitespace-pre-line">
                  {opportunity.requiredSkills}
                </p>
              </div>
            )}

            {opportunity.documentsRequired && (
              <div className="space-y-2">
                <h3 className="font-display text-lg font-semibold text-[#0F172A] inline-flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
                  {t.opportunityDetail.docsTitle}
                </h3>
                <p className="text-sm text-[#334155]/85 leading-relaxed whitespace-pre-line">
                  {opportunity.documentsRequired}
                </p>
              </div>
            )}

            {opportunity.applicationProcess && (
              <div className="space-y-2 md:col-span-2">
                <h3 className="font-display text-lg font-semibold text-[#0F172A]">
                  {t.opportunityDetail.processTitle}
                </h3>
                <p className="text-sm text-[#334155]/85 leading-relaxed whitespace-pre-line">
                  {opportunity.applicationProcess}
                </p>
              </div>
            )}
          </div>

          {/* Bottom Action Bar */}
          <div className="pt-6 border-t border-[#DCE3EE] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-xs text-[#334155]/65 tabular-nums">
              {t.opportunityDetail.lastUpdated} {new Date(opportunity.updatedAt).toLocaleDateString()}
            </p>
            {applyUrl && (
              <a
                href={applyUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-[#0F766E] text-white text-sm font-semibold hover:bg-[#115E59]"
              >
                {t.opportunityDetail.applyPortalBtn}
                <ExternalLink className="w-4 h-4" aria-hidden="true" />
              </a>
            )}
          </div>
        </article>

        {/* Related Opportunities */}
        {related.length > 0 && (
          <section className="mt-14">
            <h2 className="font-display text-2xl font-semibold text-[#0F172A] mb-6">
              {t.opportunityDetail.relatedTitle}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {related.map((item) => (
                <OpportunityCard
                  key={item.id}
                  opportunity={item}
                  categoryName={categoryNameMap.get(item.categorySlug)}
                  onNavigate={onNavigate}
                />
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
