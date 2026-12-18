import React, { useEffect, useRef, useState } from 'react';

const SPLASH_SESSION_KEY = 'ideabridge_splash_shown';
const SPLASH_GIF_SRC = '/assets/aistudio/IdeaBridge_Logo_Formation_Animation__1__2230d358.gif';
// Exact 1-cycle duration of the 12-frame GIF (12 * 180ms = 2160ms)
const GIF_PLAY_DURATION_MS = 2160;
const FADE_DURATION_MS = 500;
const LOAD_FALLBACK_TIMEOUT_MS = 2500;
const MAX_SPLASH_TIMEOUT_MS = 5000;

function shouldShowSplashOnMount(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.sessionStorage.getItem(SPLASH_SESSION_KEY) !== '1';
  } catch {
    return false;
  }
}

export const StartupSplash: React.FC = () => {
  const [visible, setVisible] = useState<boolean>(() => shouldShowSplashOnMount());
  const [gifLoaded, setGifLoaded] = useState(false);
  const [fading, setFading] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);

  // Mark session flag once and enforce hard upper bound timeout
  useEffect(() => {
    if (!visible) return;

    try {
      window.sessionStorage.setItem(SPLASH_SESSION_KEY, '1');
    } catch {
      // Ignore storage restrictions
    }

    if (imgRef.current?.complete && imgRef.current.naturalWidth > 0) {
      setGifLoaded(true);
    }

    const hardCapTimer = window.setTimeout(() => {
      setFading(true);
    }, MAX_SPLASH_TIMEOUT_MS);

    return () => {
      window.clearTimeout(hardCapTimer);
    };
  }, [visible]);

  // Fallback timeout if the GIF fails or stalls before loading
  useEffect(() => {
    if (!visible || gifLoaded) return;

    const loadFallbackTimer = window.setTimeout(() => {
      setFading(true);
    }, LOAD_FALLBACK_TIMEOUT_MS);

    return () => {
      window.clearTimeout(loadFallbackTimer);
    };
  }, [visible, gifLoaded]);

  // Once the GIF is loaded, play through once then smoothly fade out
  useEffect(() => {
    if (!visible || !gifLoaded) return;

    const playOnceTimer = window.setTimeout(() => {
      setFading(true);
    }, GIF_PLAY_DURATION_MS);

    return () => {
      window.clearTimeout(playOnceTimer);
    };
  }, [visible, gifLoaded]);

  // Unmount cleanly after fade-out completes
  useEffect(() => {
    if (!visible || !fading) return;

    const hideTimer = window.setTimeout(() => {
      setVisible(false);
    }, FADE_DURATION_MS);

    return () => {
      window.clearTimeout(hideTimer);
    };
  }, [visible, fading]);

  if (!visible) return null;

  return (
    <div
      role="status"
      aria-label="Loading IDEA BRIDGE"
      className={`fixed inset-0 z-50 bg-white flex items-center justify-center transition-opacity duration-500 ease-out ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <img
        ref={imgRef}
        src={SPLASH_GIF_SRC}
        alt="IDEA BRIDGE startup animation"
        onLoad={() => setGifLoaded(true)}
        onError={() => setFading(true)}
        decoding="sync"
        className="w-[180px] sm:w-[230px] md:w-[270px] lg:w-[300px] max-w-[70vw] max-h-[70vh] h-auto object-contain select-none"
      />
    </div>
  );
};
