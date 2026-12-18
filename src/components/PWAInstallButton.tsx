import React, { useEffect, useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

// Capture the install prompt as early as possible. The event can fire before
// React mounts the button, so we keep a module-level cache and notify listeners.
let capturedPrompt: BeforeInstallPromptEvent | null = null;
const promptListeners = new Set<(prompt: BeforeInstallPromptEvent | null) => void>();

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    capturedPrompt = event as BeforeInstallPromptEvent;
    promptListeners.forEach((listener) => listener(capturedPrompt));
  });

  window.addEventListener('appinstalled', () => {
    capturedPrompt = null;
    promptListeners.forEach((listener) => listener(null));
  });
}

const detectStandalone = (): boolean => {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: window-controls-overlay)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
};

const detectIOS = (): boolean => {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent.toLowerCase();
  const isAppleMobile = /iphone|ipad|ipod/.test(ua);
  const isIPadOS = window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1;
  return isAppleMobile || isIPadOS;
};

const detectAndroid = (): boolean => {
  if (typeof window === 'undefined') return false;
  return /android/i.test(window.navigator.userAgent);
};

export const PWAInstallButton: React.FC = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(capturedPrompt);
  const [isInstalled, setIsInstalled] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isAndroid, setIsAndroid] = useState(false);

  useEffect(() => {
    setIsInstalled(detectStandalone());
    setIsIOS(detectIOS());
    setIsAndroid(detectAndroid());

    const handlePromptChange = (prompt: BeforeInstallPromptEvent | null) => {
      setDeferredPrompt(prompt);
      if (!prompt) {
        setIsInstalled(detectStandalone());
      }
    };

    promptListeners.add(handlePromptChange);
    if (capturedPrompt) setDeferredPrompt(capturedPrompt);

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      setShowGuide(false);
    };
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      promptListeners.delete(handlePromptChange);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const install = async () => {
    if (!deferredPrompt) {
      setShowGuide(true);
      return;
    }
    try {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      // A captured beforeinstallprompt event can only be prompted once.
      capturedPrompt = null;
      setDeferredPrompt(null);
      if (outcome === 'accepted') {
        setIsInstalled(true);
      }
    } catch {
      capturedPrompt = null;
      setDeferredPrompt(null);
      setShowGuide(true);
    }
  };

  if (isInstalled) return null;

  const steps = isIOS
    ? [
        'Tap the Share button in the Safari toolbar.',
        'Scroll down and tap "Add to Home Screen".',
        'Tap "Add" in the top-right corner to finish installing.',
      ]
    : isAndroid
    ? [
        'Open the browser menu (⋮) in the top-right corner.',
        'Tap "Install app" or "Add to Home screen".',
        'Confirm with "Install" / "Add" to place ideabridge-mate on your home screen.',
      ]
    : [
        'Look for the install icon (a monitor with a down arrow) in the browser address bar and click it.',
        'Or open the browser menu (⋮ / ⋯) and choose "Install ideabridge-mate…" or "Apps → Install this site as an app".',
        'In Chrome you can also use "Cast, save, and share → Install page as app".',
      ];

  return (
    <>
      <button
        type="button"
        onClick={install}
        className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold tracking-wide rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          deferredPrompt
            ? 'text-white bg-[#0F766E] hover:bg-[#115E59] shadow-sm'
            : 'text-[#0F766E] border border-[#0F766E]/35 bg-[#EEF3F8] hover:bg-[#DCE3EE]'
        }`}
        title="Install ideabridge-mate App"
      >
        {deferredPrompt ? (
          <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
        ) : (
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
        )}
        <span>Install App</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-[#0B1320]/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-title"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl border border-[#DCE3EE] space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-[#EEF3F8] text-[#0F766E] flex items-center justify-center">
                  {isIOS ? <Share className="w-4 h-4" /> : <Smartphone className="w-4 h-4" />}
                </span>
                <h3 id="pwa-install-title" className="font-display text-lg font-semibold text-[#0F172A]">
                  Install ideabridge-mate
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install instructions"
                className="p-1 rounded-lg text-[#64748B] hover:text-[#0F172A] hover:bg-[#EEF3F8] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-sm text-[#475569] leading-relaxed">
              Install ideabridge-mate as an app on your device for quick access, full-screen use, and offline-ready loading.
            </p>

            <ol className="space-y-2.5 text-sm text-[#334155] list-decimal list-inside">
              {steps.map((step) => (
                <li key={step} className="leading-relaxed">
                  {step}
                </li>
              ))}
            </ol>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full rounded-xl bg-[#0F766E] py-2.5 text-xs font-semibold text-white hover:bg-[#115E59] cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};
