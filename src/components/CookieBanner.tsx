import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Cookie } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';

export const COOKIE_CONSENT_KEY = 'vesperx_cookies_accepted';
export const COOKIE_RESET_EVENT = 'vesperx-cookie-reset';

export function triggerCookieSettingsReset(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(COOKIE_CONSENT_KEY);
  } catch {
    // ignore storage errors
  }
  window.dispatchEvent(new Event(COOKIE_RESET_EVENT));
}

interface CookieBannerProps {
  onOpenPrivacy: () => void;
}

export const CookieBanner: React.FC<CookieBannerProps> = ({ onOpenPrivacy }) => {
  const { copy } = useLanguage();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const syncVisibility = () => {
      try {
        const saved = window.localStorage.getItem(COOKIE_CONSENT_KEY);
        setVisible(saved !== 'true');
      } catch {
        setVisible(true);
      }
    };

    syncVisibility();
    window.addEventListener(COOKIE_RESET_EVENT, syncVisibility);
    return () => window.removeEventListener(COOKIE_RESET_EVENT, syncVisibility);
  }, []);

  const handleAccept = () => {
    setVisible(false);
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(COOKIE_CONSENT_KEY, 'true');
    } catch {
      // ignore storage errors
    }
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.aside
          role="region"
          aria-label={copy.cookie.ariaLabel}
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 12 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="fixed bottom-20 left-3 right-3 z-[120] rounded-2xl border border-[#27272a] bg-[#121212] p-3.5 shadow-[0_20px_50px_rgba(0,0,0,0.88)] sm:left-auto sm:right-5 sm:w-[390px] md:bottom-5"
        >
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#27272a] bg-[#09090b] text-zinc-300">
              <Cookie className="h-4 w-4" />
            </span>

            <div className="min-w-0 flex-1">
              <p className="text-[12.5px] leading-snug text-zinc-200">
                {copy.cookie.message}{' '}
                <button
                  type="button"
                  onClick={onOpenPrivacy}
                  className="cursor-pointer font-medium text-white underline decoration-white/30 underline-offset-4 transition-colors hover:decoration-white"
                >
                  {copy.cookie.privacyLink}
                </button>
              </p>

              <div className="mt-2.5 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={handleAccept}
                  className="inline-flex h-8 cursor-pointer items-center justify-center rounded-lg bg-white px-3.5 text-[12px] font-semibold text-black transition-colors hover:bg-zinc-200 active:scale-[0.98]"
                >
                  {copy.cookie.acceptBtn}
                </button>
              </div>
            </div>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
};
