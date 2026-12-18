import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Search, ShieldCheck } from 'lucide-react';
import type { Opportunity, OpportunityCategory } from '../types/platform';
import { OpportunityCard } from '../components/OpportunityCard';

interface OpportunitiesPageProps {
  categories: OpportunityCategory[];
  initialCategory?: string;
  pageTitle?: string;
  pageDescription?: string;
  onNavigate: (path: string) => void;
}

export const OpportunitiesPage: React.FC<OpportunitiesPageProps> = ({
  categories,
  initialCategory = 'all',
  pageTitle = 'Verified Opportunities',
  pageDescription = 'Browse verified internships, free courses, hackathons, scholarships, and technology programs with official source links.',
  onNavigate,
}) => {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [statusFilter, setStatusFilter] = useState('all');
  const [deadlineFilter, setDeadlineFilter] = useState('all');
  const [featuredOnly, setFeaturedOnly] = useState(false);
  const [page, setPage] = useState(1);

  const [items, setItems] = useState<Opportunity[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setSelectedCategory(initialCategory);
    setPage(1);
  }, [initialCategory]);

  useEffect(() => {
    let active = true;
    const fetchOpps = async () => {
      setLoading(true);
      setError('');
      try {
        const params = new URLSearchParams();
        if (search.trim()) params.set('search', search.trim());
        if (selectedCategory !== 'all') params.set('category', selectedCategory);
        if (statusFilter !== 'all') params.set('status', statusFilter);
        if (deadlineFilter !== 'all') params.set('deadline', deadlineFilter);
        if (featuredOnly) params.set('featured', 'true');
        params.set('page', String(page));
        params.set('limit', '9');

        const res = await fetch(`/api/opportunities?${params.toString()}`);
        if (!res.ok) throw new Error('Unable to load opportunities');
        const data = await res.json();
        if (!active) return;
        setItems(data.items || []);
        setTotal(data.total || 0);
        setTotalPages(data.totalPages || 1);
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load opportunities');
      } finally {
        if (active) setLoading(false);
      }
    };
    fetchOpps();
    return () => {
      active = false;
    };
  }, [search, selectedCategory, statusFilter, deadlineFilter, featuredOnly, page]);

  const categoryNameMap = new Map(categories.map((c) => [c.slug, c.name]));

  return (
    <div className="bg-[#F7F9FC] min-h-screen py-12 lg:py-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="max-w-3xl space-y-4 mb-10">
          <div className="inline-flex items-center gap-2 text-xs font-medium text-[#0F766E]">
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            <span>Independent Discovery · Source-Verified Listings Only</span>
          </div>
          <h1 className="font-display text-3xl sm:text-5xl font-semibold text-[#0F172A]">
            {pageTitle}
          </h1>
          <p className="text-base text-[#334155]/80 leading-relaxed">{pageDescription}</p>
        </div>

        {/* Search & Filters */}
        <div className="bg-white border border-[#CBD5E1]/30 rounded-xl p-5 mb-8 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-5 relative">
              <Search
                className="w-4 h-4 text-[#334155]/50 absolute left-3.5 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search title, organization, or location..."
                aria-label="Search opportunities"
                className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-[#CBD5E1]/40 bg-[#F7F9FC]/40 text-sm text-[#334155] focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
              />
            </div>

            <div className="md:col-span-3">
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter by status"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#CBD5E1]/40 bg-white text-sm text-[#334155] focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
              >
                <option value="all">All Statuses</option>
                <option value="Open">Open</option>
                <option value="Closing Soon">Closing Soon</option>
                <option value="Closed">Closed</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <select
                value={deadlineFilter}
                onChange={(e) => {
                  setDeadlineFilter(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter by deadline"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#CBD5E1]/40 bg-white text-sm text-[#334155] focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
              >
                <option value="all">Any Deadline</option>
                <option value="soon">Closing Within 14 Days</option>
                <option value="open">Currently Open</option>
              </select>
            </div>

            <div className="md:col-span-2 flex items-center">
              <button
                type="button"
                onClick={() => {
                  setFeaturedOnly(!featuredOnly);
                  setPage(1);
                }}
                className={`w-full py-2.5 px-3 rounded-lg border text-sm font-medium transition-colors ${
                  featuredOnly
                    ? 'bg-[#0F766E] text-white border-[#0F766E]'
                    : 'bg-white text-[#334155] border-[#CBD5E1]/40 hover:bg-[#E2E8F0]/40'
                }`}
              >
                Featured Only
              </button>
            </div>
          </div>

          {/* 12 Categories Filter Bar */}
          <div className="flex flex-wrap gap-2 pt-2 border-t border-[#DCE3EE]">
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('all');
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                selectedCategory === 'all'
                  ? 'bg-[#0F766E] text-white'
                  : 'bg-[#F7F9FC] text-[#334155] hover:bg-[#E2E8F0]'
              }`}
            >
              All Categories
            </button>
            {categories.map((cat) => (
              <button
                key={cat.slug}
                type="button"
                onClick={() => {
                  setSelectedCategory(cat.slug);
                  setPage(1);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  selectedCategory === cat.slug
                    ? 'bg-[#0F766E] text-white'
                    : 'bg-[#F7F9FC] text-[#334155] hover:bg-[#E2E8F0]'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>

        {/* Results Count */}
        <div className="flex items-center justify-between text-xs text-[#334155]/70 mb-6 tabular-nums">
          <span>
            Showing {items.length} of {total} verified opportunities
          </span>
          <span>Page {page} of {totalPages}</span>
        </div>

        {error && (
          <div className="bg-white border border-red-300 text-red-900 rounded-xl p-5 mb-6 text-sm">
            {error}
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-64 rounded-xl bg-white/70 border border-[#CBD5E1]/20 animate-pulse"
              />
            ))}
          </div>
        ) : items.length > 0 ? (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {items.map((opp) => (
                <OpportunityCard
                  key={opp.id}
                  opportunity={opp}
                  categoryName={categoryNameMap.get(opp.categorySlug)}
                  onNavigate={onNavigate}
                />
              ))}
            </div>

            {totalPages > 1 && (
              <div className="mt-10 flex items-center justify-center gap-3">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 px-4 py-2 rounded-lg border border-[#CBD5E1]/40 bg-white text-sm font-medium text-[#334155] disabled:opacity-40 hover:bg-[#E2E8F0]/50"
                >
                  <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                  Previous
                </button>
                <span className="text-sm font-mono tabular-nums text-[#334155]/80">
                  {page} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex items-center gap-1 px-4 py-2 rounded-lg border border-[#CBD5E1]/40 bg-white text-sm font-medium text-[#334155] disabled:opacity-40 hover:bg-[#E2E8F0]/50"
                >
                  Next
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="bg-white border border-[#CBD5E1]/30 rounded-xl p-10 text-center max-w-2xl mx-auto space-y-4">
            <h2 className="font-display text-2xl font-semibold text-[#0F172A]">
              No Published Opportunities Match Your Filter
            </h2>
            <p className="text-sm text-[#334155]/75 leading-relaxed">
              IDEA BRIDGE strictly publishes opportunities verified against official organization URLs—never invented openings or placeholder announcements. Once verified opportunities are published in the Admin Dashboard, they appear here immediately.
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              {(search || selectedCategory !== 'all' || statusFilter !== 'all' || deadlineFilter !== 'all' || featuredOnly) && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setSelectedCategory('all');
                    setStatusFilter('all');
                    setDeadlineFilter('all');
                    setFeaturedOnly(false);
                    setPage(1);
                  }}
                  className="px-4 py-2 rounded-lg border border-[#0F766E]/35 text-sm font-semibold text-[#0F766E] hover:bg-[#E2E8F0]/50"
                >
                  Reset Filters
                </button>
              )}
              <button
                type="button"
                onClick={() => onNavigate('/admin')}
                className="px-5 py-2 rounded-lg bg-[#0F766E] text-white text-sm font-semibold hover:bg-[#115E59]"
              >
                Open Admin Dashboard
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
