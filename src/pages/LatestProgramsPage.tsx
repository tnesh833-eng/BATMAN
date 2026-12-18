import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  Linkedin,
  Play,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { PROGRAM_CATEGORIES, type Announcement } from '../types/platform';
import {
  getYouTubeEmbedUrl,
  sanitizeHttpUrl,
  sanitizeLinkedInProfileUrl,
} from '../lib/validation';
import { useLinkedInAuth } from '../lib/linkedinAuth';
import { LinkedInConnectCard } from '../components/LinkedInConnectCard';
import { useLanguage } from '../lib/i18n';

interface LatestProgramsPageProps {
  announcements: Announcement[];
  onNavigate: (path: string) => void;
}

export const LatestProgramsPage: React.FC<LatestProgramsPageProps> = ({
  announcements: initialAnnouncements,
  onNavigate,
}) => {
  const { t } = useLanguage();
  const { user, connected } = useLinkedInAuth();

  const [items, setItems] = useState<Announcement[]>(initialAnnouncements);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [playingVideoId, setPlayingVideoId] = useState<number | null>(null);

  // Authorized publishing form state
  const [showPublishForm, setShowPublishForm] = useState(false);
  const [title, setTitle] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [category, setCategory] = useState<string>(PROGRAM_CATEGORIES[0]);
  const [content, setContent] = useState('');
  const [eligibility, setEligibility] = useState('');
  const [importantDates, setImportantDates] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [publishError, setPublishError] = useState('');
  const [publishSuccess, setPublishSuccess] = useState('');

  useEffect(() => {
    setItems(initialAnnouncements);
  }, [initialAnnouncements]);

  const refreshAnnouncements = async () => {
    try {
      const res = await fetch('/api/announcements');
      const data = await res.json();
      if (Array.isArray(data.items)) {
        setItems(data.items);
      }
    } catch {
      // keep existing items on transient failure
    }
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    setPublishError('');
    setPublishSuccess('');

    if (!title.trim() || !category.trim() || !organizationName.trim() || !content.trim()) {
      setPublishError(
        'Please complete the announcement title, category, host organization, and summary details.',
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/announcements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          title: title.trim(),
          organizationName: organizationName.trim(),
          category,
          content: content.trim(),
          eligibility: eligibility.trim(),
          importantDates: importantDates.trim(),
          linkUrl: linkUrl.trim(),
          youtubeUrl: youtubeUrl.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPublishError(data.error || 'Unable to publish announcement.');
        return;
      }
      setTitle('');
      setOrganizationName('');
      setContent('');
      setEligibility('');
      setImportantDates('');
      setLinkUrl('');
      setYoutubeUrl('');
      setPublishSuccess('Program announcement published live.');
      setShowPublishForm(false);
      await refreshAnnouncements();
    } catch {
      setPublishError('Network error while publishing announcement.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteOwn = async (id: number) => {
    try {
      const res = await fetch(`/api/announcements/${id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      if (res.ok) {
        setItems((prev) => prev.filter((a) => a.id !== id));
      }
    } catch {
      // ignore
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (selectedCategory !== 'all' && item.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.organizationName.toLowerCase().includes(q) ||
        item.content.toLowerCase().includes(q) ||
        item.eligibility.toLowerCase().includes(q)
      );
    });
  }, [items, selectedCategory, search]);

  return (
    <div className="bg-[#F7F9FC] min-h-screen py-12 lg:py-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-3xl space-y-3">
            <p className="text-xs font-semibold tracking-widest uppercase text-[#0F766E]">
              {t.programs.eyebrow}
            </p>
            <h1 className="font-display text-3xl sm:text-5xl font-semibold text-[#0F172A]">
              {t.programs.title}
            </h1>
            <p className="text-base text-[#334155]/80 leading-relaxed">
              {t.programs.subtitle}
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setShowPublishForm((v) => !v);
              setPublishError('');
              setPublishSuccess('');
            }}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#0F766E] text-white text-sm font-semibold hover:bg-[#115E59] transition-colors whitespace-nowrap shrink-0 self-start lg:self-end"
          >
            {showPublishForm ? (
              <>
                <X className="w-4 h-4" aria-hidden="true" />
                {t.programs.closePublishBtn}
              </>
            ) : (
              <>
                <Plus className="w-4 h-4" aria-hidden="true" />
                {t.programs.publishBtn}
              </>
            )}
          </button>
        </div>

        {publishSuccess && (
          <div className="rounded-xl bg-[#0F766E] text-white px-5 py-3.5 text-sm font-medium">
            {publishSuccess}
          </div>
        )}

        {/* Authorized Publisher Form */}
        {showPublishForm && (
          <div className="bg-white border border-[#CBD5E1]/40 rounded-2xl p-6 sm:p-8 space-y-6">
            <div className="border-b border-[#DCE3EE] pb-4">
              <h2 className="font-display text-2xl font-semibold text-[#0F172A]">
                {t.programs.publishHeading}
              </h2>
              <p className="text-xs text-[#334155]/70 mt-1">
                {t.programs.publishSub}
              </p>
            </div>

            <LinkedInConnectCard
              compact
              requireProfileUrl={false}
              title="Verify Identity with LinkedIn (Optional)"
              subtitle="Optionally sign in with LinkedIn to include your profile, or submit announcements directly."
              fallbackNotice="LinkedIn verification is optional — you can submit program announcements anytime."
            />

            <form onSubmit={handlePublish} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                    Announcement Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. National Web Engineering Hackathon 2026"
                    className="w-full rounded-lg border border-[#CBD5E1]/40 bg-[#F7F9FC]/30 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                    Category *
                  </label>
                  <select
                    required
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full rounded-lg border border-[#CBD5E1]/40 bg-[#F7F9FC]/30 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                  >
                    {PROGRAM_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                    Host Organization / Institution *
                  </label>
                  <input
                    type="text"
                    required
                    value={organizationName}
                    onChange={(e) => setOrganizationName(e.target.value)}
                    placeholder="e.g. IEEE Student Chapter / IDEA BRIDGE"
                    className="w-full rounded-lg border border-[#CBD5E1]/40 bg-[#F7F9FC]/30 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                    Important Dates / Deadline
                  </label>
                  <input
                    type="text"
                    value={importantDates}
                    onChange={(e) => setImportantDates(e.target.value)}
                    placeholder="e.g. Applications close May 25, 2026"
                    className="w-full rounded-lg border border-[#CBD5E1]/40 bg-[#F7F9FC]/30 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                  Summary & Details *
                </label>
                <textarea
                  rows={3}
                  required
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Provide clear details, agenda, or benefits..."
                  className="w-full rounded-lg border border-[#CBD5E1]/40 bg-[#F7F9FC]/30 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                    Eligibility
                  </label>
                  <input
                    type="text"
                    value={eligibility}
                    onChange={(e) => setEligibility(e.target.value)}
                    placeholder="e.g. Open to college students & developers"
                    className="w-full rounded-lg border border-[#CBD5E1]/40 bg-[#F7F9FC]/30 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                    Official Link
                  </label>
                  <input
                    type="url"
                    value={linkUrl}
                    onChange={(e) => setLinkUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full rounded-lg border border-[#CBD5E1]/40 bg-[#F7F9FC]/30 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                    YouTube Guidance URL
                  </label>
                  <input
                    type="url"
                    value={youtubeUrl}
                    onChange={(e) => setYoutubeUrl(e.target.value)}
                    placeholder="https://youtube.com/watch?v=..."
                    className="w-full rounded-lg border border-[#CBD5E1]/40 bg-[#F7F9FC]/30 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                  />
                </div>
              </div>

              {publishError && <p className="text-xs text-red-700 font-medium">{publishError}</p>}

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowPublishForm(false)}
                  className="px-4 py-2 rounded-lg border border-[#CBD5E1]/40 text-xs font-semibold text-[#334155]"
                >
                  {t.programs.cancel}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-lg bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#115E59] disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? t.programs.submitting : t.programs.submitBtn}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Search & Category Filter */}
        <div className="bg-white border border-[#CBD5E1]/30 rounded-xl p-5 space-y-4">
          <div className="relative max-w-md">
            <Search
              className="w-4 h-4 text-[#334155]/50 absolute left-3.5 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.programs.searchPlaceholder}
              className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-[#CBD5E1]/40 bg-[#F7F9FC]/40 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
            />
          </div>

          <div className="flex flex-wrap gap-2 pt-2 border-t border-[#DCE3EE]">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                selectedCategory === 'all'
                  ? 'bg-[#0F766E] text-white'
                  : 'bg-[#F7F9FC] text-[#334155] hover:bg-[#E2E8F0]'
              }`}
            >
              {t.programs.allFilter}
            </button>
            {PROGRAM_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  selectedCategory === cat
                    ? 'bg-[#0F766E] text-white'
                    : 'bg-[#F7F9FC] text-[#334155] hover:bg-[#E2E8F0]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Program Cards */}
        {filtered.length > 0 ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {filtered.map((item) => {
              const officialLink = item.linkUrl.startsWith('/')
                ? item.linkUrl
                : sanitizeHttpUrl(item.linkUrl);
              const ytEmbed = item.youtubeUrl ? getYouTubeEmbedUrl(item.youtubeUrl) : null;
              const authorLinkedin = sanitizeLinkedInProfileUrl(item.authorLinkedinUrl);
              const isOwn = Boolean(
                connected && user?.linkedinSub && item.authorSub && user.linkedinSub === item.authorSub,
              );

              return (
                <article
                  key={item.id}
                  className="bg-white border border-[#CBD5E1]/30 rounded-2xl p-6 sm:p-7 flex flex-col justify-between gap-5"
                >
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#0F766E]">{item.category}</span>
                      <div className="flex items-center gap-2.5">
                        {item.lastVerifiedDate && (
                          <span className="inline-flex items-center gap-1 text-[#334155]/65 tabular-nums">
                            <ShieldCheck className="w-3.5 h-3.5 text-[#0F766E]" aria-hidden="true" />
                            {t.programs.verifiedLabel} {item.lastVerifiedDate}
                          </span>
                        )}
                        {isOwn && (
                          <button
                            type="button"
                            onClick={() => handleDeleteOwn(item.id)}
                            className="text-[#334155]/55 hover:text-red-700 p-1"
                            aria-label="Delete announcement"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div>
                      {item.organizationName && (
                        <p className="text-xs font-medium text-[#334155]/70 mb-1">
                          {item.organizationName}
                        </p>
                      )}
                      <h2 className="font-display text-2xl font-semibold text-[#0F172A] leading-snug">
                        {item.title}
                      </h2>
                    </div>

                    <p className="text-sm text-[#334155]/85 leading-relaxed whitespace-pre-line">
                      {item.content}
                    </p>

                    {(item.eligibility || item.importantDates) && (
                      <div className="bg-[#F7F9FC]/80 border border-[#CBD5E1]/25 rounded-xl p-4 space-y-2.5 text-xs">
                        {item.eligibility && (
                          <div className="flex items-start gap-2">
                            <UserCheck className="w-4 h-4 text-[#0F766E] shrink-0 mt-0.5" />
                            <div>
                              <span className="font-semibold text-[#0F172A]">{t.programs.eligibilityLabel} </span>
                              <span className="text-[#334155]/85">{item.eligibility}</span>
                            </div>
                          </div>
                        )}
                        {item.importantDates && (
                          <div className="flex items-start gap-2">
                            <Calendar className="w-4 h-4 text-[#0F766E] shrink-0 mt-0.5" />
                            <div>
                              <span className="font-semibold text-[#0F172A]">{t.programs.datesLabel} </span>
                              <span className="text-[#334155]/85">{item.importantDates}</span>
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Optional YouTube Guidance Video */}
                    {ytEmbed && (
                      <div className="space-y-2">
                        {playingVideoId === item.id ? (
                          <div className="aspect-video rounded-xl overflow-hidden bg-[#0B1320] border border-[#CBD5E1]/30">
                            <iframe
                              src={`${ytEmbed}&autoplay=1`}
                              title={`Application guidance video for ${item.title}`}
                              className="w-full h-full border-0"
                              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                              allowFullScreen
                            />
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setPlayingVideoId(item.id)}
                            className="w-full py-2.5 px-4 rounded-xl bg-[#EEF3F8]/60 border border-[#CBD5E1]/35 text-xs font-semibold text-[#0F172A] hover:bg-[#E2E8F0] inline-flex items-center justify-center gap-2 transition-colors"
                          >
                            <Play className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
                            {t.programs.watchVideo}
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="pt-4 border-t border-[#DCE3EE] flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#334155]/65 tabular-nums">
                      <span>{t.programs.publishedLabel} {item.publishedDate}</span>
                      {item.authorName && <span>· {t.programs.byLabel} {item.authorName}</span>}
                      {authorLinkedin && (
                        <a
                          href={authorLinkedin}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#0A66C2] hover:underline"
                        >
                          <Linkedin className="w-3 h-3" aria-hidden="true" />
                        </a>
                      )}
                    </div>

                    {officialLink &&
                      (officialLink.startsWith('/') ? (
                        <button
                          type="button"
                          onClick={() => onNavigate(officialLink)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#115E59]"
                        >
                          {t.programs.viewDetails}
                          <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      ) : (
                        <a
                          href={officialLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#115E59]"
                        >
                          {t.programs.officialLink}
                          <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </a>
                      ))}
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="bg-white border border-[#CBD5E1]/30 rounded-2xl p-10 text-center max-w-2xl mx-auto space-y-4">
            <CheckCircle2 className="w-10 h-10 text-[#0F766E] mx-auto" aria-hidden="true" />
            <h2 className="font-display text-2xl font-semibold text-[#0F172A]">
              {t.programs.emptyTitle}
            </h2>
            <p className="text-sm text-[#334155]/75 leading-relaxed">
              {t.programs.emptyDesc}
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => onNavigate('/services')}
                className="px-5 py-2.5 rounded-lg bg-[#0F766E] text-white text-sm font-semibold"
              >
                {t.programs.exploreServices}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/community')}
                className="px-5 py-2.5 rounded-lg border border-[#0F766E]/35 text-sm font-semibold text-[#0F766E]"
              >
                {t.programs.visitCommunity}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
