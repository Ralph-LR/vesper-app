import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  Copy,
  MapPin,
  Phone,
  Plus,
  RefreshCw,
  RotateCcw,
  Star,
  X,
} from 'lucide-react';
import {
  Business,
  CommunityScript,
  ContactQuotaSummary,
  CustomScript,
  DealRecord,
  UserProfile,
} from '../types';
import {
  compareBusinessesByDefaultPriority,
  isCompanyWithoutWebsite,
  searchAndRankBusinesses,
  STATUS_META,
} from '../data/businesses';
import {
  generateUniqueOffer,
  OfferAgentStyle,
} from '../data/offerGenerator';
import { fillScriptTemplate } from '../data/offers';
import {
  CompanyCompactAvatar,
  TelegramLogo,
  WhatsAppLogo,
} from './BrandIcons';
import {
  buildCompanyMapUrl,
  formatPhoneDigitsForLink,
  isDirectTelegramUsername,
} from '../lib/supabase';
import { formatLeadFreshness, maskPhoneDisplay } from '../utils/vesperHelpers';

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
  contactQuota?: ContactQuotaSummary;
  onConsumeContactReveal?: (companyId: string) => { allowed: boolean; error?: string };
  onAddFavorite: (businessId: string) => void;
  onAddToDeals: (business: Business, note?: string) => void;
  onNotify: (message: string) => void;
}

const VOLNA_OFFER_STYLES: { id: OfferAgentStyle; label: string }[] = [
  { id: 'short_question', label: 'Короткий заход' },
  { id: 'lost_leads', label: 'Через потерю заявок' },
  { id: 'card_audit', label: 'Аудит карточки' },
];

const CARD_DECK_VARIANTS = {
  enter: {
    opacity: 0,
    scale: 0.96,
    y: 14,
  },
  center: {
    opacity: 1,
    scale: 1,
    y: 0,
    x: 0,
    rotate: 0,
    transition: {
      duration: 0.24,
      ease: [0.16, 1, 0.3, 1] as const,
    },
  },
  exit: (dir: 'left' | 'right') =>
    dir === 'left'
      ? {
          opacity: 0,
          x: -165,
          rotate: -3,
          transition: {
            duration: 0.24,
            ease: [0.4, 0, 0.2, 1] as const,
          },
        }
      : {
          opacity: 0,
          x: 165,
          rotate: 3,
          borderColor: 'rgba(255,255,255,0.6)',
          boxShadow:
            '0 0 0 1px rgba(255,255,255,0.5), 0 0 46px rgba(255,255,255,0.22)',
          transition: {
            duration: 0.28,
            ease: [0.16, 1, 0.3, 1] as const,
          },
        },
};

function formatNumberSpaced(n: number): string {
  return n.toLocaleString('ru-RU');
}

