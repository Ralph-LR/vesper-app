import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Briefcase,
  Check,
  Copy,
  FileText,
  Globe,
  Heart,
  MapPin,
  Phone,
  RefreshCw,
  RotateCcw,
  Star,
  X,
} from 'lucide-react';
import {
  Business,
  CommunityScript,
  CustomScript,
  DealRecord,
  UserProfile,
} from '../types';
import {
  compareBusinessesByDefaultPriority,
  searchAndRankBusinesses,
  STATUS_META,
} from '../data/businesses';
import { fillScriptTemplate, LIBRARY_SCRIPTS } from '../data/offers';
import {
  CompanyLogo,
  CompanyPhotoCover,
  MaxLogo,
  SourceBadges,
  TelegramLogo,
  WhatsAppLogo,
} from './BrandIcons';
import { CatalogPagination } from './CatalogPagination';
import {
  formatPhoneDigitsForLink,
  resolveCompanyTelegramTarget,
} from '../lib/supabase';

const PAGE_SIZE = 20;

interface VolnaViewProps {
  businesses: Business[];
  isLoading?: boolean;
  companiesError?: string | null;
  isRefreshing?: boolean;
  onRefreshCompanies?: () => void | Promise<void>;
  favorites: string[];
  deals: Record<string, DealRecord>;
  customScripts: CustomScript[];
  communityScripts: CommunityScript[];
  profile: UserProfile;
  onAddFavorite: (businessId: string) => void;
  onAddToDeals: (business: Business, note?: string) => void;
  onNotify: (message: string) => void;
}

