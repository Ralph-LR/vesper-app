import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowUpRight, X } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { TelegramLogo } from './BrandIcons';
import { RALPH_TELEGRAM_URL, RalphCardFace } from './RalphBusinessCard';

interface FounderCardModalProps {
  open: boolean;
  onClose: () => void;
}

export const FounderCardModal: React.FC<FounderCardModalProps> = ({
  open,
  onClose,
}) => {
  const { language } = useLanguage();
  const isEn = language === 'en';

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={isEn ? 'VesperX Founder Card — Ralph' : 'Визитка основателя VesperX — Ralph'}
          className="fixed inset-0 z-[145] flex items-center justify-center p-4 sm:p-6"
        >
          {/* Deep blurred backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/84 backdrop-blur-md"
          />

          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.95 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 flex w-full max-w-[440px] flex-col items-center"
          >
            {/* Subtle close control above top-right of card */}
            <div className="mb-3 flex w-full items-center justify-end">
              <button
                type="button"
                onClick={onClose}
                aria-label={isEn ? 'Close card' : 'Закрыть карточку'}
                className="flex h-8.5 w-8.5 cursor-pointer items-center justify-center rounded-full border border-white/[0.1] bg-white/[0.04] text-neutral-400 transition-colors hover:border-white/[0.2] hover:bg-white/[0.1] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Minimal dark glass Easter Egg card */}
            <RalphCardFace />

            {/* Telegram CTA directly below card */}
            <div className="mt-5 flex w-full flex-col items-center gap-2.5">
              <a
                href={RALPH_TELEGRAM_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10.5 cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#0088cc]/30 bg-[#0088cc]/15 px-5 text-[13.5px] font-semibold text-[#38bdf8] backdrop-blur-xl transition-all hover:border-[#0088cc]/50 hover:bg-[#0088cc]/25 active:scale-[0.98]"
              >
                <TelegramLogo className="h-4 w-4 text-[#38bdf8]" />
                <span>{isEn ? 'Open Telegram' : 'Перейти в Telegram'}</span>
                <ArrowUpRight className="h-3.5 w-3.5 text-[#38bdf8]/80" />
              </a>
              <p className="text-[11.5px] text-neutral-500">
                {isEn
                  ? 'Press Esc or click outside to close'
                  : 'Нажмите Esc или вне карточки, чтобы закрыть'}
              </p>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
