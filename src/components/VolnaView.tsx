import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  Copy,
  Globe,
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
  CustomScript,
  DealRecord,
  UserProfile,
} from '../types';
import {
  compareBusinessesByDefaultPriority,
  searchAndRankBusinesses,
  STATUS_META,
} from '../data/businesses';
import {
  formatVerifiedDate,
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
  formatPhoneDigitsForLink,
  isDirectTelegramUsername,
} from '../lib/supabase';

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

const VOLNA_OFFER_STYLES: { id: OfferAgentStyle; label: string }[] = [
  { id: 'short_question', label: 'Короткий заход' },
  { id: 'lost_leads', label: 'Через потерю заявок' },
  { id: 'card_audit', label: 'Аудит карточки' },
];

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
  onAddToDeals,
  onNotify,
}) => {
  const [cityQuery, setCityQuery] = useState('');
  const [onlyNoSite, setOnlyNoSite] = useState(true);
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState<'left' | 'right'>('right');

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
    const filtered = onlyNoSite ? byCity.filter((b) => b.status === 'no_site') : byCity;

    return [...filtered].sort((a, b) => {
      const aFresh = !deals[a.id] && a.outreachCount === 0 ? 1 : 0;
      const bFresh = !deals[b.id] && b.outreachCount === 0 ? 1 : 0;
      if (bFresh !== aFresh) return bFresh - aFresh;
      return compareBusinessesByDefaultPriority(a, b);
    });
  }, [businesses, deals, trimmedCity, onlyNoSite]);

  const current = queue[index] ?? null;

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
    setDirection('right');
    setIndex((prev) => prev + 1);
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

  const handleSilentCopyOffer = () => {
    if (!offerDraft.trim()) return;
    navigator.clipboard?.writeText(offerDraft).catch(() => {
      // Ignore clipboard permission errors
    });
  };

  const handleCopyPhone = async () => {
    if (!current?.phone) return;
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
    <div className="flex min-h-[calc(100vh-106px)] flex-col items-center justify-center bg-[#09090b] px-3 py-3 sm:px-5">
      <div className="flex w-full max-w-[740px] flex-col gap-3">
        {/* Compact Filter Bar */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1">
            <MapPin className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-500" />
            <input
              type="text"
              value={cityQuery}
              onChange={(e) => handleCityInputChange(e.target.value)}
              placeholder="Город или ниша: Москва, автосервис, Казань..."
              aria-label="Фильтр потока Волна по городу или нише"
              className="h-9 w-full rounded-lg border border-[#27272a] bg-[#121212] pl-8.5 pr-8 text-[13px] text-white placeholder:text-neutral-500 transition-colors focus:border-neutral-500 focus:outline-none"
            />
            {trimmedCity && (
              <button
                type="button"
                onClick={() => handleCityInputChange('')}
                aria-label="Очистить фильтр"
                className="absolute right-2 top-1/2 flex h-5.5 w-5.5 -translate-y-1/2 items-center justify-center rounded text-neutral-400 transition-colors hover:bg-white/10 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              setOnlyNoSite((v) => !v);
              setIndex(0);
            }}
            aria-pressed={onlyNoSite}
            className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-[12.5px] font-medium whitespace-nowrap transition-colors ${
              onlyNoSite
                ? 'border-white/30 bg-white text-black'
                : 'border-[#27272a] bg-[#121212] text-neutral-400 hover:border-neutral-600 hover:text-neutral-200'
            }`}
          >
            <Globe className="h-3.5 w-3.5" />
            <span>Только без сайта</span>
          </button>

          <div className="ml-auto flex items-center gap-2 text-[12px] text-neutral-400">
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

        {/* Single-Screen Professional Lead Card */}
        <AnimatePresence mode="wait" custom={direction}>
          {isLoading && businesses.length === 0 ? (
            <motion.div
              key="volna-skeleton"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              aria-busy="true"
              aria-label="Загрузка карточки компании"
              className="w-full rounded-xl border border-[#27272a] bg-[#121212] p-5"
            >
              <div className="animate-pulse space-y-4">
                <div className="flex items-start justify-between gap-4 border-b border-[#27272a] pb-4">
                  <div className="flex items-start gap-3">
                    <div className="h-11 w-11 shrink-0 rounded-lg bg-white/[0.06]" />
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
                <div className="h-8 w-full rounded-lg bg-white/[0.05]" />
                <div className="h-28 w-full rounded-lg bg-white/[0.04]" />
                <div className="flex gap-2">
                  <div className="h-9 w-28 rounded-lg bg-white/[0.06]" />
                  <div className="h-9 w-28 rounded-lg bg-white/[0.06]" />
                  <div className="h-9 w-40 rounded-lg bg-white/[0.06]" />
                </div>
              </div>
            </motion.div>
          ) : current ? (
            <motion.article
              key={`${trimmedCity || 'all'}-${onlyNoSite ? 'ns' : 'any'}-${current.id}`}
              custom={direction}
              initial={{
                opacity: 0,
                x: direction === 'left' ? -24 : 24,
              }}
              animate={{ opacity: 1, x: 0 }}
              exit={{
                opacity: 0,
                x: direction === 'left' ? -48 : 48,
                transition: { duration: 0.16, ease: [0.16, 1, 0.3, 1] },
              }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="w-full overflow-hidden rounded-xl border border-[#27272a] bg-[#121212]"
            >
              {/* CARD HEADER */}
              <div className="border-b border-[#27272a] px-5 py-4">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                  {/* Left: 56x56 photo OR 44x44 niche icon + Company Name + City/Address/Niche */}
                  <div className="flex min-w-0 items-start gap-3">
                    <CompanyCompactAvatar
                      photoUrl={current.photoUrl}
                      photos={current.photos}
                      name={current.name}
                      niche={current.niche}
                      nicheLabel={current.nicheLabel}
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

                  {/* Right: Rating & reviews on one line + Map link */}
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
                      href={current.yandexMapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[12px] font-medium text-neutral-400 whitespace-nowrap transition-colors hover:text-white"
                    >
                      <span>{formatMapSourceLinkLabel(current.sources)}</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </div>

                {/* Two calm statuses + single-line Growth Point */}
                <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
                  {current.status === 'no_site' ? (
                    <span className="rounded border border-[#5a232b] bg-[#211114] px-2 py-0.5 text-[11px] font-medium leading-tight text-[#e5929b]">
                      Нет сайта
                    </span>
                  ) : (
                    <span className="rounded border border-[#27272a] bg-[#18181b] px-2 py-0.5 text-[11px] font-medium leading-tight text-neutral-300">
                      {STATUS_META[current.status].label}
                    </span>
                  )}

                  <span className="rounded border border-[#27272a] bg-[#09090b] px-2 py-0.5 text-[11px] font-medium leading-tight text-neutral-400">
                    {formatVerifiedDate(current.verifiedAt)}
                  </span>

                  <span
                    aria-hidden="true"
                    className="hidden text-neutral-700 sm:inline"
                  >
                    ·
                  </span>

                  <p className="min-w-0 flex-1 truncate text-[12.5px] text-neutral-300">
                    <span className="text-neutral-500">Точка роста: </span>
                    {buildCompactGrowthLine(current)}
                  </p>
                </div>
              </div>

              {/* OFFER GENERATOR BLOCK */}
              <div className="border-b border-[#27272a] px-5 py-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {/* 3 compact style tabs */}
                  <div
                    role="tablist"
                    aria-label="Стиль сообщения"
                    className="inline-flex items-center gap-1 rounded-lg border border-[#27272a] bg-[#09090b] p-0.5"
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
                          className={`rounded-md px-2.5 py-1 text-[12px] font-medium whitespace-nowrap transition-colors ${
                            isActive
                              ? 'bg-[#222226] text-white'
                              : 'text-neutral-400 hover:text-neutral-200'
                          }`}
                        >
                          {styleOpt.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* Refresh variant + Copy buttons */}
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleRegenerateOffer}
                      title="Сгенерировать другой вариант"
                      className="inline-flex h-7.5 items-center gap-1.5 rounded-md border border-[#27272a] bg-[#09090b] px-2.5 text-[12px] font-medium text-neutral-300 whitespace-nowrap transition-colors hover:border-neutral-500 hover:text-white active:scale-[0.98]"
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
                      className="inline-flex h-7.5 items-center gap-1.5 rounded-md border border-[#27272a] bg-[#09090b] px-2.5 text-[12px] font-medium text-neutral-200 whitespace-nowrap transition-colors hover:border-neutral-500 hover:text-white active:scale-[0.98]"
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
                          className={`max-w-[180px] shrink-0 truncate rounded-md border px-2 py-0.5 text-[11.5px] font-medium transition-colors ${
                            isActive
                              ? 'border-white/35 bg-[#222226] text-white'
                              : 'border-[#27272a] bg-[#09090b] text-neutral-400 hover:border-neutral-500 hover:text-neutral-200'
                          }`}
                        >
                          {script.title}
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Editable Offer Textarea (4 lines, clean vertical rhythm) */}
                <textarea
                  rows={4}
                  value={offerDraft}
                  onChange={(e) => setOfferDraft(e.target.value)}
                  aria-label="Текст первого сообщения"
                  className="mt-2.5 w-full resize-none rounded-lg border border-[#27272a] bg-[#09090b] px-3.5 py-2.5 text-[13px] leading-[1.55] text-neutral-100 transition-colors focus:border-neutral-500 focus:outline-none"
                />
              </div>

              {/* CONTACTS BAR (Only active real contacts — no empty stubs, no MAX) */}
              {(telegramUrl || whatsappUrl || hasPhone) && (
                <div className="flex flex-wrap items-center gap-2 border-b border-[#27272a] px-5 py-3">
                  {telegramUrl && (
                    <a
                      href={telegramUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={handleSilentCopyOffer}
                      className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#27272a] bg-[#18181b] px-3.5 text-[13px] font-medium text-white whitespace-nowrap transition-colors hover:border-neutral-500 hover:bg-[#222226]"
                    >
                      <TelegramLogo className="h-4 w-4 shrink-0 text-neutral-200" />
                      <span>Telegram</span>
                    </a>
                  )}

                  {whatsappUrl && (
                    <a
                      href={whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={handleSilentCopyOffer}
                      className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#27272a] bg-[#18181b] px-3.5 text-[13px] font-medium text-white whitespace-nowrap transition-colors hover:border-neutral-500 hover:bg-[#222226]"
                    >
                      <WhatsAppLogo className="h-4 w-4 shrink-0 text-neutral-200" />
                      <span>WhatsApp</span>
                    </a>
                  )}

                  {hasPhone && (
                    <button
                      type="button"
                      onClick={handleCopyPhone}
                      title="Скопировать номер телефона"
                      className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#27272a] bg-[#09090b] px-3.5 font-mono text-[12.5px] tabular-nums text-neutral-200 whitespace-nowrap transition-colors hover:border-neutral-500 hover:text-white active:scale-[0.98]"
                    >
                      <Phone className="h-3.5 w-3.5 shrink-0 text-neutral-400" />
                      <span>{current.phone}</span>
                      {copiedPhone ? (
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="h-3.5 w-3.5 text-neutral-500" />
                      )}
                    </button>
                  )}
                </div>
              )}

              {/* BOTTOM FLOW ACTION BUTTONS: ← Пропустить | + В сделки */}
              <div className="flex items-center justify-between gap-3 bg-[#0f0f11] px-5 py-3.5">
                <button
                  type="button"
                  onClick={handleSkip}
                  className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-lg border border-[#27272a] bg-[#121212] px-4 text-[13.5px] font-medium text-neutral-200 whitespace-nowrap transition-colors hover:border-neutral-500 hover:bg-[#1a1a1d] hover:text-white active:scale-[0.98]"
                >
                  <kbd className="inline-flex h-5 items-center rounded border border-[#27272a] bg-[#09090b] px-1.5 font-mono text-[11px] text-neutral-400">
                    <ArrowLeft className="h-3 w-3" />
                  </kbd>
                  <span>Пропустить</span>
                </button>

                <button
                  type="button"
                  onClick={handleTakeToDeals}
                  className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg bg-white px-5 text-[13.5px] font-semibold text-black whitespace-nowrap transition-colors hover:bg-neutral-200 active:scale-[0.98]"
                >
                  <Plus className="h-4 w-4" />
                  <span>{activeDeal ? 'Обновить в сделках' : 'В сделки'}</span>
                </button>
              </div>
            </motion.article>
          ) : (
            <motion.div
              key="volna-done"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="w-full rounded-xl border border-[#27272a] bg-[#121212] px-6 py-12 text-center"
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
                    ? 'Измените город, нишу или отключите фильтр «Только без сайта».'
                    : 'Сбросьте фильтры или запустите поток заново.'}
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                {businesses.length === 0 && onRefreshCompanies && (
                  <button
                    type="button"
                    disabled={isRefreshing}
                    onClick={() => void onRefreshCompanies()}
                    className="inline-flex h-9 items-center gap-2 rounded-lg bg-white px-4 text-[13px] font-semibold text-black transition-colors hover:bg-neutral-200 disabled:opacity-60"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
                    <span>{isRefreshing ? 'Обновляем...' : 'Обновить базу'}</span>
                  </button>
                )}
                {queue.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setIndex(0)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-white px-4 text-[13px] font-semibold text-black transition-colors hover:bg-neutral-200"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Пройти заново</span>
                  </button>
                )}
                {(trimmedCity || onlyNoSite) && businesses.length > 0 && (
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="inline-flex h-9 items-center rounded-lg border border-[#27272a] bg-[#09090b] px-4 text-[13px] font-medium text-neutral-200 transition-colors hover:border-neutral-500 hover:text-white"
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
  );
};
