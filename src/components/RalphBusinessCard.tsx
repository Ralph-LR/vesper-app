import React, { useRef, useState } from 'react';
import {
  ArrowUpRight,
  Globe,
  MessageSquare,
  Search,
  Sparkles,
} from 'lucide-react';
import { ActiveTab } from '../types';
import { useLanguage } from '../contexts/LanguageContext';
import { TelegramLogo } from './BrandIcons';
import { VesperLogoGlyph } from './VesperLogo';

export const RALPH_TELEGRAM_URL = 'https://t.me/ralphnco';
export const RALPH_WEBSITE_URL = 'https://vesperx.ru';

export function isRalphIdentity(name?: string, username?: string): boolean {
  const cleanName = (name ?? '').trim().toLowerCase();
  const cleanUsername = (username ?? '').replace(/^@+/, '').trim().toLowerCase();
  return cleanName === 'ralph' || cleanUsername === 'ralph';
}

const PAPER_NOISE_DATA_URI =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180' viewBox='0 0 180 180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.88' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='180' height='180' filter='url(%23n)' opacity='1'/%3E%3C/svg%3E\")";

export interface RalphBusinessCardProps {
  onSelectTab: (tab: ActiveTab) => void;
  onOpenModal?: () => void;
  onOpenPortfolio?: () => void;
  className?: string;
}

/**
 * Standalone, always-visible glassmorphic founder business card for Ralph (VesperX).
 * Mounted unconditionally above the Footer so search filters or empty results never hide it.
 */
