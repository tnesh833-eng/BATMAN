import React, { useState } from 'react';
import {
  Clock,
  ExternalLink,
  Heart,
  Linkedin,
  MessageCircle,
  Play,
  Send,
  Share2,
  Trash2,
} from 'lucide-react';
import type { VideoCommentItem, VideoTutorial } from '../types/platform';
import {
  extractYouTubeId,
  getYouTubeEmbedUrl,
  sanitizeHttpUrl,
  sanitizeLinkedInProfileUrl,
  sanitizeLocalOrHttpUrl,
} from '../lib/validation';
import { useLinkedInAuth } from '../lib/linkedinAuth';
import { useLanguage } from '../lib/i18n';

interface VideoCardProps {
  video: VideoTutorial;
  onNavigate: (path: string) => void;
  onVideoUpdated?: () => void;
}

export const VideoCard: React.FC<VideoCardProps> = ({ video, onNavigate, onVideoUpdated }) => {
  const { t } = useLanguage();
  const { user, connected, startLinkedInAuth } = useLinkedInAuth();

  const [isPlaying, setIsPlaying] = useState(false);
  const [liked, setLiked] = useState(Boolean(video.likedByMe));
  const [likeCount, setLikeCount] = useState<number>(video.likeCount ?? 0);
  const [shareCount, setShareCount] = useState<number>(video.shareCount ?? 0);
  const [comments, setComments] = useState<VideoCommentItem[]>(video.comments ?? []);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);
  const [actionNotice, setActionNotice] = useState('');

  const ytId = extractYouTubeId(video.youtubeUrl);
  const embedUrl = getYouTubeEmbedUrl(video.youtubeUrl);
  const videoFileUrl = sanitizeLocalOrHttpUrl(video.videoFileUrl);
  const customThumb = sanitizeLocalOrHttpUrl(video.thumbnailUrl);
  const thumbSrc =
    customThumb || (ytId ? `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg` : '');

  const authorLinkedin = sanitizeLinkedInProfileUrl(video.authorLinkedinUrl);
  const authorAvatar = sanitizeLocalOrHttpUrl(video.authorAvatar);
  const authorDisplay = video.authorName?.trim() || 'IDEA BRIDGE';
  const isOwner = Boolean(connected && user?.linkedinSub && video.authorSub && user.linkedinSub === video.authorSub);

  const handleLike = async () => {
    setActionNotice('');
    try {
      const res = await fetch(`/api/videos/${video.id}/like`, {
        method: 'POST',
        credentials: 'include',
      });
      const data = await res.json();
      if (!res.ok) {
        setActionNotice(data.error || 'Unable to update like.');
        return;
      }
      setLiked(Boolean(data.liked));
      setLikeCount(Number(data.likeCount ?? 0));
    } catch {
      setActionNotice('Network error updating like.');
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionNotice('');
    const content = commentText.trim() || 'Shared a comment.';
    setSubmittingComment(true);
    try {
      const res = await fetch(`/api/videos/${video.id}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ content }),
      });
      const data = await res.json();
      if (!res.ok) {
        setActionNotice(data.error || 'Unable to post comment.');
        return;
      }
      if (data.comment) {
        setComments((prev) => [...prev, data.comment]);
      }
      setCommentText('');
    } catch {
      setActionNotice('Network error posting comment.');
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleShare = async () => {
    const shareUrl = `${window.location.origin}/videos#video-${video.id}`;
    try {
      await navigator.clipboard?.writeText(shareUrl);
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 2000);
    } catch {
      // Clipboard optional in restricted iframe contexts
    }
    try {
      const res = await fetch(`/api/videos/${video.id}/share`, { method: 'POST' });
      const data = await res.json();
      if (res.ok && typeof data.shareCount === 'number') {
        setShareCount(data.shareCount);
      } else {
        setShareCount((c) => c + 1);
      }
    } catch {
      setShareCount((c) => c + 1);
    }
  };

  const handleDelete = async () => {
    if (!isOwner || deleting) return;
    setDeleting(true);
    setActionNotice('');
    try {
      const res = await fetch(`/api/videos/${video.id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setActionNotice(data.error || 'Unable to delete video.');
        setDeleting(false);
        return;
      }
      onVideoUpdated?.();
    } catch {
      setActionNotice('Network error deleting video.');
      setDeleting(false);
    }
  };

  return (
    <article
      id={`video-${video.id}`}
      className="bg-white border border-[#CBD5E1]/30 rounded-2xl overflow-hidden flex flex-col justify-between"
    >
      <div>
        {/* Instagram-style Creator Header */}
        <div className="px-4 py-3 border-b border-[#DCE3EE]/80 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            {authorAvatar ? (
              <img
                src={authorAvatar}
                alt={authorDisplay}
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-full object-cover border border-[#CBD5E1]/30 shrink-0"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-[#0F766E] text-white text-xs font-semibold flex items-center justify-center shrink-0">
                {authorDisplay.slice(0, 2).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#0F172A] truncate">{authorDisplay}</p>
              <p className="text-[11px] text-[#334155]/60 truncate">{video.category}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {authorLinkedin && (
              <a
                href={authorLinkedin}
                target="_blank"
                rel="noopener noreferrer"
                title="View creator on LinkedIn"
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#F7F9FC] text-[11px] font-medium text-[#0A66C2] hover:bg-[#E2E8F0]"
              >
                <Linkedin className="w-3 h-3" aria-hidden="true" />
                {t.videoCard.profile}
              </a>
            )}
            {isOwner && (
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting}
                title="Delete your uploaded video"
                className="p-1.5 rounded-md text-[#334155]/60 hover:text-red-700 hover:bg-red-50 transition-colors"
                aria-label="Delete video"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Media Viewport: Uploaded Video File or YouTube Embed */}
        <div className="aspect-video bg-[#0B1320] relative overflow-hidden">
          {videoFileUrl ? (
            isPlaying ? (
              <video
                src={videoFileUrl}
                poster={thumbSrc || undefined}
                controls
                autoPlay
                playsInline
                className="w-full h-full object-cover bg-black"
              />
            ) : (
              <button
                type="button"
                onClick={() => setIsPlaying(true)}
                className="w-full h-full relative group text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                aria-label={`Play uploaded video: ${video.title}`}
              >
                {thumbSrc ? (
                  <img
                    src={thumbSrc}
                    alt={video.title}
                    referrerPolicy="no-referrer"
                    loading="lazy"
                    className="w-full h-full object-cover opacity-90 group-hover:scale-[1.02] transition-transform duration-300"
                  />
                ) : (
                  <video
                    src={videoFileUrl}
                    preload="metadata"
                    muted
                    playsInline
                    className="w-full h-full object-cover opacity-85"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#0B1320]/80 via-[#0B1320]/20 to-transparent flex items-center justify-center">
                  <span className="w-12 h-12 rounded-full bg-[#F7F9FC] text-[#0F172A] flex items-center justify-center shadow-md group-hover:scale-105 transition-transform">
                    <Play className="w-5 h-5 fill-current ml-0.5" aria-hidden="true" />
                  </span>
                </div>
                {video.duration && (
                  <span className="absolute bottom-3 right-3 px-2 py-0.5 rounded bg-[#0B1320]/90 text-white text-xs font-mono tabular-nums">
                    {video.duration}
                  </span>
                )}
              </button>
            )
          ) : isPlaying && embedUrl ? (
            <iframe
              src={`${embedUrl}&autoplay=1`}
              title={video.title}
              className="w-full h-full border-0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          ) : (
            <button
              type="button"
              onClick={() => setIsPlaying(true)}
              className="w-full h-full relative group text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              aria-label={`Play video: ${video.title}`}
            >
              {thumbSrc ? (
                <img
                  src={thumbSrc}
                  alt={video.title}
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  className="w-full h-full object-cover opacity-90 group-hover:scale-[1.02] transition-transform duration-300"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-[#0B1320] text-[#2DD4BF] p-6">
                  <span className="font-display text-lg text-center">{video.title}</span>
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-[#0B1320]/80 via-[#0B1320]/20 to-transparent flex items-center justify-center">
                <span className="w-12 h-12 rounded-full bg-[#F7F9FC] text-[#0F172A] flex items-center justify-center shadow-md group-hover:scale-105 transition-transform">
                  <Play className="w-5 h-5 fill-current ml-0.5" aria-hidden="true" />
                </span>
              </div>
              {video.duration && (
                <span className="absolute bottom-3 right-3 px-2 py-0.5 rounded bg-[#0B1320]/90 text-white text-xs font-mono tabular-nums">
                  {video.duration}
                </span>
              )}
            </button>
          )}
        </div>

        {/* Social Action Bar */}
        <div className="px-5 pt-3.5 pb-1 flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={handleLike}
              className={`inline-flex items-center gap-1.5 font-medium transition-colors ${
                liked ? 'text-red-700' : 'text-[#334155]/75 hover:text-[#0F172A]'
              }`}
            >
              <Heart className={`w-4 h-4 ${liked ? 'fill-current' : ''}`} aria-hidden="true" />
              <span className="tabular-nums">{likeCount}</span>
            </button>

            <button
              type="button"
              onClick={() => setCommentsOpen((prev) => !prev)}
              className="inline-flex items-center gap-1.5 font-medium text-[#334155]/75 hover:text-[#0F172A]"
            >
              <MessageCircle className="w-4 h-4" aria-hidden="true" />
              <span className="tabular-nums">{comments.length}</span>
            </button>

            <button
              type="button"
              onClick={handleShare}
              className="inline-flex items-center gap-1.5 font-medium text-[#334155]/75 hover:text-[#0F172A]"
            >
              <Share2 className="w-4 h-4" aria-hidden="true" />
              <span className="tabular-nums">{shareCopied ? t.videoCard.copied : shareCount}</span>
            </button>
          </div>

          {video.publishedDate && (
            <span className="text-[11px] text-[#334155]/55 tabular-nums">{video.publishedDate}</span>
          )}
        </div>

        {/* Content Body */}
        <div className="px-5 py-3 space-y-1.5">
          <h3 className="font-display text-lg font-medium text-[#0F172A] leading-snug">
            {video.title}
          </h3>
          <p className="text-sm text-[#334155]/80 leading-relaxed line-clamp-3">
            {video.description}
          </p>
          {video.duration && (
            <p className="text-[11px] text-[#334155]/60 inline-flex items-center gap-1 pt-0.5 tabular-nums">
              <Clock className="w-3 h-3" aria-hidden="true" />
              {video.duration}
            </p>
          )}
        </div>

        {actionNotice && (
          <div className="mx-5 mb-3 px-3 py-2 rounded-lg bg-[#F7F9FC] border border-[#CBD5E1]/30 text-xs text-[#0F172A] flex items-center justify-between gap-2">
            <span>{actionNotice}</span>
            {!connected && (
              <button
                type="button"
                onClick={startLinkedInAuth}
                className="font-semibold text-[#0A66C2] hover:underline whitespace-nowrap shrink-0"
              >
                {t.videoCard.signInBtn}
              </button>
            )}
          </div>
        )}

        {/* Inline Comments Drawer */}
        {commentsOpen && (
          <div className="mx-5 mb-4 pt-3 border-t border-[#DCE3EE] space-y-3">
            {comments.length > 0 ? (
              <ul className="space-y-2.5 max-h-44 overflow-y-auto pr-1">
                {comments.map((c) => (
                  <li key={c.id} className="text-xs bg-[#F7F9FC]/60 rounded-lg px-3 py-2 space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#0F172A]">{c.authorName}</span>
                      {c.authorLinkedinUrl && (
                        <a
                          href={sanitizeLinkedInProfileUrl(c.authorLinkedinUrl) || '#'}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[11px] text-[#0A66C2] hover:underline"
                        >
                          LinkedIn
                        </a>
                      )}
                    </div>
                    <p className="text-[#334155]/85 leading-relaxed">{c.content}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-[#334155]/60">{t.videoCard.noComments}</p>
            )}

            <form onSubmit={handleAddComment} className="flex items-center gap-2">
              <input
                type="text"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder={connected ? t.videoCard.addCommentPh : t.videoCard.signInCommentPh}
                className="flex-1 rounded-lg border border-[#CBD5E1]/40 bg-[#F7F9FC]/40 px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
              />
              <button
                type="submit"
                disabled={submittingComment}
                className="p-2 rounded-lg bg-[#0F766E] text-white disabled:opacity-50 cursor-pointer"
                aria-label="Post comment"
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </form>
          </div>
        )}
      </div>

      {/* Footer Link */}
      <div className="px-5 py-3.5 border-t border-[#DCE3EE] flex items-center justify-between gap-3 text-xs">
        {video.opportunitySlug ? (
          <button
            type="button"
            onClick={() => onNavigate(`/latest-programs`)}
            className="font-medium text-[#0F766E] hover:underline truncate text-left"
          >
            {t.videoCard.relatedPrefix} {video.opportunityTitle || t.videoCard.tutorialLabel}
          </button>
        ) : (
          <span className="text-[#334155]/60">
            {videoFileUrl ? t.videoCard.communityUpload : t.videoCard.tutorialLabel}
          </span>
        )}
        {videoFileUrl ? (
          <a
            href={videoFileUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-[#0F766E] hover:underline whitespace-nowrap shrink-0"
          >
            {t.videoCard.directFile}
            <ExternalLink className="w-3 h-3" aria-hidden="true" />
          </a>
        ) : sanitizeHttpUrl(video.youtubeUrl) ? (
          <a
            href={sanitizeHttpUrl(video.youtubeUrl)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-[#0F766E] hover:underline whitespace-nowrap shrink-0"
          >
            YouTube
            <ExternalLink className="w-3 h-3" aria-hidden="true" />
          </a>
        ) : null}
      </div>
    </article>
  );
};
