import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowUpRight,
  Briefcase,
  Car,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  Globe,
  Hammer,
  Heart,
  HeartPulse,
  LayoutGrid,
  MapPin,
  MessageSquare,
  Phone,
  Plus,
  RefreshCw,
  RotateCcw,
  Scissors,
  Search,
  SlidersHorizontal,
  Star,
  UserCheck,
  UserPlus,
  UtensilsCrossed,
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
  CompanyCompactAvatar,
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

const NICHE_ICONS: Record<
  NicheFilterId,
  React.ComponentType<{ className?: string }>
> = {
  all: LayoutGrid,
  auto: Car,
  repair: Hammer,
  medical: HeartPulse,
  beauty: Scissors,
  food: UtensilsCrossed,
  b2b: Briefcase,
};

type OpenFilterMenu = 'niche' | 'city' | 'filters' | null;

const DROPDOWN_MOTION = {
  initial: { opacity: 0, y: 6, scale: 0.98 },
  animate: { opacity: 1, y: 0, scale: 1 },
  exit: { opacity: 0, y: 4, scale: 0.98 },
  transition: { duration: 0.15, ease: [0.16, 1, 0.3, 1] as const },
};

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

function pluralizeLeads(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return `${count} лид`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${count} лида`;
  return `${count} лидов`;
}

function buildWhyNeedsSiteInsight(business: Business): string {
  const ratingText = business.rating > 0 ? business.rating.toFixed(1) : null;
  const reviewsText =
    business.reviewCount > 0 ? pluralizeReviewsShort(business.reviewCount) : null;

  if (business.status === 'no_site') {
    if (ratingText && reviewsText) {
      return `У компании сильная репутация на картах (${ratingText} · ${reviewsText}), но нет собственного сайта. Клиенты из поиска не видят прайс, примеры работ и форму записи — часть горячего трафика уходит к конкурентам.`;
    }
    return `Карточка компании представлена на картах, но в профиле не указан сайт. Простой понятный лендинг с услугами, ценами и быстрой записью позволит забирать клиентов напрямую из поиска.`;
  }

  if (business.status === 'broken_site') {
    return `Текущая ссылка сайта открывается с ошибкой или недоступна. Компания теряет доверие клиентов, которые переходят с карт, чтобы уточнить цены и условия.`;
  }

  if (business.status === 'weak_site') {
    return `Сайт устарел и плохо адаптирован под смартфоны, откуда приходит большая часть заявок с карт. Обновление структуры и добавление быстрых кнопок связи заметно поднимет конверсию.`;
  }

  return `У компании уже есть поток клиентов с карт (${business.city}). Можно предложить усилить посадку под конкретные услуги и упростить запись через мессенджеры.`;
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
  const [minRating45, setMinRating45] = useState<boolean>(false);
  const [openMenu, setOpenMenu] = useState<OpenFilterMenu>(null);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [selectedId, setSelectedId] = useState<string>('');

  useEffect(() => {
    if (!initialFocusCompany) return;
    const match = businesses.find((b) => b.id === initialFocusCompany.id);
    if (match) {
      setSelectedCity('Все города');
      setSelectedNiche('all');
      setOnlyWithMessengers(false);
      setMinRating45(false);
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
      setMinRating45(false);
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

  const filterBarRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const listScrollRef = useRef<HTMLDivElement | null>(null);
  const detailScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!openMenu) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (filterBarRef.current && !filterBarRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenu(null);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openMenu]);

  const trimmedQuery = query.trim();
  const isAtMentionQuery = trimmedQuery.startsWith('@');

  const matchedUsers = useMemo(
    () => (trimmedQuery ? searchPlatformUsers(platformUsers, trimmedQuery) : []),
    [platformUsers, trimmedQuery]
  );

  // Ranked list filtered by popover toggles (used for accurate city & niche counters)
  const baseResultsWithToggles = useMemo(() => {
    if (isAtMentionQuery) return [];
    const ranked = searchAndRankBusinesses(businesses, trimmedQuery);
    return ranked.filter((biz) => {
      if (onlyNoSite && biz.status !== 'no_site') return false;
      if (onlyWithMessengers && !hasDirectMessengerInDb(biz)) return false;
      if (minRating45 && biz.rating < 4.5) return false;
      return true;
    });
  }, [
    businesses,
    trimmedQuery,
    isAtMentionQuery,
    onlyNoSite,
    onlyWithMessengers,
    minRating45,
  ]);

  const baseResultsWithoutNiche = useMemo(
    () => baseResultsWithToggles.filter((biz) => matchesCityFilter(biz, selectedCity)),
    [baseResultsWithToggles, selectedCity]
  );

  const nicheCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const niche of CATALOG_NICHES) {
      if (niche.id === 'all') {
        counts[niche.id] = baseResultsWithoutNiche.length;
      } else {
        counts[niche.id] = baseResultsWithoutNiche.filter((biz) =>
          matchesNicheFilter(biz, niche.id)
        ).length;
      }
    }
    return counts;
  }, [baseResultsWithoutNiche]);

  const results = useMemo(() => {
    if (selectedNiche === 'all') return baseResultsWithoutNiche;
    return baseResultsWithoutNiche.filter((biz) => matchesNicheFilter(biz, selectedNiche));
  }, [baseResultsWithoutNiche, selectedNiche]);

  const totalPages = Math.max(1, Math.ceil(results.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);

  useEffect(() => {
    setCurrentPage(1);
    listScrollRef.current?.scrollTo({ top: 0 });
  }, [
    trimmedQuery,
    selectedCity,
    selectedNiche,
    onlyNoSite,
    onlyWithMessengers,
    minRating45,
  ]);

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

  const activePopoverFiltersCount =
    (onlyNoSite ? 1 : 0) + (onlyWithMessengers ? 1 : 0) + (minRating45 ? 1 : 0);

  const hasActiveFilters =
    Boolean(trimmedQuery) ||
    selectedCity !== 'Все города' ||
    selectedNiche !== 'all' ||
    !onlyNoSite ||
    onlyWithMessengers ||
    minRating45;

  const handleResetFilters = () => {
    setQuery('');
    setSelectedCity('Все города');
    setSelectedNiche('all');
    setOnlyNoSite(true);
    setOnlyWithMessengers(false);
    setMinRating45(false);
    setOpenMenu(null);
    setCurrentPage(1);
    setSelectedId('');
  };

  const handleClearAllFilters = () => {
    setQuery('');
    setSelectedCity('Все города');
    setSelectedNiche('all');
    setOnlyNoSite(false);
    setOnlyWithMessengers(false);
    setMinRating45(false);
    setOpenMenu(null);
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

  const listAnimationKey = `${selectedCity}-${selectedNiche}-${onlyNoSite ? 'ns' : 'all'}-${onlyWithMessengers ? 'm' : 'a'}-${minRating45 ? '45' : '0'}-${safePage}`;
  const selectedNicheOption =
    CATALOG_NICHES.find((n) => n.id === selectedNiche) ?? CATALOG_NICHES[0];
  const ActiveNicheIcon = NICHE_ICONS[selectedNicheOption.id];

  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-col px-3 pb-20 pt-3 sm:px-5 md:pb-4 lg:px-6">
      {/* 1. MONOLITHIC SINGLE-ROW GLASS CAPSULE FILTER BAR (Raycast / Linear) */}
      <section aria-label="Фильтры каталога" className="relative z-30 pb-3.5">
        <div
          ref={filterBarRef}
          className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/10 bg-[#111113]/90 p-1.5 backdrop-blur-xl shadow-[inset_0_1px_0_0_rgba(255,255,255,0.07),0_16px_42px_rgba(0,0,0,0.48)] lg:flex-nowrap"
        >
          {/* 1) Search input (transparent background, flex-1, ⌘K hint) */}
          <div className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
            <input
              ref={searchInputRef}
              type="text"
              value={query}
              onFocus={() => setOpenMenu(null)}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Поиск по названию, адресу или нише..."
              className="h-9.5 w-full rounded-xl bg-transparent pl-9.5 pr-14 text-[13.5px] text-white placeholder:text-neutral-500 transition-colors focus:outline-none"
            />
            <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1">
              {query ? (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Очистить поиск"
                  className="flex h-6 w-6 items-center justify-center rounded-md text-neutral-400 transition-colors hover:bg-white/10 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : (
                <kbd className="hidden rounded-md border border-white/10 bg-white/[0.04] px-1.5 py-0.5 font-mono text-[10.5px] text-neutral-400 sm:inline-flex">
                  ⌘K
                </kbd>
              )}
            </div>
          </div>

          <span
            aria-hidden="true"
            className="hidden h-5 w-px shrink-0 bg-white/10 lg:block"
          />

          {/* 2) Custom dark dropdown «Все ниши ▾» */}
          <div className="relative shrink-0">
            <button
              type="button"
              aria-haspopup="listbox"
              aria-expanded={openMenu === 'niche'}
              onClick={() =>
                setOpenMenu((prev) => (prev === 'niche' ? null : 'niche'))
              }
              className={`inline-flex h-9 items-center gap-2 rounded-xl border px-3 text-[13px] font-medium whitespace-nowrap transition-all duration-150 ${
                openMenu === 'niche' || selectedNiche !== 'all'
                  ? 'border-white/20 bg-white/[0.08] text-white'
                  : 'border-white/[0.07] bg-white/[0.03] text-neutral-200 hover:border-white/15 hover:bg-white/[0.06] hover:text-white'
              }`}
            >
              <ActiveNicheIcon className="h-3.5 w-3.5 shrink-0 text-neutral-300" />
              <span className="max-w-[165px] truncate">{selectedNicheOption.label}</span>
              <ChevronDown
                className={`h-3.5 w-3.5 shrink-0 text-neutral-400 transition-transform duration-150 ${
                  openMenu === 'niche' ? 'rotate-180 text-white' : ''
                }`}
              />
            </button>

            <AnimatePresence>
              {openMenu === 'niche' && (
                <motion.div
                  {...DROPDOWN_MOTION}
                  role="listbox"
                  aria-label="Выбор ниши"
                  className="absolute left-0 top-[calc(100%+8px)] z-50 w-72 overflow-hidden rounded-xl border border-white/10 bg-[#161618] p-1.5 shadow-2xl shadow-black/80"
                >
                  {CATALOG_NICHES.map((niche) => {
                    const Icon = NICHE_ICONS[niche.id];
                    const isSelected = selectedNiche === niche.id;
                    const count = nicheCounts[niche.id] ?? 0;

                    return (
                      <button
                        key={niche.id}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => {
                          setSelectedNiche(niche.id);
                          setOpenMenu(null);
                        }}
                        className={`flex w-full items-center justify-between gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] transition-colors ${
                          isSelected
                            ? 'bg-white/[0.1] font-medium text-white'
                            : 'text-neutral-300 hover:bg-white/[0.05] hover:text-white'
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          <Icon
                            className={`h-4 w-4 shrink-0 ${
                              isSelected ? 'text-white' : 'text-neutral-400'
                            }`}
                          />
                          <span className="truncate">{niche.label}</span>
                        </span>
                        <span className="flex shrink-0 items-center gap-2">
                          <span className="font-mono text-[11.5px] tabular-nums text-neutral-500">
                            {count}
                          </span>
                          {isSelected && <Check className="h-3.5 w-3.5 text-white" />}
                        </span>
                      </button>
                    );
                  })}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* 3) Custom dark dropdown «Все города ▾» */}
          <div className="relative shrink-0">
            <button
              type="button"
              aria-haspopup="listbox"
              aria-expanded={openMenu === 'city'}
              onClick={() =>
                setOpenMenu((prev) => (prev === 'city' ? null : 'city'))
              }
              className={`inline-flex h-9 items-center gap-2 rounded-xl border px-3 text-[13px] font-medium whitespace-nowrap transition-all duration-150 ${
                openMenu === 'city' || selectedCity !== 'Все города'
                  ? 'border-white/20 bg-white/[0.08] text-white'
                  : 'border-white/[0.07] bg-white/[0.03] text-neutral-200 hover:border-white/15 hover:bg-white/[0.06] hover:text-white'
              }`}
            >
              <MapPin className="h-3.5 w-3.5 shrink-0 text-neutral-300" />
              <span className="max-w-[140px] truncate">{selectedCity}</span>
              <ChevronDown
                className={`h-3.5 w-3.5 shrink-0 text-neutral-400 transition-transform duration-150 ${
                  openMenu === 'city' ? 'rotate-180 text-white' : ''
                }`}
              />
            </button>

            <AnimatePresence>
              {openMenu === 'city' && (
                <motion.div
                  {...DROPDOWN_MOTION}
                  role="listbox"
                  aria-label="Выбор города"
                  className="absolute left-0 top-[calc(100%+8px)] z-50 w-56 overflow-hidden rounded-xl border border-white/10 bg-[#161618] p-1.5 shadow-2xl shadow-black/80"
                >
                  {CATALOG_CITIES.map((city) => {
                    const isSelected = selectedCity === city;
                    return (
                      <button
                        key={city}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => {
                          setSelectedCity(city);
                          setOpenMenu(null);
                        }}
                        className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] transition-colors ${
                          isSelected
                            ? 'bg-white/[0.1] font-medium text-white'
                            : 'text-neutral-300 hover:bg-white/[0.05] hover:text-white'
                        }`}
                      >
                        <span className="truncate">{city}</span>
                        {isSelected && (
                          <Check className="h-3.5 w-3.5 shrink-0 text-white" />
                        )}
                      </button>
                    );
                  })}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* 4) Custom dark popover «Фильтры ▾» with active count badge */}
          <div className="relative shrink-0">
            <button
              type="button"
              aria-haspopup="dialog"
              aria-expanded={openMenu === 'filters'}
              onClick={() =>
                setOpenMenu((prev) => (prev === 'filters' ? null : 'filters'))
              }
              className={`inline-flex h-9 items-center gap-2 rounded-xl border px-3 text-[13px] font-medium whitespace-nowrap transition-all duration-150 ${
                openMenu === 'filters' || activePopoverFiltersCount > 0
                  ? 'border-white/20 bg-white/[0.08] text-white'
                  : 'border-white/[0.07] bg-white/[0.03] text-neutral-200 hover:border-white/15 hover:bg-white/[0.06] hover:text-white'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5 shrink-0 text-neutral-300" />
              <span>Фильтры</span>
              {activePopoverFiltersCount > 0 && (
                <span className="inline-flex h-4.5 min-w-[18px] items-center justify-center rounded-md bg-white px-1 font-mono text-[11px] font-semibold leading-none tabular-nums text-black">
                  {activePopoverFiltersCount}
                </span>
              )}
              <ChevronDown
                className={`h-3.5 w-3.5 shrink-0 text-neutral-400 transition-transform duration-150 ${
                  openMenu === 'filters' ? 'rotate-180 text-white' : ''
                }`}
              />
            </button>

            <AnimatePresence>
              {openMenu === 'filters' && (
                <motion.div
                  {...DROPDOWN_MOTION}
                  role="dialog"
                  aria-label="Дополнительные фильтры"
                  className="absolute right-0 top-[calc(100%+8px)] z-50 w-72 overflow-hidden rounded-xl border border-white/10 bg-[#161618] p-2 shadow-2xl shadow-black/80"
                >
                  <div className="space-y-1">
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={onlyNoSite}
                      onClick={() => setOnlyNoSite((v) => !v)}
                      className="flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left text-[13px] text-neutral-200 transition-colors hover:bg-white/[0.05] hover:text-white"
                    >
                      <span>Только без сайта</span>
                      <span
                        className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                          onlyNoSite
                            ? 'border-white bg-white text-black'
                            : 'border-white/20 bg-transparent text-transparent'
                        }`}
                      >
                        <Check className="h-3 w-3" strokeWidth={2.5} />
                      </span>
                    </button>

                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={onlyWithMessengers}
                      onClick={() => setOnlyWithMessengers((v) => !v)}
                      className="flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left text-[13px] text-neutral-200 transition-colors hover:bg-white/[0.05] hover:text-white"
                    >
                      <span>Есть Telegram или WhatsApp</span>
                      <span
                        className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                          onlyWithMessengers
                            ? 'border-white bg-white text-black'
                            : 'border-white/20 bg-transparent text-transparent'
                        }`}
                      >
                        <Check className="h-3 w-3" strokeWidth={2.5} />
                      </span>
                    </button>

                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={minRating45}
                      onClick={() => setMinRating45((v) => !v)}
                      className="flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left text-[13px] text-neutral-200 transition-colors hover:bg-white/[0.05] hover:text-white"
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <span>Рейтинг от 4.5</span>
                        <Star className="h-3 w-3 fill-amber-400/90 text-amber-400/90" />
                      </span>
                      <span
                        className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                          minRating45
                            ? 'border-white bg-white text-black'
                            : 'border-white/20 bg-transparent text-transparent'
                        }`}
                      >
                        <Check className="h-3 w-3" strokeWidth={2.5} />
                      </span>
                    </button>
                  </div>

                  {activePopoverFiltersCount > 0 && (
                    <div className="mt-1.5 border-t border-white/[0.08] pt-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setOnlyNoSite(false);
                          setOnlyWithMessengers(false);
                          setMinRating45(false);
                        }}
                        className="w-full rounded-lg px-2.5 py-1.5 text-left text-[12px] font-medium text-neutral-400 transition-colors hover:bg-white/[0.05] hover:text-white"
                      >
                        Снять все ограничения
                      </button>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* 5) Right: Found companies counter + Reset / Refresh controls */}
          <div className="ml-auto flex shrink-0 items-center gap-1.5 border-l border-white/10 pl-2.5 pr-0.5">
            {!isLoading && !isAtMentionQuery && (
              <span className="px-1 font-mono text-[12px] tabular-nums text-neutral-400 whitespace-nowrap">
                {pluralizeLeads(results.length)}
              </span>
            )}

            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                title="Сбросить фильтры"
                aria-label="Сбросить фильтры"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.03] text-neutral-400 transition-all duration-150 hover:border-white/20 hover:text-white active:scale-[0.96]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            )}

            {onRefreshCompanies && (
              <button
                type="button"
                disabled={isRefreshing}
                onClick={() => void onRefreshCompanies()}
                title="Обновить список компаний"
                aria-label="Обновить список компаний"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.03] text-neutral-400 transition-all duration-150 hover:border-white/20 hover:text-white active:scale-[0.96] disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
                />
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Matched Platform Users Strip (when searching @username or member name) */}
      {matchedUsers.length > 0 && (
        <section
          aria-label="Участники VesperX"
          className="mb-3.5 rounded-2xl border border-white/[0.08] bg-[#111113] p-3.5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.05)]"
        >
          <div className="mb-2.5 flex items-center justify-between text-[12px] text-neutral-400">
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
                  className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-white/[0.07] bg-[#0c0c0e] px-3 py-2.5 transition-all duration-200 hover:-translate-y-[1px] hover:border-white/[0.16]"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/10 bg-[#16161a] text-[12px] font-semibold text-white">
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
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-[#141418] text-neutral-300 transition-colors hover:border-white/25 hover:text-white"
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
                        className="flex h-7 w-7 items-center justify-center rounded-lg bg-white text-black transition-colors hover:bg-neutral-200"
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

      {/* 2. MAIN WORKSPACE — ELEVATED SPLIT VIEW */}
      {isLoading && businesses.length === 0 ? (
        <div
          aria-busy="true"
          aria-label="Загрузка базы компаний"
          className="grid grid-cols-1 gap-4 lg:h-[calc(100vh-142px)] lg:min-h-[560px] lg:grid-cols-[minmax(0,42%)_minmax(0,58%)]"
        >
          <div className="flex flex-col gap-2.5 overflow-hidden">
            {[0, 1, 2, 3, 4, 5, 6].map((idx) => (
              <div
                key={idx}
                className="flex animate-pulse items-center gap-3 rounded-2xl border border-white/[0.06] bg-[#111113] p-3"
              >
                <div className="h-11 w-11 shrink-0 rounded-xl bg-white/[0.06]" />
                <div className="flex-1 space-y-2">
                  <div className="h-3.5 w-44 rounded bg-white/[0.08]" />
                  <div className="h-3 w-32 rounded bg-white/[0.05]" />
                </div>
                <div className="space-y-2">
                  <div className="ml-auto h-3.5 w-14 rounded bg-white/[0.06]" />
                  <div className="ml-auto h-4 w-24 rounded bg-white/[0.05]" />
                </div>
              </div>
            ))}
          </div>

          <div className="hidden flex-col gap-3 lg:flex">
            <div className="animate-pulse space-y-4 rounded-2xl border border-white/[0.07] bg-[#111113] p-5">
              <div className="flex items-start gap-3.5">
                <div className="h-14 w-14 rounded-xl bg-white/[0.07]" />
                <div className="flex-1 space-y-2">
                  <div className="h-6 w-60 rounded bg-white/[0.09]" />
                  <div className="h-3.5 w-72 rounded bg-white/[0.05]" />
                </div>
              </div>
              <div className="h-16 w-full rounded-xl bg-white/[0.04]" />
              <div className="flex gap-2">
                <div className="h-9 w-36 rounded-xl bg-white/[0.06]" />
                <div className="h-9 w-36 rounded-xl bg-white/[0.06]" />
                <div className="h-9 w-32 rounded-xl bg-white/[0.05]" />
              </div>
            </div>
            <div className="flex-1 animate-pulse space-y-3 rounded-2xl border border-white/[0.07] bg-[#111113] p-5">
              <div className="h-9 w-full rounded-xl bg-white/[0.05]" />
              <div className="h-44 w-full rounded-xl bg-white/[0.04]" />
            </div>
          </div>
        </div>
      ) : !isAtMentionQuery && businesses.length === 0 ? (
        <div className="flex min-h-[380px] flex-col items-center justify-center rounded-2xl border border-white/[0.08] bg-[#111113] px-6 py-14 text-center shadow-[inset_0_1px_0_0_rgba(255,255,255,0.05)]">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-white/10 bg-[#0b0b0d] text-neutral-300">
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
              className="mt-5 inline-flex h-9.5 items-center gap-2 rounded-xl bg-white px-4 text-[13px] font-semibold text-black transition-all duration-200 hover:bg-neutral-200 active:scale-[0.98] disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>{isRefreshing ? 'Обновляем...' : 'Обновить базу'}</span>
            </button>
          )}
        </div>
      ) : results.length === 0 && !isAtMentionQuery ? (
        <div className="flex min-h-[380px] flex-col items-center justify-center rounded-2xl border border-white/[0.08] bg-[#111113] px-6 py-14 text-center shadow-[inset_0_1px_0_0_rgba(255,255,255,0.05)]">
          <p className="font-display text-[17px] font-semibold text-white">
            По заданным фильтрам компании не найдены
          </p>
          <p className="mt-1.5 max-w-md text-[13px] text-neutral-400">
            Попробуйте выбрать другой город, нишу или ослабить ограничения в меню «Фильтры».
          </p>
          {(hasActiveFilters || onlyNoSite) && (
            <button
              type="button"
              onClick={handleClearAllFilters}
              className="mt-5 inline-flex h-9.5 items-center rounded-xl bg-white px-4 text-[13px] font-semibold text-black transition-all duration-200 hover:bg-neutral-200 active:scale-[0.98]"
            >
              Сбросить все фильтры
            </button>
          )}
        </div>
      ) : results.length > 0 ? (
        <div className="grid grid-cols-1 gap-4 lg:h-[calc(100vh-142px)] lg:min-h-[560px] lg:grid-cols-[minmax(0,42%)_minmax(0,58%)]">
          {/* LEFT COLUMN (~42%): Tactile dimensional company cards with smooth stagger & hover lift */}
          <section
            aria-label="Список компаний"
            className="flex flex-col overflow-hidden lg:h-full"
          >
            <div
              ref={listScrollRef}
              key={listAnimationKey}
              className="flex-1 space-y-2.5 overflow-y-auto pb-1 pr-1"
            >
              {paginatedResults.map((biz, idx) => {
                const isSelected = selectedBusiness?.id === biz.id;
                const deal = deals[biz.id];
                const hasTg = Boolean(getDirectTelegramUrl(biz));
                const hasWa = Boolean(getDirectWhatsappUrl(biz));
                const hasPhone = Boolean(getDirectPhoneDigits(biz));

                return (
                  <motion.button
                    key={biz.id}
                    type="button"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.22,
                      delay: Math.min(idx * 0.018, 0.2),
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    onClick={() => handleSelectCompany(biz.id)}
                    className={`group flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition-all duration-200 ${
                      isSelected
                        ? 'border-white/30 bg-[#17171c] shadow-[0_0_0_1px_rgba(255,255,255,0.12),0_12px_30px_rgba(0,0,0,0.52),0_0_24px_rgba(255,255,255,0.04)]'
                        : 'border-white/[0.07] bg-[#111113] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.04)] hover:-translate-y-[1px] hover:border-white/[0.16] hover:bg-[#151519] hover:shadow-[0_10px_28px_rgba(0,0,0,0.45)]'
                    }`}
                  >
                    {/* Left: 44x44 square niche icon or mini photo */}
                    <CompanyCompactAvatar
                      photoUrl={biz.photoUrl}
                      photos={biz.photos}
                      name={biz.name}
                      niche={biz.niche}
                      nicheLabel={biz.nicheLabel}
                      size="sm"
                    />

                    {/* Middle: Name + City · Niche */}
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-display text-[14px] font-semibold tracking-[-0.01em] text-white">
                        {biz.name}
                      </p>
                      <div className="mt-1 flex min-w-0 items-center gap-1.5 text-[12px] text-neutral-400">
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
                            <span className="shrink-0 font-medium text-neutral-200">
                              В сделках
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Right: ★ Rating on top, calm «Нет сайта» + Messenger icons below */}
                    <div className="flex shrink-0 flex-col items-end justify-between gap-1.5">
                      <span className="inline-flex items-center gap-1 font-mono text-[12px] tabular-nums text-neutral-200">
                        <Star className="h-3 w-3 fill-amber-400/90 text-amber-400/90" />
                        <span>{biz.rating > 0 ? biz.rating.toFixed(1) : '—'}</span>
                        <span className="text-neutral-600">·</span>
                        <span className="text-neutral-400">{biz.reviewCount}</span>
                      </span>

                      <div className="flex items-center gap-2">
                        {biz.status === 'no_site' ? (
                          <span className="rounded-md border border-[#5a232b] bg-[#211114] px-1.5 py-0.5 text-[10.5px] font-medium leading-none text-[#e5929b] whitespace-nowrap">
                            Нет сайта
                          </span>
                        ) : biz.status === 'broken_site' ? (
                          <span className="rounded-md border border-[#4a2b20] bg-[#1d1411] px-1.5 py-0.5 text-[10.5px] font-medium leading-none text-neutral-300 whitespace-nowrap">
                            Ошибка сайта
                          </span>
                        ) : biz.status === 'weak_site' ? (
                          <span className="text-[11px] text-neutral-500 whitespace-nowrap">
                            Слабый сайт
                          </span>
                        ) : null}

                        <span
                          className="inline-flex items-center gap-1.5"
                          aria-label="Доступные каналы связи"
                        >
                          <span
                            title={hasTg ? 'Есть Telegram' : 'Telegram не указан'}
                            className={hasTg ? 'text-neutral-200' : 'text-neutral-700/45'}
                          >
                            <TelegramLogo className="h-3.5 w-3.5" />
                          </span>
                          <span
                            title={hasWa ? 'Есть WhatsApp' : 'WhatsApp не указан'}
                            className={hasWa ? 'text-neutral-200' : 'text-neutral-700/45'}
                          >
                            <WhatsAppLogo className="h-3.5 w-3.5" />
                          </span>
                          <span
                            title={hasPhone ? 'Есть телефон' : 'Телефон не указан'}
                            className={hasPhone ? 'text-neutral-200' : 'text-neutral-700/45'}
                          >
                            <Phone className="h-3 w-3" />
                          </span>
                        </span>
                      </div>
                    </div>
                  </motion.button>
                );
              })}
            </div>

            {/* Compact pagination bar */}
            {totalPages > 1 && (
              <div className="mt-2.5 flex shrink-0 items-center justify-between rounded-xl border border-white/[0.08] bg-[#111113] px-3 py-2 text-[12px] text-neutral-400">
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
                    className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/[0.08] bg-[#16161a] text-neutral-300 transition-colors hover:border-white/20 hover:text-white disabled:opacity-35"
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
                    className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/[0.08] bg-[#16161a] text-neutral-300 transition-colors hover:border-white/20 hover:text-white disabled:opacity-35"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* RIGHT COLUMN (~58%): Full-height elevated detail panel, smooth fade, zero empty void */}
          {selectedBusiness && (
            <aside
              ref={detailScrollRef}
              aria-label="Карточка выбранной компании"
              className="flex flex-col overflow-y-auto lg:h-full"
            >
              <AnimatePresence mode="wait">
                <motion.div
                  key={selectedBusiness.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                  className="flex min-h-full flex-col gap-3"
                >
                  {/* TOP CARD: Company Header + Why They Need a Site + Direct Contacts */}
                  <div className="rounded-2xl border border-white/[0.08] bg-[#111113] p-4 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06),0_18px_40px_rgba(0,0,0,0.42)] sm:p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-start gap-3.5">
                        <CompanyCompactAvatar
                          photoUrl={selectedBusiness.photoUrl}
                          photos={selectedBusiness.photos}
                          name={selectedBusiness.name}
                          niche={selectedBusiness.niche}
                          nicheLabel={selectedBusiness.nicheLabel}
                          size="md"
                        />
                        <div className="min-w-0 flex-1">
                          <h2 className="line-clamp-2 break-words font-display text-[20px] font-bold leading-snug tracking-[-0.02em] text-white sm:text-[22px]">
                            {selectedBusiness.name}
                          </h2>
                          <div className="mt-1 flex flex-wrap items-center gap-2">
                            <p className="text-[13px] text-neutral-300">
                              {selectedBusiness.nicheLabel}
                            </p>
                            {selectedBusiness.status === 'no_site' && (
                              <span className="rounded-md border border-[#5a232b] bg-[#211114] px-2 py-0.5 text-[11px] font-medium leading-none text-[#e5929b]">
                                Нет сайта
                              </span>
                            )}
                          </div>
                          <p className="mt-1 flex items-start gap-1.5 text-[12.5px] text-neutral-400">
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
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-[#0b0b0d] transition-all duration-200 active:scale-[0.95] ${
                          favorites.includes(selectedBusiness.id)
                            ? 'border-rose-400/30 text-rose-400'
                            : 'text-neutral-500 hover:border-white/20 hover:text-neutral-200'
                        }`}
                      >
                        <Heart
                          className={`h-4 w-4 ${
                            favorites.includes(selectedBusiness.id) ? 'fill-rose-400' : ''
                          }`}
                        />
                      </button>
                    </div>

                    {/* Clean unboxed metadata strip */}
                    <div className="mt-3.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12px] text-neutral-400">
                      <span className="font-medium text-neutral-200">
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

                    {/* Compact «Почему им нужен сайт» insight block */}
                    <div className="mt-3.5 rounded-xl border border-white/[0.06] bg-white/[0.025] px-3.5 py-2.5">
                      <p className="text-[11.5px] font-medium text-neutral-400">
                        Почему им нужен сайт
                      </p>
                      <p className="mt-1 text-[13px] leading-[1.5] text-neutral-200">
                        {buildWhyNeedsSiteInsight(selectedBusiness)}
                      </p>
                    </div>

                    {/* Direct contact buttons (only real active links) */}
                    <div className="mt-3.5 border-t border-white/[0.06] pt-3.5">
                      <div className="mb-2 flex items-center justify-between">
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
                            className="inline-flex h-9.5 items-center justify-center gap-2 rounded-xl border border-white/[0.1] bg-[#18181d] px-3.5 text-[13px] font-medium text-white whitespace-nowrap transition-all duration-200 hover:-translate-y-[1px] hover:border-white/25 hover:bg-[#1f1f26]"
                          >
                            <TelegramLogo className="h-4 w-4 shrink-0 text-neutral-200" />
                            <span>Telegram</span>
                            <ExternalLink className="h-3 w-3 text-neutral-500" />
                          </a>
                        )}

                        {selectedWhatsappUrl && (
                          <a
                            href={selectedWhatsappUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={handleSilentCopyOffer}
                            className="inline-flex h-9.5 items-center justify-center gap-2 rounded-xl border border-white/[0.1] bg-[#18181d] px-3.5 text-[13px] font-medium text-white whitespace-nowrap transition-all duration-200 hover:-translate-y-[1px] hover:border-white/25 hover:bg-[#1f1f26]"
                          >
                            <WhatsAppLogo className="h-4 w-4 shrink-0 text-neutral-200" />
                            <span>WhatsApp</span>
                            <ExternalLink className="h-3 w-3 text-neutral-500" />
                          </a>
                        )}

                        {selectedPhoneDigits && (
                          <div className="inline-flex h-9.5 items-stretch overflow-hidden rounded-xl border border-white/[0.1] bg-[#18181d] transition-colors hover:border-white/25">
                            <a
                              href={`tel:+${selectedPhoneDigits}`}
                              className="inline-flex items-center gap-1.5 px-3 text-[13px] font-medium text-white whitespace-nowrap transition-colors hover:bg-[#222229]"
                              title={`Позвонить ${selectedBusiness.phone}`}
                            >
                              <Phone className="h-3.5 w-3.5 shrink-0 text-neutral-300" />
                              <span>Позвонить</span>
                            </a>
                            <button
                              type="button"
                              onClick={handleCopyPhone}
                              className="inline-flex items-center gap-1.5 border-l border-white/[0.09] px-3 text-[12.5px] font-medium text-neutral-300 whitespace-nowrap transition-colors hover:bg-[#222229] hover:text-white"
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
                            className="inline-flex h-9.5 items-center justify-center gap-1.5 rounded-xl border border-white/[0.08] bg-[#0c0c0f] px-3.5 text-[13px] font-medium text-neutral-300 whitespace-nowrap transition-all duration-200 hover:-translate-y-[1px] hover:border-white/20 hover:text-white"
                          >
                            <MapPin className="h-3.5 w-3.5 shrink-0 text-neutral-400" />
                            <span>Открыть на карте</span>
                            <ArrowUpRight className="h-3.5 w-3.5 text-neutral-500" />
                          </a>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* BOTTOM CARD: Offer Agent fills remaining panel height cleanly (no black void) */}
                  <div className="flex flex-1 flex-col rounded-2xl border border-white/[0.08] bg-[#111113] p-4 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06),0_18px_40px_rgba(0,0,0,0.42)] sm:p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[13.5px] font-semibold text-white">
                        Оффер-агент · Первое сообщение
                      </span>
                      <button
                        type="button"
                        onClick={handleRegenerateOffer}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#0b0b0d] px-2.5 text-[12px] font-medium text-neutral-300 whitespace-nowrap transition-all duration-200 hover:border-white/20 hover:text-white active:scale-[0.97]"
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
                      className="mt-3 grid grid-cols-3 gap-1 rounded-xl border border-white/[0.07] bg-[#0b0b0d] p-1"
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
                            className={`rounded-lg px-2 py-1.5 text-[12px] font-medium whitespace-nowrap transition-all duration-200 ${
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

                    {/* Saved «Мои скрипты» quick switcher */}
                    {customScripts.length > 0 && (
                      <div className="no-scrollbar mt-2.5 flex items-center gap-1.5 overflow-x-auto pb-0.5">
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
                              className={`max-w-[200px] shrink-0 truncate rounded-lg border px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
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

                    {/* Stretches dynamically to fill full card height */}
                    <textarea
                      value={messageDraft}
                      onChange={(e) => setMessageDraft(e.target.value)}
                      aria-label="Текст первого сообщения"
                      className="mt-3 min-h-[145px] w-full flex-1 resize-none rounded-xl border border-white/[0.07] bg-[#0b0b0d] p-3.5 text-[13.5px] leading-[1.6] text-neutral-100 transition-colors focus:border-white/25 focus:outline-none"
                    />

                    {/* Action buttons footer */}
                    <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2.5">
                      <button
                        type="button"
                        onClick={handleCopyOffer}
                        className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-white/[0.1] bg-[#18181d] px-4 text-[13px] font-medium text-neutral-100 whitespace-nowrap transition-all duration-200 hover:border-white/25 hover:bg-[#202028] active:scale-[0.98]"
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
                        className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-white px-5 text-[13px] font-semibold text-black whitespace-nowrap shadow-[0_6px_20px_rgba(255,255,255,0.12)] transition-all duration-200 hover:-translate-y-[1px] hover:bg-neutral-200 active:scale-[0.98]"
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
                </motion.div>
              </AnimatePresence>
            </aside>
          )}
        </div>
      ) : null}
    </div>
  );
};
