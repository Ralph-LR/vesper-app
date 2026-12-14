import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowUpRight, X } from 'lucide-react';
import { TelegramLogo } from './BrandIcons';

interface FounderCardModalProps {
  open: boolean;
  onClose: () => void;
}

const PAPER_NOISE_DATA_URI =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180' viewBox='0 0 180 180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.88' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='180' height='180' filter='url(%23n)' opacity='1'/%3E%3C/svg%3E\")";

export const FounderCardModal: React.FC<FounderCardModalProps> = ({ open, onClose }) => {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [tilt, setTilt] = useState({ rotateX: 0, rotateY: 0, glareX: 50, glareY: 35, active: false });

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) {
      setTilt({ rotateX: 0, rotateY: 0, glareX: 50, glareY: 35, active: false });
    }
  }, [open]);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const rotateY = (px - 0.5) * 16;
    const rotateX = (0.5 - py) * 14;
    setTilt({
      rotateX,
      rotateY,
      glareX: Math.round(px * 100),
      glareY: Math.round(py * 100),
      active: true,
    });
  };

  const handleMouseLeave = () => {
    setTilt({ rotateX: 0, rotateY: 0, glareX: 50, glareY: 35, active: false });
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Визитка основателя VesperX"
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
                aria-label="Закрыть визитку"
                className="flex h-8.5 w-8.5 items-center justify-center rounded-full border border-white/[0.1] bg-white/[0.04] text-neutral-400 transition-colors hover:border-white/[0.2] hover:bg-white/[0.1] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* 3D Tilt Perspective Stage */}
            <div
              className="w-full"
              style={{ perspective: '1100px' }}
              onMouseMove={handleMouseMove}
              onMouseLeave={handleMouseLeave}
            >
              <div
                ref={cardRef}
                className="relative aspect-[1.75/1] w-full min-h-[214px] overflow-hidden rounded-[18px] bg-[#0B0B0D] p-5 sm:p-6"
                style={{
                  border: '1px solid rgba(255,255,255,0.12)',
                  transform: `rotateX(${tilt.rotateX.toFixed(2)}deg) rotateY(${tilt.rotateY.toFixed(2)}deg)`,
                  transition: tilt.active
                    ? 'transform 90ms cubic-bezier(0.22, 1, 0.36, 1)'
                    : 'transform 420ms cubic-bezier(0.16, 1, 0.3, 1)',
                  transformStyle: 'preserve-3d',
                  boxShadow:
                    'inset 0 1px 0 0 rgba(255,255,255,0.12), inset 0 -1px 0 0 rgba(255,255,255,0.03), 0 36px 90px -22px rgba(0,0,0,0.96), 0 0 0 1px rgba(0,0,0,0.65)',
                }}
              >
                {/* Matte fine paper grain texture */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 opacity-[0.075] mix-blend-overlay"
                  style={{ backgroundImage: PAPER_NOISE_DATA_URI }}
                />

                {/* Subtle matte carbon tonal depth */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background:
                      'linear-gradient(145deg, rgba(255,255,255,0.035) 0%, rgba(255,255,255,0) 46%, rgba(0,0,0,0.28) 100%)',
                  }}
                />

                {/* Cursor-reactive subtle metallic light sheen */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 transition-opacity duration-300"
                  style={{
                    opacity: tilt.active ? 1 : 0.35,
                    background: `radial-gradient(circle 230px at ${tilt.glareX}% ${tilt.glareY}%, rgba(255,255,255,0.095) 0%, rgba(255,255,255,0.02) 45%, transparent 72%)`,
                  }}
                />

                {/* Business Card Inner Typography Layout */}
                <div className="relative z-10 flex h-full flex-col justify-between">
                  {/* Top Row */}
                  <div className="flex items-center justify-between gap-4 font-mono text-[10.5px] tracking-[0.18em] text-neutral-400 sm:text-[11px]">
                    <span className="font-semibold text-neutral-200">VESPERX</span>
                    <span className="tracking-[0.08em] text-neutral-400">vesperx.ru</span>
                  </div>

                  {/* Center Focal Block */}
                  <div className="my-auto py-2 text-center">
                    <h2 className="font-display text-[21px] font-bold tracking-[0.14em] text-white sm:text-[24px]">
                      ROMAN SEKRETEV
                    </h2>
                    <p className="mt-1.5 font-display text-[13.5px] font-semibold italic tracking-[0.02em] text-neutral-200 sm:text-[14.5px]">
                      I&apos;m CEO, bitch.
                    </p>
                  </div>

                  {/* Bottom Row */}
                  <div className="flex items-end justify-between gap-3">
                    <span className="text-[11px] tracking-[0.02em] text-neutral-500 sm:text-[11.5px]">
                      Founder &amp; Product Architect
                    </span>
                    <a
                      href="https://t.me/ralphnco"
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="font-mono text-[11.5px] font-medium text-neutral-300 transition-colors hover:text-white sm:text-[12px]"
                    >
                      @ralphnco
                    </a>
                  </div>
                </div>
              </div>
            </div>

            {/* Action Button Below Card */}
            <div className="mt-5 flex flex-col items-center gap-2.5">
              <a
                href="https://t.me/ralphnco"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10.5 items-center justify-center gap-2 rounded-xl border border-white/[0.12] bg-white/[0.06] px-5 text-[13.5px] font-semibold text-white shadow-[inset_0_1px_0_0_rgba(255,255,255,0.1)] backdrop-blur-xl transition-all hover:border-white/[0.24] hover:bg-white/[0.12] active:scale-[0.98]"
              >
                <TelegramLogo className="h-4 w-4 text-[#29A9EB]" />
                <span>Написать в Telegram</span>
                <ArrowUpRight className="h-3.5 w-3.5 text-neutral-400" />
              </a>
              <p className="text-[11.5px] text-neutral-500">
                Нажмите Esc или вне карточки, чтобы закрыть
              </p>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
