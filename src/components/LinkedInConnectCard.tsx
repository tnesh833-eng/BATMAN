import React, { useEffect, useState } from 'react';
import { CheckCircle2, ExternalLink, Linkedin, LogOut } from 'lucide-react';
import { useLinkedInAuth } from '../lib/linkedinAuth';
import { useLanguage } from '../lib/i18n';

interface LinkedInConnectCardProps {
  title?: string;
  subtitle?: string;
  fallbackNotice?: string;
  requireProfileUrl?: boolean;
  onProfileUrlChange?: (url: string) => void;
  compact?: boolean;
}

export const LinkedInConnectCard: React.FC<LinkedInConnectCardProps> = ({
  title,
  subtitle,
  fallbackNotice,
  requireProfileUrl = false,
  onProfileUrlChange,
  compact = false,
}) => {
  const { t } = useLanguage();
  const {
    user,
    connected,
    oauthConfigured,
    loading,
    authError,
    startLinkedInAuth,
    updateProfile,
    logout,
  } = useLinkedInAuth();

  const [profileUrlInput, setProfileUrlInput] = useState(user?.linkedinProfileUrl || '');
  const [savingUrl, setSavingUrl] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');
  const [saveError, setSaveError] = useState('');

  useEffect(() => {
    if (user?.linkedinProfileUrl) {
      setProfileUrlInput(user.linkedinProfileUrl);
      onProfileUrlChange?.(user.linkedinProfileUrl);
    }
  }, [user?.linkedinProfileUrl, onProfileUrlChange]);

  const handleSaveProfileUrl = async () => {
    setSaveError('');
    setSaveMessage('');
    if (!profileUrlInput.trim()) {
      onProfileUrlChange?.('');
      setSaveMessage(t.linkedin.savedMsg);
      return;
    }
    setSavingUrl(true);
    const res = await updateProfile({ linkedinProfileUrl: profileUrlInput.trim() });
    setSavingUrl(false);
    if (!res.ok) {
      setSaveError(res.error || 'Invalid LinkedIn profile URL.');
      return;
    }
    onProfileUrlChange?.(profileUrlInput.trim());
    setSaveMessage(t.linkedin.savedMsg);
  };

  if (loading) {
    return (
      <div className="rounded-xl border border-[#CBD5E1]/30 bg-white p-4 text-sm text-[#334155]/70">
        {t.linkedin.checking}
      </div>
    );
  }

  return (
    <div
      className={`rounded-2xl border ${
        connected ? 'border-[#0F766E]/30 bg-[#F7F9FC]/70' : 'border-[#CBD5E1]/40 bg-white'
      } ${compact ? 'p-4' : 'p-5 sm:p-6'} space-y-4`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          {connected && user?.avatarUrl ? (
            <img
              src={user.avatarUrl}
              alt={user.fullName}
              referrerPolicy="no-referrer"
              className="w-11 h-11 rounded-full object-cover border border-[#CBD5E1]/30 shrink-0"
            />
          ) : (
            <div className="w-10 h-10 rounded-xl bg-[#0F766E] text-white flex items-center justify-center shrink-0">
              <Linkedin className="w-5 h-5" />
            </div>
          )}
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-display text-base font-semibold text-[#0F172A]">
                {connected ? user?.fullName || t.linkedin.verified : title || t.linkedin.title}
              </h3>
              {connected && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F766E]">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {t.linkedin.verified}
                </span>
              )}
            </div>
            <p className="text-xs text-[#334155]/75 mt-0.5 leading-relaxed">
              {connected
                ? `${user?.email || 'LinkedIn'} — ${t.linkedin.verifiedAccountNote}`
                : oauthConfigured
                  ? subtitle || t.linkedin.subtitle
                  : fallbackNotice || t.linkedin.fallback}
            </p>
          </div>
        </div>

        {connected ? (
          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#CBD5E1]/40 text-xs font-medium text-[#334155] hover:bg-white whitespace-nowrap shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
            {t.linkedin.disconnect}
          </button>
        ) : oauthConfigured ? (
          <button
            type="button"
            onClick={startLinkedInAuth}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0A66C2] text-white text-xs font-semibold hover:bg-[#004182] transition-colors whitespace-nowrap shrink-0"
          >
            <Linkedin className="w-4 h-4" />
            {t.linkedin.continueBtn}
          </button>
        ) : null}
      </div>

      {authError && (
        <div className="rounded-lg bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-800">
          {authError}
        </div>
      )}

      {connected && requireProfileUrl && (
        <div className="pt-2 border-t border-[#CBD5E1]/25 space-y-2">
          <label className="block text-xs font-semibold text-[#0F172A]">
            {t.linkedin.confirmUrlLabel}
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="url"
              value={profileUrlInput}
              onChange={(e) => {
                setProfileUrlInput(e.target.value);
                onProfileUrlChange?.(e.target.value);
              }}
              placeholder="https://www.linkedin.com/in/your-username"
              className="flex-1 rounded-lg border border-[#CBD5E1]/40 bg-white px-3 py-2 text-xs text-[#334155] focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
            />
            <button
              type="button"
              onClick={handleSaveProfileUrl}
              disabled={savingUrl}
              className="px-4 py-2 rounded-lg bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#115E59] disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {savingUrl ? t.linkedin.saving : t.linkedin.saveUrlBtn}
            </button>
            {user?.linkedinProfileUrl && (
              <a
                href={user.linkedinProfileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg border border-[#CBD5E1]/40 bg-white text-xs font-medium text-[#0F766E] hover:bg-[#E2E8F0]/40 whitespace-nowrap shrink-0"
              >
                {t.linkedin.viewBtn}
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
          {saveError && <p className="text-xs text-red-700">{saveError}</p>}
          {saveMessage && <p className="text-xs text-[#0F766E] font-medium">{saveMessage}</p>}
        </div>
      )}
    </div>
  );
};
