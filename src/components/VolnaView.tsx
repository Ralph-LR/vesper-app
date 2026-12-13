import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  Copy,
  Heart,
  MapPin,
  Phone,
  RotateCcw,
  Star,
  X,
} from 'lucide-react';
import { Business, DealRecord, UserProfile } from '../types';
import {
  computeLeadPriority,
  searchAndRankBusinesses,
  STATUS_META,
} from '../data/businesses';
import { generateInstantOffer } from '../data/offers';
import {
  CompanyLogo,
  MaxLogo,
  SourceBadges,
  TelegramLogo,
  WhatsAppLogo,
} from './BrandIcons';

interface VolnaViewProps {
  businesses: Business[];
  favorites: string[];
  deals: Record<string, DealRecord>;
  profile: UserProfile;
  onAddFavorite: (businessId: string) => void;
  onAddToDeals: (business: Business, note?: string) => void;
  onNotify: (message: string) => void;
}

export const VolnaView: React.FC<VolnaViewProps> = ({
  businesses,
  favorites,
  deals,
  profile,
  onAddFavorite,
  onAddToDeals,
  onNotify,
}) => {
  const [cityQuery, setCityQuery] = useState('');
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState<'left' | 'right'>('right');
  const [copiedPhone, setCopiedPhone] = useState(false);

  const trimmedCity = cityQuery.trim();

  const queue = useMemo(() => {
    const filtered = !trimmedCity
      ? businesses
      : searchAndRankBusinesses(businesses, trimmedCity);

    return [...filtered].sort((a, b) => {
      const aFresh = !deals[a.id] && a.outreachCount === 0 ? 1 : 0;
      const bFresh = !deals[b.id] && b.outreachCount === 0 ? 1 : 0;
      if (bFresh !== aFresh) return bFresh - aFresh;
      return computeLeadPriority(b) - computeLeadPriority(a);
    });
  }, [businesses, deals, trimmedCity]);

  const current = queue[index] ?? null;

  useEffect(() => {
    setCopiedPhone(false);
  }, [current?.id]);

  const handleCityInputChange = (value: string) => {
    setCityQuery(value);
    setIndex(0);
    setDirection('right');
  };

  const handleResetCity = () => {
    setCityQuery('');
    setIndex(0);
    setDirection('right');
  };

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

  const handleCopyPhone = async () => {
    if (!current) return;
    try {
      await navigator.clipboard.writeText(current.phone);
      setCopiedPhone(true);
      onNotify(`Номер ${current.phone} скопирован`);
      window.setTimeout(() => setCopiedPhone(false), 1600);
    } catch {
      onNotify('Не удалось скопировать номер');
    }
  };

  const handleQuickSend = async (channel: 'whatsapp' | 'telegram' | 'max') => {
    if (!current) return;

    if (channel === 'max') {
      try {
        await navigator.clipboard.writeText(current.phone);
      } catch {
        // ignore
      }
      onAddToDeals(current, 'Контакт из «Волны» — переход в MAX.');
      onNotify('Номер скопирован — вставьте в поиск MAX');

      const a = document.createElement('a');
      a.href = 'https://web.max.ru';
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      return;
    }

    const text = generateInstantOffer(current, 'short', profile);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // ignore
    }

    const channelLabel = channel === 'whatsapp' ? 'WhatsApp' : 'Telegram';
    onAddToDeals(current, `Быстрый оффер из «Волны» в ${channelLabel}.`);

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

  const isFreshLead = current ? !deals[current.id] && current.outreachCount === 0 : false;

  return (
    <div className="relative flex min-h-[calc(100vh-140px)] flex-col items-center justify-between overflow-hidden px-4 pb-10 pt-7 sm:px-6">
      {/* Apple AirDrop / Find My Monochrome Frosted-Glass Radar Rings */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        {/* Soft silver frosted-glass ambient dome */}
        <div
          className="animate-vesper-orb absolute left-1/2 top-[48%] h-[560px] w-[560px] rounded-full blur-[150px]"
          style={{
            background:
              'radial-gradient(circle, rgba(255,255,255,0.06) 0%, rgba(255,255,255,0.02) 48%, transparent 74%)',
          }}
        />

        {/* Static hairline concentric radar rings */}
        <div className="absolute left-1/2 top-[48%] h-[420px] w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/[0.06]" />
        <div className="absolute left-1/2 top-[48%] h-[620px] w-[620px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/[0.045]" />
        <div className="absolute left-1/2 top-[48%] h-[840px] w-[840px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/[0.03]" />
        <div className="absolute left-1/2 top-[48%] h-[1080px] w-[1080px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/[0.02]" />

        {/* Slowly pulsing concentric glass waves */}
        <div
          className="animate-vesper-radar absolute left-1/2 top-[48%] h-[520px] w-[520px] rounded-full border border-white/[0.12] bg-white/[0.008]"
          style={{ animationDelay: '0s' }}
        />
        <div
          className="animate-vesper-radar absolute left-1/2 top-[48%] h-[700px] w-[700px] rounded-full border border-white/[0.09]"
          style={{ animationDelay: '2.5s' }}
        />
        <div
          className="animate-vesper-radar absolute left-1/2 top-[48%] h-[880px] w-[880px] rounded-full border border-white/[0.06]"
          style={{ animationDelay: '5s' }}
        />
      </div>

      {/* Top Bar: Compact Frosted-Glass Free-Text City Input + Reset + Live Counter */}
      <div className="relative z-10 flex w-full max-w-[660px] flex-col items-center gap-3">
        <div className="flex w-full items-center gap-2 rounded-2xl border border-white/[0.1] bg-white/[0.035] p-1.5 pl-3.5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.08)] backdrop-blur-2xl transition-colors focus-within:border-white/[0.24] focus-within:bg-white/[0.05]">
          <MapPin className="h-4 w-4 shrink-0 text-neutral-400" />
          <input
            type="text"
            value={cityQuery}
            onChange={(e) => handleCityInputChange(e.target.value)}
            placeholder="Введите любой город, например: Москва, Краснодар, Тюмень..."
            aria-label="Поиск компаний в Волне по любому городу РФ"
            className="h-9 min-w-0 flex-1 bg-transparent text-[13.5px] text-white placeholder:text-neutral-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={handleResetCity}
            disabled={!trimmedCity}
            className={`inline-flex h-8.5 shrink-0 items-center gap-1.5 rounded-xl px-3 text-[12.5px] font-medium transition-all active:scale-[0.98] ${
              trimmedCity
                ? 'bg-white text-black hover:bg-neutral-200'
                : 'border border-white/[0.08] bg-white/[0.04] text-neutral-500 cursor-default'
            }`}
          >
            {trimmedCity && <X className="h-3.5 w-3.5" />}
            <span>Все города</span>
          </button>
        </div>

        <p className="text-[12.5px] text-neutral-400">
          {current ? (
            <>
              Поток «Волна» · {trimmedCity || 'Вся Россия'} ·{' '}
              <span className="font-mono tabular-nums text-white">
                {index + 1} / {queue.length}
              </span>
            </>
          ) : queue.length === 0 ? (
            `По запросу «${trimmedCity}» компании не найдены`
          ) : (
            `Поток «${trimmedCity || 'Все города'}» завершён`
          )}
        </p>
      </div>

      {/* Centered Apple Dark Glass Focus Card with Smooth Left/Right Flip */}
      <div className="relative z-10 my-5 flex w-full max-w-[660px] flex-1 items-center justify-center">
        <AnimatePresence mode="wait" custom={direction}>
          {current ? (
            <motion.div
              key={`${trimmedCity || 'all'}-${current.id}`}
              custom={direction}
              initial={{
                opacity: 0,
                scale: 0.95,
                x: direction === 'left' ? 36 : -36,
              }}
              animate={{ opacity: 1, scale: 1, x: 0, rotate: 0 }}
              exit={{
                opacity: 0,
                x: direction === 'left' ? -140 : 140,
                rotate: direction === 'left' ? -3.5 : 3.5,
                scale: 0.96,
                transition: { duration: 0.22, ease: [0.16, 1, 0.3, 1] },
              }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              className="vesper-glass relative w-full overflow-hidden rounded-[28px] !bg-[#0C0C11]/78 p-6 sm:p-8"
            >
              {/* Fresh Lead Highlight Strip + Sources & Calm Check Estimate */}
              <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
                {isFreshLead ? (
                  <span className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-neutral-200">
                    <span className="h-1.5 w-1.5 rounded-full bg-white" />
                    Свежий лид · 0 обращений
                  </span>
                ) : (
                  <span className="text-[12.5px] font-medium text-neutral-400">
                    Уже в ваших сделках
                  </span>
                )}
                <div className="flex flex-wrap items-center gap-2.5">
                  <SourceBadges sources={current.sources} compact />
                  <span className="font-mono text-xs tabular-nums text-white/50">
                    {current.estimatedCheck}
                  </span>
                </div>
              </div>

              {/* Company Header */}
              <div className="flex items-start justify-between gap-4">
                <div className="flex min-w-0 items-start gap-4">
                  <CompanyLogo monogram={current.monogram} name={current.name} size="lg" />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-[13px] text-neutral-400">
                      <span>
                        {current.city}
                        {current.district ? `, ${current.district}` : ''}
                      </span>
                      <span aria-hidden="true" className="text-neutral-600">
                        ·
                      </span>
                      <span>{current.nicheLabel}</span>
                    </div>
                    <h1 className="mt-1 font-display text-[23px] font-bold tracking-[-0.02em] text-white sm:text-[27px]">
                      {current.name}
                    </h1>
                  </div>
                </div>

                <div className="shrink-0 text-right">
                  <span className="inline-flex items-center gap-1 font-mono text-[14.5px] font-semibold tabular-nums text-white">
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                    {current.rating.toFixed(1)}
                  </span>
                  <p className="font-mono text-[12px] tabular-nums text-neutral-400">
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
                <span className="text-[12.5px] text-neutral-400">
                  {current.recommendedFormat}
                </span>
              </div>

              <div className="mt-5 border-t border-white/[0.08] pt-5">
                <p className="text-[12px] font-medium text-neutral-400">Точка роста</p>
                <p className="mt-1.5 text-[15px] leading-[1.6] text-neutral-200">
                  {current.growthBreakdown}
                </p>
              </div>

              {/* Phone + Strict Dark-Glass Outreach Bar */}
              <div className="mt-6 space-y-3 border-t border-white/[0.08] pt-5">
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => handleQuickSend('whatsapp')}
                    className="inline-flex h-10.5 items-center justify-center gap-1.5 rounded-xl border border-white/[0.1] bg-white/[0.05] px-3 text-[13px] font-medium text-white shadow-[inset_0_1px_0_0_rgba(255,255,255,0.07)] transition-all hover:border-white/[0.2] hover:bg-white/[0.1] active:scale-[0.98]"
                  >
                    <WhatsAppLogo className="h-4 w-4 text-[#25D366]" />
                    WhatsApp
                  </button>
                  <button
                    type="button"
                    onClick={() => handleQuickSend('telegram')}
                    className="inline-flex h-10.5 items-center justify-center gap-1.5 rounded-xl border border-white/[0.1] bg-white/[0.05] px-3 text-[13px] font-medium text-white shadow-[inset_0_1px_0_0_rgba(255,255,255,0.07)] transition-all hover:border-white/[0.2] hover:bg-white/[0.1] active:scale-[0.98]"
                  >
                    <TelegramLogo className="h-4 w-4 text-[#29A9EB]" />
                    Telegram
                  </button>
                  <button
                    type="button"
                    onClick={() => handleQuickSend('max')}
                    className="inline-flex h-10.5 items-center justify-center gap-1.5 rounded-xl border border-white/[0.1] bg-white/[0.05] px-3 text-[13px] font-medium text-white shadow-[inset_0_1px_0_0_rgba(255,255,255,0.07)] transition-all hover:border-white/[0.2] hover:bg-white/[0.1] active:scale-[0.98]"
                  >
                    <MaxLogo className="h-4 w-4" />
                    <span>MAX</span>
                    {current.hasMax && (
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    )}
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[12.5px]">
                  <button
                    type="button"
                    onClick={handleCopyPhone}
                    className="inline-flex items-center gap-2 rounded-lg border border-white/[0.1] bg-white/[0.04] px-3 py-1.5 font-mono text-neutral-200 transition-colors hover:border-white/[0.2] hover:bg-white/[0.08] hover:text-white active:scale-[0.98]"
                  >
                    <Phone className="h-3.5 w-3.5 text-neutral-400" />
                    <span>{current.phone}</span>
                    {copiedPhone ? (
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="h-3.5 w-3.5 text-neutral-400" />
                    )}
                  </button>

                  <a
                    href={current.yandexMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-neutral-400 transition-colors hover:text-white"
                  >
                    Открыть в Яндекс.Картах
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="volna-done"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              className="w-full rounded-[28px] border border-white/[0.1] bg-[#0B0B0F]/85 p-10 text-center shadow-[inset_0_1px_0_0_rgba(255,255,255,0.08)] backdrop-blur-2xl"
            >
              <h2 className="font-display text-[21px] font-bold text-white">
                {businesses.length === 0
                  ? 'База компаний ожидает синхронизации парсера'
                  : queue.length === 0
                    ? `По городу «${trimmedCity}» пока нет компаний в потоке`
                    : !trimmedCity
                      ? `Вы просмотрели все ${queue.length} компаний`
                      : `По запросу «${trimmedCity}» просмотрены все ${queue.length} компаний`}
              </h2>
              <p className="mt-2 text-[14px] text-neutral-400">
                {businesses.length === 0
                  ? 'Как только парсер добавит свежие локальные компании в облачную базу, они сразу появятся в ленте «Волна».'
                  : queue.length === 0
                    ? 'Попробуйте ввести другой город РФ или сбросьте фильтр, чтобы открыть всю базу.'
                    : 'Введите другой город сверху, перезапустите поток или перейдите к сохранённым компаниям в «Профиле».'}
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
                {queue.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setIndex(0)}
                    className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-[14px] font-semibold text-black transition-colors hover:bg-neutral-200 active:scale-[0.98]"
                  >
                    <RotateCcw className="h-4 w-4" />
                    Начать заново
                  </button>
                )}
                {trimmedCity && businesses.length > 0 && (
                  <button
                    type="button"
                    onClick={handleResetCity}
                    className={`inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-[14px] transition-colors active:scale-[0.98] ${
                      queue.length === 0
                        ? 'bg-white font-semibold text-black hover:bg-neutral-200'
                        : 'border border-white/[0.12] bg-white/[0.06] font-medium text-white hover:bg-white/[0.12]'
                    }`}
                  >
                    Все города
                  </button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Bottom Controls: ← В избранное (Pure White) / → Пропустить (Dark Glass) */}
      <div className="relative z-10 flex w-full max-w-[660px] flex-col gap-3 sm:flex-row">
        <button
          type="button"
          disabled={!current}
          onClick={handleFavorite}
          className="group flex h-13 flex-1 items-center justify-center gap-2.5 rounded-2xl bg-white px-6 font-display text-[14.5px] font-semibold text-black transition-all duration-150 hover:bg-neutral-200 active:scale-[0.98] disabled:opacity-40"
        >
          <Heart
            className={`h-4 w-4 ${
              current && favorites.includes(current.id)
                ? 'fill-rose-500 text-rose-500'
                : 'text-black'
            }`}
          />
          <span>В избранное</span>
          <kbd className="inline-flex h-5 items-center rounded border border-black/15 bg-black/[0.07] px-1.5 font-mono text-[11px] text-black">
            <ArrowLeft className="h-3 w-3" />
          </kbd>
        </button>

        <button
          type="button"
          disabled={!current}
          onClick={handleSkip}
          className="group flex h-13 flex-1 items-center justify-center gap-2.5 rounded-2xl border border-white/[0.1] bg-white/[0.05] px-6 font-display text-[14.5px] font-semibold text-white shadow-[inset_0_1px_0_0_rgba(255,255,255,0.08)] backdrop-blur-2xl transition-all duration-150 hover:border-white/[0.2] hover:bg-white/[0.1] active:scale-[0.98] disabled:opacity-40"
        >
          <span>Пропустить</span>
          <kbd className="inline-flex h-5 items-center rounded border border-white/[0.12] bg-white/[0.06] px-1.5 font-mono text-[11px] text-neutral-300">
            <ArrowRight className="h-3 w-3" />
          </kbd>
        </button>
      </div>
    </div>
  );
};
