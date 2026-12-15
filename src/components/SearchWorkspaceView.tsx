import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Briefcase,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  Globe,
  Heart,
  MapPin,
  MessageSquare,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Star,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import {
  Business,
  CommunityScript,
  CustomScript,
  DealRecord,
  PlatformUser,
  UserProfile,
} from '../types';
import { searchAndRankBusinesses } from '../data/businesses';
import { searchPlatformUsers } from '../data/community';
import { fillScriptTemplate } from '../data/offers';
import {
  CATALOG_CITIES,
  CATALOG_NICHES,
  formatVerifiedDate,
  generateUniqueOffer,
  matchesCityFilter,
  matchesNicheFilter,
  NicheFilterId,
  OFFER_AGENT_STYLES,
  OfferAgentStyle,
} from '../data/offerGenerator';
import {
  CompanyPhotoCover,
  TelegramLogo,
  WhatsAppLogo,
} from './BrandIcons';
import { VesperProBadge } from './VesperProBadge';
import {
  formatPhoneDigitsForLink,
  isDirectTelegramUsername,
} from '../lib/supabase';

const PAGE_SIZE = 30;

interface SearchWorkspaceViewProps {
  businesses: Business[];
  initialFocusCompany?: { id: string; name?: string } | null;
  onConsumeFocusCompany?: () => void;
  isLoading?: boolean;
  companiesError?: string | null;
  isRefreshing?: boolean;
  onRefreshCompanies?: () => void | Promise<void>;
  platformUsers: PlatformUser[];
  favorites: string[];
  friendUsernames: string[];
  deals: Record<string, DealRecord>;
  customScripts: CustomScript[];
  communityScripts: CommunityScript[];
  profile: UserProfile;
  onToggleFavorite: (businessId: string) => void;
  onToggleFriend: (username: string) => void;
  onOpenUserProfile: (username: string) => void;
  onMessageUser: (username: string) => void;
  onAddToDeals: (business: Business, note?: string) => void;
  onNotify: (message: string) => void;
}

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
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

function getDirectWhatsappUrl(business: Business, draft?: string): string | null {
  const digits = formatPhoneDigitsForLink(business.whatsappPhone);
  if (!digits) return null;
  return draft && draft.trim()
    ? `https://wa.me/${digits}?text=${encodeURIComponent(draft)}`
    : `https://wa.me/${digits}`;
}

function getDirectPhoneDigits(business: Business): string {
  return formatPhoneDigitsForLink(business.phone);
}

function hasDirectMessengerInDb(business: Business): boolean {
  return Boolean(getDirectTelegramUrl(business) || getDirectWhatsappUrl(business));
}

function formatFullAddress(business: Business): string {
  const city = business.city.trim();
  const address = business.address.trim();
  if (!address) {
    return business.district ? `${city}, ${business.district}` : city;
  }
  if (city && address.toLowerCase().includes(city.toLowerCase())) {
    return address;
  }
  return city ? `${city}, ${address}` : address;
}

function formatSourcesText(sources: ('yandex' | '2gis')[]): string {
  const labels: string[] = [];
  if (sources.includes('yandex')) labels.push('Яндекс Карты');
  if (sources.includes('2gis')) labels.push('2ГИС');
  return labels.length > 0 ? labels.join(' / ') : 'Яндекс Карты';
}

