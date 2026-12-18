import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  ExternalLink,
  FileText,
  Github,
  Linkedin,
  Mail,
  MapPin,
  MessageSquare,
  ShieldCheck,
} from 'lucide-react';
import type { ShowcaseProject, CommunityPost } from '../types/platform';
import { sanitizeHttpUrl, sanitizeLinkedInProfileUrl, sanitizeLocalOrHttpUrl } from '../lib/validation';
import { useLanguage } from '../lib/i18n';

interface UserProfileData {
  uid: string;
  profileSlug: string;
  fullName: string;
  email: string;
  role: string;
  designation: string;
  bio: string;
  avatarUrl: string;
  socialLinks: Record<string, string>;
  publicEmail: string;
  publicPhone: string;
  publicLocation: string;
  showContactPublicly: boolean;
  projects: ShowcaseProject[];
  posts: CommunityPost[];
}

interface UserProfilePageProps {
  identifier: string;
  onNavigate: (path: string) => void;
}

export const UserProfilePage: React.FC<UserProfilePageProps> = ({ identifier, onNavigate }) => {
  const [profile, setProfile] = useState<UserProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [docProject, setDocProject] = useState<ShowcaseProject | null>(null);
  const { t } = useLanguage();

  useEffect(() => {
    let cancelled = false;
    async function loadProfile() {
      setLoading(true);
      setError('');
      try {
        const res = await fetch(`/api/profiles/${encodeURIComponent(identifier)}`, {
          credentials: 'include',
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Unable to load public profile.');
        }
        if (!cancelled && data.profile) {
          setProfile(data.profile as UserProfileData);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to load profile.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void loadProfile();
    return () => {
      cancelled = true;
    };
  }, [identifier]);

  if (loading) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <div className="w-8 h-8 border-2 border-[#0F766E] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm text-[#334155]/75">Loading creator profile...</p>
        </div>
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center p-6">
        <div className="bg-white border border-[#CBD5E1]/40 rounded-2xl max-w-md w-full p-8 text-center space-y-4 shadow-xl">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-800 flex items-center justify-center mx-auto">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <h2 className="font-display text-xl font-semibold text-[#0F172A]">Profile Not Found</h2>
          <p className="text-xs text-[#334155]/75">
            {error || 'The requested creator profile does not exist or has no public submissions.'}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('/showcase')}
            className="px-4 py-2.5 rounded-xl bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#115E59] cursor-pointer"
          >
            Return to Project Showcase
          </button>
        </div>
      </div>
    );
  }

  const safeLinkedin = sanitizeLinkedInProfileUrl(profile.socialLinks?.linkedin || profile.socialLinks?.linkedinUrl) || sanitizeHttpUrl(profile.socialLinks?.linkedin || profile.socialLinks?.linkedinUrl);
  const safeGithub = sanitizeHttpUrl(profile.socialLinks?.github || profile.socialLinks?.githubUrl);
  const safeAvatar = sanitizeLocalOrHttpUrl(profile.avatarUrl);

  return (
    <div className="min-h-screen bg-[#F7F9FC] text-[#0B1320] pb-24">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-[#0F172A] via-[#1E293B] to-[#0F766E] pt-12 pb-20 px-4 sm:px-8 text-white relative">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <button
            type="button"
            onClick={() => onNavigate('/showcase')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-white transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Showcase
          </button>
          <span className="text-xs font-mono bg-white/10 px-2.5 py-1 rounded-full">
            IDEA BRIDGE Creator Profile
          </span>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 sm:px-8 -mt-12 space-y-8">
        {/* Profile Card */}
        <div className="bg-white border border-[#CBD5E1]/40 rounded-2xl shadow-xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center gap-6">
            <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-[#0F766E]/10 border-4 border-white shadow-lg overflow-hidden flex items-center justify-center shrink-0">
              {safeAvatar ? (
                <img src={safeAvatar} alt={profile.fullName} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
              ) : (
                <span className="font-display text-3xl font-bold text-[#0F766E]">
                  {profile.fullName.slice(0, 2).toUpperCase()}
                </span>
              )}
            </div>

            <div className="flex-1 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">
                  {profile.fullName}
                </h1>
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
                  Verified Creator
                </span>
                {profile.role === 'admin' && (
                  <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-800 text-xs font-semibold">
                    Platform Founder
                  </span>
                )}
              </div>
              <p className="text-sm font-medium text-[#0F766E]">{profile.designation}</p>
              <p className="text-xs text-[#334155]/80 leading-relaxed max-w-2xl">{profile.bio}</p>

              <div className="flex flex-wrap items-center gap-4 pt-2 text-xs text-[#334155]/70">
                {profile.publicLocation && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-[#0F766E]" />
                    {profile.publicLocation}
                  </span>
                )}
                {profile.publicEmail && (
                  <a
                    href={`mailto:${profile.publicEmail}`}
                    className="inline-flex items-center gap-1 text-[#0F766E] hover:underline"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    {profile.publicEmail}
                  </a>
                )}
                {safeLinkedin && (
                  <a
                    href={safeLinkedin}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[#0A66C2] hover:underline font-medium"
                  >
                    <Linkedin className="w-3.5 h-3.5" />
                    LinkedIn Profile
                  </a>
                )}
                {safeGithub && (
                  <a
                    href={safeGithub}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[#0F172A] hover:underline font-medium"
                  >
                    <Github className="w-3.5 h-3.5" />
                    GitHub
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Published Projects Section */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-semibold text-[#0F172A] flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-[#0F766E]" />
              Published Projects ({profile.projects.length})
            </h2>
            <span className="text-xs text-[#334155]/75 font-mono">Strict User Isolation</span>
          </div>

          {profile.projects.length === 0 ? (
            <div className="bg-white border border-[#CBD5E1]/30 rounded-2xl p-8 text-center text-sm text-[#334155]/70">
              No public showcase projects published by this creator yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {profile.projects.map((proj) => {
                const shot = proj.screenshots?.[0] ? sanitizeLocalOrHttpUrl(proj.screenshots[0]) : '';
                const live = sanitizeHttpUrl(proj.demoUrl);
                const gh = sanitizeHttpUrl(proj.githubUrl);
                return (
                  <article
                    key={proj.id}
                    className="bg-white border border-[#CBD5E1]/35 rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-shadow flex flex-col"
                  >
                    {shot && (
                      <div className="aspect-video w-full bg-[#EEF3F8] overflow-hidden border-b border-[#DCE3EE]">
                        <img src={shot} alt={proj.title} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                      </div>
                    )}
                    <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-mono font-bold text-[#0F766E]">{proj.submissionCode || `SHW-${proj.id}`}</span>
                          <span className="px-2.5 py-0.5 rounded bg-[#EEF3F8] text-[#0F172A] font-semibold">{proj.category}</span>
                        </div>
                        <h3 className="font-display text-lg font-semibold text-[#0F172A]">{proj.title}</h3>
                        <p className="text-xs text-[#334155]/80 line-clamp-3">{proj.summary}</p>
                        {proj.technologiesUsed && (
                          <p className="text-[11px] font-mono text-[#0F766E]">Tech: {proj.technologiesUsed}</p>
                        )}
                      </div>

                      <div className="pt-3 border-t border-[#DCE3EE] flex items-center justify-between gap-2">
                        <div className="flex items-center gap-3 text-xs font-semibold">
                          {live && (
                            <a href={live} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[#0F766E] hover:underline">
                              Live Demo <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                          {gh && (
                            <a href={gh} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[#0F172A] hover:underline">
                              GitHub <Github className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => setDocProject(proj)}
                          className="px-3 py-2 rounded-xl bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#115E59] cursor-pointer"
                        >
                          View Details
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>

        {/* Public Posts Section */}
        {profile.posts.length > 0 && (
          <div className="space-y-4 pt-4">
            <h2 className="font-display text-xl font-semibold text-[#0F172A] flex items-center gap-2">
              <MessageSquare className="w-5 h-5 text-[#0F766E]" />
              Community Posts &amp; Updates ({profile.posts.length})
            </h2>
            <div className="space-y-4">
              {profile.posts.map((post) => (
                <div key={post.id} className="bg-white border border-[#CBD5E1]/35 rounded-2xl p-6 space-y-3">
                  <div className="flex items-center justify-between text-xs text-[#334155]/75">
                    <span className="font-semibold text-[#0F172A]">{post.category}</span>
                    <span>{new Date(post.createdAt).toLocaleDateString()}</span>
                  </div>
                  <p className="text-xs sm:text-sm text-[#334155]/90 whitespace-pre-line">{post.content}</p>
                  {post.imageUrl && (
                    <img src={sanitizeLocalOrHttpUrl(post.imageUrl)} alt="Post attachment" className="rounded-xl max-h-72 object-cover border border-[#CBD5E1]/30" referrerPolicy="no-referrer" />
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Project Details Modal */}
      {docProject && (
        <div className="fixed inset-0 z-50 bg-[#0B1320]/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-[#CBD5E1]/40 rounded-2xl max-w-3xl w-full max-h-[85vh] overflow-y-auto p-6 sm:p-8 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-[#DCE3EE] pb-4">
              <div>
                <p className="text-xs font-semibold text-[#0F766E] uppercase tracking-wider">
                  {docProject.category} {docProject.submissionCode ? `· ${docProject.submissionCode}` : ''}
                </p>
                <h3 className="font-display text-2xl font-semibold text-[#0F172A]">{docProject.title}</h3>
                <p className="text-xs text-[#334155]/75 mt-1">
                  By {docProject.displayName}
                  {docProject.institutionName ? ` · ${docProject.institutionName}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDocProject(null)}
                className="p-2 rounded-lg hover:bg-[#EEF3F8]"
              >
                ✕
              </button>
            </div>

            {docProject.screenshots && docProject.screenshots.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {docProject.screenshots.map((src, i) => (
                  <img
                    key={i}
                    src={sanitizeLocalOrHttpUrl(src)}
                    alt={`${docProject.title} ${i + 1}`}
                    referrerPolicy="no-referrer"
                    className="w-full rounded-xl border border-[#CBD5E1]/30 object-cover aspect-video"
                  />
                ))}
              </div>
            )}

            <div className="space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[#0F766E] flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5" />
                Project Description &amp; Documentation
              </h4>
              <p className="text-sm text-[#334155]/85 leading-relaxed whitespace-pre-line">
                {docProject.documentation || docProject.summary}
              </p>
            </div>

            <div className="pt-4 border-t border-[#DCE3EE] flex items-center justify-between">
              <div className="flex flex-wrap items-center gap-3 text-xs">
                {docProject.demoUrl && (
                  <a href={sanitizeHttpUrl(docProject.demoUrl)} target="_blank" rel="noopener noreferrer" className="text-[#0F766E] hover:underline inline-flex items-center gap-1">
                    Live Demo <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
                {docProject.githubUrl && (
                  <a href={sanitizeHttpUrl(docProject.githubUrl)} target="_blank" rel="noopener noreferrer" className="text-[#0F172A] hover:underline inline-flex items-center gap-1">
                    GitHub <Github className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
              <button
                type="button"
                onClick={() => setDocProject(null)}
                className="px-4 py-2 rounded-xl border border-[#CBD5E1] bg-white text-[#0F172A] text-xs font-semibold hover:bg-[#EEF3F8] cursor-pointer"
              >
                Close Details
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