function pluralizeReviews(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  const formatted = formatNumberSpaced(count);
  if (mod10 === 1 && mod100 !== 11) return `${formatted} отзыв`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${formatted} отзыва`;
  return `${formatted} отзывов`;
}

function formatMapSourceLinkLabel(sources: ('yandex' | '2gis')[]): string {
  const hasYandex = sources.includes('yandex');
  const has2gis = sources.includes('2gis');
  if (hasYandex && has2gis) return 'Открыть в Яндекс Картах / 2ГИС';
  if (has2gis) return 'Открыть в 2ГИС';
  return 'Открыть в Яндекс Картах';
}

function formatSourcesLocative(sources: ('yandex' | '2gis')[]): string {
  const hasYandex = sources.includes('yandex');
  const has2gis = sources.includes('2gis');
  if (hasYandex && has2gis) return 'Яндекс Картах и 2ГИС';
  if (has2gis) return '2ГИС';
  return 'Яндекс Картах';
}

function buildCompactGrowthLine(business: Business): string {
  const parts: string[] = [];
  const sourcePhrase = formatSourcesLocative(business.sources);
  if (business.reviewCount > 0) {
    parts.push(`${pluralizeReviews(business.reviewCount)} на ${sourcePhrase}`);
  } else {
    parts.push(`Карточка на ${sourcePhrase}`);
  }

  if (business.status === 'no_site') {
    parts.push('сайт не указан');
  } else if (business.status === 'broken_site') {
    parts.push('сайт открывается с ошибкой');
  } else if (business.status === 'weak_site') {
    parts.push('сайт требует обновления');
  } else if (business.status === 'running_ads') {
    parts.push('запущена реклама');
  } else if (business.currentUrl) {
    parts.push(business.currentUrl.replace(/^https?:\/\//, ''));
  }

  return parts.join(' · ');
}

function formatLocationLine(business: Business): string {
  const city = business.city.trim();
  const address = business.address.trim();
  const location =
    address && city && address.toLowerCase().includes(city.toLowerCase())
      ? address
      : [city, address].filter(Boolean).join(', ');
  return [location, business.nicheLabel].filter(Boolean).join(' · ');
}

function getDirectTelegramUrl(business: Business): string | null {
  const raw = (business.telegramHandle ?? '').trim();
  if (!raw) return null;

  const cleaned = raw
    .replace(/^https?:\/\/(www\.)?(t\.me|telegram\.me)\//i, '')
    .replace(/^@+/, '')
    .split(/[/?#]/)[0]
    .trim();

  if (isDirectTelegramUsername(cleaned)) {
    return `https://t.me/${cleaned}`;
  }

  const digits = formatPhoneDigitsForLink(raw);
  if (digits) {
    return `https://t.me/+${digits}`;
  }

  return null;
}

function getWhatsappDigits(business: Business): string {
  return (
    formatPhoneDigitsForLink(business.whatsappPhone) ||
    formatPhoneDigitsForLink(business.phone)
  );
}