function pluralizeReviewsShort(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return `${count} отзыв`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${count} отзыва`;
  return `${count} отзывов`;
}

export const SearchWorkspaceView: React.FC<SearchWorkspaceViewProps> = ({
  businesses,
  initialFocusCompany = null,
  onConsumeFocusCompany,
  isLoading = false,
  companiesError = null,
  isRefreshing = false,
  onRefreshCompanies,
  platformUsers,
  favorites,
  friendUsernames,
  deals,
  customScripts,
  profile,
  onToggleFavorite,
  onToggleFriend,
  onOpenUserProfile,
  onMessageUser,
  onAddToDeals,
  onNotify,
}) => {
  const [query, setQuery] = useState('');
  const [selectedCity, setSelectedCity] = useState<string>('Все города');
  const [selectedNiche, setSelectedNiche] = useState<NicheFilterId>('all');
  const [onlyNoSite, setOnlyNoSite] = useState<boolean>(true);
  const [onlyWithMessengers, setOnlyWithMessengers] = useState<boolean>(false);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [selectedId, setSelectedId] = useState<string>('');

  useEffect(() => {
    if (!initialFocusCompany) return;
    const match = businesses.find((b) => b.id === initialFocusCompany.id);
    if (match) {
      setSelectedCity('Все города');
      setSelectedNiche('all');
      setOnlyWithMessengers(false);
      if (match.status !== 'no_site') {
        setOnlyNoSite(false);
      }
      setQuery(match.name);
      setSelectedId(match.id);
      setCurrentPage(1);
    } else if (initialFocusCompany.name) {
      setSelectedCity('Все города');
      setSelectedNiche('all');
      setOnlyWithMessengers(false);
      setOnlyNoSite(false);
      setQuery(initialFocusCompany.name);
      setCurrentPage(1);
    }
    onConsumeFocusCompany?.();
  }, [initialFocusCompany, businesses, onConsumeFocusCompany]);

  const [offerStyle, setOfferStyle] = useState<OfferAgentStyle>('short_question');
  const [selectedCustomScriptId, setSelectedCustomScriptId] = useState<string | null>(null);
  const [offerVariant, setOfferVariant] = useState<number>(0);
  const [messageDraft, setMessageDraft] = useState<string>('');
  const [copiedOffer, setCopiedOffer] = useState<boolean>(false);
  const [copiedPhone, setCopiedPhone] = useState<boolean>(false);
  const [isSpinningRefresh, setIsSpinningRefresh] = useState<boolean>(false);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const listScrollRef = useRef<HTMLDivElement | null>(null);
  const detailScrollRef = useRef<HTMLDivElement | null>(null);

  const trimmedQuery = query.trim();
  const isAtMentionQuery = trimmedQuery.startsWith('@');

  const matchedUsers = useMemo(
    () => (trimmedQuery ? searchPlatformUsers(platformUsers, trimmedQuery) : []),
    [platformUsers, trimmedQuery]
  );

  const results = useMemo(() => {
    if (isAtMentionQuery) return [];
    const ranked = searchAndRankBusinesses(businesses, trimmedQuery);
    return ranked.filter((biz) => {
      if (onlyNoSite && biz.status !== 'no_site') return false;
      if (onlyWithMessengers && !hasDirectMessengerInDb(biz)) return false;
      if (!matchesCityFilter(biz, selectedCity)) return false;
      if (!matchesNicheFilter(biz, selectedNiche)) return false;
      return true;
    });
  }, [
    businesses,
    trimmedQuery,
    isAtMentionQuery,
    onlyNoSite,
    onlyWithMessengers,
    selectedCity,
    selectedNiche,
  ]);

  const totalPages = Math.max(1, Math.ceil(results.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);

  useEffect(() => {
    setCurrentPage(1);
    listScrollRef.current?.scrollTo({ top: 0 });
  }, [trimmedQuery, selectedCity, selectedNiche, onlyNoSite, onlyWithMessengers]);

  const paginatedResults = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return results.slice(start, start + PAGE_SIZE);
  }, [results, safePage]);

  const selectedBusiness = useMemo(() => {
    if (paginatedResults.length === 0) return null;
    return paginatedResults.find((b) => b.id === selectedId) ?? paginatedResults[0];
  }, [paginatedResults, selectedId]);

  useEffect(() => {
    if (selectedBusiness && selectedBusiness.id !== selectedId) {
      setSelectedId(selectedBusiness.id);
      setOfferVariant(0);
    }
  }, [selectedBusiness, selectedId]);

  useEffect(() => {
    if (!selectedBusiness) return;
    if (selectedCustomScriptId) {
      const custom = customScripts.find((s) => s.id === selectedCustomScriptId);
      if (custom) {
        setMessageDraft(fillScriptTemplate(custom.body, selectedBusiness, profile));
        setCopiedOffer(false);
        setCopiedPhone(false);
        return;
      }
      setSelectedCustomScriptId(null);
    }
    setMessageDraft(
      generateUniqueOffer(selectedBusiness, offerStyle, profile, offerVariant)
    );
    setCopiedOffer(false);
    setCopiedPhone(false);
  }, [
    selectedBusiness,
    offerStyle,
    offerVariant,
    selectedCustomScriptId,
    customScripts,
    profile,
  ]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const hasActiveFilters =
    Boolean(trimmedQuery) ||
    selectedCity !== 'Все города' ||
    selectedNiche !== 'all' ||
    !onlyNoSite ||
    onlyWithMessengers;

  const handleResetFilters = () => {
    setQuery('');
    setSelectedCity('Все города');
    setSelectedNiche('all');
    setOnlyNoSite(false);
    setOnlyWithMessengers(false);
    setCurrentPage(1);
    setSelectedId('');
  };

  const handleSelectCompany = (bizId: string) => {
    setSelectedId(bizId);
    setOfferVariant(0);
    if (typeof window !== 'undefined') {
      if (window.innerWidth < 1024) {
        window.requestAnimationFrame(() => {
          detailScrollRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
      } else {
        detailScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  };

  const handleRegenerateOffer = () => {
    setSelectedCustomScriptId(null);
    setOfferVariant((v) => v + 1);
    setIsSpinningRefresh(true);
    window.setTimeout(() => setIsSpinningRefresh(false), 320);
  };

  const handleCopyOffer = async () => {
    try {
      await navigator.clipboard.writeText(messageDraft);
      setCopiedOffer(true);
      onNotify('Текст сообщения скопирован');
      window.setTimeout(() => setCopiedOffer(false), 1800);
    } catch {
      onNotify('Не удалось скопировать текст');
    }
  };

  const handleSilentCopyOffer = () => {
    if (!messageDraft.trim()) return;
    navigator.clipboard?.writeText(messageDraft).catch(() => {
      // Ignore clipboard permission errors
    });
  };

  const handleCopyPhone = async () => {
    if (!selectedBusiness?.phone) return;
    try {
      await navigator.clipboard.writeText(selectedBusiness.phone);
      setCopiedPhone(true);
      onNotify(`Номер ${selectedBusiness.phone} скопирован`);
      window.setTimeout(() => setCopiedPhone(false), 1800);
    } catch {
      onNotify('Не удалось скопировать номер');
    }
  };

  const handleAddToDealsClick = () => {
    if (!selectedBusiness) return;
    const styleLabel =
      OFFER_AGENT_STYLES.find((s) => s.id === offerStyle)?.label ?? 'Оффер';
    const notePayload = messageDraft.trim()
      ? `[${styleLabel}] ${messageDraft.trim()}`
      : selectedBusiness.recommendedFormat;
    onAddToDeals(selectedBusiness, notePayload);
    onNotify(
      deals[selectedBusiness.id]
        ? `Оффер для «${selectedBusiness.name}» обновлён в сделках`
        : `«${selectedBusiness.name}» добавлена в сделки с оффером`
    );
  };

  const handlePageChange = (nextPage: number) => {
    const clamped = Math.max(1, Math.min(totalPages, nextPage));
    setCurrentPage(clamped);
    setSelectedId('');
    listScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const activeDeal = selectedBusiness ? deals[selectedBusiness.id] : undefined;
  const selectedTelegramUrl = selectedBusiness
    ? getDirectTelegramUrl(selectedBusiness)
    : null;
  const selectedWhatsappUrl = selectedBusiness
    ? getDirectWhatsappUrl(selectedBusiness, messageDraft)
    : null;
  const selectedPhoneDigits = selectedBusiness
    ? getDirectPhoneDigits(selectedBusiness)
    : '';
  const selectedMapUrl = selectedBusiness?.yandexMapsUrl?.trim() || null;

  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-col px-3 pb-20 pt-3 sm:px-5 md:pb-3 lg:px-6">
      {/* 1. COMPACT UPPER FILTER BAR (1–2 tight rows, strict dark #121212 / #222222) */}
      <section
        aria-label="Фильтры каталога"
        className="flex flex-col gap-2 pb-2.5"
      >
        {/* Row 1: Search + City dropdown + Right toggle chips */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Search input */}
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
            <input
              ref={searchInputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Поиск по названию, сфере или @username..."
              className="h-9 w-full rounded-lg border border-[#222222] bg-[#121212] pl-9 pr-14 text-[13px] text-white placeholder:text-neutral-500 transition-colors focus:border-neutral-500 focus:outline-none"
            />
            <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1">
              {query ? (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Очистить поиск"
                  className="flex h-6 w-6 items-center justify-center rounded text-neutral-400 transition-colors hover:bg-white/10 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : (
                <kbd className="hidden rounded border border-[#262626] bg-[#0a0a0a] px-1.5 py-0.5 font-mono text-[10px] text-neutral-500 sm:inline-flex">
                  ⌘K
                </kbd>
              )}
            </div>
          </div>

          {/* City select dropdown */}
          <div className="relative shrink-0">
            <MapPin className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-500" />
            <select
              aria-label="Фильтр по городу"
              value={selectedCity}
              onChange={(e) => setSelectedCity(e.target.value)}
              className="h-9 cursor-pointer appearance-none rounded-lg border border-[#222222] bg-[#121212] pl-8 pr-7 text-[13px] font-medium text-neutral-200 transition-colors hover:border-[#333333] focus:border-neutral-500 focus:outline-none"
            >
              {CATALOG_CITIES.map((city) => (
                <option key={city} value={city} className="bg-[#121212] text-white">
                  {city}
                </option>
              ))}
            </select>
            <svg
              aria-hidden="true"
              viewBox="0 0 16 16"
              fill="none"
              className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-500"
            >
              <path
                d="M4.5 6.5L8 10L11.5 6.5"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>

          {/* Right compact toggle chips */}
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => setOnlyNoSite((v) => !v)}
              aria-pressed={onlyNoSite}
              className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-[12.5px] font-medium whitespace-nowrap transition-colors ${
                onlyNoSite
                  ? 'border-white/30 bg-white text-black'
                  : 'border-[#222222] bg-[#121212] text-neutral-400 hover:border-[#333333] hover:text-neutral-200'
              }`}
            >
              <span>Только без сайта</span>
            </button>

            <button
              type="button"
              onClick={() => setOnlyWithMessengers((v) => !v)}
              aria-pressed={onlyWithMessengers}
              className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-[12.5px] font-medium whitespace-nowrap transition-colors ${
                onlyWithMessengers
                  ? 'border-white/30 bg-white text-black'
                  : 'border-[#222222] bg-[#121212] text-neutral-400 hover:border-[#333333] hover:text-neutral-200'
              }`}
            >
              <span>Есть мессенджеры</span>
            </button>
          </div>
        </div>

        {/* Row 2: Horizontal Niche Filter Chips + quiet results counter */}
        <div className="flex items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Фильтр по нишам"
            className="no-scrollbar flex flex-1 items-center gap-1.5 overflow-x-auto py-0.5"
          >
            {CATALOG_NICHES.map((niche) => {
              const isActive = selectedNiche === niche.id;
              return (
                <button
                  key={niche.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setSelectedNiche(niche.id)}
                  className={`h-7.5 shrink-0 rounded-md border px-2.5 text-[12px] font-medium whitespace-nowrap transition-colors ${
                    isActive
                      ? 'border-neutral-500 bg-[#1e1e21] text-white'
                      : 'border-[#222222] bg-[#121212] text-neutral-400 hover:border-[#333333] hover:text-neutral-200'
                  }`}
                >
                  {niche.label}
                </button>
              );
            })}
          </div>

          <div className="hidden shrink-0 items-center gap-2.5 text-[12px] text-neutral-500 sm:flex">
            {!isLoading && !isAtMentionQuery && (
              <span className="font-mono tabular-nums text-neutral-400">
                {results.length} {results.length === 1 ? 'лид' : results.length >= 2 && results.length <= 4 ? 'лида' : 'лидов'}
              </span>
            )}
            {onRefreshCompanies && (
              <button
                type="button"
                disabled={isRefreshing}
                onClick={() => void onRefreshCompanies()}
                title="Обновить список компаний"
                className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#222222] bg-[#121212] text-neutral-400 transition-colors hover:border-[#333333] hover:text-white disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Matched Platform Users Strip (when searching @username or member name) */}
      {matchedUsers.length > 0 && (
        <section
          aria-label="Участники VesperX"
          className="mb-3 rounded-xl border border-[#222222] bg-[#121212] p-3"
        >
          <div className="mb-2 flex items-center justify-between text-[12px] text-neutral-400">
            <span>Участники VesperX · {matchedUsers.length}</span>
            <span className="font-mono text-[11px] text-neutral-500">@username</span>
          </div>
          <div className="grid grid-cols-1 gap-2 md:grid-cols-2 lg:grid-cols-3">
            {matchedUsers.map((user) => {
              const isSelf = user.id === profile.id;
              const isFriend = friendUsernames.includes(user.username);
              return (
                <article
                  key={user.id}
                  onClick={() => onOpenUserProfile(user.username)}
                  className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-[#222222] bg-[#0a0a0a] px-3 py-2.5 transition-colors hover:border-[#3a3a3d]"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#222222] bg-[#161618] text-[12px] font-semibold text-white">
                      {user.avatarUrl ? (
                        <img
                          src={user.avatarUrl}
                          alt={user.name}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        getInitials(user.name)
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-[13px] font-semibold text-white">
                          {user.name}
                        </span>
                        {user.isPro && <VesperProBadge size="xs" />}
                      </div>
                      <p className="truncate font-mono text-[11.5px] text-neutral-400">
                        @{user.username} · {user.city}
                      </p>
                    </div>
                  </div>
                  {!isSelf && (
                    <div
                      className="flex shrink-0 items-center gap-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => onToggleFriend(user.username)}
                        aria-label={isFriend ? 'В друзьях' : 'В друзья'}
                        className="flex h-7 w-7 items-center justify-center rounded-md border border-[#222222] bg-[#121212] text-neutral-300 transition-colors hover:border-[#3a3a3d] hover:text-white"
                      >
                        {isFriend ? (
                          <UserCheck className="h-3.5 w-3.5" />
                        ) : (
                          <UserPlus className="h-3.5 w-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => onMessageUser(user.username)}
                        aria-label="Написать"
                        className="flex h-7 w-7 items-center justify-center rounded-md bg-white text-black transition-colors hover:bg-neutral-200"
                      >
                        <MessageSquare className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* 2. MAIN WORKSPACE — STRICT SPLIT VIEW (calc(100vh - 130px) on desktop) */}
      {isLoading && businesses.length === 0 ? (
        <div
          aria-busy="true"
          aria-label="Загрузка базы компаний"
          className="grid grid-cols-1 gap-3 lg:h-[calc(100vh-130px)] lg:min-h-[540px] lg:grid-cols-[minmax(0,42%)_minmax(0,58%)]"
        >
          <div className="flex flex-col gap-1.5 overflow-hidden rounded-xl border border-[#222222] bg-[#121212] p-2">
            {[0, 1, 2, 3, 4, 5, 6].map((idx) => (
              <div
                key={idx}
                className="animate-pulse rounded-lg border border-[#1d1d1f] bg-[#161618] px-3 py-3"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="h-3.5 w-44 rounded bg-white/[0.08]" />
                  <div className="h-3.5 w-16 rounded bg-white/[0.05]" />
                </div>
                <div className="mt-2 flex items-center justify-between gap-3">
                  <div className="h-3 w-36 rounded bg-white/[0.05]" />
                  <div className="h-4 w-24 rounded bg-white/[0.05]" />
                </div>
              </div>
            ))}
          </div>

          <div className="hidden rounded-xl border border-[#222222] bg-[#121212] p-5 lg:block">
            <div className="animate-pulse space-y-5">
              <div className="space-y-2 border-b border-[#222222] pb-4">
                <div className="h-6 w-60 rounded bg-white/[0.09]" />
                <div className="h-3.5 w-80 rounded bg-white/[0.05]" />
                <div className="h-3.5 w-48 rounded bg-white/[0.04]" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="h-10 rounded-lg bg-white/[0.06]" />
                <div className="h-10 rounded-lg bg-white/[0.06]" />
                <div className="h-10 rounded-lg bg-white/[0.05]" />
                <div className="h-10 rounded-lg bg-white/[0.05]" />
              </div>
              <div className="space-y-2.5 border-t border-[#222222] pt-4">
                <div className="h-8 w-full rounded-lg bg-white/[0.05]" />
                <div className="h-36 w-full rounded-lg bg-white/[0.04]" />
              </div>
            </div>
          </div>
        </div>
      ) : !isAtMentionQuery && businesses.length === 0 ? (
        <div className="flex min-h-[380px] flex-col items-center justify-center rounded-xl border border-[#222222] bg-[#121212] px-6 py-14 text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#222222] bg-[#0a0a0a] text-neutral-300">
            <Briefcase className="h-5 w-5" />
          </div>
          <p className="mt-4 font-display text-[17px] font-semibold text-white">
            {companiesError
              ? 'Не удалось загрузить базу компаний'
              : 'В базе пока нет компаний'}
          </p>
          <p className="mt-1.5 max-w-md text-[13px] leading-relaxed text-neutral-400">
            {companiesError
              ? `Ответ базы: ${companiesError}. Попробуйте обновить список.`
              : 'Список компаний пуст. Попробуйте обновить данные или добавить первую запись.'}
          </p>
          {onRefreshCompanies && (
            <button
              type="button"
              disabled={isRefreshing}
              onClick={() => void onRefreshCompanies()}
              className="mt-5 inline-flex h-9 items-center gap-2 rounded-lg bg-white px-4 text-[13px] font-semibold text-black transition-colors hover:bg-neutral-200 disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>{isRefreshing ? 'Обновляем...' : 'Обновить базу'}</span>
            </button>
          )}
        </div>
      ) : results.length === 0 && !isAtMentionQuery ? (
        <div className="flex min-h-[380px] flex-col items-center justify-center rounded-xl border border-[#222222] bg-[#121212] px-6 py-14 text-center">
          <p className="font-display text-[16.5px] font-semibold text-white">
            По заданным фильтрам компании не найдены
          </p>
          <p className="mt-1.5 max-w-md text-[13px] text-neutral-400">
            Попробуйте выбрать другой город, нишу или отключить фильтр «Только без сайта».
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="mt-5 inline-flex h-9 items-center rounded-lg bg-white px-4 text-[13px] font-semibold text-black transition-colors hover:bg-neutral-200"
            >
              Сбросить все фильтры
            </button>
          )}
        </div>
      ) : results.length > 0 ? (
        <div className="grid grid-cols-1 gap-3 lg:h-[calc(100vh-130px)] lg:min-h-[540px] lg:grid-cols-[minmax(0,42%)_minmax(0,58%)]">
          {/* LEFT COLUMN (~42%): Independent scrollable list of compact strict company rows */}
          <section
            aria-label="Список компаний"
            className="flex flex-col overflow-hidden rounded-xl border border-[#222222] bg-[#121212] lg:h-full"
          >
            <div
              ref={listScrollRef}
              className="flex-1 space-y-1 overflow-y-auto p-1.5"
            >
              {paginatedResults.map((biz) => {
                const isSelected = selectedBusiness?.id === biz.id;
                const deal = deals[biz.id];
                const hasTg = Boolean(getDirectTelegramUrl(biz));
                const hasWa = Boolean(getDirectWhatsappUrl(biz));
                const hasPhone = Boolean(getDirectPhoneDigits(biz));

                return (
                  <button
                    key={biz.id}
                    type="button"
                    onClick={() => handleSelectCompany(biz.id)}
                    className={`group flex w-full flex-col gap-1.5 rounded-lg border px-3 py-2.5 text-left transition-colors ${
                      isSelected
                        ? 'border-white/35 bg-[#1b1b1e]'
                        : 'border-transparent bg-transparent hover:border-[#262626] hover:bg-[#17171a]'
                    }`}
                  >
                    {/* Top line: Company Name + Rating · Reviews */}
                    <div className="flex items-center justify-between gap-2.5">
                      <span className="truncate font-display text-[13.5px] font-semibold text-white">
                        {biz.name}
                      </span>
                      <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[11.5px] tabular-nums text-neutral-300">
                        <Star className="h-3 w-3 fill-amber-400/90 text-amber-400/90" />
                        <span>{biz.rating > 0 ? biz.rating.toFixed(1) : '—'}</span>
                        <span className="text-neutral-600">·</span>
                        <span className="text-neutral-400">{biz.reviewCount}</span>
                      </span>
                    </div>

                    {/* Bottom line: City · Niche  |  «Нет сайта» calm burgundy tag + Monochrome channel icons */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-1.5 text-[12px] text-neutral-400">
                        <span className="truncate">{biz.city}</span>
                        <span aria-hidden="true" className="text-neutral-600">
                          ·
                        </span>
                        <span className="truncate text-neutral-500">{biz.nicheLabel}</span>
                        {deal && (
                          <>
                            <span aria-hidden="true" className="text-neutral-700">
                              ·
                            </span>
                            <span className="shrink-0 text-[11px] font-medium text-neutral-300">
                              В сделках
                            </span>
                          </>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        {biz.status === 'no_site' ? (
                          <span className="rounded border border-[#5a232b] bg-[#211114] px-1.5 py-0.5 text-[10.5px] font-medium leading-none text-[#e5929b] whitespace-nowrap">
                            Нет сайта
                          </span>
                        ) : biz.status === 'broken_site' ? (
                          <span className="rounded border border-[#4a2b20] bg-[#1d1411] px-1.5 py-0.5 text-[10.5px] font-medium leading-none text-neutral-300 whitespace-nowrap">
                            Ошибка сайта
                          </span>
                        ) : biz.status === 'weak_site' ? (
                          <span className="text-[11px] text-neutral-500 whitespace-nowrap">
                            Слабый сайт
                          </span>
                        ) : null}

                        {/* Monochrome communication channel icons — highlighted only if contact exists in DB */}
                        <span
                          className="inline-flex items-center gap-1.5"
                          aria-label="Доступные каналы связи"
                        >
                          <span
                            title={hasTg ? 'Есть Telegram' : 'Telegram не указан'}
                            className={hasTg ? 'text-neutral-200' : 'text-neutral-700/50'}
                          >
                            <TelegramLogo className="h-3.5 w-3.5" />
                          </span>
                          <span
                            title={hasWa ? 'Есть WhatsApp' : 'WhatsApp не указан'}
                            className={hasWa ? 'text-neutral-200' : 'text-neutral-700/50'}
                          >
                            <WhatsAppLogo className="h-3.5 w-3.5" />
                          </span>
                          <span
                            title={hasPhone ? 'Есть телефон' : 'Телефон не указан'}
                            className={hasPhone ? 'text-neutral-200' : 'text-neutral-700/50'}
                          >
                            <Phone className="h-3 w-3" />
                          </span>
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Compact internal pagination bar so Split View never stretches vertically */}
            {totalPages > 1 && (
              <div className="flex shrink-0 items-center justify-between border-t border-[#222222] bg-[#0f0f10] px-3 py-2 text-[12px] text-neutral-400">
                <span className="font-mono tabular-nums">
                  {(safePage - 1) * PAGE_SIZE + 1}–
                  {Math.min(safePage * PAGE_SIZE, results.length)} из {results.length}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => handlePageChange(safePage - 1)}
                    aria-label="Предыдущая страница"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#222222] bg-[#121212] text-neutral-300 transition-colors hover:border-[#3a3a3d] hover:text-white disabled:opacity-35"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </button>
                  <span className="px-2 font-mono text-[11.5px] tabular-nums text-neutral-300">
                    {safePage} / {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => handlePageChange(safePage + 1)}
                    aria-label="Следующая страница"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#222222] bg-[#121212] text-neutral-300 transition-colors hover:border-[#3a3a3d] hover:text-white disabled:opacity-35"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* RIGHT COLUMN (~58%): Fixed detail workspace, always visible without page scrolling */}
          {selectedBusiness && (
            <aside
              ref={detailScrollRef}
              aria-label="Карточка выбранной компании"
              className="flex flex-col overflow-hidden rounded-xl border border-[#222222] bg-[#121212] lg:h-full"
            >
              <div className="flex-1 overflow-y-auto p-4 sm:p-5">
                {/* 1) HEADER: Photo thumb + Large title, niche, city & full address, source, rating + reviews, verified date */}
                <div className="border-b border-[#222222] pb-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-3.5">
                      <CompanyPhotoCover
                        photoUrl={selectedBusiness.photoUrl}
                        photos={selectedBusiness.photos}
                        name={selectedBusiness.name}
                        niche={selectedBusiness.niche}
                        nicheLabel={selectedBusiness.nicheLabel}
                        sources={selectedBusiness.sources}
                        variant="thumbnail"
                        className="h-14 w-16 shrink-0 rounded-lg sm:h-[60px] sm:w-[76px]"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="font-display text-[19px] font-bold leading-snug tracking-[-0.02em] text-white sm:text-[21px]">
                            {selectedBusiness.name}
                          </h2>
                          {selectedBusiness.status === 'no_site' && (
                            <span className="rounded border border-[#5a232b] bg-[#211114] px-1.5 py-0.5 text-[11px] font-medium text-[#e5929b]">
                              Нет сайта
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-[13px] text-neutral-300">
                          {selectedBusiness.nicheLabel}
                        </p>
                        <p className="mt-0.5 flex items-start gap-1.5 text-[12.5px] text-neutral-400">
                          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-neutral-500" />
                          <span>{formatFullAddress(selectedBusiness)}</span>
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onToggleFavorite(selectedBusiness.id)}
                      aria-label={
                        favorites.includes(selectedBusiness.id)
                          ? 'Убрать из избранного'
                          : 'Добавить в избранное'
                      }
                      className={`flex h-8.5 w-8.5 shrink-0 items-center justify-center rounded-lg border border-[#222222] bg-[#0a0a0a] transition-colors ${
                        favorites.includes(selectedBusiness.id)
                          ? 'text-rose-400 hover:border-[#333333]'
                          : 'text-neutral-500 hover:border-[#333333] hover:text-neutral-200'
                      }`}
                    >
                      <Heart
                        className={`h-4 w-4 ${
                          favorites.includes(selectedBusiness.id) ? 'fill-rose-400' : ''
                        }`}
                      />
                    </button>
                  </div>

                  {/* Clean metadata line: Source · Rating + reviews · Verified in DB · Optional website */}
                  <div className="mt-3.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12px] text-neutral-400">
                    <span className="font-medium text-neutral-300">
                      {formatSourcesText(selectedBusiness.sources)}
                    </span>
                    <span aria-hidden="true" className="text-neutral-700">
                      ·
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono tabular-nums text-neutral-200">
                      <Star className="h-3.5 w-3.5 fill-amber-400/90 text-amber-400/90" />
                      {selectedBusiness.rating > 0
                        ? selectedBusiness.rating.toFixed(1)
                        : '—'}
                      <span className="text-neutral-500">
                        ({pluralizeReviewsShort(selectedBusiness.reviewCount)})
                      </span>
                    </span>
                    <span aria-hidden="true" className="text-neutral-700">
                      ·
                    </span>
                    <span className="text-neutral-400">
                      {formatVerifiedDate(selectedBusiness.verifiedAt)}
                    </span>
                    {selectedBusiness.currentUrl && (
                      <>
                        <span aria-hidden="true" className="text-neutral-700">
                          ·
                        </span>
                        <a
                          href={selectedBusiness.currentUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-mono text-[11.5px] text-neutral-300 transition-colors hover:text-white"
                        >
                          <Globe className="h-3 w-3 text-neutral-500" />
                          <span>
                            {selectedBusiness.currentUrl.replace(/^https?:\/\//, '')}
                          </span>
                          <ArrowUpRight className="h-3 w-3" />
                        </a>
                      </>
                    )}
                  </div>
                </div>

                {/* 2) DIRECT ONE-CLICK CONTACT BUTTONS (Only render channels with real data) */}
                <div className="border-b border-[#222222] py-4">
                  <div className="mb-2.5 flex items-center justify-between">
                    <span className="text-[12px] font-medium text-neutral-400">
                      Прямая связь
                    </span>
                    {selectedBusiness.phone && (
                      <span className="font-mono text-[12px] tabular-nums text-neutral-400">
                        {selectedBusiness.phone}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {selectedTelegramUrl && (
                      <a
                        href={selectedTelegramUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={handleSilentCopyOffer}
                        className="inline-flex h-9.5 items-center justify-center gap-2 rounded-lg border border-[#2a2a2d] bg-[#18181b] px-3.5 text-[13px] font-medium text-white whitespace-nowrap transition-colors hover:border-neutral-500 hover:bg-[#202024]"
                      >
                        <TelegramLogo className="h-4 w-4 shrink-0 text-neutral-200" />
                        <span>Открыть Telegram</span>
                        <ExternalLink className="h-3 w-3 text-neutral-500" />
                      </a>
                    )}

                    {selectedWhatsappUrl && (
                      <a
                        href={selectedWhatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={handleSilentCopyOffer}
                        className="inline-flex h-9.5 items-center justify-center gap-2 rounded-lg border border-[#2a2a2d] bg-[#18181b] px-3.5 text-[13px] font-medium text-white whitespace-nowrap transition-colors hover:border-neutral-500 hover:bg-[#202024]"
                      >
                        <WhatsAppLogo className="h-4 w-4 shrink-0 text-neutral-200" />
                        <span>Написать в WhatsApp</span>
                        <ExternalLink className="h-3 w-3 text-neutral-500" />
                      </a>
                    )}

                    {selectedPhoneDigits && (
                      <div className="inline-flex h-9.5 items-stretch overflow-hidden rounded-lg border border-[#2a2a2d] bg-[#18181b] transition-colors hover:border-neutral-500">
                        <a
                          href={`tel:+${selectedPhoneDigits}`}
                          className="inline-flex items-center gap-1.5 px-3 text-[13px] font-medium text-white whitespace-nowrap transition-colors hover:bg-[#222226]"
                          title={`Позвонить ${selectedBusiness.phone}`}
                        >
                          <Phone className="h-3.5 w-3.5 shrink-0 text-neutral-300" />
                          <span>Позвонить</span>
                        </a>
                        <button
                          type="button"
                          onClick={handleCopyPhone}
                          className="inline-flex items-center gap-1.5 border-l border-[#2a2a2d] px-3 text-[12.5px] font-medium text-neutral-300 whitespace-nowrap transition-colors hover:bg-[#222226] hover:text-white"
                          title={`Скопировать ${selectedBusiness.phone}`}
                        >
                          {copiedPhone ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-400" />
                              <span className="text-emerald-300">Скопировано</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5 text-neutral-400" />
                              <span>Скопировать номер</span>
                            </>
                          )}
                        </button>
                      </div>
                    )}

                    {selectedMapUrl && (
                      <a
                        href={selectedMapUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-9.5 items-center justify-center gap-1.5 rounded-lg border border-[#222222] bg-[#0a0a0a] px-3.5 text-[13px] font-medium text-neutral-300 whitespace-nowrap transition-colors hover:border-[#3a3a3d] hover:text-white"
                      >
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-neutral-400" />
                        <span>Открыть на карте</span>
                        <ArrowUpRight className="h-3.5 w-3.5 text-neutral-500" />
                      </a>
                    )}
                  </div>
                </div>

                {/* 3) SMART FIRST-MESSAGE GENERATOR (OFFER AGENT) */}
                <div className="pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[13px] font-semibold text-white">
                      Оффер-агент · Первое сообщение
                    </span>
                    <button
                      type="button"
                      onClick={handleRegenerateOffer}
                      className="inline-flex h-7.5 items-center gap-1.5 rounded-md border border-[#222222] bg-[#0a0a0a] px-2.5 text-[12px] font-medium text-neutral-300 whitespace-nowrap transition-colors hover:border-[#3a3a3d] hover:text-white active:scale-[0.98]"
                    >
                      <RefreshCw
                        className={`h-3.5 w-3.5 transition-transform duration-300 ${
                          isSpinningRefresh ? 'rotate-180' : ''
                        }`}
                      />
                      <span>Сгенерировать другой вариант</span>
                    </button>
                  </div>

                  {/* 3 Style Tabs */}
                  <div
                    role="tablist"
                    aria-label="Стиль сообщения"
                    className="mt-3 grid grid-cols-3 gap-1 rounded-lg border border-[#222222] bg-[#0a0a0a] p-1"
                  >
                    {OFFER_AGENT_STYLES.map((styleOpt) => {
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
                          className={`rounded-md px-2 py-1.5 text-[12px] font-medium whitespace-nowrap transition-colors ${
                            isActive
                              ? 'bg-[#1e1e21] text-white'
                              : 'text-neutral-400 hover:text-neutral-200'
                          }`}
                        >
                          {styleOpt.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* Saved «Мои скрипты» selector when user has saved scripts */}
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
                            className={`max-w-[200px] shrink-0 truncate rounded-md border px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
                              isActive
                                ? 'border-white/35 bg-[#222226] text-white'
                                : 'border-[#222222] bg-[#0a0a0a] text-neutral-400 hover:border-[#3a3a3f] hover:text-neutral-200'
                            }`}
                          >
                            {script.title}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Editable Offer Message Draft */}
                  <textarea
                    rows={8}
                    value={messageDraft}
                    onChange={(e) => setMessageDraft(e.target.value)}
                    aria-label="Текст первого сообщения"
                    className="mt-3 w-full resize-none rounded-lg border border-[#222222] bg-[#0a0a0a] p-3.5 text-[13.5px] leading-[1.6] text-neutral-100 transition-colors focus:border-neutral-500 focus:outline-none"
                  />

                  {/* Copy Text + Primary White CTA «+ Добавить в сделки» */}
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5">
                    <button
                      type="button"
                      onClick={handleCopyOffer}
                      className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-[#2a2a2d] bg-[#18181b] px-4 text-[13px] font-medium text-neutral-100 whitespace-nowrap transition-colors hover:border-neutral-500 hover:bg-[#222226] active:scale-[0.98]"
                    >
                      {copiedOffer ? (
                        <>
                          <Check className="h-4 w-4 text-emerald-400" />
                          <span>Скопировано</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-4 w-4 text-neutral-400" />
                          <span>Скопировать текст</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={handleAddToDealsClick}
                      className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-white px-5 text-[13px] font-semibold text-black whitespace-nowrap transition-colors hover:bg-neutral-200 active:scale-[0.98]"
                    >
                      {activeDeal ? (
                        <>
                          <Briefcase className="h-4 w-4" />
                          <span>В сделках · Обновить оффер</span>
                        </>
                      ) : (
                        <>
                          <Plus className="h-4 w-4" />
                          <span>Добавить в сделки</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </aside>
          )}
        </div>
      ) : null}
    </div>
  );
};
