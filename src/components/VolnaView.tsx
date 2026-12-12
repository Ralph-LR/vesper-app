import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  ExternalLink,
  Heart,
  MapPin,
  MessageCircle,
  RotateCcw,
  Send,
  Star,
} from 'lucide-react';
import { Business, SiteStatus } from '../types';
import { NICHES, STATUS_META } from '../data/businesses';

interface VolnaViewProps {
  businesses: Business[];
  favorites: string[];
  onAddFavorite: (businessId: string) => void;
  onOpenBusiness: (business: Business) => void;
  onCopyPhone: (phone: string, companyName: string) => void;
  onOpenOffer: (business: Business, channel: 'whatsapp' | 'telegram') => void;
  onNotify: (message: string) => void;
}

type VolnaFilter = 'all' | 'no_site' | 'weak_site' | 'running_ads';

const VOLNA_FILTERS: { id: VolnaFilter; label: string }[] = [
  { id: 'all', label: 'Все' },
  { id: 'no_site', label: 'Нет сайта' },
  { id: 'weak_site', label: 'Слабый сайт' },
  { id: 'running_ads', label: 'Рекламируются' },
];

export const VolnaView: React.FC<VolnaViewProps> = ({
  businesses,
  favorites,
  onAddFavorite,
  onOpenBusiness,
  onCopyPhone,
  onOpenOffer,
  onNotify,
}) => {
  const [filter, setFilter] = useState<VolnaFilter>('all');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [direction, setDirection] = useState<'left' | 'right'>('right');
  const [copiedPhone, setCopiedPhone] = useState(false);

  const queue = useMemo(() => {
    if (filter === 'all') return businesses;
    if (filter === 'weak_site') {
      return businesses.filter((b) => b.status === 'weak_site' || b.status === 'broken_site');
    }
    return businesses.filter((b) => b.status === (filter as SiteStatus));
  }, [businesses, filter]);

  const currentBusiness = queue[currentIndex] ?? null;

  const currentAurora = useMemo(() => {
    if (!currentBusiness) return NICHES[0];
    return NICHES.find((n) => n.id === currentBusiness.niche) ?? NICHES[0];
  }, [currentBusiness]);

  const handleFilterChange = (next: VolnaFilter) => {
    setFilter(next);
    setCurrentIndex(0);
  };

  const handleFavoriteAndNext = useCallback(() => {
    if (!currentBusiness) return;
    setDirection('left');
    onAddFavorite(currentBusiness.id);
    onNotify(`«${currentBusiness.name}» добавлена в избранное`);
    setCurrentIndex((prev) => prev + 1);
  }, [currentBusiness, onAddFavorite, onNotify]);

  const handleSkipNext = useCallback(() => {
    if (!currentBusiness) return;
    setDirection('right');
    setCurrentIndex((prev) => prev + 1);
  }, [currentBusiness]);

  // Keyboard ArrowLeft / ArrowRight shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleFavoriteAndNext();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleSkipNext();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleFavoriteAndNext, handleSkipNext]);

  const handleCopy = () => {
    if (!currentBusiness) return;
    onCopyPhone(currentBusiness.phone, currentBusiness.name);
    setCopiedPhone(true);
    window.setTimeout(() => setCopiedPhone(false), 1700);
  };

  return (
    <div className="relative flex min-h-[calc(100vh-64px)] flex-col items-center justify-between overflow-hidden px-4 pb-10 pt-6 sm:px-6">
      {/* Ambient Full-Screen Aurora & Pulsing Sphere (smoothly shifting color by business niche, NO crude bottom sine waves) */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <div
          className="animate-vesper-orb absolute left-1/2 top-[46%] h-[560px] w-[560px] rounded-full blur-[130px] transition-colors duration-1000 sm:h-[680px] sm:w-[680px]"
          style={{
            background: `radial-gradient(circle at 40% 40%, ${currentAurora.auroraPrimary}52 0%, ${currentAurora.auroraSecondary}2E 42%, transparent 74%)`,
          }}
        />
        <div
          className="animate-vesper-drift absolute left-[28%] top-[34%] h-[380px] w-[380px] rounded-full blur-[120px] opacity-60 transition-colors duration-1000"
          style={{
            background: `radial-gradient(circle, ${currentAurora.auroraTertiary}44 0%, transparent 70%)`,
          }}
        />
        <div
          className="animate-vesper-drift absolute right-[22%] top-[52%] h-[340px] w-[340px] rounded-full blur-[120px] opacity-55 transition-colors duration-1000"
          style={{
            animationDelay: '-5s',
            background: `radial-gradient(circle, ${currentAurora.auroraSecondary}3D 0%, transparent 70%)`,
          }}
        />
      </div>

      {/* Top Compact Filter Bar */}
      <div className="relative z-10 flex w-full max-w-[680px] flex-col items-center gap-3">
        <div
          role="group"
          aria-label="Фильтр потока Волна"
          className="flex flex-wrap items-center justify-center gap-1 rounded-2xl border border-white/[0.09] bg-[#111116]/75 p-1 backdrop-blur-xl"
        >
          {VOLNA_FILTERS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleFilterChange(item.id)}
              className={`rounded-xl px-4 py-1.5 text-[13px] font-medium whitespace-nowrap transition-all duration-150 ${
                filter === item.id
                  ? 'bg-white text-[#08080A] shadow-sm'
                  : 'text-zinc-300 hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {currentBusiness && (
          <div className="flex items-center gap-2 text-[12.5px] text-zinc-400">
            <span>Поток под нишу:</span>
            <span className="font-medium text-zinc-200">{currentBusiness.nicheLabel}</span>
            <span aria-hidden="true" className="text-zinc-600">
              ·
            </span>
            <span className="font-mono tabular-nums text-zinc-400">
              {currentIndex + 1} / {queue.length}
            </span>
          </div>
        )}
      </div>

      {/* Center Stage: Large Frosted Glass Business Card */}
      <div className="relative z-10 my-6 flex w-full max-w-[660px] flex-1 items-center justify-center">
        <AnimatePresence mode="wait" custom={direction}>
          {currentBusiness ? (
            <motion.div
              key={currentBusiness.id}
              custom={direction}
              initial={{ opacity: 0, scale: 0.96, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{
                opacity: 0,
                x: direction === 'left' ? -120 : 120,
                rotate: direction === 'left' ? -3 : 3,
                transition: { duration: 0.22, ease: [0.16, 1, 0.3, 1] },
              }}
              transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
              className="w-full rounded-[28px] border border-white/[0.11] bg-[#111116]/78 p-6 shadow-[0_32px_90px_-20px_rgba(0,0,0,0.85)] backdrop-blur-2xl sm:p-8"
            >
              {/* Card Top Row */}
              <div className="flex items-start justify-between gap-4">
                <div className="flex min-w-0 items-center gap-4">
                  <div
                    className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-white/[0.12] bg-gradient-to-br ${currentBusiness.accentGradient} font-display text-[18px] font-bold text-white shadow-lg`}
                  >
                    {currentBusiness.monogram}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[12.5px] font-medium text-zinc-400">
                        {currentBusiness.nicheLabel}
                      </span>
                      <span aria-hidden="true" className="text-zinc-600">
                        ·
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono text-[13px] font-semibold tabular-nums text-white">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                        {currentBusiness.rating.toFixed(1)}
                      </span>
                      <span className="font-mono text-[12px] tabular-nums text-zinc-400">
                        ({currentBusiness.reviewCount} отзывов)
                      </span>
                    </div>
                    <h2 className="mt-1 font-display text-[22px] font-bold tracking-[-0.02em] text-white sm:text-[26px]">
                      {currentBusiness.name}
                    </h2>
                  </div>
                </div>

                <span
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1 text-[12px] font-medium whitespace-nowrap ${
                    STATUS_META[currentBusiness.status].colorClass
                  }`}
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: STATUS_META[currentBusiness.status].dotColor }}
                  />
                  {STATUS_META[currentBusiness.status].label}
                </span>
              </div>

              {/* Developer Pitch Block */}
              <div className="mt-6 rounded-2xl border border-white/[0.06] bg-white/[0.035] p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[12px] font-semibold text-[#7DD3FC]">
                    Задача для разработчика
                  </span>
                  <span className="font-mono text-[12px] tabular-nums text-zinc-400">
                    Ориентир чека: {currentBusiness.estimatedCheck}
                  </span>
                </div>
                <p className="mt-2.5 text-[15.5px] leading-[1.6] text-zinc-200">
                  {currentBusiness.howToHelp}
                </p>
                <div className="mt-3.5 flex flex-wrap items-center gap-2 text-[12.5px] text-zinc-400">
                  <span>Рекомендуемый формат:</span>
                  <span className="font-medium text-white">
                    {currentBusiness.recommendedFormat}
                  </span>
                </div>
              </div>

              {/* Address & Sources */}
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-[13.5px] text-zinc-300">
                <div className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 shrink-0 text-[#38BDF8]" />
                  <span>
                    <strong className="font-medium text-white">{currentBusiness.city}</strong>
                    {currentBusiness.district && `, ${currentBusiness.district}`}
                    <span className="text-zinc-400"> · {currentBusiness.address}</span>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenBusiness(currentBusiness)}
                  className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#7DD3FC] transition-colors hover:text-white whitespace-nowrap"
                >
                  Подробный разбор
                  <ExternalLink className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* Direct Contacts Bar */}
              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-5">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3.5 py-2 font-mono text-[13px] tabular-nums text-zinc-200 transition-colors hover:border-white/[0.16] hover:text-white"
                >
                  {currentBusiness.phone}
                  {copiedPhone ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="h-3.5 w-3.5 text-zinc-500" />
                  )}
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenOffer(currentBusiness, 'whatsapp')}
                    className="inline-flex h-10 items-center gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/12 px-4 text-[13px] font-medium text-emerald-300 transition-colors hover:border-emerald-400/50 hover:bg-emerald-500/20 whitespace-nowrap"
                  >
                    <MessageCircle className="h-4 w-4" />
                    WhatsApp
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenOffer(currentBusiness, 'telegram')}
                    className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#38BDF8]/30 bg-[#3B82F6]/16 px-4 text-[13px] font-medium text-[#7DD3FC] transition-colors hover:border-[#38BDF8]/55 hover:bg-[#3B82F6]/28 whitespace-nowrap"
                  >
                    <Send className="h-4 w-4" />
                    Telegram
                  </button>
                </div>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="volna-empty"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              className="w-full rounded-[28px] border border-white/[0.1] bg-[#111116]/82 p-10 text-center backdrop-blur-2xl"
            >
              <h2 className="font-display text-[22px] font-bold text-white">
                Вы просмотрели всю подборку
              </h2>
              <p className="mt-2 text-[14.5px] text-zinc-400">
                В этом фильтре закончились компании. Можно запустить поток сначала или переключиться на «Все».
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setCurrentIndex(0)}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#3B82F6] px-5 py-2.5 text-[14px] font-medium text-white transition-colors hover:bg-[#2563EB]"
                >
                  <RotateCcw className="h-4 w-4" />
                  Запустить сначала
                </button>
                {filter !== 'all' && (
                  <button
                    type="button"
                    onClick={() => handleFilterChange('all')}
                    className="rounded-xl border border-white/[0.12] bg-white/[0.04] px-5 py-2.5 text-[14px] font-medium text-zinc-200 transition-colors hover:bg-white/[0.08]"
                  >
                    Показать все ниши
                  </button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Bottom Two Large Action Buttons: «В избранное (←)» and «Пропустить (→)» */}
      <div className="relative z-10 flex w-full max-w-[660px] flex-col gap-3 sm:flex-row">
        <button
          type="button"
          disabled={!currentBusiness}
          onClick={handleFavoriteAndNext}
          className="group flex h-14 flex-1 items-center justify-center gap-3 rounded-2xl border border-[#38BDF8]/35 bg-[#3B82F6]/20 px-6 font-display text-[15px] font-semibold text-white shadow-[0_12px_36px_-10px_rgba(59,130,246,0.5)] backdrop-blur-xl transition-all duration-150 hover:border-[#38BDF8]/65 hover:bg-[#3B82F6]/32 active:scale-[0.98] disabled:opacity-40"
        >
          <Heart
            className={`h-5 w-5 transition-transform duration-150 group-hover:scale-110 ${
              currentBusiness && favorites.includes(currentBusiness.id)
                ? 'fill-rose-400 text-rose-400'
                : 'text-[#7DD3FC]'
            }`}
          />
          <span>В избранное</span>
          <span className="inline-flex items-center gap-1 rounded-md border border-white/[0.14] bg-white/[0.08] px-2 py-0.5 font-mono text-[11px] text-zinc-200">
            <ArrowLeft className="h-3 w-3" />
          </span>
        </button>

        <button
          type="button"
          disabled={!currentBusiness}
          onClick={handleSkipNext}
          className="group flex h-14 flex-1 items-center justify-center gap-3 rounded-2xl border border-white/[0.1] bg-[#111116]/85 px-6 font-display text-[15px] font-semibold text-zinc-200 backdrop-blur-xl transition-all duration-150 hover:border-white/[0.2] hover:bg-[#191922] hover:text-white active:scale-[0.98] disabled:opacity-40"
        >
          <span>Пропустить</span>
          <span className="inline-flex items-center gap-1 rounded-md border border-white/[0.12] bg-white/[0.06] px-2 py-0.5 font-mono text-[11px] text-zinc-400 group-hover:text-zinc-200">
            <ArrowRight className="h-3 w-3" />
          </span>
        </button>
      </div>
    </div>
  );
};
