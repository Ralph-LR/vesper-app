import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Heart,
  MessageCircle,
  RotateCcw,
  Send,
  Star,
} from 'lucide-react';
import { Business, UserProfile } from '../types';
import { computeLeadPriority, STATUS_META } from '../data/businesses';
import { generateInstantOffer } from '../data/offers';

interface VolnaViewProps {
  businesses: Business[];
  favorites: string[];
  profile: UserProfile;
  onAddFavorite: (businessId: string) => void;
  onAddToDeals: (business: Business, note?: string) => void;
  onNotify: (message: string) => void;
}

export const VolnaView: React.FC<VolnaViewProps> = ({
  businesses,
  favorites,
  profile,
  onAddFavorite,
  onAddToDeals,
  onNotify,
}) => {
  const queue = useMemo(
    () => [...businesses].sort((a, b) => computeLeadPriority(b) - computeLeadPriority(a)),
    [businesses]
  );

  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState<'left' | 'right'>('right');

  const current = queue[index] ?? null;

  const handleFavorite = useCallback(() => {
    if (!current) return;
    setDirection('left');
    onAddFavorite(current.id);
    onNotify(`«${current.name}» сохранена в избранное`);
    setIndex((prev) => prev + 1);
  }, [current, onAddFavorite, onNotify]);

  const handleSkip = useCallback(() => {
    if (!current) return;
    setDirection('right');
    setIndex((prev) => prev + 1);
  }, [current]);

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
        handleFavorite();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleSkip();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleFavorite, handleSkip]);

  const handleQuickSend = async (channel: 'whatsapp' | 'telegram') => {
    if (!current) return;
    const text = generateInstantOffer(current, 'short', profile);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // ignore
    }

    onAddToDeals(current, `Быстрый оффер из «Волны» в ${channel === 'whatsapp' ? 'WhatsApp' : 'Telegram'}.`);

    const url =
      channel === 'whatsapp'
        ? `https://wa.me/${current.whatsappPhone}?text=${encodeURIComponent(text)}`
        : `https://t.me/${current.telegramHandle}?text=${encodeURIComponent(text)}`;

    const a = document.createElement('a');
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);

    onNotify(
      channel === 'whatsapp'
        ? `Оффер для «${current.name}» открыт в WhatsApp`
        : `Оффер скопирован и открыт Telegram @${current.telegramHandle}`
    );
  };

  const [glowPrimary, glowSecondary] = current ? current.auroraColors : ['#3B82F6', '#38BDF8'];

  return (
    <div className="relative flex min-h-[calc(100vh-56px)] flex-col items-center justify-between overflow-hidden px-4 pb-10 pt-8 sm:px-6">
      {/* Soft Deep Ambient Glow */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <div
          className="animate-vesper-orb absolute left-1/2 top-[47%] h-[580px] w-[580px] rounded-full blur-[140px] transition-colors duration-1000"
          style={{
            background: `radial-gradient(circle at 42% 40%, ${glowPrimary}48 0%, ${glowSecondary}24 45%, transparent 74%)`,
          }}
        />
        <div
          className="animate-vesper-drift absolute right-[24%] top-[44%] h-[340px] w-[340px] rounded-full blur-[120px] opacity-50 transition-colors duration-1000"
          style={{
            background: `radial-gradient(circle, ${glowSecondary}38 0%, transparent 72%)`,
          }}
        />
      </div>

      {/* Minimal Top Counter */}
      <div className="relative z-10 text-center">
        <p className="text-[13px] text-zinc-400">
          {current ? (
            <>
              Горячий поток ·{' '}
              <span className="font-mono tabular-nums text-zinc-200">
                {index + 1} / {queue.length}
              </span>
            </>
          ) : (
            'Поток завершён'
          )}
        </p>
      </div>

      {/* Centered Focus Card */}
      <div className="relative z-10 my-6 flex w-full max-w-[620px] flex-1 items-center justify-center">
        <AnimatePresence mode="wait" custom={direction}>
          {current ? (
            <motion.div
              key={current.id}
              custom={direction}
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{
                opacity: 0,
                x: direction === 'left' ? -110 : 110,
                rotate: direction === 'left' ? -2.5 : 2.5,
                transition: { duration: 0.2, ease: [0.16, 1, 0.3, 1] },
              }}
              transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
              className="w-full rounded-[26px] border border-white/[0.1] bg-[#111116]/82 p-7 shadow-[0_32px_90px_-24px_rgba(0,0,0,0.9)] backdrop-blur-2xl sm:p-8"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-[13px] text-zinc-400">
                    <span>
                      {current.city}
                      {current.district ? `, ${current.district}` : ''}
                    </span>
                    <span aria-hidden="true" className="text-zinc-600">
                      ·
                    </span>
                    <span>{current.nicheLabel}</span>
                  </div>
                  <h1 className="mt-1.5 font-display text-[24px] font-bold tracking-[-0.02em] text-white sm:text-[28px]">
                    {current.name}
                  </h1>
                </div>

                <div className="shrink-0 text-right">
                  <span className="inline-flex items-center gap-1 font-mono text-[14px] font-semibold tabular-nums text-white">
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                    {current.rating.toFixed(1)}
                  </span>
                  <p className="font-mono text-[12px] tabular-nums text-zinc-500">
                    {current.reviewCount} отзывов
                  </p>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[13px]">
                <span
                  className={`inline-flex items-center gap-1.5 font-medium ${STATUS_META[current.status].textClass}`}
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: STATUS_META[current.status].dotColor }}
                  />
                  {STATUS_META[current.status].label}
                </span>
                <span className="font-mono tabular-nums text-zinc-300">
                  Чек: {current.estimatedCheck}
                </span>
              </div>

              <div className="mt-5 border-t border-white/[0.07] pt-5">
                <p className="text-[12px] font-medium text-[#7DD3FC]">Точка роста</p>
                <p className="mt-1.5 text-[15px] leading-[1.6] text-zinc-200">
                  {current.growthBreakdown}
                </p>
              </div>

              {/* Instant Outreach Bar */}
              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.07] pt-5">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleQuickSend('whatsapp')}
                    className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-emerald-500/25 bg-emerald-500/12 px-4 text-[13px] font-medium text-emerald-300 transition-colors hover:bg-emerald-500/22"
                  >
                    <MessageCircle className="h-4 w-4" />
                    Оффер в WhatsApp
                  </button>
                  <button
                    type="button"
                    onClick={() => handleQuickSend('telegram')}
                    className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#3B82F6] px-4 text-[13px] font-medium text-white transition-colors hover:bg-[#2563EB]"
                  >
                    <Send className="h-4 w-4" />
                    Telegram
                  </button>
                </div>

                <a
                  href={current.yandexMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[12.5px] text-zinc-400 transition-colors hover:text-white"
                >
                  Яндекс.Карты
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </a>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="volna-done"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              className="w-full rounded-[26px] border border-white/[0.08] bg-[#111116]/85 p-10 text-center backdrop-blur-2xl"
            >
              <h2 className="font-display text-[22px] font-bold text-white">
                Вы просмотрели все 24 компании
              </h2>
              <p className="mt-2 text-[14px] text-zinc-400">
                Можно перезапустить поток сначала или перейти к сохранённым компаниям в «Профиле».
              </p>
              <button
                type="button"
                onClick={() => setIndex(0)}
                className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#3B82F6] px-5 py-2.5 text-[14px] font-medium text-white transition-colors hover:bg-[#2563EB]"
              >
                <RotateCcw className="h-4 w-4" />
                Начать заново
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Bottom Controls: ← В избранное / → Пропустить */}
      <div className="relative z-10 flex w-full max-w-[620px] flex-col gap-3 sm:flex-row">
        <button
          type="button"
          disabled={!current}
          onClick={handleFavorite}
          className="group flex h-13 flex-1 items-center justify-center gap-2.5 rounded-2xl border border-[#38BDF8]/35 bg-[#3B82F6]/18 px-6 font-display text-[14.5px] font-semibold text-white backdrop-blur-xl transition-all duration-150 hover:border-[#38BDF8]/60 hover:bg-[#3B82F6]/28 active:scale-[0.98] disabled:opacity-40"
        >
          <Heart
            className={`h-4 w-4 ${
              current && favorites.includes(current.id)
                ? 'fill-rose-400 text-rose-400'
                : 'text-[#7DD3FC]'
            }`}
          />
          <span>В избранное</span>
          <kbd className="inline-flex h-5 items-center rounded border border-white/[0.14] bg-white/[0.07] px-1.5 font-mono text-[11px] text-zinc-200">
            <ArrowLeft className="h-3 w-3" />
          </kbd>
        </button>

        <button
          type="button"
          disabled={!current}
          onClick={handleSkip}
          className="group flex h-13 flex-1 items-center justify-center gap-2.5 rounded-2xl border border-white/[0.09] bg-[#111116]/85 px-6 font-display text-[14.5px] font-semibold text-zinc-200 backdrop-blur-xl transition-all duration-150 hover:border-white/[0.18] hover:text-white active:scale-[0.98] disabled:opacity-40"
        >
          <span>Пропустить</span>
          <kbd className="inline-flex h-5 items-center rounded border border-white/[0.12] bg-white/[0.06] px-1.5 font-mono text-[11px] text-zinc-400">
            <ArrowRight className="h-3 w-3" />
          </kbd>
        </button>
      </div>
    </div>
  );
};