export const VolnaView: React.FC<VolnaViewProps> = ({
  businesses,
  isLoading = false,
  companiesError = null,
  isRefreshing = false,
  onRefreshCompanies,
  favorites,
  deals,
  customScripts,
  communityScripts,
  profile,
  onAddFavorite,
  onAddToDeals,
  onNotify,
}) => {
  const [cityQuery, setCityQuery] = useState('');
  const [onlyNoSite, setOnlyNoSite] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState<'left' | 'right'>('right');
  const [copiedPhone, setCopiedPhone] = useState(false);
  const [copiedTgPhone, setCopiedTgPhone] = useState(false);
  const [copiedScript, setCopiedScript] = useState(false);
  const [selectedScriptId, setSelectedScriptId] = useState('outreach-no-site');
  const volnaTopRef = useRef<HTMLDivElement | null>(null);

  const scriptOptions = useMemo(() => {
    const team = LIBRARY_SCRIPTS.filter((s) => s.category === 'outreach').map((s) => ({
      id: s.id,
      label: s.title,
      group: 'VesperX',
      body: s.body,
    }));
    const mine = customScripts.map((s) => ({
      id: s.id,
      label: s.title,
      group: 'Мои',
      body: s.body,
    }));
    const comm = communityScripts.map((s) => ({
      id: s.id,
      label: `${s.title} (@${s.authorUsername})`,
      group: 'Участники',
      body: s.body,
    }));
    return [...team, ...mine, ...comm];
  }, [customScripts, communityScripts]);

  const trimmedCity = cityQuery.trim();

  const queue = useMemo(() => {
    const byCity = !trimmedCity
      ? businesses
      : searchAndRankBusinesses(businesses, trimmedCity);
    const filtered = onlyNoSite ? byCity.filter((b) => b.status === 'no_site') : byCity;

    return [...filtered].sort((a, b) => {
      const aFresh = !deals[a.id] && a.outreachCount === 0 ? 1 : 0;
      const bFresh = !deals[b.id] && b.outreachCount === 0 ? 1 : 0;
      if (bFresh !== aFresh) return bFresh - aFresh;
      return compareBusinessesByDefaultPriority(a, b);
    });
  }, [businesses, deals, trimmedCity, onlyNoSite]);

  const totalPages = Math.max(1, Math.ceil(queue.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const pageStart = (safePage - 1) * PAGE_SIZE;

  const pageItems = useMemo(
    () => queue.slice(pageStart, pageStart + PAGE_SIZE),
    [queue, pageStart]
  );

  const current = pageItems[index] ?? null;

  useEffect(() => {
    setCopiedPhone(false);
    setCopiedTgPhone(false);
    setCopiedScript(false);
    if (current) {
      if (current.status === 'no_site') setSelectedScriptId('outreach-no-site');
      else if (current.status === 'running_ads') setSelectedScriptId('outreach-ads');
      else if (current.status === 'broken_site') setSelectedScriptId('outreach-broken');
    }
  }, [current?.id]);

  const filledScriptText = useMemo(() => {
    if (!current) return '';
    const chosen =
      scriptOptions.find((s) => s.id === selectedScriptId) ?? scriptOptions[0];
    return chosen ? fillScriptTemplate(chosen.body, current, profile) : '';
  }, [current, selectedScriptId, scriptOptions, profile]);

  const handleCityInputChange = (value: string) => {
    setCityQuery(value);
    setCurrentPage(1);
    setIndex(0);
    setDirection('right');
  };

  const handleResetCity = () => {
    setCityQuery('');
    setOnlyNoSite(false);
    setCurrentPage(1);
    setIndex(0);
    setDirection('right');
  };

  const handlePageChange = useCallback((nextPage: number) => {
    setCurrentPage(nextPage);
    setIndex(0);
    setDirection('right');
    if (typeof window !== 'undefined') {
      if (volnaTopRef.current) {
        volnaTopRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  }, []);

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
          target.tagName === 'SELECT' ||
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

  const handleCopyScript = async () => {
    if (!filledScriptText) return;
    try {
      await navigator.clipboard.writeText(filledScriptText);
      setCopiedScript(true);
      onNotify('Скрипт с автоподстановкой скопирован');
      window.setTimeout(() => setCopiedScript(false), 1600);
    } catch {
      onNotify('Не удалось скопировать скрипт');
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

    const telegramTarget = resolveCompanyTelegramTarget(current);
    const waDigits = current.whatsappPhone || current.phone.replace(/\D/g, '');
    if (channel === 'whatsapp' && !waDigits) {
      onNotify('У компании не указан номер для WhatsApp');
      return;
    }
    if (channel === 'telegram' && telegramTarget.kind === 'none') {
      onNotify('У компании не указан Telegram или номер телефона');
      return;
    }

    try {
      await navigator.clipboard.writeText(filledScriptText);
    } catch {
      // ignore
    }

    const channelLabel = channel === 'whatsapp' ? 'WhatsApp' : 'Telegram';
    onAddToDeals(current, `Быстрый скрипт из «Волны» в ${channelLabel}.`);

    const url =
      channel === 'whatsapp'
        ? `https://wa.me/${waDigits}?text=${encodeURIComponent(filledScriptText)}`
        : telegramTarget.url!;

    const a = document.createElement('a');
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);

    onNotify(
      channel === 'whatsapp'
        ? `Скрипт для «${current.name}» открыт в WhatsApp`
        : telegramTarget.kind === 'username'
          ? `Скрипт скопирован и открыт Telegram @${telegramTarget.username}`
          : `Скрипт скопирован и открыт Telegram (${telegramTarget.formattedPhone})`
    );
  };

  const handleCopyTelegramPhone = async (formattedPhone: string) => {
    try {
      await navigator.clipboard.writeText(formattedPhone);
      setCopiedTgPhone(true);
      onNotify(`Номер ${formattedPhone} скопирован для поиска в Telegram`);
      window.setTimeout(() => setCopiedTgPhone(false), 1600);
    } catch {
      onNotify('Не удалось скопировать номер');
    }
  };

  const isFreshLead = current ? !deals[current.id] && current.outreachCount === 0 : false;
  const activeDeal = current ? deals[current.id] : undefined;
  const currentTelegramTarget = current
    ? resolveCompanyTelegramTarget(current)
    : { kind: 'none' as const };
  const currentTelegramCopyPhone = useMemo(() => {
    if (!current) return '';
    if (currentTelegramTarget.formattedPhone) return currentTelegramTarget.formattedPhone;
    const digits =
      formatPhoneDigitsForLink(current.phone) ||
      formatPhoneDigitsForLink(current.whatsappPhone);
    return digits ? `+${digits}` : '';
  }, [current, currentTelegramTarget.formattedPhone]);

  return (
    <div className="relative flex min-h-[calc(100vh-140px)] flex-col items-center justify-between overflow-hidden px-4 pb-24 pt-6 sm:px-6 md:pb-10">
      {/* Apple AirDrop / Find My Monochrome Frosted-Glass Radar Rings */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <div
          className="animate-vesper-orb absolute left-1/2 top-[48%] h-[560px] w-[560px] rounded-full blur-[150px]"
          style={{
            background:
              'radial-gradient(circle, rgba(255,255,255,0.06) 0%, rgba(255,255,255,0.02) 48%, transparent 74%)',
          }}
        />
        <div className="absolute left-1/2 top-[48%] h-[420px] w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/[0.06]" />
        <div className="absolute left-1/2 top-[48%] h-[620px] w-[620px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/[0.045]" />
        <div className="absolute left-1/2 top-[48%] h-[840px] w-[840px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/[0.03]" />
        <div className="absolute left-1/2 top-[48%] h-[1080px] w-[1080px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/[0.02]" />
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

      {/* Top Bar: Free-Text City Input + «Без сайта» Toggle + Counter */}
      <div
        ref={volnaTopRef}
        className="relative z-10 flex w-full max-w-[680px] scroll-mt-18 flex-col items-center gap-2.5"
      >
        <div className="flex w-full flex-col gap-2 sm:flex-row">
          <div className="flex flex-1 items-center gap-2 rounded-2xl border border-white/[0.1] bg-white/[0.035] p-1.5 pl-3.5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.08)] backdrop-blur-2xl transition-colors focus-within:border-white/[0.24] focus-within:bg-white/[0.05]">
            <MapPin className="h-4 w-4 shrink-0 text-neutral-400" />
            <input
              type="text"
              value={cityQuery}
              onChange={(e) => handleCityInputChange(e.target.value)}
              placeholder="Любой город РФ: Москва, Казань, Тюмень..."
              aria-label="Поиск компаний в Волне по любому городу РФ"
              className="h-9 min-w-0 flex-1 bg-transparent text-[13.5px] text-white placeholder:text-neutral-500 focus:outline-none"
            />
            {trimmedCity && (
              <button
                type="button"
                onClick={handleResetCity}
                className="inline-flex h-8 shrink-0 items-center gap-1 rounded-xl bg-white px-2.5 text-[12px] font-medium text-black transition-colors hover:bg-neutral-200"
              >
                <X className="h-3.5 w-3.5" />
                Все
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              setOnlyNoSite((v) => !v);
              setCurrentPage(1);
              setIndex(0);
            }}
            className={`inline-flex h-12 shrink-0 items-center justify-center gap-1.5 rounded-2xl border px-4 text-[12.5px] font-semibold transition-all active:scale-[0.98] whitespace-nowrap ${
              onlyNoSite
                ? 'border-emerald-400/50 bg-emerald-500/18 text-emerald-200'
                : 'border-white/[0.1] bg-white/[0.035] text-neutral-300 hover:border-white/[0.2] hover:text-white'
            }`}
          >
            <Globe className="h-3.5 w-3.5" />
            <span>Без сайта</span>
          </button>
        </div>

        <p className="text-[12.5px] text-neutral-400">
          {isLoading && businesses.length === 0 ? (
            'Загружаем актуальные компании из базы Supabase...'
          ) : current ? (
            <>
              Поток «Волна» · {trimmedCity || 'Вся Россия'}
              {onlyNoSite ? ' · Без сайта' : ''} ·{' '}
              <span className="font-mono tabular-nums text-white">
                {pageStart + index + 1} / {queue.length}
              </span>
            </>
          ) : queue.length === 0 ? (
            `По фильтру «${trimmedCity || 'Без сайта'}» компании не найдены`
          ) : (
            `Страница ${safePage} из ${totalPages} просмотрена`
          )}
        </p>
      </div>

      {/* Centered Apple Dark Glass Focus Card */}
      <div className="relative z-10 my-5 flex w-full max-w-[680px] flex-1 items-center justify-center">
        <AnimatePresence mode="wait" custom={direction}>
          {isLoading && businesses.length === 0 ? (
            <motion.div
              key="volna-skeleton"
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.97 }}
              transition={{ duration: 0.2 }}
              aria-busy="true"
              aria-label="Загрузка карточки компании"
              className="vesper-glass relative w-full overflow-hidden rounded-[28px] !bg-[#0C0C11]/82 p-5 sm:p-7"
            >
              <div className="animate-pulse space-y-5">
                <div className="flex items-center justify-between gap-3">
                  <div className="h-3.5 w-40 rounded-md bg-white/[0.08]" />
                  <div className="flex items-center gap-2">
                    <div className="h-5 w-16 rounded-md bg-white/[0.06]" />
                    <div className="h-4 w-20 rounded-md bg-white/[0.08]" />
                  </div>
                </div>

                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3.5">
                    <div className="h-13 w-13 shrink-0 rounded-2xl bg-white/[0.08]" />
                    <div className="space-y-2">
                      <div className="h-3.5 w-44 rounded bg-white/[0.05]" />
                      <div className="h-6 w-60 max-w-full rounded-md bg-white/[0.1]" />
                    </div>
                  </div>
                  <div className="space-y-1.5 text-right">
                    <div className="ml-auto h-4 w-12 rounded bg-white/[0.09]" />
                    <div className="h-3 w-18 rounded bg-white/[0.05]" />
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <div className="h-6 w-22 rounded-lg bg-white/[0.07]" />
                  <div className="h-6 w-26 rounded-lg bg-white/[0.06]" />
                  <div className="h-6 w-24 rounded-lg bg-white/[0.05]" />
                </div>

                <div className="space-y-2 border-t border-white/[0.08] pt-4">
                  <div className="h-3.5 w-full rounded bg-white/[0.06]" />
                  <div className="h-3.5 w-5/6 rounded bg-white/[0.05]" />
                </div>

                <div className="rounded-2xl border border-white/[0.06] bg-black/40 p-3.5 space-y-2.5">
                  <div className="h-3.5 w-36 rounded bg-white/[0.06]" />
                  <div className="h-9 w-full rounded-xl bg-white/[0.06]" />
                  <div className="h-12 w-full rounded-lg bg-white/[0.04]" />
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div className="h-10.5 rounded-xl bg-white/[0.07]" />
                  <div className="h-10.5 rounded-xl bg-white/[0.07]" />
                  <div className="h-10.5 rounded-xl bg-white/[0.07]" />
                </div>
              </div>
            </motion.div>
          ) : current ? (
            <motion.div
              key={`${trimmedCity || 'all'}-${onlyNoSite ? 'ns' : 'any'}-${current.id}`}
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
              className="vesper-glass relative w-full overflow-hidden rounded-[28px] !bg-[#0C0C11]/82 p-5 sm:p-7"
            >
              {/* Fresh Lead Highlight Strip + Sources & Check */}
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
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
                  <span className="font-mono text-xs tabular-nums text-white/60">
                    {current.estimatedCheck}
                  </span>
                </div>
              </div>

              {/* Company Photo Cover (Yandex Maps / 2GIS or stylish VesperX fallback) */}
              <CompanyPhotoCover
                photoUrl={current.photoUrl}
                photos={current.photos}
                name={current.name}
                niche={current.niche}
                nicheLabel={current.nicheLabel}
                sources={current.sources}
                variant="banner"
                className="mb-4 h-[168px] w-full"
              />

              {/* Company Header */}
              <div className="flex items-start justify-between gap-4">
                <div className="flex min-w-0 items-start gap-3.5">
                  <CompanyLogo
                    logoUrl={current.logoUrl}
                    websiteUrl={current.currentUrl}
                    niche={current.niche}
                    nicheLabel={current.nicheLabel}
                    monogram={current.monogram}
                    name={current.name}
                    size="lg"
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-neutral-400">
                      <span>
                        {current.city}
                        {current.district ? `, ${current.district}` : ''}
                      </span>
                      <span aria-hidden="true" className="text-neutral-600">
                        ·
                      </span>
                      <span>{current.nicheLabel}</span>
                    </div>
                    <h1 className="mt-1 font-display text-[21px] font-bold tracking-[-0.02em] text-white sm:text-[25px]">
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

              {/* Bright Signal Badges */}
              <div className="mt-4 flex flex-wrap items-center gap-1.5">
                {current.status === 'no_site' ? (
                  <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-1 text-[11.5px] font-medium text-emerald-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    Без сайта
                  </span>
                ) : (
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.04] px-2.5 py-1 text-[11.5px] font-medium ${STATUS_META[current.status].textClass}`}
                  >
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: STATUS_META[current.status].dotColor }}
                    />
                    {STATUS_META[current.status].label}
                  </span>
                )}
                {current.rating >= 4.8 && (
                  <span className="inline-flex items-center gap-1 rounded-lg border border-amber-400/30 bg-amber-500/12 px-2.5 py-1 text-[11.5px] font-medium text-amber-200">
                    <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                    Рейтинг {current.rating.toFixed(1)}
                  </span>
                )}
                {current.telegramHandle && (
                  <span className="inline-flex items-center gap-1 rounded-lg border border-sky-400/30 bg-sky-500/12 px-2.5 py-1 text-[11.5px] font-medium text-sky-300">
                    <TelegramLogo className="h-3 w-3 text-[#29A9EB]" />
                    Есть Telegram
                  </span>
                )}
                {current.whatsappPhone && (
                  <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/25 bg-emerald-500/10 px-2.5 py-1 text-[11.5px] font-medium text-emerald-300">
                    <WhatsAppLogo className="h-3 w-3 text-[#25D366]" />
                    Есть WhatsApp
                  </span>
                )}
                {current.hasMax && (
                  <span className="inline-flex items-center gap-1 rounded-lg border border-white/[0.14] bg-white/[0.06] px-2.5 py-1 text-[11.5px] font-medium text-neutral-100">
                    <MaxLogo className="h-3 w-3" />
                    Есть MAX
                  </span>
                )}
              </div>

              <div className="mt-4 space-y-2.5 border-t border-white/[0.08] pt-4">
                <div>
                  <p className="text-[11.5px] font-medium text-neutral-400">Точка роста</p>
                  <p className="mt-1 text-[14px] leading-[1.6] text-neutral-100">
                    {current.taskSummary}
                  </p>
                </div>

                {current.growthBreakdown &&
                  current.growthBreakdown !== current.taskSummary && (
                    <div className="rounded-xl border border-white/[0.07] bg-white/[0.025] px-3.5 py-2.5">
                      <p className="text-[11px] font-medium text-neutral-400">
                        Что предложить
                      </p>
                      <p className="mt-0.5 text-[13px] leading-[1.55] text-neutral-200">
                        {current.growthBreakdown}
                      </p>
                    </div>
                  )}

                {current.currentUrl && (
                  <a
                    href={current.currentUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 font-mono text-[12px] text-neutral-400 transition-colors hover:text-white"
                  >
                    <Globe className="h-3.5 w-3.5 text-neutral-500" />
                    <span>{current.currentUrl.replace(/^https?:\/\//, '')}</span>
                    <ArrowUpRight className="h-3 w-3" />
                  </a>
                )}
              </div>

              {/* Quick Script Picker with Auto-Substitution */}
              <div className="mt-4 rounded-2xl border border-white/[0.08] bg-black/45 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-neutral-400">
                    <FileText className="h-3.5 w-3.5" />
                    Скрипт для отправки
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyScript}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/[0.1] bg-white/[0.05] px-2 py-0.5 text-[11px] font-medium text-neutral-200 transition-colors hover:bg-white/[0.12] hover:text-white"
                  >
                    {copiedScript ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-400" />
                        Скопировано
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        Копировать
                      </>
                    )}
                  </button>
                </div>

                <select
                  value={selectedScriptId}
                  onChange={(e) => setSelectedScriptId(e.target.value)}
                  aria-label="Выбор готового скрипта"
                  className="mt-2 h-9 w-full rounded-xl border border-white/[0.1] bg-[#0B0B0F] px-2.5 text-[12.5px] text-white focus:border-white/25 focus:outline-none"
                >
                  {scriptOptions.map((opt) => (
                    <option key={opt.id} value={opt.id} className="bg-[#0B0B0F] text-white">
                      [{opt.group}] {opt.label}
                    </option>
                  ))}
                </select>

                <p className="mt-2 line-clamp-3 text-[12.5px] leading-relaxed text-neutral-300">
                  {filledScriptText}
                </p>
              </div>

              {/* Outreach Messengers + Phone + Add to Deals */}
              <div className="mt-4 space-y-3">
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => handleQuickSend('whatsapp')}
                    className="inline-flex h-10.5 items-center justify-center gap-1.5 rounded-xl border border-white/[0.1] bg-white/[0.05] px-2.5 text-[13px] font-medium text-white shadow-[inset_0_1px_0_0_rgba(255,255,255,0.07)] transition-all hover:border-white/[0.2] hover:bg-white/[0.1] active:scale-[0.98]"
                  >
                    <WhatsAppLogo className="h-4 w-4 text-[#25D366]" />
                    WhatsApp
                  </button>
                  {currentTelegramCopyPhone ? (
                    <div className="flex h-10.5 min-w-0 items-stretch overflow-hidden rounded-xl border border-white/[0.1] bg-white/[0.05] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.07)] transition-all hover:border-white/[0.2]">
                      <button
                        type="button"
                        onClick={() => handleQuickSend('telegram')}
                        title={
                          currentTelegramTarget.kind === 'username'
                            ? `Открыть Telegram @${currentTelegramTarget.username}`
                            : `Открыть Telegram (${currentTelegramCopyPhone})`
                        }
                        className="inline-flex h-full min-w-0 flex-1 items-center justify-center gap-1.5 px-2 text-[13px] font-medium text-white transition-colors hover:bg-white/[0.1] active:scale-[0.98] whitespace-nowrap"
                      >
                        <TelegramLogo className="h-4 w-4 shrink-0 text-[#29A9EB]" />
                        <span className="truncate">Telegram</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopyTelegramPhone(currentTelegramCopyPhone)}
                        title={`Скопировать ${currentTelegramCopyPhone} для поиска в Telegram`}
                        aria-label="Скопировать номер телефона для Telegram"
                        className="inline-flex h-full w-8.5 shrink-0 items-center justify-center border-l border-white/[0.1] text-neutral-400 transition-colors hover:bg-white/[0.1] hover:text-white active:scale-[0.96]"
                      >
                        {copiedTgPhone ? (
                          <Check className="h-3.5 w-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleQuickSend('telegram')}
                      title={
                        currentTelegramTarget.kind === 'username'
                          ? `Открыть Telegram @${currentTelegramTarget.username}`
                          : 'Открыть Telegram'
                      }
                      className="inline-flex h-10.5 items-center justify-center gap-1.5 rounded-xl border border-white/[0.1] bg-white/[0.05] px-2.5 text-[13px] font-medium text-white shadow-[inset_0_1px_0_0_rgba(255,255,255,0.07)] transition-all hover:border-white/[0.2] hover:bg-white/[0.1] active:scale-[0.98]"
                    >
                      <TelegramLogo className="h-4 w-4 text-[#29A9EB]" />
                      Telegram
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleQuickSend('max')}
                    className="inline-flex h-10.5 items-center justify-center gap-1.5 rounded-xl border border-white/[0.1] bg-white/[0.05] px-2.5 text-[13px] font-medium text-white shadow-[inset_0_1px_0_0_rgba(255,255,255,0.07)] transition-all hover:border-white/[0.2] hover:bg-white/[0.1] active:scale-[0.98]"
                  >
                    <MaxLogo className="h-4 w-4" />
                    <span>MAX</span>
                    {current.hasMax && (
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    )}
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[12.5px]">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onAddToDeals(current, 'Добавлено из потока «Волна».');
                        onNotify(`«${current.name}» добавлена в сделки`);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-[12px] font-semibold text-black transition-colors hover:bg-neutral-200 active:scale-[0.98]"
                    >
                      <Briefcase className="h-3.5 w-3.5" />
                      {activeDeal ? 'В сделках' : 'Добавить в сделки'}
                    </button>

                    <button
                      type="button"
                      onClick={handleCopyPhone}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.1] bg-white/[0.04] px-2.5 py-1.5 font-mono text-[12px] text-neutral-200 transition-colors hover:border-white/[0.2] hover:bg-white/[0.08] hover:text-white active:scale-[0.98]"
                    >
                      <Phone className="h-3.5 w-3.5 text-neutral-400" />
                      <span>{current.phone}</span>
                      {copiedPhone ? (
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="h-3.5 w-3.5 text-neutral-400" />
                      )}
                    </button>
                  </div>

                  <a
                    href={current.yandexMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-neutral-400 transition-colors hover:text-white"
                  >
                    Карты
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
                  ? companiesError
                    ? 'Ошибка доступа к таблице companies'
                    : 'В таблице companies пока нет доступных компаний'
                  : queue.length === 0
                    ? `По фильтру «${trimmedCity || 'Без сайта'}» пока нет компаний`
                    : !trimmedCity
                      ? `Вы просмотрели все ${queue.length} компаний`
                      : `По запросу «${trimmedCity}» просмотрены все ${queue.length} компаний`}
              </h2>
              <p className="mt-2 text-[14px] text-neutral-400">
                {businesses.length === 0
                  ? companiesError
                    ? `Ответ Supabase: ${companiesError}. Проверьте RLS-политику чтения для таблицы companies и обновите базу.`
                    : 'Запрос к Supabase вернул пустой список. Проверьте права чтения таблицы companies или нажмите «Обновить базу».'
                  : queue.length === 0
                    ? 'Попробуйте ввести другой город РФ или сбросьте фильтры.'
                    : 'Введите другой город сверху, перезапустите поток или перейдите к сохранённым компаниям в «Профиле».'}
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
                {businesses.length === 0 && onRefreshCompanies && (
                  <button
                    type="button"
                    disabled={isRefreshing}
                    onClick={() => void onRefreshCompanies()}
                    className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-[14px] font-semibold text-black transition-colors hover:bg-neutral-200 active:scale-[0.98] disabled:opacity-60"
                  >
                    <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
                    {isRefreshing ? 'Обновляем...' : 'Обновить базу'}
                  </button>
                )}
                {queue.length > 0 && safePage < totalPages && (
                  <button
                    type="button"
                    onClick={() => handlePageChange(safePage + 1)}
                    className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-[14px] font-semibold text-black transition-colors hover:bg-neutral-200 active:scale-[0.98]"
                  >
                    <span>Следующая страница</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                )}
                {queue.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setIndex(0)}
                    className={`inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-[14px] font-semibold transition-colors active:scale-[0.98] ${
                      safePage < totalPages
                        ? 'border border-white/[0.12] bg-white/[0.06] text-white hover:bg-white/[0.12]'
                        : 'bg-white text-black hover:bg-neutral-200'
                    }`}
                  >
                    <RotateCcw className="h-4 w-4" />
                    Повторить страницу
                  </button>
                )}
                {(trimmedCity || onlyNoSite) && businesses.length > 0 && (
                  <button
                    type="button"
                    onClick={handleResetCity}
                    className="inline-flex items-center gap-2 rounded-xl border border-white/[0.12] bg-white/[0.06] px-5 py-2.5 text-[14px] font-medium text-white transition-colors hover:bg-white/[0.12] active:scale-[0.98]"
                  >
                    Сбросить фильтры
                  </button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Bottom Controls: ← В избранное / → Пропустить */}
      <div className="relative z-10 flex w-full max-w-[680px] flex-col gap-3 sm:flex-row">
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

      {/* Volna Catalog Pagination (20 per page) */}
      {!isLoading && queue.length > 0 && (
        <div className="relative z-10 w-full max-w-[680px]">
          <CatalogPagination
            currentPage={safePage}
            totalItems={queue.length}
            pageSize={PAGE_SIZE}
            onPageChange={handlePageChange}
          />
        </div>
      )}
    </div>
  );
};
