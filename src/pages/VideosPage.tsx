import React, { useCallback, useEffect, useState } from 'react';
import { Film, Plus, Search, Upload, Video, X } from 'lucide-react';
import { VIDEO_CATEGORIES, type VideoTutorial } from '../types/platform';
import { VideoCard } from '../components/VideoCard';
import { LinkedInConnectCard } from '../components/LinkedInConnectCard';
import { useLinkedInAuth } from '../lib/linkedinAuth';
import { useLanguage } from '../lib/i18n';

interface VideosPageProps {
  onNavigate: (path: string) => void;
}

export const VideosPage: React.FC<VideosPageProps> = ({ onNavigate }) => {
  const { t } = useLanguage();
  const { connected, user } = useLinkedInAuth();

  const [selectedCategory, setSelectedCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [videos, setVideos] = useState<VideoTutorial[]>([]);
  const [loading, setLoading] = useState(true);

  const [showUploadPanel, setShowUploadPanel] = useState(false);
  const [sourceMode, setSourceMode] = useState<'upload' | 'youtube'>('upload');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<string>(VIDEO_CATEGORIES[0]);
  const [description, setDescription] = useState('');
  const [duration, setDuration] = useState('');
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [videoFileUrl, setVideoFileUrl] = useState('');
  const [thumbnailUrl, setThumbnailUrl] = useState('');
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [uploadingThumb, setUploadingThumb] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [formSuccess, setFormSuccess] = useState('');

  const loadVideos = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (selectedCategory !== 'all') params.set('category', selectedCategory);
      if (search.trim()) params.set('search', search.trim());
      const res = await fetch(`/api/videos?${params.toString()}`, { credentials: 'include' });
      const data = await res.json();
      setVideos(data.items || []);
    } catch {
      setVideos([]);
    } finally {
      setLoading(false);
    }
  }, [selectedCategory, search]);

  useEffect(() => {
    loadVideos();
  }, [loadVideos]);

  const handleVideoFileUpload = async (file: File | undefined) => {
    if (!file) return;
    setFormError('');
    setUploadingVideo(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/uploads?kind=video', {
        method: 'POST',
        body: fd,
        credentials: 'include',
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || 'Video upload failed.');
        return;
      }
      setVideoFileUrl(data.url);
    } catch {
      setFormError('Network error while uploading video.');
    } finally {
      setUploadingVideo(false);
    }
  };

  const handleThumbnailUpload = async (file: File | undefined) => {
    if (!file) return;
    setFormError('');
    setUploadingThumb(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/uploads?kind=image', {
        method: 'POST',
        body: fd,
        credentials: 'include',
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || 'Thumbnail upload failed.');
        return;
      }
      setThumbnailUrl(data.url);
    } catch {
      setFormError('Network error while uploading thumbnail.');
    } finally {
      setUploadingThumb(false);
    }
  };

  const handlePublishVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setFormSuccess('');

    if (!title.trim()) {
      setFormError('Please enter a video title.');
      return;
    }
    if (!category.trim()) {
      setFormError('Please select a video category.');
      return;
    }
    if (sourceMode === 'upload' && !videoFileUrl) {
      setFormError('Please upload a video file (MP4, WebM, or MOV).');
      return;
    }
    if (sourceMode === 'youtube' && !youtubeUrl.trim()) {
      setFormError('Please enter a YouTube URL.');
      return;
    }
    if (!description.trim()) {
      setFormError('Please enter a video description.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/videos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          title: title.trim(),
          category,
          description: description.trim(),
          duration: duration.trim(),
          youtubeUrl: sourceMode === 'youtube' ? youtubeUrl.trim() : '',
          videoFileUrl: sourceMode === 'upload' ? videoFileUrl : '',
          thumbnailUrl: thumbnailUrl.trim(),
          authorLinkedinUrl: user?.linkedinProfileUrl || '',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || 'Unable to publish video.');
        return;
      }
      setTitle('');
      setDescription('');
      setDuration('');
      setYoutubeUrl('');
      setVideoFileUrl('');
      setThumbnailUrl('');
      setFormSuccess('Your video has been published to the IDEA BRIDGE feed.');
      setShowUploadPanel(false);
      await loadVideos();
    } catch {
      setFormError('Network error while publishing video.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-[#F7F9FC] min-h-screen py-12 lg:py-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Header + Upload CTA */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-3xl space-y-3">
            <p className="text-xs font-semibold tracking-widest uppercase text-[#0F766E]">
              {t.videos.eyebrow}
            </p>
            <h1 className="font-display text-3xl sm:text-5xl font-semibold text-[#0F172A]">
              {t.videos.title}
            </h1>
            <p className="text-base text-[#334155]/80 leading-relaxed">
              {t.videos.subtitle}
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setShowUploadPanel((v) => !v);
              setFormError('');
              setFormSuccess('');
            }}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#0F766E] text-white text-sm font-semibold hover:bg-[#115E59] transition-colors whitespace-nowrap shrink-0 self-start lg:self-end"
          >
            {showUploadPanel ? (
              <>
                <X className="w-4 h-4" aria-hidden="true" />
                {t.videos.closeBtn}
              </>
            ) : (
              <>
                <Plus className="w-4 h-4" aria-hidden="true" />
                {t.videos.uploadBtn}
              </>
            )}
          </button>
        </div>

        {formSuccess && (
          <div className="rounded-xl bg-[#0F766E] text-white px-5 py-3.5 text-sm font-medium">
            {formSuccess}
          </div>
        )}

        {/* Collapsible Video Upload / Share Panel */}
        {showUploadPanel && (
          <div className="bg-white border border-[#CBD5E1]/40 rounded-2xl p-6 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#DCE3EE] pb-4">
              <div>
                <h2 className="font-display text-2xl font-semibold text-[#0F172A]">
                  {t.videos.publishHeading}
                </h2>
                <p className="text-xs text-[#334155]/70 mt-1">
                  {t.videos.publishSub}
                </p>
              </div>
              <div className="inline-flex rounded-lg border border-[#CBD5E1]/40 p-1 bg-[#F7F9FC]">
                <button
                  type="button"
                  onClick={() => setSourceMode('upload')}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                    sourceMode === 'upload'
                      ? 'bg-[#0F766E] text-white'
                      : 'text-[#334155] hover:bg-[#E2E8F0]/50'
                  }`}
                >
                  {t.videos.uploadTab}
                </button>
                <button
                  type="button"
                  onClick={() => setSourceMode('youtube')}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                    sourceMode === 'youtube'
                      ? 'bg-[#0F766E] text-white'
                      : 'text-[#334155] hover:bg-[#E2E8F0]/50'
                  }`}
                >
                  {t.videos.youtubeTab}
                </button>
              </div>
            </div>

            <LinkedInConnectCard
              compact
              requireProfileUrl={false}
              title={`${t.linkedin.title} (Optional)`}
              subtitle="Optionally sign in with LinkedIn to link your profile, or upload and publish directly as a guest."
              fallbackNotice="LinkedIn sign-in is optional — you can upload or link videos anytime."
            />

            <form onSubmit={handlePublishVideo} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                    {t.videos.titleLabel}
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. How I Built My Portfolio Website in 48 Hours"
                    className="w-full rounded-lg border border-[#CBD5E1]/40 bg-[#F7F9FC]/30 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                    {t.videos.categoryLabel}
                  </label>
                  <select
                    required
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full rounded-lg border border-[#CBD5E1]/40 bg-[#F7F9FC]/30 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                  >
                    {VIDEO_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {sourceMode === 'upload' ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="rounded-xl border border-dashed border-[#CBD5E1]/60 bg-[#F7F9FC]/40 p-4 space-y-2">
                    <label className="block text-xs font-semibold text-[#0F172A]">
                      {t.videos.fileLabel}
                    </label>
                    <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0F766E] text-white text-xs font-semibold cursor-pointer hover:bg-[#115E59]">
                      <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                      {uploadingVideo ? t.videos.uploadingVideo : t.videos.chooseVideo}
                      <input
                        type="file"
                        accept="video/mp4,video/webm,video/quicktime"
                        className="sr-only"
                        disabled={uploadingVideo}
                        onChange={(e) => handleVideoFileUpload(e.target.files?.[0])}
                      />
                    </label>
                    {videoFileUrl && (
                      <p className="text-xs text-[#0F766E] font-medium flex items-center gap-1.5 pt-1">
                        <Film className="w-3.5 h-3.5" aria-hidden="true" />
                        {videoFileUrl}
                      </p>
                    )}
                  </div>

                  <div className="rounded-xl border border-dashed border-[#CBD5E1]/60 bg-[#F7F9FC]/40 p-4 space-y-2">
                    <label className="block text-xs font-semibold text-[#0F172A]">
                      {t.videos.coverLabel}
                    </label>
                    <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#0F766E]/35 bg-white text-[#0F172A] text-xs font-semibold cursor-pointer hover:bg-[#E2E8F0]/40">
                      <Video className="w-3.5 h-3.5" aria-hidden="true" />
                      {uploadingThumb ? t.videos.uploadingCover : t.videos.uploadCover}
                      <input
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        disabled={uploadingThumb}
                        onChange={(e) => handleThumbnailUpload(e.target.files?.[0])}
                      />
                    </label>
                    {thumbnailUrl && (
                      <p className="text-xs text-[#0F766E] font-medium truncate">
                        {thumbnailUrl}
                      </p>
                    )}
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                      {t.videos.youtubeUrlLabel}
                    </label>
                    <input
                      type="url"
                      required={sourceMode === 'youtube'}
                      value={youtubeUrl}
                      onChange={(e) => setYoutubeUrl(e.target.value)}
                      placeholder="https://www.youtube.com/watch?v=..."
                      className="w-full rounded-lg border border-[#CBD5E1]/40 bg-[#F7F9FC]/30 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                      {t.videos.durationLabel}
                    </label>
                    <input
                      type="text"
                      value={duration}
                      onChange={(e) => setDuration(e.target.value)}
                      placeholder="e.g. 04:30"
                      className="w-full rounded-lg border border-[#CBD5E1]/40 bg-[#F7F9FC]/30 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                  {t.videos.descLabel}
                </label>
                <textarea
                  rows={3}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe what viewers will learn in this tutorial..."
                  className="w-full rounded-lg border border-[#CBD5E1]/40 bg-[#F7F9FC]/30 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                />
              </div>

              {formError && (
                <p className="text-xs text-red-700 font-medium">{formError}</p>
              )}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowUploadPanel(false)}
                  className="px-4 py-2.5 rounded-lg border border-[#CBD5E1]/40 text-xs font-semibold text-[#334155]"
                >
                  {t.videos.cancel}
                </button>
                <button
                  type="submit"
                  disabled={submitting || uploadingVideo || uploadingThumb}
                  className="px-5 py-2.5 rounded-lg bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#115E59] disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? t.videos.publishingBtn : t.videos.publishBtn}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Filter & Search Bar */}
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
              placeholder={t.videos.searchPlaceholder}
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
              {t.videos.allCategories}
            </button>
            {VIDEO_CATEGORIES.map((cat) => (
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

        {/* Video Grid */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-80 rounded-2xl bg-white/70 border border-[#CBD5E1]/20 animate-pulse"
              />
            ))}
          </div>
        ) : videos.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {videos.map((v) => (
              <VideoCard
                key={v.id}
                video={v}
                onNavigate={onNavigate}
                onVideoUpdated={loadVideos}
              />
            ))}
          </div>
        ) : (
          <div className="bg-white border border-[#CBD5E1]/30 rounded-2xl p-10 text-center max-w-2xl mx-auto space-y-4">
            <h2 className="font-display text-2xl font-semibold text-[#0F172A]">
              {t.videos.emptyTitle}
            </h2>
            <p className="text-sm text-[#334155]/75 leading-relaxed">
              {t.videos.emptyDesc}
            </p>
            <button
              type="button"
              onClick={() => setShowUploadPanel(true)}
              className="px-5 py-2.5 rounded-lg bg-[#0F766E] text-white text-sm font-semibold"
            >
              {t.videos.uploadFirstBtn}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
