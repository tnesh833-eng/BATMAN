import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Compass, Sparkles, X } from 'lucide-react';
import { useLanguage } from '../lib/i18n';

const WELCOME_SESSION_KEY = 'ideabridge_welcome_popup_shown';

interface WelcomeRequirementModalProps {
  currentPath: string;
  onSubmitRequirement: () => void;
}

export const WelcomeRequirementModal: React.FC<WelcomeRequirementModalProps> = ({
  currentPath,
  onSubmitRequirement,
}) => {
  const [open, setOpen] = useState(false);
  const { t } = useLanguage();
  const w = t.welcome;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (currentPath === '/admin' || currentPath === '/project-requirement') return;

    try {
      if (window.sessionStorage.getItem(WELCOME_SESSION_KEY) === '1') {
        return;
      }
    } catch {
      return;
    }

    const timer = window.setTimeout(() => {
      try {
        if (window.sessionStorage.getItem(WELCOME_SESSION_KEY) === '1') return;
        window.sessionStorage.setItem(WELCOME_SESSION_KEY, '1');
      } catch {
        // ignore storage denial
      }
      setOpen(true);
    }, 3200);

    return () => window.clearTimeout(timer);
  }, [currentPath]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const handleClose = () => {
    try {
      window.sessionStorage.setItem(WELCOME_SESSION_KEY, '1');
    } catch {
      // ignore
    }
    setOpen(false);
  };

  const handleOpenForm = () => {
    handleClose();
    onSubmitRequirement();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 bg-[#0B1320]/65 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={handleClose}
          role="dialog"
          aria-modal="true"
          aria-labelledby="welcome-modal-heading"
        >
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.97 }}
            transition={{ duration: 0.25 }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-xl bg-[#F7F9FC] border border-[#DCE3EE] rounded-2xl shadow-2xl overflow-hidden"
          >
            {/* Accent Top Strip */}
            <div className="bg-[#0B1320] px-6 py-4 flex items-center justify-between gap-4">
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[#2DD4BF]">
                <Sparkles className="w-4 h-4" aria-hidden="true" />
                <span>{w.badge}</span>
              </div>
              <button
                type="button"
                onClick={handleClose}
                aria-label={w.closeLabel}
                className="p-1.5 rounded-lg text-[#CBD5E1] hover:bg-[#1E293B] hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 sm:p-8 space-y-6">
              <div className="space-y-3">
                <h2
                  id="welcome-modal-heading"
                  className="font-display text-2xl sm:text-3xl font-semibold text-[#0F172A] leading-snug"
                >
                  {w.heading}
                </h2>
                <p className="text-sm sm:text-base text-[#475569] leading-relaxed">
                  {w.description}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleOpenForm}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-[#0F766E] text-white text-sm font-semibold hover:bg-[#115E59] transition-colors shadow-sm cursor-pointer"
                >
                  <span>{w.ctaPrimary}</span>
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={handleClose}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl border border-[#CBD5E1] bg-white text-[#0F172A] text-sm font-semibold hover:bg-[#EEF3F8] transition-colors cursor-pointer"
                >
                  <Compass className="w-4 h-4 shrink-0 text-[#0F766E]" aria-hidden="true" />
                  <span>{w.ctaSecondary}</span>
                </button>
              </div>

              <p className="text-[11px] text-[#64748B] text-center">{w.note}</p>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