export const VolnaView: React.FC<VolnaViewProps> = ({
  businesses,
  isLoading = false,
  companiesError = null,
  isRefreshing = false,
  onRefreshCompanies,
  deals,
  customScripts,
  profile,
  contactQuota,
  onConsumeContactReveal,
  onAddToDeals,
  onNotify,
}) => {
  const [cityQuery, setCityQuery] = useState('');
  const [onlyNoSite, setOnlyNoSite] = useState(true);
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState<'left' | 'right'>('right');
  const [dealFlashId, setDealFlashId] = useState<string | null>(null);

  const [offerStyle, setOfferStyle] = useState<OfferAgentStyle>('short_question');
  const [selectedCustomScriptId, setSelectedCustomScriptId] = useState<string | null>(null);
  const [offerVariant, setOfferVariant] = useState(0);
  const [offerDraft, setOfferDraft] = useState('');
  const [copiedOffer, setCopiedOffer] = useState(false);
  const [copiedPhone, setCopiedPhone] = useState(false);
  const [isSpinningRefresh, setIsSpinningRefresh] = useState(false);

  const trimmedCity = cityQuery.trim();

  const queue = useMemo(() => {
    const byCity = !trimmedCity
      ? businesses
      : searchAndRankBusinesses(businesses, trimmedCity);
    const filtered = onlyNoSite ? byCity.filter(isCompanyWithoutWebsite) : byCity;

    return [...filtered].sort(compareBusinessesByDefaultPriority);
  }, [businesses, trimmedCity, onlyNoSite]);

  const current = queue[index] ?? null;
  const nextCard1 = queue[index + 1] ?? null;
  const nextCard2 = queue[index + 2] ?? null;

  useEffect(() => {
    setOfferVariant(0);
    setCopiedOffer(false);
    setCopiedPhone(false);
  }, [current?.id]);

  useEffect(() => {
    if (!current) {
      setOfferDraft('');
      return;
    }
    if (selectedCustomScriptId) {
      const custom = customScripts.find((s) => s.id === selectedCustomScriptId);
      if (custom) {
        setOfferDraft(fillScriptTemplate(custom.body, current, profile));
        setCopiedOffer(false);
        return;
      }
      setSelectedCustomScriptId(null);
    }
    setOfferDraft(generateUniqueOffer(current, offerStyle, profile, offerVariant));
    setCopiedOffer(false);
  }, [current, offerStyle, offerVariant, selectedCustomScriptId, customScripts, profile]);

  const handleCityInputChange = (value: string) => {
    setCityQuery(value);
    setIndex(0);
    setDirection('right');
  };

  const handleResetFilters = () => {
    setCityQuery('');
    setOnlyNoSite(false);
    setIndex(0);
    setDirection('right');
  };

  const handleSkip = useCallback(() => {
    if (!current) return;
    setDirection('left');
    setIndex((prev) => prev + 1);
  }, [current]);

  const handleTakeToDeals = useCallback(() => {
    if (!current) return;
    const styleLabel =
      VOLNA_OFFER_STYLES.find((s) => s.id === offerStyle)?.label ?? 'Оффер';
    const notePayload = offerDraft.trim()
      ? `[${styleLabel}] ${offerDraft.trim()}`
      : 'Добавлено из потока «Волна».';
    onAddToDeals(current, notePayload);
    onNotify(`«${current.name}» добавлена в сделки`);
    setDealFlashId(current.id);
    setDirection('right');
    setIndex((prev) => prev + 1);
    window.setTimeout(() => setDealFlashId(null), 260);
  }, [current, offerStyle, offerDraft, onAddToDeals, onNotify]);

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
        handleSkip();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleTakeToDeals();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSkip, handleTakeToDeals]);

  const handleRegenerateOffer = () => {
    setSelectedCustomScriptId(null);
    setOfferVariant((v) => v + 1);
    setIsSpinningRefresh(true);
    window.setTimeout(() => setIsSpinningRefresh(false), 300);
  };

  const handleCopyOffer = async () => {
    if (!offerDraft.trim()) return;
    try {
      await navigator.clipboard.writeText(offerDraft);
      setCopiedOffer(true);
      onNotify('Текст сообщения скопирован');
      window.setTimeout(() => setCopiedOffer(false), 1600);
    } catch {
      onNotify('Не удалось скопировать текст');
    }
  };

  const isContactUnlocked = Boolean(
    !contactQuota ||
      contactQuota.isUnlimited ||
      (current && contactQuota.unlockedIds.includes(current.id)),
  );

  const ensureContactUnlocked = (): boolean => {
    if (!current || !onConsumeContactReveal) return true;
    const res = onConsumeContactReveal(current.id);
    if (!res.allowed) {
      onNotify(
        res.error ||
          'Дневной лимит открытий (15/день) исчерпан. Добавьте лид или сообщите о сайте (+3/+5 откр.).',
      );
      return false;
    }
    return true;
  };

  const handleSilentCopyOffer = () => {
    if (!offerDraft.trim()) return;
    navigator.clipboard?.writeText(offerDraft).catch(() => {
      // Ignore clipboard permission errors
    });
  };

  const handleCopyPhone = async () => {
    if (!current?.phone) return;
    if (!ensureContactUnlocked()) return;
    try {
      await navigator.clipboard.writeText(current.phone);
      setCopiedPhone(true);
      onNotify(`Номер ${current.phone} скопирован`);
      window.setTimeout(() => setCopiedPhone(false), 1600);
    } catch {
      onNotify('Не удалось скопировать номер');
    }
  };

  const telegramUrl = current ? getDirectTelegramUrl(current) : null;
  const whatsappDigits = current ? getWhatsappDigits(current) : '';
  const whatsappUrl = whatsappDigits
    ? `https://wa.me/${whatsappDigits}?text=${encodeURIComponent(offerDraft)}`
    : null;
  const hasPhone = Boolean(current?.phone?.trim());
  const activeDeal = current ? deals[current.id] : undefined;

  return (
    <div className="flex min-h-[calc(100vh-106px)] flex-col items-center justify-center overflow-x-clip px-3 py-3 sm:px-5">
      <div className="flex w-full max-w-2xl flex-col gap-3.5">
        {/* Sleek Translucent Filter Bar matching «Поиск» */}
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/[0.08] bg-[#111113]/85 p-2 backdrop-blur-xl shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06),0_14px_36px_rgba(0,0,0,0.4)]">
          <div className="relative min-w-[200px] flex-1">
            <MapPin className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-500" />
            <input
              type="text"
              value={cityQuery}
              onChange={(e) => handleCityInputChange(e.target.value)}
              placeholder="Город или ниша: Москва, автосервис, Казань..."
              aria-label="Фильтр потока Волна по городу или нише"
              className="h-9.5 w-full rounded-xl border border-white/[0.06] bg-[#0b0b0d]/85 pl-9 pr-8 text-[13px] text-white placeholder:text-neutral-500 transition-all duration-200 focus:border-white/25 focus:outline-none"
            />
            {trimmedCity && (
              <button
                type="button"
                onClick={() => handleCityInputChange('')}
                aria-label="Очистить фильтр"
                className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-neutral-400 transition-colors hover:bg-white/10 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={onlyNoSite}
            onClick={() => {
              setOnlyNoSite((v) => !v);
              setIndex(0);
            }}
            className={`inline-flex h-9.5 shrink-0 items-center gap-2.5 rounded-xl border px-3 text-[12.5px] font-medium whitespace-nowrap transition-all duration-200 ${
              onlyNoSite
                ? 'border-white/20 bg-white/[0.09] text-white'
                : 'border-white/[0.08] bg-[#111114] text-neutral-400 hover:border-white/15 hover:text-neutral-200'
            }`}
          >
            <span
              aria-hidden="true"
              className={`relative inline-flex h-4 w-7.5 shrink-0 items-center rounded-full transition-colors duration-200 ${
                onlyNoSite ? 'bg-white' : 'bg-white/15'
              }`}
            >
              <span
                className={`inline-block h-3 w-3 rounded-full transition-transform duration-200 ${
                  onlyNoSite ? 'translate-x-4 bg-black' : 'translate-x-0.5 bg-neutral-400'
                }`}
              />
            </span>
            <span>Без сайта</span>
          </button>

          <div className="ml-auto flex items-center gap-2 border-l border-white/10 pl-2.5 pr-1 text-[12px] text-neutral-400">
            {isLoading && businesses.length === 0 ? (
              <span>Загрузка...</span>
            ) : current ? (
              <span className="font-mono tabular-nums text-neutral-300">
                {index + 1} / {queue.length}
              </span>
            ) : (
              <span className="font-mono tabular-nums text-neutral-500">
                {queue.length}
              </span>
            )}
          </div>
        </div>

        {/* CARD STACK DECK (Tinder / Apple Wallet depth + directional swipe animations) */}
        <div className="relative pb-7">
          {/* Background stacked card #2 (deepest layer) */}
          {current && nextCard2 && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-7 top-0 z-0 translate-y-6 scale-[0.92] rounded-2xl border border-white/[0.06] bg-[#111113]/60 backdrop-blur-md opacity-45 shadow-[0_18px_40px_rgba(0,0,0,0.5)] transition-all duration-300"
            />
          )}

          {/* Background stacked card #1 (next upcoming lead softly peeking underneath) */}
          {current && nextCard1 && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-7 top-0 z-10 flex translate-y-3 scale-[0.96] flex-col justify-end rounded-2xl border border-white/[0.08] bg-[#111113]/75 px-5 pb-2 backdrop-blur-lg opacity-75 shadow-[0_20px_50px_rgba(0,0,0,0.55)] transition-all duration-300"
            >
              <div className="flex items-center justify-between gap-3 text-[11px] text-neutral-500">
                <span className="truncate">
                  Далее: {nextCard1.name} · {nextCard1.city}
                </span>
                <span className="shrink-0 font-mono tabular-nums">
                  {nextCard1.rating > 0 ? `★ ${nextCard1.rating.toFixed(1)}` : ''}
                </span>
              </div>
            </div>
          )}

          {/* Foreground Active Lead Card */}
          <AnimatePresence mode="popLayout" custom={direction}>
            {isLoading && businesses.length === 0 ? (
              <motion.div
                key="volna-skeleton"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16 }}
                aria-busy="true"
                aria-label="Загрузка карточки компании"
                className="relative z-20 w-full rounded-2xl border border-white/[0.08] bg-[#111113] p-5 shadow-[0_24px_60px_rgba(0,0,0,0.6)]"
              >
                <div className="animate-pulse space-y-4">
                  <div className="flex items-start justify-between gap-4 border-b border-white/[0.07] pb-4">
                    <div className="flex items-start gap-3">
                      <div className="h-12 w-12 shrink-0 rounded-xl bg-white/[0.06]" />
                      <div className="space-y-2">
                        <div className="h-5 w-52 rounded bg-white/[0.08]" />
                        <div className="h-3.5 w-72 rounded bg-white/[0.05]" />
                      </div>
                    </div>
                    <div className="space-y-1.5 text-right">
                      <div className="ml-auto h-4 w-28 rounded bg-white/[0.07]" />
                      <div className="ml-auto h-3.5 w-36 rounded bg-white/[0.05]" />
                    </div>
                  </div>
                  <div className="h-9 w-full rounded-xl bg-white/[0.05]" />
                  <div className="h-28 w-full rounded-xl bg-white/[0.04]" />
                  <div className="flex gap-2">
                    <div className="h-9 w-28 rounded-xl bg-white/[0.06]" />
                    <div className="h-9 w-28 rounded-xl bg-white/[0.06]" />
                    <div className="h-9 w-40 rounded-xl bg-white/[0.06]" />
                  </div>
                </div>
              </motion.div>
            ) : current ? (
              <motion.article
                key={`${trimmedCity || 'all'}-${onlyNoSite ? 'ns' : 'any'}-${current.id}`}
                custom={direction}
                variants={CARD_DECK_VARIANTS}
                initial="enter"
                animate="center"
                exit="exit"
                className={`vesperx-volna-border-glow relative z-20 w-full rounded-[17px] p-[1px] shadow-[0_26px_64px_rgba(0,0,0,0.68)] transition-all ${
                  dealFlashId === current.id ? 'ring-1 ring-white/50' : ''
                }`}
              >
                <div className="overflow-hidden rounded-2xl bg-[#111113]/85 backdrop-blur-xl shadow-[inset_0_1px_0_0_rgba(255,255,255,0.08)]">
                {/* CARD HEADER */}
                <div className="border-b border-white/[0.07] px-5 py-4">
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                    <div className="flex min-w-0 items-start gap-3.5">
                      <CompanyCompactAvatar
                        photoUrl={current.photoUrl}
                        photos={current.photos}
                        name={current.name}
                        niche={current.niche}
                        nicheLabel={current.nicheLabel}
                        size="md"
                      />
                      <div className="min-w-0">
                        <h1 className="font-display text-[19px] font-bold leading-snug tracking-[-0.02em] text-white sm:text-[21px]">
                          {current.name}
                        </h1>
                        <p className="mt-0.5 text-[12.5px] leading-snug text-neutral-400">
                          {formatLocationLine(current)}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-row items-center justify-between gap-3 sm:flex-col sm:items-end sm:gap-1 sm:text-right">
                      <span className="inline-flex items-center gap-1.5 font-mono text-[13px] font-medium tabular-nums text-white whitespace-nowrap">
                        <Star className="h-3.5 w-3.5 fill-amber-400/90 text-amber-400/90" />
                        <span>{current.rating > 0 ? current.rating.toFixed(1) : '—'}</span>
                        <span className="text-neutral-600">·</span>
                        <span className="text-neutral-300">
                          {pluralizeReviews(current.reviewCount)}
                        </span>
                      </span>

                      <a
                        href={buildCompanyMapUrl(current)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[12px] font-medium text-neutral-400 whitespace-nowrap transition-colors hover:text-white"
                      >
                        <span>{formatMapSourceLinkLabel(current.sources)}</span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </a>
                    </div>
                  </div>

                  {/* Calm statuses + freshness + in-work + single-line Growth Point */}
                  <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
                    {current.status === 'no_site' ? (
                      <span className="rounded-md border border-[#5a232b] bg-[#211114] px-2 py-0.5 text-[11px] font-medium leading-tight text-[#e5929b]">
                        Нет сайта
                      </span>
                    ) : (
                      <span className="rounded-md border border-white/[0.08] bg-[#18181d] px-2 py-0.5 text-[11px] font-medium leading-tight text-neutral-300">
                        {STATUS_META[current.status].label}
                      </span>
                    )}

                    {(() => {
                      const freshness = formatLeadFreshness(
                        current.createdAt,
                        current.verifiedAt,
                      );
                      return (
                        <span
                          className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                            freshness.isFresh
                              ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300'
                              : 'border-white/[0.08] bg-[#16161b] text-neutral-300'
                          }`}
                        >
                          {freshness.label}
                        </span>
                      );
                    })()}

                    <span className="rounded-md border border-white/[0.08] bg-[#16161b] px-2 py-0.5 text-[11px] font-medium text-neutral-300">
                      В работе у {current.inWorkCount} чел.
                    </span>

                    <span aria-hidden="true" className="hidden text-neutral-700 sm:inline">
                      ·
                    </span>

                    <p className="min-w-0 flex-1 truncate text-[12.5px] text-neutral-300">
                      <span className="text-neutral-500">Точка роста: </span>
                      {buildCompactGrowthLine(current)}
                    </p>
                  </div>
                </div>

                {/* OFFER GENERATOR BLOCK */}
                <div className="border-b border-white/[0.07] px-5 py-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div
                      role="tablist"
                      aria-label="Стиль сообщения"
                      className="inline-flex items-center gap-1 rounded-xl border border-white/[0.07] bg-[#0b0b0d] p-0.5"
                    >
                      {VOLNA_OFFER_STYLES.map((styleOpt) => {
                        const isActive =
                          !selectedCustomScriptId && offerStyle === styleOpt.id;
                        return (
                          <button
                            key={styleOpt.id}
                            type="button"
                            role="tab"
                            aria-selected={isActive}
                            onClick={() => {
                              setSelectedCustomScriptId(null);
                              setOfferStyle(styleOpt.id);
                              setOfferVariant(0);
                            }}
                            className={`rounded-lg px-2.5 py-1 text-[12px] font-medium whitespace-nowrap transition-all duration-200 ${
                              isActive
                                ? 'bg-[#1f1f24] text-white shadow-[inset_0_1px_0_0_rgba(255,255,255,0.08)]'
                                : 'text-neutral-400 hover:text-neutral-200'
                            }`}
                          >
                            {styleOpt.label}
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleRegenerateOffer}
                        title="Сгенерировать другой вариант"
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#0b0b0d] px-2.5 text-[12px] font-medium text-neutral-300 whitespace-nowrap transition-all duration-200 hover:border-white/20 hover:text-white active:scale-[0.97]"
                      >
                        <RefreshCw
                          className={`h-3.5 w-3.5 transition-transform duration-300 ${
                            isSpinningRefresh ? 'rotate-180' : ''
                          }`}
                        />
                        <span className="hidden sm:inline">Другой вариант</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleCopyOffer}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#0b0b0d] px-2.5 text-[12px] font-medium text-neutral-200 whitespace-nowrap transition-all duration-200 hover:border-white/20 hover:text-white active:scale-[0.97]"
                      >
                        {copiedOffer ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-400" />
                            <span>Скопировано</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5 text-neutral-400" />
                            <span>Копировать</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Saved «Мои скрипты» quick switcher */}
                  {customScripts.length > 0 && (
                    <div className="no-scrollbar mt-2 flex items-center gap-1.5 overflow-x-auto pb-0.5">
                      <span className="shrink-0 text-[11.5px] text-neutral-500">
                        Мои скрипты:
                      </span>
                      {customScripts.map((script) => {
                        const isActive = selectedCustomScriptId === script.id;
                        return (
                          <button
                            key={script.id}
                            type="button"
                            onClick={() => setSelectedCustomScriptId(script.id)}
                            className={`max-w-[180px] shrink-0 truncate rounded-lg border px-2 py-0.5 text-[11.5px] font-medium transition-colors ${
                              isActive
                                ? 'border-white/30 bg-[#1f1f24] text-white'
                                : 'border-white/[0.08] bg-[#0b0b0d] text-neutral-400 hover:border-white/20 hover:text-neutral-200'
                            }`}
                          >
                            {script.title}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <textarea
                    rows={4}
                    value={offerDraft}
                    onChange={(e) => setOfferDraft(e.target.value)}
                    aria-label="Текст первого сообщения"
                    className="mt-2.5 w-full resize-none rounded-xl border border-white/[0.07] bg-[#0b0b0d] px-3.5 py-2.5 text-[13px] leading-[1.55] text-neutral-100 transition-colors focus:border-white/25 focus:outline-none"
                  />
                </div>

                {/* CONTACTS BAR (Only active real contacts — branded soft Telegram & WhatsApp, gated by daily quota) */}
                {(telegramUrl || whatsappUrl || hasPhone) && (
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] px-5 py-3">
                    <div className="flex flex-wrap items-center gap-2">
                      {telegramUrl && (
                        <a
                          href={telegramUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => {
                            if (!ensureContactUnlocked()) {
                              e.preventDefault();
                              return;
                            }
                            handleSilentCopyOffer();
                          }}
                          className="inline-flex h-9 items-center gap-2 rounded-xl border border-[#0088cc]/30 bg-[#0088cc]/15 px-3.5 text-[13px] font-medium text-[#38bdf8] whitespace-nowrap transition-all duration-200 hover:-translate-y-[1px] hover:bg-[#0088cc]/25"
                        >
                          <TelegramLogo className="h-4 w-4 shrink-0 text-[#38bdf8]" />
                          <span>Telegram</span>
                        </a>
                      )}

                      {whatsappUrl && (
                        <a
                          href={whatsappUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => {
                            if (!ensureContactUnlocked()) {
                              e.preventDefault();
                              return;
                            }
                            handleSilentCopyOffer();
                          }}
                          className="inline-flex h-9 items-center gap-2 rounded-xl border border-[#25d366]/30 bg-[#25d366]/15 px-3.5 text-[13px] font-medium text-[#4ade80] whitespace-nowrap transition-all duration-200 hover:-translate-y-[1px] hover:bg-[#25d366]/25"
                        >
                          <WhatsAppLogo className="h-4 w-4 shrink-0 text-[#4ade80]" />
                          <span>WhatsApp</span>
                        </a>
                      )}

                      {hasPhone && (
                        <button
                          type="button"
                          onClick={handleCopyPhone}
                          title={
                            isContactUnlocked
                              ? 'Скопировать номер телефона'
                              : 'Нажмите, чтобы открыть и скопировать номер (1 лимит)'
                          }
                          className="inline-flex h-9 items-center gap-2 rounded-xl border border-zinc-300/25 bg-gradient-to-b from-zinc-200/[0.14] to-zinc-400/[0.06] px-3.5 font-mono text-[12.5px] tabular-nums text-zinc-100 whitespace-nowrap shadow-[inset_0_1px_0_rgba(255,255,255,0.16)] transition-all duration-200 hover:-translate-y-[1px] hover:border-zinc-200/40 hover:from-zinc-200/[0.2] hover:to-zinc-400/[0.1] hover:text-white active:scale-[0.98]"
                        >
                          <Phone className="h-3.5 w-3.5 shrink-0 text-zinc-200" />
                          <span>
                            {isContactUnlocked
                              ? current.phone
                              : maskPhoneDisplay(current.phone)}
                          </span>
                          {copiedPhone ? (
                            <Check className="h-3.5 w-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="h-3.5 w-3.5 text-zinc-300" />
                          )}
                        </button>
                      )}
                    </div>

                    {contactQuota && (
                      <span className="rounded-lg border border-white/[0.08] bg-[#16161b] px-2.5 py-1 text-[11px] font-medium text-neutral-400">
                        {contactQuota.isUnlimited
                          ? 'PRO · безлимит'
                          : `Осталось: ${contactQuota.remainingToday}/${contactQuota.baseLimit}${
                              contactQuota.bonusAvailable > 0
                                ? ` (+${contactQuota.bonusAvailable} бонус)`
                                : ''
                            }`}
                      </span>
                    )}
                  </div>
                )}

                {/* BOTTOM FLOW ACTION BUTTONS: ← Пропустить | + В сделки */}
                <div className="flex items-center justify-between gap-3 bg-[#0d0d10]/85 px-5 py-3.5">
                  <button
                    type="button"
                    onClick={handleSkip}
                    className="inline-flex h-10.5 flex-1 items-center justify-center gap-2 rounded-xl border border-white/[0.09] bg-[#151519] px-4 text-[13.5px] font-medium text-neutral-200 whitespace-nowrap transition-all duration-200 hover:border-white/25 hover:bg-[#1c1c22] hover:text-white active:scale-[0.98]"
                  >
                    <kbd className="inline-flex h-5 items-center rounded-md border border-white/10 bg-[#0b0b0d] px-1.5 font-mono text-[11px] text-neutral-400">
                      <ArrowLeft className="h-3 w-3" />
                    </kbd>
                    <span>Пропустить</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleTakeToDeals}
                    className="inline-flex h-10.5 flex-1 items-center justify-center gap-1.5 rounded-xl bg-white px-5 text-[13.5px] font-semibold text-black whitespace-nowrap shadow-[0_8px_24px_rgba(255,255,255,0.14)] transition-all duration-200 hover:-translate-y-[1px] hover:bg-neutral-100 active:scale-[0.98]"
                  >
                    <Plus className="h-4 w-4" />
                    <span>{activeDeal ? 'Обновить в сделках' : 'В сделки'}</span>
                  </button>
                </div>
                </div>
              </motion.article>
            ) : (
              <motion.div
                key="volna-done"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2 }}
                className="relative z-20 w-full rounded-2xl border border-white/[0.08] bg-[#111113]/85 px-6 py-12 text-center backdrop-blur-xl shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06),0_20px_50px_rgba(0,0,0,0.5)]"
              >
                <h2 className="font-display text-[18px] font-bold text-white">
                  {businesses.length === 0
                    ? companiesError
                      ? 'Не удалось загрузить базу компаний'
                      : 'В базе пока нет компаний'
                    : queue.length === 0
                      ? 'По выбранным фильтрам компаний нет'
                      : `Вы просмотрели все ${queue.length} компаний`}
                </h2>
                <p className="mt-1.5 text-[13px] text-neutral-400">
                  {businesses.length === 0
                    ? companiesError
                      ? `Ответ базы: ${companiesError}`
                      : 'Обновите базу или добавьте компании.'
                    : queue.length === 0
                      ? 'Измените город, нишу или отключите переключатель «Без сайта».'
                      : 'Сбросьте фильтры или запустите поток заново.'}
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                  {businesses.length === 0 && onRefreshCompanies && (
                    <button
                      type="button"
                      disabled={isRefreshing}
                      onClick={() => void onRefreshCompanies()}
                      className="inline-flex h-9.5 items-center gap-2 rounded-xl bg-white px-4 text-[13px] font-semibold text-black transition-all duration-200 hover:bg-neutral-200 active:scale-[0.98] disabled:opacity-60"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
                      <span>{isRefreshing ? 'Обновляем...' : 'Обновить базу'}</span>
                    </button>
                  )}
                  {queue.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setIndex(0)}
                      className="inline-flex h-9.5 items-center gap-1.5 rounded-xl bg-white px-4 text-[13px] font-semibold text-black transition-all duration-200 hover:bg-neutral-200 active:scale-[0.98]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Пройти заново</span>
                    </button>
                  )}
                  {(trimmedCity || onlyNoSite) && businesses.length > 0 && (
                    <button
                      type="button"
                      onClick={handleResetFilters}
                      className="inline-flex h-9.5 items-center rounded-xl border border-white/[0.1] bg-[#0b0b0d] px-4 text-[13px] font-medium text-neutral-200 transition-colors hover:border-white/25 hover:text-white"
                    >
                      Сбросить фильтры
                    </button>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};
