import React from 'react';
import { ArrowUpRight, Calendar, MapPin, ShieldCheck } from 'lucide-react';
import type { Opportunity } from '../types/platform';
import { sanitizeHttpUrl } from '../lib/validation';

interface OpportunityCardProps {
  opportunity: Opportunity;
  categoryName?: string;
  onNavigate: (path: string) => void;
}

export const OpportunityCard: React.FC<OpportunityCardProps> = ({
  opportunity,
  categoryName,
  onNavigate,
}) => {
  const safeLogo = sanitizeHttpUrl(opportunity.organizationLogo);
  const statusTone =
    opportunity.status === 'Closed'
      ? 'text-[#7C2D12]'
      : opportunity.status === 'Closing Soon'
        ? 'text-[#92400E]'
        : 'text-[#0F766E]';

  return (
    <article className="group flex flex-col justify-between bg-white border border-[#CBD5E1]/30 rounded-xl p-6 transition-all duration-200 hover:border-[#0F766E]/50 hover:shadow-sm">
      <div>
        <div className="flex items-start justify-between gap-4 mb-4">
          <div className="flex items-center gap-3 min-w-0">
            {safeLogo ? (
              <img
                src={safeLogo}
                alt={`${opportunity.organizationName} logo`}
                referrerPolicy="no-referrer"
                className="w-10 h-10 rounded-lg object-contain border border-[#DCE3EE] bg-[#F7F9FC]/40 p-1 shrink-0"
              />
            ) : (
              <div className="w-10 h-10 rounded-lg bg-[#EEF3F8]/60 border border-[#CBD5E1]/25 flex items-center justify-center text-sm font-semibold text-[#0F766E] shrink-0">
                {opportunity.organizationName.slice(0, 2).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-sm font-medium text-[#334155] truncate">
                {opportunity.organizationName}
              </p>
              <p className="text-xs text-[#334155]/65 truncate">
                {categoryName || opportunity.categorySlug}
              </p>
            </div>
          </div>
          <span className={`text-xs font-semibold whitespace-nowrap shrink-0 ${statusTone}`}>
            {opportunity.status}
          </span>
        </div>

        <h3 className="font-display text-xl font-medium text-[#0F172A] leading-snug mb-2 group-hover:text-[#0F766E]">
          <button
            type="button"
            onClick={() => onNavigate(`/opportunities/${opportunity.slug}`)}
            className="text-left hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] rounded"
          >
            {opportunity.title}
          </button>
        </h3>

        <p className="text-sm text-[#334155]/80 leading-relaxed line-clamp-3 mb-5">
          {opportunity.shortDescription}
        </p>
      </div>

      <div className="pt-4 border-t border-[#DCE3EE] space-y-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#334155]/75">
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-[#0F766E]" aria-hidden="true" />
            {opportunity.location} · {opportunity.applicationMode}
          </span>
          {opportunity.deadline && (
            <span className="inline-flex items-center gap-1.5 tabular-nums">
              <Calendar className="w-3.5 h-3.5 text-[#0F766E]" aria-hidden="true" />
              Deadline: {opportunity.deadline}
            </span>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 pt-1">
          <span className="inline-flex items-center gap-1.5 text-xs text-[#334155]/65 tabular-nums">
            <ShieldCheck className="w-3.5 h-3.5 text-[#0F766E]" aria-hidden="true" />
            Verified {opportunity.lastVerifiedDate}
          </span>

          <button
            type="button"
            onClick={() => onNavigate(`/opportunities/${opportunity.slug}`)}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F766E] hover:text-[#0F172A] whitespace-nowrap shrink-0 py-1.5 px-2 -mr-2 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
          >
            View Details
            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </article>
  );
};
