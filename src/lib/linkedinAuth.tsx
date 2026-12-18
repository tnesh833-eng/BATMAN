import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { LinkedInUser } from '../types/platform';

interface LinkedInSetupGuide {
  message: string;
  redirectUris: {
    dev: string;
    shared: string;
  };
}

interface LinkedInAuthContextValue {
  user: LinkedInUser | null;
  connected: boolean;
  oauthConfigured: boolean;
  loading: boolean;
  authError: string;
  setupGuide: LinkedInSetupGuide | null;
  refreshStatus: () => Promise<void>;
  startLinkedInAuth: () => Promise<void>;
  updateProfile: (payload: {
    linkedinProfileUrl?: string;
    phone?: string;
    headline?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  logout: () => Promise<void>;
  clearNotices: () => void;
}

const LinkedInAuthContext = createContext<LinkedInAuthContextValue | null>(null);

function isTrustedOAuthOrigin(origin: string): boolean {
  if (origin === window.location.origin) return true;
  return /^https:\/\/[a-z0-9-]+\.run\.app$/i.test(origin);
}

export const LinkedInAuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<LinkedInUser | null>(null);
  const [connected, setConnected] = useState(false);
  const [oauthConfigured, setOauthConfigured] = useState(false);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState('');
  const [setupGuide, setSetupGuide] = useState<LinkedInSetupGuide | null>(null);
  const popupRef = useRef<Window | null>(null);

  const refreshStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/linkedin/status', { credentials: 'include' });
      const data = await res.json();
      setConnected(Boolean(data.connected && data.user));
      setOauthConfigured(Boolean(data.oauthConfigured));
      setUser(data.user ?? null);
    } catch {
      setConnected(false);
      setOauthConfigured(false);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshStatus();
  }, [refreshStatus]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (!isTrustedOAuthOrigin(event.origin)) return;
      if (popupRef.current && event.source !== popupRef.current) return;
      const data = event.data as {
        type?: string;
        provider?: string;
        status?: string;
        error?: string | null;
      };
      if (!data || data.type !== 'OAUTH_COMPLETE' || data.provider !== 'linkedin') return;

      popupRef.current = null;
      if (data.status === 'ok') {
        setAuthError('');
        setSetupGuide(null);
        refreshStatus();
      } else {
        setAuthError(data.error || 'LinkedIn authentication was not completed.');
      }
    };

    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [refreshStatus]);

  const startLinkedInAuth = useCallback(async () => {
    setAuthError('');
    setSetupGuide(null);
    try {
      const res = await fetch('/api/auth/linkedin/url', { credentials: 'include' });
      const data = await res.json();

      if (!data.configured) {
        setOauthConfigured(false);
        setSetupGuide({
          message:
            data.message ||
            'LinkedIn sign-in is currently unavailable while credentials are being configured by the administrator.',
          redirectUris: data.redirectUris || {
            dev: 'https://ais-dev-hndlf7owxjtl3u5i7xunvt-731965770015.asia-northeast1.run.app/auth/callback',
            shared: 'https://ais-pre-hndlf7owxjtl3u5i7xunvt-731965770015.asia-northeast1.run.app/auth/callback',
          },
        });
        return;
      }

      setOauthConfigured(true);
      const w = 540;
      const h = 660;
      const left = window.screenX + Math.max(0, (window.outerWidth - w) / 2);
      const top = window.screenY + Math.max(0, (window.outerHeight - h) / 2);

      const popup = window.open(
        data.url,
        'ideabridge_linkedin_oauth',
        `width=${w},height=${h},left=${left},top=${top},resizable=yes,scrollbars=yes`,
      );
      if (!popup) {
        setAuthError('Popup was blocked by your browser. Please allow popups for this site and try again.');
        return;
      }
      popupRef.current = popup;
    } catch {
      setAuthError('Unable to initiate LinkedIn sign-in right now.');
    }
  }, []);

  const updateProfile = useCallback(
    async (payload: { linkedinProfileUrl?: string; phone?: string; headline?: string }) => {
      try {
        const res = await fetch('/api/auth/linkedin/profile', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) {
          return { ok: false, error: data.error || 'Unable to update profile.' };
        }
        setUser(data.user);
        return { ok: true };
      } catch {
        return { ok: false, error: 'Network error updating LinkedIn profile.' };
      }
    },
    [],
  );

  const logout = useCallback(async () => {
    try {
      await fetch('/api/auth/linkedin/logout', {
        method: 'POST',
        credentials: 'include',
      });
    } finally {
      setConnected(false);
      setUser(null);
    }
  }, []);

  const clearNotices = useCallback(() => {
    setAuthError('');
    setSetupGuide(null);
  }, []);

  return (
    <LinkedInAuthContext.Provider
      value={{
        user,
        connected,
        oauthConfigured,
        loading,
        authError,
        setupGuide,
        refreshStatus,
        startLinkedInAuth,
        updateProfile,
        logout,
        clearNotices,
      }}
    >
      {children}
    </LinkedInAuthContext.Provider>
  );
};

export function useLinkedInAuth(): LinkedInAuthContextValue {
  const ctx = useContext(LinkedInAuthContext);
  if (!ctx) {
    throw new Error('useLinkedInAuth must be used inside LinkedInAuthProvider');
  }
  return ctx;
}