export const RalphBusinessCard: React.FC<RalphBusinessCardProps> = ({
  onSelectTab,
  onOpenModal,
  onOpenPortfolio,
  className = '',
}) => {
  const { language } = useLanguage();
  const isEn = language === 'en';

  const handleNavigate = (tab: ActiveTab) => {
    onSelectTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <section
      aria-label={isEn ? 'Ralph — VesperX Founder Card' : 'Визитка основателя VesperX — Ralph'}
      className={`relative z-10 mx-auto w-full max-w-[1440px] px-4 pb-6 pt-4 sm:px-6 lg:px-8 ${className}`}
    >
      <div
        className="group relative overflow-hidden rounded-[22px] border border-white/[0.1] bg-[#0b0b0e]/85 p-5 backdrop-blur-2xl transition-colors duration-300 hover:border-white/[0.16] sm:p-6 lg:p-7"
        style={{
          boxShadow:
            'inset 0 1px 0 0 rgba(255,255,255,0.1), inset 0 -1px 0 0 rgba(255,255,255,0.025), 0 24px 60px -28px rgba(0,0,0,0.9)',
        }}
      >
        {/* Subtle matte grain & soft silver ambient highlight */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.055] mix-blend-overlay"
          style={{ backgroundImage: PAPER_NOISE_DATA_URI }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-20 -top-24 h-56 w-56 rounded-full bg-white/[0.045] blur-3xl transition-opacity duration-500 group-hover:opacity-100"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 right-0 h-48 w-64 rounded-full bg-white/[0.025] blur-3xl"
        />

        <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          {/* Left: Identity & Positioning */}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onOpenModal}
                disabled={!onOpenModal}
                className="group/id inline-flex items-center gap-3 text-left disabled:cursor-default"
                title={isEn ? 'Open interactive card' : 'Открыть интерактивную визитку'}
              >
                {/* Monogram / Logo emblem */}
                <span
                  aria-hidden="true"
                  className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/[0.14] bg-gradient-to-br from-white/[0.1] via-[#141418] to-[#09090b] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.22)] transition-transform duration-200 group-hover/id:scale-[1.03]"
                >
                  <VesperLogoGlyph className="h-5 w-5" />
                  <span className="absolute -bottom-1 -right-1 flex h-4.5 w-4.5 items-center justify-center rounded-md border border-white/[0.18] bg-[#0d0d10] font-mono text-[9px] font-bold leading-none text-white">
                    R
                  </span>
                </span>

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-[19px] font-bold tracking-[0.12em] text-white sm:text-[21px]">
                      RALPH
                    </span>
                    <span className="inline-flex items-center rounded-md border border-white/[0.14] bg-white/[0.06] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-neutral-200">
                      CEO / Founder
                    </span>
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[11px] text-neutral-400">
                    <span className="text-neutral-300">VESPERX</span>
                    <span aria-hidden="true" className="text-neutral-600">
                      ·
                    </span>
                    <span>Founder &amp; Product Architect</span>
                  </div>
                </div>
              </button>
            </div>

            <p className="mt-3.5 max-w-[600px] text-[13px] leading-relaxed text-neutral-400 sm:text-[13.5px]">
              {isEn
                ? 'Creator of VesperX — a lead discovery, outreach scripting, and deal CRM platform built for web developers and studios.'
                : 'Создатель VesperX — платформы поиска бизнесов без сайта, скриптов продаж и CRM-сделок для веб-разработчиков и студий.'}
            </p>
          </div>

          {/* Right: Quick Action Links */}
          <div className="flex w-full flex-col gap-2 sm:flex-row sm:flex-wrap lg:w-auto lg:max-w-[440px] lg:justify-end">
            <a
              href={RALPH_TELEGRAM_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl border border-[#0088cc]/35 bg-[#0088cc]/15 px-3.5 text-[12.5px] font-semibold text-[#38bdf8] transition-all hover:border-[#0088cc]/55 hover:bg-[#0088cc]/25 active:scale-[0.98]"
            >
              <TelegramLogo className="h-3.5 w-3.5 shrink-0 text-[#38bdf8]" />
              <span>Telegram</span>
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0 opacity-80" />
            </a>

            {onOpenPortfolio ? (
              <button
                type="button"
                onClick={onOpenPortfolio}
                className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl border border-white/[0.12] bg-white/[0.04] px-3.5 text-[12.5px] font-medium text-neutral-200 transition-all hover:border-white/[0.22] hover:bg-white/[0.09] hover:text-white active:scale-[0.98]"
              >
                <Globe className="h-3.5 w-3.5 shrink-0 text-neutral-400" />
                <span>{isEn ? 'Website / Portfolio' : 'Сайт / Портфолио'}</span>
              </button>
            ) : (
              <a
                href={RALPH_WEBSITE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl border border-white/[0.12] bg-white/[0.04] px-3.5 text-[12.5px] font-medium text-neutral-200 transition-all hover:border-white/[0.22] hover:bg-white/[0.09] hover:text-white active:scale-[0.98]"
              >
                <Globe className="h-3.5 w-3.5 shrink-0 text-neutral-400" />
                <span>vesperx.ru</span>
                <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-neutral-500" />
              </a>
            )}

            <button
              type="button"
              onClick={() => handleNavigate('search')}
              className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl border border-white/[0.1] bg-white/[0.03] px-3.5 text-[12.5px] font-medium text-neutral-300 transition-all hover:border-white/[0.2] hover:bg-white/[0.08] hover:text-white active:scale-[0.98]"
            >
              <Search className="h-3.5 w-3.5 shrink-0 text-neutral-400" />
              <span>{isEn ? 'Search' : 'Поиск'}</span>
            </button>

            <button
              type="button"
              onClick={() => handleNavigate('chats')}
              className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl border border-white/[0.1] bg-white/[0.03] px-3.5 text-[12.5px] font-medium text-neutral-300 transition-all hover:border-white/[0.2] hover:bg-white/[0.08] hover:text-white active:scale-[0.98]"
            >
              <MessageSquare className="h-3.5 w-3.5 shrink-0 text-neutral-400" />
              <span>{isEn ? 'Chats' : 'Чаты'}</span>
            </button>
          </div>
        </div>

        {/* Bottom neat attribution row */}
        <div className="relative z-10 mt-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-white/[0.07] pt-3.5 text-[11.5px] text-neutral-500">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            {onOpenModal ? (
              <button
                type="button"
                onClick={onOpenModal}
                className="inline-flex cursor-pointer items-center gap-1.5 text-neutral-400 transition-colors hover:text-white"
              >
                <Sparkles className="h-3 w-3 shrink-0 text-neutral-500" />
                <span>{isEn ? 'Created by Ralph' : 'Создано Ralph'}</span>
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-neutral-400">
                <Sparkles className="h-3 w-3 shrink-0 text-neutral-500" />
                <span>{isEn ? 'Created by Ralph' : 'Создано Ralph'}</span>
              </span>
            )}
            <span aria-hidden="true" className="text-neutral-700">
              ·
            </span>
            <a
              href={RALPH_WEBSITE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono text-neutral-400 transition-colors hover:text-white"
            >
              vesperx.ru
            </a>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <a
              href={RALPH_TELEGRAM_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono text-neutral-400 transition-colors hover:text-white"
            >
              @ralphnco
            </a>
            {onOpenModal && (
              <button
                type="button"
                onClick={onOpenModal}
                className="text-neutral-400 transition-colors hover:text-white"
              >
                {isEn ? '3D Card' : 'Открыть карточку'}
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

/**
 * Interactive 3D tilt business card face reused inside FounderCardModal.
 */
export const RalphCardFace: React.FC = () => {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [tilt, setTilt] = useState({ rotateX: 0, rotateY: 0, glareX: 50, glareY: 35, active: false });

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
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.075] mix-blend-overlay"
          style={{ backgroundImage: PAPER_NOISE_DATA_URI }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(145deg, rgba(255,255,255,0.035) 0%, rgba(255,255,255,0) 46%, rgba(0,0,0,0.28) 100%)',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-300"
          style={{
            opacity: tilt.active ? 1 : 0.35,
            background: `radial-gradient(circle 230px at ${tilt.glareX}% ${tilt.glareY}%, rgba(255,255,255,0.095) 0%, rgba(255,255,255,0.02) 45%, transparent 72%)`,
          }}
        />

        <div className="relative z-10 flex h-full flex-col justify-between">
          <div className="flex items-center justify-between gap-4 font-mono text-[10.5px] tracking-[0.18em] text-neutral-400 sm:text-[11px]">
            <span className="inline-flex items-center gap-2 font-semibold text-neutral-200">
              <span
                aria-hidden="true"
                className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-white/15 bg-white/[0.06] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.2)]"
              >
                <VesperLogoGlyph className="h-3 w-3" />
              </span>
              <span>VESPERX</span>
            </span>
            <a
              href={RALPH_WEBSITE_URL}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="tracking-[0.08em] text-neutral-400 transition-colors hover:text-white"
            >
              vesperx.ru
            </a>
          </div>

          <div className="my-auto py-2 text-center">
            <h2 className="font-display text-[22px] font-bold tracking-[0.08em] text-white sm:text-[26px]">
              Ralph
            </h2>
            <p className="mt-1.5 font-display text-[14px] font-semibold italic tracking-[0.02em] text-neutral-200 sm:text-[15.5px]">
              I&apos;m CEO, Bitch.
            </p>
          </div>

          <div className="flex items-end justify-between gap-3">
            <span className="text-[11px] tracking-[0.02em] text-neutral-500 sm:text-[11.5px]">
              Founder &amp; Product Architect
            </span>
            <a
              href={RALPH_TELEGRAM_URL}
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
  );
};
