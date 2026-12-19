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
  Flag,
  Globe,
  Hammer,
  Heart,
  HeartPulse,
  Image as ImageIcon,
  LayoutGrid,
  Loader2,
  MapPin,
  MessageSquare,
  Phone,
  Plus,
  RefreshCw,
  RotateCcw,
  Scissors,
  Search,
  SlidersHorizontal,
  Sparkles,
  Star,
  UserCheck,
  UserPlus,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import {
  Business,
  CaseStudy,
  CommunityScript,
  ContactQuotaSummary,
  CrowdLeadInput,
  CustomScript,
  DealRecord,
  PlatformUser,
  UserProfile,
} from '../types';
import {
  isCompanyWithoutWebsite,
  searchAndRankBusinesses,
} from '../data/businesses';
import { searchPlatformUsers } from '../data/community';
import { fillScriptTemplate } from '../data/offers';
import {
  CATALOG_CITIES,
  CATALOG_NICHES,
  generateAllSixOffers,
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
  buildCompanyMapLinks,
  formatPhoneDigitsForLink,
  isDirectTelegramUsername,
  safeHref,
} from '../lib/supabase';
import {
  BONUS_REVEALS_LEAD,
  BONUS_REVEALS_SITE_REPORT,
  formatLeadFreshness,
  formatRub,
  maskPhoneDisplay,
} from '../utils/vesperHelpers';
import { useLanguage } from '../contexts/LanguageContext';
import {
  getCityLabel,
  getNicheLabel,
  getOfferStyleCopy,
  getSiteStatusLabel,
} from '../utils/i18n';

const PAGE_SIZE = 20;

function buildCompactPageTokens(
  currentPage: number,
  totalPages: number
): (number | 'ellipsis-left' | 'ellipsis-right')[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const tokens: (number | 'ellipsis-left' | 'ellipsis-right')[] = [1];
  let start = Math.max(2, currentPage - 1);
  let end = Math.min(totalPages - 1, currentPage + 1);
  if (currentPage <= 3) {
    start = 2;
    end = 4;
  } else if (currentPage >= totalPages - 2) {
    start = totalPages - 3;
    end = totalPages - 1;
  }
  if (start > 2) tokens.push('ellipsis-left');
  for (let p = start; p <= end; p += 1) tokens.push(p);
  if (end < totalPages - 1) tokens.push('ellipsis-right');
  tokens.push(totalPages);
  return tokens;
}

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
  cases?: CaseStudy[];
  onOpenCasesShowcase?: () => void;
  customScripts: CustomScript[];
  communityScripts: CommunityScript[];
  profile: UserProfile;
  contactQuota?: ContactQuotaSummary;
  onConsumeContactReveal?: (companyId: string) => { allowed: boolean; error?: string };
  onAutoCollectFilter?: (city: string, niche: string) => Promise<{ addedCount: number }>;
  onToggleFavorite: (businessId: string) => void;
  onToggleFriend: (username: string) => void;
  onOpenUserProfile: (username: string) => void;
  onMessageUser: (username: string) => void;
  onAddToDeals: (business: Business, note?: string) => void;
  onSubmitCrowdLead?: (
    params: CrowdLeadInput
  ) => Promise<{ company?: Business; bonusReveals?: number; xpAwarded?: number; error?: string }>;
  onReportCompanyWebsite?: (
    companyId: string,
    websiteUrl: string
  ) => Promise<{
    autoApproved?: boolean;
    pendingApproval?: boolean;
    bonusReveals?: number;
    xpAwarded?: number;
    normalizedUrl?: string;
    cleanDomain?: string;
    error?: string;
  }>;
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

function hasDirectMobilePhone(business: Business): boolean {
  const digits =
    formatPhoneDigitsForLink(business.phone) ||
    formatPhoneDigitsForLink(business.whatsappPhone);
  return /^79\d{9}$/.test(digits);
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

function formatSourcesText(sources: ('yandex' | '2gis')[], isEn = false): string {
  const labels: string[] = [];
  if (sources.includes('yandex')) labels.push(isEn ? 'Yandex Maps' : 'Яндекс Карты');
  if (sources.includes('2gis')) labels.push(isEn ? '2GIS' : '2ГИС');
  return labels.length > 0 ? labels.join(' / ') : isEn ? 'Yandex Maps' : 'Яндекс Карты';
}

function pluralizeReviewsShort(count: number, isEn = false): string {
  if (isEn) return `${count} ${count === 1 ? 'review' : 'reviews'}`;
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return `${count} отзыв`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${count} отзыва`;
  return `${count} отзывов`;
}

function pluralizeLeads(count: number, isEn = false): string {
  if (isEn) return `${count} ${count === 1 ? 'lead' : 'leads'}`;
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return `${count} лид`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${count} лида`;
  return `${count} лидов`;
}

function buildWhyNeedsSiteInsight(business: Business, isEn = false): string {
  const ratingText = business.rating > 0 ? business.rating.toFixed(1) : null;
  const reviewsText =
    business.reviewCount > 0 ? pluralizeReviewsShort(business.reviewCount, isEn) : null;

  if (isEn) {
    if (business.status === 'no_site') {
      if (ratingText && reviewsText) {
        return `Strong reputation on maps (${ratingText} · ${reviewsText}), yet no website. Search visitors can't see pricing, portfolio, or a booking form — warm leads go to competitors.`;
      }
      return `Listed on maps with no website linked. A clean landing page with services, pricing, and quick booking lets them capture direct search leads.`;
    }
    if (business.status === 'broken_site') {
      return `The current website link returns an error or won't load. The business loses trust from map visitors checking prices and details.`;
    }
    if (business.status === 'weak_site') {
      return `The website looks outdated and isn't mobile-friendly, where most map traffic comes from. Refreshing the layout and adding direct chat buttons will lift conversion.`;
    }
    return `Already getting steady map traffic (${getCityLabel(business.city, 'en')}). A focused service landing page with messenger booking can increase conversions.`;
  }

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
  cases = [],
  onOpenCasesShowcase,
  customScripts,
  profile,
  contactQuota,
  onConsumeContactReveal,
  onAutoCollectFilter,
  onToggleFavorite,
  onToggleFriend,
  onOpenUserProfile,
  onMessageUser,
  onAddToDeals,
  onSubmitCrowdLead,
  onReportCompanyWebsite,
  onNotify,
}) => {
  const { language, copy } = useLanguage();
  const [query, setQuery] = useState('');
  const [selectedCity, setSelectedCity] = useState<string>(() =>
    profile.city && (CATALOG_CITIES as readonly string[]).includes(profile.city)
      ? profile.city
      : 'Все города'
  );
  const [selectedNiche, setSelectedNiche] = useState<NicheFilterId>(() => {
    const raw = profile.defaultNiche as NicheFilterId | undefined;
    return raw && CATALOG_NICHES.some((n) => n.id === raw) ? raw : 'all';
  });
  const appliedProfileDefaultsRef = useRef<string>('');
  const [onlyNoSite, setOnlyNoSite] = useState<boolean>(true);
  const [onlyBrokenSite, setOnlyBrokenSite] = useState<boolean>(false);
  const [onlyWithTelegram, setOnlyWithTelegram] = useState<boolean>(false);
  const [onlyWithWhatsapp, setOnlyWithWhatsapp] = useState<boolean>(false);
  const [onlyWithMobilePhone, setOnlyWithMobilePhone] = useState<boolean>(false);
  const [minRating, setMinRating] = useState<0 | 4.2 | 4.5>(0);
  const [minReviews50, setMinReviews50] = useState<boolean>(false);
  const [openMenu, setOpenMenu] = useState<OpenFilterMenu>(null);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [selectedId, setSelectedId] = useState<string>('');

  // Sync default city & niche from user's Workspace Preferences when saved/loaded
  useEffect(() => {
    const nextCity =
      profile.city && (CATALOG_CITIES as readonly string[]).includes(profile.city)
        ? profile.city
        : 'Все города';
    const nextNiche =
      profile.defaultNiche && CATALOG_NICHES.some((n) => n.id === profile.defaultNiche)
        ? (profile.defaultNiche as NicheFilterId)
        : 'all';
    const key = `${profile.id}::${nextCity}::${nextNiche}`;
    if (appliedProfileDefaultsRef.current === key) return;
    appliedProfileDefaultsRef.current = key;
    setSelectedCity(nextCity);
    setSelectedNiche(nextNiche);
  }, [profile.id, profile.city, profile.defaultNiche]);

  useEffect(() => {
    if (!initialFocusCompany) return;
    const match = businesses.find((b) => b.id === initialFocusCompany.id);
    if (match) {
      setSelectedCity('Все города');
      setSelectedNiche('all');
      setOnlyBrokenSite(false);
      setOnlyWithTelegram(false);
      setOnlyWithWhatsapp(false);
      setOnlyWithMobilePhone(false);
      setMinRating(0);
      setMinReviews50(false);
      if (match.status !== 'no_site') {
        setOnlyNoSite(false);
      }
      setQuery(match.name);
      setSelectedId(match.id);
      setCurrentPage(1);
    } else if (initialFocusCompany.name) {
      setSelectedCity('Все города');
      setSelectedNiche('all');
      setOnlyNoSite(false);
      setOnlyBrokenSite(false);
      setOnlyWithTelegram(false);
      setOnlyWithWhatsapp(false);
      setOnlyWithMobilePhone(false);
      setMinRating(0);
      setMinReviews50(false);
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
  const [showAllSixOffers, setShowAllSixOffers] = useState<boolean>(false);
  const [copiedStyleId, setCopiedStyleId] = useState<OfferAgentStyle | null>(null);

  // Crowd-Radar: Add Lead (+50 XP) modal state
  const [addLeadOpen, setAddLeadOpen] = useState<boolean>(false);
  const [leadName, setLeadName] = useState<string>('');
  const [leadCity, setLeadCity] = useState<string>('Москва');
  const [leadCustomCity, setLeadCustomCity] = useState<string>('');
  const [leadNiche, setLeadNiche] = useState<Exclude<NicheFilterId, 'all'>>('auto');
  const [leadSphere, setLeadSphere] = useState<string>('');
  const [leadPhone, setLeadPhone] = useState<string>('');
  const [leadTelegram, setLeadTelegram] = useState<string>('');
  const [leadWhatsapp, setLeadWhatsapp] = useState<string>('');
  const [leadMapUrl, setLeadMapUrl] = useState<string>('');
  const [leadSubmitting, setLeadSubmitting] = useState<boolean>(false);
  const [leadFormError, setLeadFormError] = useState<string | null>(null);

  // Crowd-Radar: Report Website inline bar state
  const [reportSiteOpen, setReportSiteOpen] = useState<boolean>(false);
  const [reportSiteUrl, setReportSiteUrl] = useState<string>('');
  const [reportSiteSubmitting, setReportSiteSubmitting] = useState<boolean>(false);
  const [reportSiteError, setReportSiteError] = useState<string | null>(null);
  const [autoFetchingSparse, setAutoFetchingSparse] = useState<boolean>(false);

  const autoFetchedPairsRef = useRef<Set<string>>(new Set());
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

  // Ranked list filtered by popover rules (used for accurate live niche counters)
  const baseResultsWithToggles = useMemo(() => {
    if (isAtMentionQuery) return [];
    const ranked = searchAndRankBusinesses(businesses, trimmedQuery);
    return ranked.filter((biz) => {
      // Site status group: if both checked, match either has_website===false/no_site OR broken_site
      if (onlyNoSite && onlyBrokenSite) {
        if (!isCompanyWithoutWebsite(biz) && biz.status !== 'broken_site') return false;
      } else if (onlyNoSite) {
        if (!isCompanyWithoutWebsite(biz)) return false;
      } else if (onlyBrokenSite) {
        if (biz.status !== 'broken_site') return false;
      }

      // Channels group
      if (onlyWithTelegram && !getDirectTelegramUrl(biz)) return false;
      if (onlyWithWhatsapp && !getDirectWhatsappUrl(biz)) return false;
      if (onlyWithMobilePhone && !hasDirectMobilePhone(biz)) return false;

      // Rating & reviews group
      if (minRating > 0 && biz.rating < minRating) return false;
      if (minReviews50 && biz.reviewCount < 50) return false;

      return true;
    });
  }, [
    businesses,
    trimmedQuery,
    isAtMentionQuery,
    onlyNoSite,
    onlyBrokenSite,
    onlyWithTelegram,
    onlyWithWhatsapp,
    onlyWithMobilePhone,
    minRating,
    minReviews50,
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
    listScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  }, [
    trimmedQuery,
    selectedCity,
    selectedNiche,
    onlyNoSite,
    onlyBrokenSite,
    onlyWithTelegram,
    onlyWithWhatsapp,
    onlyWithMobilePhone,
    minRating,
    minReviews50,
  ]);

  // Task 6: Background auto-fetch when specific city + niche yields fewer than 5 results
  useEffect(() => {
    if (!onAutoCollectFilter) return;
    if (isLoading || isAtMentionQuery || trimmedQuery) return;
    if (selectedCity === 'Все города' || selectedNiche === 'all') return;
    if (results.length >= 5) return;

    const pairKey = `${selectedCity}::${selectedNiche}`;
    if (autoFetchedPairsRef.current.has(pairKey)) return;
    autoFetchedPairsRef.current.add(pairKey);

    let cancelled = false;
    setAutoFetchingSparse(true);
    void onAutoCollectFilter(selectedCity, selectedNiche)
      .then((res) => {
        if (cancelled) return;
        if (res.addedCount > 0) {
          onNotify(
            language === 'en'
              ? `Found ${res.addedCount} more fresh leads without a website (${getCityLabel(selectedCity, 'en')})`
              : `Подобрали ещё ${res.addedCount} свежих компаний без сайта (${selectedCity})`
          );
        }
      })
      .finally(() => {
        if (!cancelled) setAutoFetchingSparse(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    isAtMentionQuery,
    isLoading,
    onAutoCollectFilter,
    onNotify,
    results.length,
    selectedCity,
    selectedNiche,
    trimmedQuery,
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
    setReportSiteOpen(false);
    setReportSiteUrl('');
    setReportSiteError(null);
  }, [selectedBusiness?.id]);

  const handleSubmitAddLead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSubmitCrowdLead) return;
    setLeadFormError(null);

    const resolvedCity =
      leadCity === '__custom__' ? leadCustomCity.trim() : leadCity.trim();
    if (leadName.trim().length < 2) {
      setLeadFormError(
        language === 'en'
          ? 'Enter company name (at least 2 characters).'
          : 'Укажите название компании (минимум 2 символа).'
      );
      return;
    }
    if (!resolvedCity) {
      setLeadFormError(
        language === 'en' ? 'Enter company city.' : 'Укажите город компании.'
      );
      return;
    }

    const nicheMeta = CATALOG_NICHES.find((n) => n.id === leadNiche);
    const resolvedSphere =
      leadSphere.trim() || nicheMeta?.label || (language === 'en' ? 'Local business' : 'Локальный бизнес');

    setLeadSubmitting(true);
    const res = await onSubmitCrowdLead({
      name: leadName.trim(),
      city: resolvedCity,
      niche: leadNiche,
      sphere: resolvedSphere,
      phone: leadPhone.trim() || undefined,
      telegram: leadTelegram.trim() || undefined,
      whatsapp: leadWhatsapp.trim() || undefined,
      mapUrl: leadMapUrl.trim() || undefined,
    });
    setLeadSubmitting(false);

    if (res.error) {
      setLeadFormError(res.error);
      onNotify(res.error);
      return;
    }

    setAddLeadOpen(false);
    setLeadName('');
    setLeadSphere('');
    setLeadPhone('');
    setLeadTelegram('');
    setLeadWhatsapp('');
    setLeadMapUrl('');
    setLeadCustomCity('');
    if (res.company) {
      setSelectedId(res.company.id);
    }
    onNotify(
      language === 'en'
        ? `Lead added to VesperX! Earned +${res.bonusReveals ?? BONUS_REVEALS_LEAD} bonus contact reveals`
        : `Лид добавлен в базу VesperX! Начислено +${res.bonusReveals ?? BONUS_REVEALS_LEAD} бонусных открытий контактов`
    );
  };

  const handleSubmitReportSite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBusiness || !onReportCompanyWebsite) return;
    setReportSiteError(null);

    setReportSiteSubmitting(true);
    const res = await onReportCompanyWebsite(selectedBusiness.id, reportSiteUrl);
    setReportSiteSubmitting(false);

    if (res.error) {
      setReportSiteError(res.error);
      return;
    }

    setReportSiteOpen(false);
    setReportSiteUrl('');
    if (res.autoApproved) {
      onNotify(
        language === 'en'
          ? `Website ${res.cleanDomain} verified! Earned +${res.bonusReveals ?? BONUS_REVEALS_SITE_REPORT} reveals`
          : `Сайт ${res.cleanDomain} подтверждён! Начислено +${res.bonusReveals ?? BONUS_REVEALS_SITE_REPORT} открытий контактов`
      );
    } else {
      onNotify(
        language === 'en'
          ? `Report for ${res.cleanDomain ?? ''} received — +${BONUS_REVEALS_SITE_REPORT} reveals after confirmation`
          : `Репорт по домену ${res.cleanDomain ?? ''} принят — +${BONUS_REVEALS_SITE_REPORT} открытий начислятся после подтверждения`
      );
    }
  };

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
    (onlyNoSite ? 1 : 0) +
    (onlyBrokenSite ? 1 : 0) +
    (onlyWithTelegram ? 1 : 0) +
    (onlyWithWhatsapp ? 1 : 0) +
    (onlyWithMobilePhone ? 1 : 0) +
    (minRating > 0 ? 1 : 0) +
    (minReviews50 ? 1 : 0);

  const hasActiveFilters =
    Boolean(trimmedQuery) ||
    selectedCity !== 'Все города' ||
    selectedNiche !== 'all' ||
    !onlyNoSite ||
    onlyBrokenSite ||
    onlyWithTelegram ||
    onlyWithWhatsapp ||
    onlyWithMobilePhone ||
    minRating > 0 ||
    minReviews50;

  const handleResetPopoverFilters = () => {
    setOnlyNoSite(false);
    setOnlyBrokenSite(false);
    setOnlyWithTelegram(false);
    setOnlyWithWhatsapp(false);
    setOnlyWithMobilePhone(false);
    setMinRating(0);
    setMinReviews50(false);
  };

  const handleResetFilters = () => {
    setQuery('');
    setSelectedCity('Все города');
    setSelectedNiche('all');
    setOnlyNoSite(true);
    setOnlyBrokenSite(false);
    setOnlyWithTelegram(false);
    setOnlyWithWhatsapp(false);
    setOnlyWithMobilePhone(false);
    setMinRating(0);
    setMinReviews50(false);
    setOpenMenu(null);
    setCurrentPage(1);
    setSelectedId('');
  };

  const handleClearAllFilters = () => {
    setQuery('');
    setSelectedCity('Все города');
    setSelectedNiche('all');
    handleResetPopoverFilters();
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
      onNotify(language === 'en' ? 'Message copied' : 'Текст сообщения скопирован');
      window.setTimeout(() => setCopiedOffer(false), 1800);
    } catch {
      onNotify(language === 'en' ? 'Failed to copy text' : 'Не удалось скопировать текст');
    }
  };

  const handleSilentCopyOffer = () => {
    if (!messageDraft.trim()) return;
    navigator.clipboard?.writeText(messageDraft).catch(() => {
      // Ignore clipboard permission errors
    });
  };

  const ensureContactUnlocked = (): boolean => {
    if (!selectedBusiness) return false;
    if (!onConsumeContactReveal) return true;
    const res = onConsumeContactReveal(selectedBusiness.id);
    if (!res.allowed) {
      onNotify(
        res.error ??
          (language === 'en'
            ? 'Daily reveal limit reached. Add a company or report a website.'
            : 'Дневной лимит открытий исчерпан. Добавьте компанию или сообщите о сайте.')
      );
      return false;
    }
    return true;
  };

  const handleCopyPhone = async () => {
    if (!selectedBusiness?.phone) return;
    if (!ensureContactUnlocked()) return;
    try {
      await navigator.clipboard.writeText(selectedBusiness.phone);
      setCopiedPhone(true);
      onNotify(
        language === 'en'
          ? `Phone ${selectedBusiness.phone} copied`
          : `Номер ${selectedBusiness.phone} скопирован`
      );
      window.setTimeout(() => setCopiedPhone(false), 1800);
    } catch {
      onNotify(language === 'en' ? 'Failed to copy phone' : 'Не удалось скопировать номер');
    }
  };

  const handleAddToDealsClick = () => {
    if (!selectedBusiness) return;
    const styleLabel =
      OFFER_AGENT_STYLES.find((s) => s.id === offerStyle)?.label ??
      (language === 'en' ? 'Offer' : 'Оффер');
    const notePayload = messageDraft.trim()
      ? `[${styleLabel}] ${messageDraft.trim()}`
      : selectedBusiness.recommendedFormat;
    onAddToDeals(selectedBusiness, notePayload);
    onNotify(
      deals[selectedBusiness.id]
        ? language === 'en'
          ? `Offer for "${selectedBusiness.name}" updated in deals`
          : `Оффер для «${selectedBusiness.name}» обновлён в сделках`
        : language === 'en'
          ? `"${selectedBusiness.name}" added to deals with offer`
          : `«${selectedBusiness.name}» добавлена в сделки с оффером`
    );
  };

  const handlePageChange = (nextPage: number) => {
    const clamped = Math.max(1, Math.min(totalPages, nextPage));
    setCurrentPage(clamped);
    setSelectedId('');
    listScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCopySingleVariant = async (styleId: OfferAgentStyle, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedStyleId(styleId);
      onNotify(language === 'en' ? 'Message variant copied' : 'Вариант сообщения скопирован');
      window.setTimeout(() => {
        setCopiedStyleId((prev) => (prev === styleId ? null : prev));
      }, 1800);
    } catch {
      onNotify(language === 'en' ? 'Failed to copy text' : 'Не удалось скопировать текст');
    }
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
  const selectedMapLinks = selectedBusiness
    ? buildCompanyMapLinks(selectedBusiness)
    : null;
  const isContactUnlocked = Boolean(
    !contactQuota ||
      contactQuota.isUnlimited ||
      (selectedBusiness && contactQuota.unlockedIds.includes(selectedBusiness.id))
  );
  const selectedFreshness = selectedBusiness
    ? formatLeadFreshness(
        selectedBusiness.createdAt,
        selectedBusiness.verifiedAt,
        selectedBusiness.updatedAt
      )
    : null;
  const allSixOffers = useMemo(
    () =>
      selectedBusiness
        ? generateAllSixOffers(selectedBusiness, profile, offerVariant)
        : [],
    [selectedBusiness, profile, offerVariant]
  );
  const activeOfferStyleMeta = useMemo(
    () => OFFER_AGENT_STYLES.find((s) => s.id === offerStyle) ?? OFFER_AGENT_STYLES[0],
    [offerStyle]
  );

  const listAnimationKey = `${selectedCity}-${selectedNiche}-${onlyNoSite ? 'ns' : 'a'}-${onlyBrokenSite ? 'br' : 'a'}-${onlyWithTelegram ? 'tg' : 'a'}-${onlyWithWhatsapp ? 'wa' : 'a'}-${onlyWithMobilePhone ? 'mob' : 'a'}-${minRating}-${minReviews50 ? '50' : '0'}-${safePage}`;
  const selectedNicheOption =
    CATALOG_NICHES.find((n) => n.id === selectedNiche) ?? CATALOG_NICHES[0];
  const ActiveNicheIcon = NICHE_ICONS[selectedNicheOption.id];

  return (
    <div className="relative">
      <div className="relative z-10 mx-auto flex w-full max-w-[1440px] flex-col px-3 pb-20 pt-3 sm:px-5 md:pb-4 lg:px-6">
        {/* 1. MONOLITHIC SINGLE-ROW GLASS CAPSULE FILTER BAR (Raycast / Linear) */}
        <section aria-label="Фильтры каталога" className="relative z-30 pb-3.5">
          <div
            ref={filterBarRef}
            className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/10 bg-[#111113]/85 p-1.5 backdrop-blur-xl shadow-[inset_0_1px_0_0_rgba(255,255,255,0.07),0_16px_42px_rgba(0,0,0,0.48)] lg:flex-nowrap"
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
              placeholder={copy.search.searchPlaceholder}
              className="h-9.5 w-full rounded-xl bg-transparent pl-9.5 pr-14 text-[13.5px] text-white placeholder:text-neutral-500 transition-colors focus:outline-none"
            />
            <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1">
              {query ? (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label={copy.search.clearSearchAria}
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
              <span className="max-w-[165px] truncate">
                {getNicheLabel(selectedNicheOption.id, language)}
              </span>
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
                  aria-label={copy.search.addLeadNiche}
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
                          <span className="truncate">{getNicheLabel(niche.id, language)}</span>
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
              <span className="max-w-[140px] truncate">{getCityLabel(selectedCity, language)}</span>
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
                  aria-label={copy.search.addLeadCity}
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
                        <span className="truncate">{getCityLabel(city, language)}</span>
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
              <span>{copy.search.filtersBtn}</span>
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
                  aria-label={copy.search.filtersBtn}
                  className="absolute right-0 top-[calc(100%+8px)] z-50 w-72 space-y-4 overflow-hidden rounded-2xl border border-white/10 bg-[#161618]/95 p-4 shadow-2xl shadow-black/85 backdrop-blur-xl"
                >
                  {/* Group 1: Статус сайта */}
                  <div>
                    <p className="mb-2 text-[11.5px] font-semibold tracking-[0.02em] text-neutral-400">
                      {copy.search.siteStatusHeading}
                    </p>
                    <div className="space-y-1">
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={onlyNoSite}
                        onClick={() => setOnlyNoSite((v) => !v)}
                        className="flex w-full items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-left text-[13px] text-neutral-200 transition-colors hover:bg-white/[0.06] hover:text-white"
                      >
                        <span>{copy.search.onlyNoSite}</span>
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
                        aria-checked={onlyBrokenSite}
                        onClick={() => setOnlyBrokenSite((v) => !v)}
                        className="flex w-full items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-left text-[13px] text-neutral-200 transition-colors hover:bg-white/[0.06] hover:text-white"
                      >
                        <span>{copy.search.onlyBrokenSite}</span>
                        <span
                          className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                            onlyBrokenSite
                              ? 'border-white bg-white text-black'
                              : 'border-white/20 bg-transparent text-transparent'
                          }`}
                        >
                          <Check className="h-3 w-3" strokeWidth={2.5} />
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* Group 2: Каналы связи */}
                  <div className="border-t border-white/[0.07] pt-3.5">
                    <p className="mb-2 text-[11.5px] font-semibold tracking-[0.02em] text-neutral-400">
                      {copy.search.channelsHeading}
                    </p>
                    <div className="space-y-1">
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={onlyWithTelegram}
                        onClick={() => setOnlyWithTelegram((v) => !v)}
                        className="flex w-full items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-left text-[13px] text-neutral-200 transition-colors hover:bg-white/[0.06] hover:text-white"
                      >
                        <span className="inline-flex items-center gap-2">
                          <TelegramLogo className="h-3.5 w-3.5 text-[#38bdf8]" />
                          <span>{copy.search.onlyTelegram}</span>
                        </span>
                        <span
                          className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                            onlyWithTelegram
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
                        aria-checked={onlyWithWhatsapp}
                        onClick={() => setOnlyWithWhatsapp((v) => !v)}
                        className="flex w-full items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-left text-[13px] text-neutral-200 transition-colors hover:bg-white/[0.06] hover:text-white"
                      >
                        <span className="inline-flex items-center gap-2">
                          <WhatsAppLogo className="h-3.5 w-3.5 text-[#4ade80]" />
                          <span>{copy.search.onlyWhatsapp}</span>
                        </span>
                        <span
                          className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                            onlyWithWhatsapp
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
                        aria-checked={onlyWithMobilePhone}
                        onClick={() => setOnlyWithMobilePhone((v) => !v)}
                        className="flex w-full items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-left text-[13px] text-neutral-200 transition-colors hover:bg-white/[0.06] hover:text-white"
                      >
                        <span className="inline-flex items-center gap-2">
                          <Phone className="h-3.5 w-3.5 text-zinc-300" />
                          <span>{copy.search.onlyMobile}</span>
                        </span>
                        <span
                          className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                            onlyWithMobilePhone
                              ? 'border-white bg-white text-black'
                              : 'border-white/20 bg-transparent text-transparent'
                          }`}
                        >
                          <Check className="h-3 w-3" strokeWidth={2.5} />
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* Group 3: Рейтинг и отзывы */}
                  <div className="border-t border-white/[0.07] pt-3.5">
                    <p className="mb-2 text-[11.5px] font-semibold tracking-[0.02em] text-neutral-400">
                      {copy.search.ratingHeading}
                    </p>

                    <div
                      role="radiogroup"
                      aria-label={copy.search.ratingHeading}
                      className="grid grid-cols-3 gap-1 rounded-xl border border-white/[0.08] bg-[#0e0e11] p-1"
                    >
                      {(
                        [
                          { value: 0, label: copy.search.ratingAny },
                          { value: 4.2, label: language === 'en' ? '4.2+ ★' : 'От 4.2 ★' },
                          { value: 4.5, label: language === 'en' ? '4.5+ ★' : 'От 4.5 ★' },
                        ] as const
                      ).map((opt) => {
                        const isActive = minRating === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            role="radio"
                            aria-checked={isActive}
                            onClick={() => setMinRating(opt.value)}
                            className={`rounded-lg px-2 py-1.5 text-[11.5px] font-medium whitespace-nowrap transition-all duration-150 ${
                              isActive
                                ? 'bg-white text-black shadow-sm'
                                : 'text-neutral-400 hover:text-white'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={minReviews50}
                      onClick={() => setMinReviews50((v) => !v)}
                      className="mt-2.5 flex w-full items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-left text-[13px] text-neutral-200 transition-colors hover:bg-white/[0.06] hover:text-white"
                    >
                      <span>{copy.search.reviews50Plus}</span>
                      <span
                        aria-hidden="true"
                        className={`relative inline-flex h-4.5 w-8 shrink-0 items-center rounded-full transition-colors duration-200 ${
                          minReviews50 ? 'bg-white' : 'bg-white/15'
                        }`}
                      >
                        <span
                          className={`inline-block h-3.5 w-3.5 rounded-full transition-transform duration-200 ${
                            minReviews50
                              ? 'translate-x-4 bg-black'
                              : 'translate-x-0.5 bg-neutral-400'
                          }`}
                        />
                      </span>
                    </button>
                  </div>

                  {/* Popover Footer: Сбросить все + Применить */}
                  <div className="flex items-center justify-between gap-2 border-t border-white/[0.08] pt-3">
                    <button
                      type="button"
                      onClick={handleResetPopoverFilters}
                      className="text-[12.5px] font-medium text-neutral-400 transition-colors hover:text-white"
                    >
                      {copy.search.resetPopoverBtn}
                    </button>
                    <button
                      type="button"
                      onClick={() => setOpenMenu(null)}
                      className="inline-flex h-8 items-center justify-center rounded-lg bg-white px-3.5 text-[12.5px] font-semibold text-black transition-all duration-150 hover:bg-neutral-200 active:scale-[0.97]"
                    >
                      {language === 'en' ? 'Apply' : 'Применить'}
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* 5) Right: Found companies counter + Reset / Refresh controls */}
          <div className="ml-auto flex shrink-0 items-center gap-1.5 border-l border-white/10 pl-2.5 pr-0.5">
            {!isLoading && !isAtMentionQuery && (
              <span className="px-1 font-mono text-[12px] tabular-nums text-neutral-400 whitespace-nowrap">
                {language === 'en'
                  ? `${results.length} ${copy.search.foundLeadsSuffix}`
                  : pluralizeLeads(results.length)}
              </span>
            )}

            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                title={copy.search.resetBtn}
                aria-label={copy.search.resetBtn}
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
                title={copy.search.refreshBtn}
                aria-label={copy.search.refreshBtn}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.03] text-neutral-400 transition-all duration-150 hover:border-white/20 hover:text-white active:scale-[0.96] disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
                />
              </button>
            )}

            {onSubmitCrowdLead && (
              <button
                type="button"
                onClick={() => {
                  setLeadFormError(null);
                  setAddLeadOpen(true);
                }}
                className="inline-flex h-8.5 items-center gap-1.5 rounded-xl bg-white px-3 text-[12px] font-semibold text-black whitespace-nowrap transition-all duration-150 hover:bg-neutral-200 active:scale-[0.97]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{copy.search.addLeadBtn}</span>
                <span className="rounded-md bg-black/10 px-1.5 py-0.5 font-mono text-[10.5px] font-bold text-black">
                  +{BONUS_REVEALS_LEAD}
                </span>
              </button>
            )}
          </div>
        </div>
        {autoFetchingSparse && (
          <div className="mt-2 inline-flex items-center gap-2 rounded-xl border border-white/10 bg-[#111113]/85 px-3 py-1.5 text-[12px] text-neutral-300 backdrop-blur-md">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-400" />
            <span>
              {language === 'en'
                ? `Fetching fresh no-website leads for "${getNicheLabel(selectedNicheOption.id, language)}" (${getCityLabel(selectedCity, language)})...`
                : `Подгружаем свежие компании без сайта для «${selectedNicheOption.label}» (${selectedCity})...`}
            </span>
          </div>
        )}
      </section>

      {/* Matched Platform Users Strip (when searching @username or member name) */}
      {matchedUsers.length > 0 && (
        <section
          aria-label={language === 'en' ? 'VesperX members' : 'Участники VesperX'}
          className="mb-3.5 rounded-2xl border border-white/[0.08] bg-[#111113]/85 p-3.5 backdrop-blur-md shadow-[inset_0_1px_0_0_rgba(255,255,255,0.05)]"
        >
          <div className="mb-2.5 flex items-center justify-between text-[12px] text-neutral-400">
            <span>
              {language === 'en' ? 'VesperX members' : 'Участники VesperX'} · {matchedUsers.length}
            </span>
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
                        @{user.username} · {getCityLabel(user.city, language)}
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
                        aria-label={
                          language === 'en'
                            ? isFriend
                              ? 'Friend'
                              : 'Add friend'
                            : isFriend
                              ? 'В друзьях'
                              : 'В друзья'
                        }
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
                        aria-label={language === 'en' ? 'Message' : 'Написать'}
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
        <div className="flex min-h-[380px] flex-col items-center justify-center rounded-2xl border border-white/[0.08] bg-[#111113]/85 px-6 py-14 text-center backdrop-blur-md shadow-[inset_0_1px_0_0_rgba(255,255,255,0.05)]">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-white/10 bg-[#0b0b0d] text-neutral-300">
            <Briefcase className="h-5 w-5" />
          </div>
          <p className="mt-4 font-display text-[17px] font-semibold text-white">
            {companiesError
              ? (language === 'en' ? 'Failed to load directory' : 'Не удалось загрузить базу компаний')
              : copy.search.emptyTitle}
          </p>
          <p className="mt-1.5 max-w-md text-[13px] leading-relaxed text-neutral-400">
            {companiesError
              ? `${companiesError}`
              : copy.search.emptyDesc}
          </p>
          {onRefreshCompanies && (
            <button
              type="button"
              disabled={isRefreshing}
              onClick={() => void onRefreshCompanies()}
              className="mt-5 inline-flex h-9.5 items-center gap-2 rounded-xl bg-white px-4 text-[13px] font-semibold text-black transition-all duration-200 hover:bg-neutral-200 active:scale-[0.98] disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>{isRefreshing ? copy.search.refreshingBtn : copy.search.refreshBtn}</span>
            </button>
          )}
        </div>
      ) : results.length === 0 && !isAtMentionQuery ? (
        <div className="flex min-h-[380px] flex-col items-center justify-center rounded-2xl border border-white/[0.08] bg-[#111113]/85 px-6 py-14 text-center backdrop-blur-md shadow-[inset_0_1px_0_0_rgba(255,255,255,0.05)]">
          <p className="font-display text-[17px] font-semibold text-white">
            {copy.search.emptyTitle}
          </p>
          <p className="mt-1.5 max-w-md text-[13px] text-neutral-400">
            {copy.search.emptyDesc}
          </p>
          {(hasActiveFilters || onlyNoSite) && (
            <button
              type="button"
              onClick={handleClearAllFilters}
              className="mt-5 inline-flex h-9.5 items-center rounded-xl bg-white px-4 text-[13px] font-semibold text-black transition-all duration-200 hover:bg-neutral-200 active:scale-[0.98]"
            >
              {copy.search.resetPopoverBtn}
            </button>
          )}
        </div>
      ) : results.length > 0 ? (
        <div className="grid grid-cols-1 gap-4 lg:h-[calc(100vh-142px)] lg:min-h-[560px] lg:grid-cols-[minmax(0,42%)_minmax(0,58%)]">
          {/* LEFT COLUMN (~42%): Tactile dimensional company cards with smooth stagger & hover lift */}
          <section
            aria-label={copy.search.companiesWord}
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
                const bizFreshness = formatLeadFreshness(
                  biz.createdAt,
                  biz.verifiedAt,
                  biz.updatedAt
                );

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
                    className={`group flex w-full items-center gap-3 rounded-2xl border p-3 text-left backdrop-blur-md transition-all duration-200 ${
                      isSelected
                        ? 'border-white/30 bg-[#17171c]/90 shadow-[0_0_0_1px_rgba(255,255,255,0.12),0_12px_30px_rgba(0,0,0,0.52),0_0_24px_rgba(255,255,255,0.05)]'
                        : 'border-white/[0.08] bg-[#111113]/85 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.04)] hover:translate-x-[2px] hover:border-white/[0.18] hover:bg-[#16161b]/90 hover:shadow-[0_0_22px_rgba(255,255,255,0.055),0_10px_28px_rgba(0,0,0,0.45)]'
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

                    {/* Middle: Name + City · Niche · Freshness */}
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-display text-[14px] font-semibold tracking-[-0.01em] text-white">
                        {biz.name}
                      </p>
                      <div className="mt-1 flex min-w-0 items-center gap-1.5 text-[12px] text-neutral-400">
                        <span className="truncate">{getCityLabel(biz.city, language)}</span>
                        <span aria-hidden="true" className="text-neutral-600">
                          ·
                        </span>
                        <span className="truncate text-neutral-500">{biz.nicheLabel}</span>
                        <span aria-hidden="true" className="text-neutral-700">
                          ·
                        </span>
                        <span
                          title={bizFreshness.label}
                          className={`shrink-0 font-mono text-[11px] tabular-nums ${
                            bizFreshness.isFresh ? 'text-emerald-400/90' : 'text-neutral-500'
                          }`}
                        >
                          {bizFreshness.shortLabel}
                        </span>
                        {deal && (
                          <>
                            <span aria-hidden="true" className="text-neutral-700">
                              ·
                            </span>
                            <span className="shrink-0 font-medium text-neutral-200">
                              {copy.search.inDealsBtn}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Right: ★ Rating on top, calm «Нет сайта» + Vivid colored channel icons below */}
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
                            {getSiteStatusLabel('no_site', language)}
                          </span>
                        ) : biz.status === 'broken_site' ? (
                          <span className="rounded-md border border-[#4a2b20] bg-[#1d1411] px-1.5 py-0.5 text-[10.5px] font-medium leading-none text-neutral-300 whitespace-nowrap">
                            {getSiteStatusLabel('broken_site', language)}
                          </span>
                        ) : biz.status === 'weak_site' ? (
                          <span className="text-[11px] text-neutral-500 whitespace-nowrap">
                            {getSiteStatusLabel('weak_site', language)}
                          </span>
                        ) : null}

                        {(hasTg || hasWa || hasPhone) && (
                          <span
                            className="inline-flex items-center gap-1.5"
                            aria-label={copy.search.channelsHeading}
                          >
                            {hasTg && (
                              <span
                                title={copy.search.onlyTelegram}
                                className="inline-flex h-5 w-5 items-center justify-center rounded-md border border-[#0088cc]/30 bg-[#0088cc]/15 text-[#38bdf8]"
                              >
                                <TelegramLogo className="h-3 w-3" />
                              </span>
                            )}
                            {hasWa && (
                              <span
                                title={copy.search.onlyWhatsapp}
                                className="inline-flex h-5 w-5 items-center justify-center rounded-md border border-[#25d366]/30 bg-[#25d366]/15 text-[#4ade80]"
                              >
                                <WhatsAppLogo className="h-3 w-3" />
                              </span>
                            )}
                            {hasPhone && (
                              <span
                                title={copy.search.callBtn}
                                className="inline-flex h-5 w-5 items-center justify-center rounded-md border border-zinc-400/25 bg-zinc-200/10 text-zinc-200"
                              >
                                <Phone className="h-2.5 w-2.5" />
                              </span>
                            )}
                          </span>
                        )}
                      </div>
                    </div>
                  </motion.button>
                );
              })}
            </div>

            {/* Compact numeric pagination bar (20 per page) */}
            {results.length > 0 && (
              <div className="mt-2.5 flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#111113]/85 px-3 py-2 text-[12px] text-neutral-400 backdrop-blur-md">
                <span className="font-mono text-[11.5px] tabular-nums">
                  {copy.search.showingRange}{' '}
                  <span className="font-semibold text-neutral-200">
                    {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, results.length)}
                  </span>{' '}
                  {copy.search.ofWord} <span className="font-semibold text-neutral-200">{results.length}</span>
                </span>

                {totalPages > 1 && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={safePage <= 1}
                      onClick={() => handlePageChange(safePage - 1)}
                      aria-label={copy.search.prevPage}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/[0.08] bg-[#16161a] text-neutral-300 transition-colors hover:border-white/20 hover:text-white disabled:opacity-35"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                    </button>

                    {buildCompactPageTokens(safePage, totalPages).map((token) => {
                      if (token === 'ellipsis-left' || token === 'ellipsis-right') {
                        return (
                          <span
                            key={token}
                            aria-hidden="true"
                            className="flex h-7 w-5 items-center justify-center font-mono text-[11px] text-neutral-500 select-none"
                          >
                            …
                          </span>
                        );
                      }
                      const isActivePage = token === safePage;
                      return (
                        <button
                          key={token}
                          type="button"
                          aria-current={isActivePage ? 'page' : undefined}
                          onClick={() => handlePageChange(token)}
                          className={`flex h-7 min-w-[28px] items-center justify-center rounded-lg px-1.5 font-mono text-[11.5px] tabular-nums transition-colors ${
                            isActivePage
                              ? 'bg-white font-semibold text-black shadow-sm'
                              : 'border border-white/[0.08] bg-[#16161a] text-neutral-300 hover:border-white/20 hover:text-white'
                          }`}
                        >
                          {token}
                        </button>
                      );
                    })}

                    <button
                      type="button"
                      disabled={safePage >= totalPages}
                      onClick={() => handlePageChange(safePage + 1)}
                      aria-label={copy.search.nextPage}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/[0.08] bg-[#16161a] text-neutral-300 transition-colors hover:border-white/20 hover:text-white disabled:opacity-35"
                    >
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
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
                  <div className="rounded-2xl border border-white/[0.08] bg-[#111113]/85 p-4 backdrop-blur-md shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06),0_18px_40px_rgba(0,0,0,0.42)] sm:p-5">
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
                                {getSiteStatusLabel('no_site', language)}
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
                            ? (language === 'en' ? 'Remove from favorites' : 'Убрать из избранного')
                            : (language === 'en' ? 'Add to favorites' : 'Добавить в избранное')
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

                    {/* Clean unboxed metadata strip + freshness + in_work_count */}
                    <div className="mt-3.5 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-[12px] text-neutral-400">
                      <span className="font-medium text-neutral-200">
                        {formatSourcesText(selectedBusiness.sources, language === 'en')}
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
                          ({selectedBusiness.reviewCount > 0
                            ? `${selectedBusiness.reviewCount} ${copy.search.reviewsWord}`
                            : copy.search.noReviews})
                        </span>
                      </span>
                      {selectedFreshness && (
                        <>
                          <span aria-hidden="true" className="text-neutral-700">
                            ·
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                              selectedFreshness.isFresh
                                ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300'
                                : 'border-white/[0.08] bg-white/[0.03] text-neutral-300'
                            }`}
                          >
                            {selectedFreshness.label}
                          </span>
                        </>
                      )}
                      <span
                        className="inline-flex items-center gap-1 rounded-md border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 text-[11px] font-medium text-neutral-300"
                      >
                        {selectedBusiness.inWorkCount} {copy.search.inWorkCount}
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
                        {copy.search.whyNeedsSiteTitle}
                      </p>
                      <p className="mt-1 text-[13px] leading-[1.5] text-neutral-200">
                        {buildWhyNeedsSiteInsight(selectedBusiness, language === 'en')}
                      </p>
                    </div>

                    {/* Direct contact buttons (with daily reveal limit & in_work_count tracking) */}
                    <div className="mt-3.5 border-t border-white/[0.06] pt-3.5">
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-[12px] font-medium text-neutral-400">
                            {language === 'en' ? 'Direct outreach' : 'Прямая связь'}
                          </span>
                          {contactQuota && (
                            <span
                              className="rounded-md border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 font-mono text-[10.5px] text-neutral-300"
                            >
                              {contactQuota.isUnlimited
                                ? copy.search.quotaUnlimited
                                : `${copy.search.quotaRemaining}: ${contactQuota.remainingToday}/${contactQuota.baseLimit}${
                                    contactQuota.bonusAvailable > 0
                                      ? ` (+${contactQuota.bonusAvailable})`
                                      : ''
                                  }`}
                            </span>
                          )}
                        </div>
                        {selectedBusiness.phone && (
                          <span className="font-mono text-[12px] tabular-nums text-neutral-400">
                            {isContactUnlocked
                              ? selectedBusiness.phone
                              : maskPhoneDisplay(selectedBusiness.phone)}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {selectedTelegramUrl && (
                          <a
                            href={selectedTelegramUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => {
                              if (!ensureContactUnlocked()) {
                                e.preventDefault();
                                return;
                              }
                              handleSilentCopyOffer();
                            }}
                            className="inline-flex h-9.5 items-center justify-center gap-2 rounded-xl border border-[#0088cc]/30 bg-[#0088cc]/15 px-3.5 text-[13px] font-medium text-[#38bdf8] whitespace-nowrap transition-all duration-200 hover:-translate-y-[1px] hover:border-[#0088cc]/50 hover:bg-[#0088cc]/25"
                          >
                            <TelegramLogo className="h-4 w-4 shrink-0 text-[#38bdf8]" />
                            <span>{isContactUnlocked ? 'Telegram' : copy.search.writeTelegram}</span>
                            <ExternalLink className="h-3 w-3 opacity-75" />
                          </a>
                        )}

                        {selectedWhatsappUrl && (
                          <a
                            href={selectedWhatsappUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => {
                              if (!ensureContactUnlocked()) {
                                e.preventDefault();
                                return;
                              }
                              handleSilentCopyOffer();
                            }}
                            className="inline-flex h-9.5 items-center justify-center gap-2 rounded-xl border border-[#25d366]/30 bg-[#25d366]/15 px-3.5 text-[13px] font-medium text-[#4ade80] whitespace-nowrap transition-all duration-200 hover:-translate-y-[1px] hover:border-[#25d366]/50 hover:bg-[#25d366]/25"
                          >
                            <WhatsAppLogo className="h-4 w-4 shrink-0 text-[#4ade80]" />
                            <span>{isContactUnlocked ? 'WhatsApp' : copy.search.writeWhatsapp}</span>
                            <ExternalLink className="h-3 w-3 opacity-75" />
                          </a>
                        )}

                        {selectedPhoneDigits && (
                          <div className="inline-flex h-9.5 items-stretch overflow-hidden rounded-xl border border-zinc-300/25 bg-gradient-to-b from-zinc-200/[0.14] to-zinc-400/[0.06] shadow-[inset_0_1px_0_rgba(255,255,255,0.16)] transition-all duration-200 hover:border-zinc-200/40">
                            <a
                              href={`tel:+${selectedPhoneDigits}`}
                              onClick={(e) => {
                                if (!ensureContactUnlocked()) {
                                  e.preventDefault();
                                }
                              }}
                              className="inline-flex items-center gap-1.5 px-3 text-[13px] font-medium text-zinc-100 whitespace-nowrap transition-colors hover:bg-white/[0.1] hover:text-white"
                            >
                              <Phone className="h-3.5 w-3.5 shrink-0 text-zinc-200" />
                              <span>{isContactUnlocked ? copy.search.callBtn : copy.search.revealContactBtn}</span>
                            </a>
                            <button
                              type="button"
                              onClick={handleCopyPhone}
                              className="inline-flex items-center gap-1.5 border-l border-zinc-300/20 px-3 text-[12.5px] font-medium text-zinc-200 whitespace-nowrap transition-colors hover:bg-white/[0.1] hover:text-white"
                            >
                              {copiedPhone ? (
                                <>
                                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                                  <span className="text-emerald-300">{copy.search.copiedLabel}</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3.5 w-3.5 text-zinc-300" />
                                  <span>{copy.search.copyAllBtn}</span>
                                </>
                              )}
                            </button>
                          </div>
                        )}

                        {selectedMapLinks && (
                          <>
                            {selectedMapLinks.primarySource === 'map' && (
                              <a
                                href={selectedMapLinks.primaryUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex h-9.5 items-center justify-center gap-1.5 rounded-xl border border-white/[0.16] bg-white/[0.08] px-3.5 text-[13px] font-medium text-white whitespace-nowrap transition-all duration-200 hover:-translate-y-[1px] hover:border-white/30 hover:bg-white/[0.14]"
                              >
                                <MapPin className="h-3.5 w-3.5 shrink-0 text-neutral-200" />
                                <span>{copy.search.openOnMap}</span>
                                <ArrowUpRight className="h-3.5 w-3.5 text-neutral-400" />
                              </a>
                            )}

                            <a
                              href={selectedMapLinks.yandexUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={`inline-flex h-9.5 items-center justify-center gap-1.5 rounded-xl border px-3.5 text-[13px] font-medium whitespace-nowrap transition-all duration-200 hover:-translate-y-[1px] ${
                                selectedMapLinks.hasExplicitMapUrl &&
                                selectedMapLinks.primarySource === 'yandex'
                                  ? 'border-rose-400/30 bg-rose-500/10 text-rose-100 hover:border-rose-400/50 hover:bg-rose-500/20'
                                  : 'border-white/[0.12] bg-white/[0.05] text-neutral-100 hover:border-white/25 hover:bg-white/[0.11] hover:text-white'
                              }`}
                            >
                              <MapPin className="h-3.5 w-3.5 shrink-0 text-rose-400" />
                              <span>{copy.search.yandexMaps}</span>
                              <ArrowUpRight className="h-3.5 w-3.5 text-neutral-400" />
                            </a>

                            <a
                              href={selectedMapLinks.twoGisUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={`inline-flex h-9.5 items-center justify-center gap-1.5 rounded-xl border px-3.5 text-[13px] font-medium whitespace-nowrap transition-all duration-200 hover:-translate-y-[1px] ${
                                selectedMapLinks.hasExplicitMapUrl &&
                                selectedMapLinks.primarySource === '2gis'
                                  ? 'border-emerald-400/30 bg-emerald-500/10 text-emerald-100 hover:border-emerald-400/50 hover:bg-emerald-500/20'
                                  : 'border-white/[0.12] bg-white/[0.05] text-neutral-100 hover:border-white/25 hover:bg-white/[0.11] hover:text-white'
                              }`}
                            >
                              <MapPin className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                              <span>{copy.search.twoGis}</span>
                              <ArrowUpRight className="h-3.5 w-3.5 text-neutral-400" />
                            </a>
                          </>
                        )}
                      </div>

                      {/* Crowd-Verification Strip: Check in Yandex + Report found website (+3 openings) */}
                      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-white/[0.06] pt-3">
                        <a
                          href={`https://yandex.ru/search/?text=${encodeURIComponent(
                            `${selectedBusiness.name} ${selectedBusiness.city}`
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex h-8.5 items-center gap-1.5 rounded-xl border border-[#27272a] bg-[#09090b]/90 px-3 text-[12px] font-medium text-neutral-200 whitespace-nowrap transition-colors hover:border-white/25 hover:text-white"
                        >
                          <Search className="h-3.5 w-3.5 text-neutral-400" />
                          <span>{language === 'en' ? 'Check on Yandex' : 'Проверить в Яндексе'}</span>
                          <ArrowUpRight className="h-3.5 w-3.5 text-neutral-400" />
                        </a>

                        {onReportCompanyWebsite && (
                          <button
                            type="button"
                            onClick={() => {
                              setReportSiteError(null);
                              setReportSiteOpen((prev) => !prev);
                            }}
                            className={`inline-flex h-8.5 items-center gap-1.5 rounded-xl border px-3 text-[12px] font-medium whitespace-nowrap transition-colors ${
                              reportSiteOpen
                                ? 'border-white/30 bg-white/[0.1] text-white'
                                : 'border-[#27272a] bg-[#09090b]/90 text-neutral-300 hover:border-white/25 hover:text-white'
                            }`}
                          >
                            <Flag className="h-3.5 w-3.5 text-amber-300" />
                            <span>{copy.search.reportSiteBtn}</span>
                          </button>
                        )}
                      </div>

                      {reportSiteOpen && onReportCompanyWebsite && (
                        <form
                          onSubmit={(e) => void handleSubmitReportSite(e)}
                          className="mt-2.5 rounded-xl border border-[#27272a] bg-[#09090b] p-3"
                        >
                          <label className="text-[11.5px] text-neutral-400">
                            {language === 'en'
                              ? `Submit the business's own website (social networks and directories are skipped). You earn +${BONUS_REVEALS_SITE_REPORT} reveals upon confirmation.`
                              : `Укажите собственный сайт компании (VK, Telegram, 2ГИС и Авито не принимаются). После подтверждения вы получите +${BONUS_REVEALS_SITE_REPORT} открытий контактов.`}
                          </label>
                          <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                            <input
                              type="text"
                              value={reportSiteUrl}
                              onChange={(e) => setReportSiteUrl(e.target.value)}
                              placeholder={copy.search.reportSitePlaceholder}
                              disabled={reportSiteSubmitting}
                              className="h-9 flex-1 rounded-lg border border-[#27272a] bg-[#121212] px-3 font-mono text-[12.5px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                            />
                            <div className="flex items-center gap-1.5">
                              <button
                                type="submit"
                                disabled={reportSiteSubmitting}
                                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-white px-3.5 text-[12px] font-semibold text-black whitespace-nowrap transition-colors hover:bg-neutral-200 disabled:opacity-50"
                              >
                                {reportSiteSubmitting ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Check className="h-3.5 w-3.5" />
                                )}
                                <span>{copy.search.reportSiteSubmit}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setReportSiteOpen(false)}
                                className="inline-flex h-9 items-center rounded-lg border border-[#27272a] px-2.5 text-[12px] text-neutral-400 hover:text-white"
                              >
                                {copy.search.reportSiteCancel}
                              </button>
                            </div>
                          </div>
                          {reportSiteError && (
                            <p className="mt-1.5 text-[12px] text-rose-400">{reportSiteError}</p>
                          )}
                        </form>
                      )}
                    </div>
                  </div>

                  {/* BOTTOM CARD: Offer Agent fills remaining panel height cleanly (no black void) */}
                  <div className="flex flex-1 flex-col rounded-2xl border border-white/[0.08] bg-[#111113]/85 p-4 backdrop-blur-md shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06),0_18px_40px_rgba(0,0,0,0.42)] sm:p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[13.5px] font-semibold text-white">
                        {copy.search.offerGeneratorTitle}
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setShowAllSixOffers((v) => !v)}
                          className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[12px] font-medium whitespace-nowrap transition-colors ${
                            showAllSixOffers
                              ? 'border-white bg-white text-black'
                              : 'border-white/[0.08] bg-[#0b0b0d]/90 text-neutral-300 hover:border-white/20 hover:text-white'
                          }`}
                        >
                          <LayoutGrid className="h-3.5 w-3.5" />
                          <span>
                            {showAllSixOffers
                              ? copy.search.hideSixVariantsBtn
                              : copy.search.allSixVariantsBtn}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={handleRegenerateOffer}
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#0b0b0d]/90 px-2.5 text-[12px] font-medium text-neutral-300 whitespace-nowrap transition-all duration-200 hover:border-white/20 hover:text-white active:scale-[0.97]"
                        >
                          <RefreshCw
                            className={`h-3.5 w-3.5 transition-transform duration-300 ${
                              isSpinningRefresh ? 'rotate-180' : ''
                            }`}
                          />
                          <span>{copy.search.regenerateBtn}</span>
                        </button>
                      </div>
                    </div>

                    {showAllSixOffers ? (
                      <div className="mt-3 space-y-2.5">
                        {allSixOffers.map((variant, vIdx) => {
                          const isVarCopied = copiedStyleId === variant.id;
                          const styleCopy = getOfferStyleCopy(
                            variant.id,
                            variant.label,
                            variant.hint,
                            language
                          );
                          return (
                            <div
                              key={variant.id}
                              className="rounded-xl border border-white/[0.08] bg-[#0b0b0d]/90 p-3.5 transition-colors hover:border-white/[0.16]"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="min-w-0">
                                  <p className="text-[12.5px] font-semibold text-white">
                                    {vIdx + 1}. {styleCopy.label}
                                  </p>
                                  <p className="text-[11.5px] text-neutral-500">
                                    {styleCopy.hint}
                                  </p>
                                </div>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSelectedCustomScriptId(null);
                                      setOfferStyle(variant.id);
                                      setShowAllSixOffers(false);
                                    }}
                                    className="inline-flex h-7.5 items-center rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 text-[11.5px] font-medium text-neutral-300 whitespace-nowrap transition-colors hover:border-white/20 hover:text-white"
                                  >
                                    {language === 'en' ? 'Edit' : 'Редактировать'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleCopySingleVariant(variant.id, variant.text)
                                    }
                                    className="inline-flex h-7.5 items-center gap-1 rounded-lg bg-white px-2.5 text-[11.5px] font-semibold text-black whitespace-nowrap transition-colors hover:bg-neutral-200"
                                  >
                                    {isVarCopied ? (
                                      <>
                                        <Check className="h-3 w-3 text-emerald-600" />
                                        <span>{copy.search.copiedLabel}</span>
                                      </>
                                    ) : (
                                      <>
                                        <Copy className="h-3 w-3" />
                                        <span>{copy.search.copyAllBtn}</span>
                                      </>
                                    )}
                                  </button>
                                </div>
                              </div>
                              <p className="mt-2 whitespace-pre-line text-[12.5px] leading-[1.55] text-neutral-300">
                                {variant.text}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <>
                        {/* 6 Situation Tabs — crisp high-contrast white active tab */}
                        <div
                          role="tablist"
                          aria-label={copy.search.offerGeneratorTitle}
                          className="mt-3 grid grid-cols-2 gap-1 rounded-xl border border-white/[0.08] bg-[#0b0b0d]/90 p-1 sm:grid-cols-3"
                        >
                          {OFFER_AGENT_STYLES.map((styleOpt) => {
                            const isActive =
                              !selectedCustomScriptId && offerStyle === styleOpt.id;
                            const styleCopy = getOfferStyleCopy(
                              styleOpt.id,
                              styleOpt.label,
                              styleOpt.hint,
                              language
                            );
                            return (
                              <button
                                key={styleOpt.id}
                                type="button"
                                role="tab"
                                aria-selected={isActive}
                                title={styleCopy.hint}
                                onClick={() => {
                                  setSelectedCustomScriptId(null);
                                  setOfferStyle(styleOpt.id);
                                  setOfferVariant(0);
                                }}
                                className={`truncate rounded-lg px-2 py-1.5 text-[12px] whitespace-nowrap transition-all duration-200 ${
                                  isActive
                                    ? 'bg-white font-semibold text-black shadow-sm'
                                    : 'font-medium text-neutral-400 hover:bg-white/[0.04] hover:text-neutral-100'
                                }`}
                              >
                                {styleCopy.label}
                              </button>
                            );
                          })}
                        </div>

                        {!selectedCustomScriptId && (
                          <p className="mt-2 text-[11.5px] text-neutral-500">
                            {language === 'en' ? 'Angle:' : 'Ситуация:'}{' '}
                            <span className="text-neutral-300">
                              {getOfferStyleCopy(
                                activeOfferStyleMeta.id,
                                activeOfferStyleMeta.label,
                                activeOfferStyleMeta.hint,
                                language
                              ).hint}
                            </span>
                          </p>
                        )}

                        {/* Saved «Мои скрипты» quick switcher */}
                        {customScripts.length > 0 && (
                          <div className="no-scrollbar mt-2 flex items-center gap-1.5 overflow-x-auto pb-0.5">
                            <span className="shrink-0 text-[11.5px] text-neutral-500">
                              {copy.scripts.tabMine}:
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
                                      ? 'border-white bg-white text-black'
                                      : 'border-white/[0.08] bg-[#0b0b0d]/90 text-neutral-400 hover:border-white/20 hover:text-neutral-200'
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
                          aria-label={copy.search.offerGeneratorTitle}
                          className="mt-2.5 min-h-[145px] w-full flex-1 resize-none rounded-xl border border-white/[0.07] bg-[#0b0b0d]/85 p-3.5 text-[13.5px] leading-[1.6] text-neutral-100 transition-colors focus:border-white/25 focus:outline-none"
                        />

                        {/* Action buttons footer pinned cleanly to bottom */}
                        <div className="mt-auto flex flex-wrap items-center justify-between gap-2.5 pt-3.5">
                          <button
                            type="button"
                            onClick={handleCopyOffer}
                            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-white/[0.1] bg-zinc-800/60 px-4 text-[13px] font-medium text-neutral-100 whitespace-nowrap transition-all duration-200 hover:border-white/25 hover:bg-zinc-700/80 active:scale-[0.98]"
                          >
                            {copiedOffer ? (
                              <>
                                <Check className="h-4 w-4 text-emerald-400" />
                                <span>{copy.search.copiedLabel}</span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-4 w-4 text-neutral-300" />
                                <span>{copy.search.copyOfferBtn}</span>
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={handleAddToDealsClick}
                            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-white px-5 text-[13px] font-semibold text-black whitespace-nowrap shadow-[0_8px_28px_rgba(255,255,255,0.2)] transition-all duration-200 hover:-translate-y-[1px] hover:bg-neutral-100 hover:shadow-[0_10px_32px_rgba(255,255,255,0.28)] active:scale-[0.98]"
                          >
                            {activeDeal ? (
                              <>
                                <Briefcase className="h-4 w-4" />
                                <span>{copy.search.updateOfferInDealsBtn}</span>
                              </>
                            ) : (
                              <>
                                <Plus className="h-4 w-4" />
                                <span>{copy.search.addToDealsBtn}</span>
                              </>
                            )}
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </motion.div>
              </AnimatePresence>
            </aside>
          )}
        </div>
      ) : null}

      {/* 3. BEST WORKS SHOWCASE ON MAIN VESPERX SCREEN */}
      {cases.filter((c) => !c.isHidden).length > 0 && (
        <section
          aria-label="Лучшие работы сообщества VesperX"
          className="mt-6 rounded-2xl border border-[#27272a] bg-[#111113]/85 p-4 backdrop-blur-xl sm:p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-[#09090b] text-white">
                <Sparkles className="h-3.5 w-3.5" />
              </span>
              <div>
                <h2 className="font-display text-[15px] font-semibold text-white">
                  {profile.language === 'en' ? 'Best Community Works' : 'Лучшие работы сообщества'}
                </h2>
                <p className="text-[12px] text-neutral-400">
                  {profile.language === 'en'
                    ? 'Verified websites built by VesperX members'
                    : 'Сданные сайты участников со скриншотами, нишей и чеком'}
                </p>
              </div>
            </div>

            {onOpenCasesShowcase && (
              <button
                type="button"
                onClick={onOpenCasesShowcase}
                className="inline-flex h-8.5 items-center gap-1.5 rounded-xl border border-[#27272a] bg-[#09090b] px-3 text-[12px] font-medium text-neutral-200 transition-colors hover:border-white/25 hover:text-white"
              >
                <span>{profile.language === 'en' ? 'All works' : 'Вся витрина'}</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[...cases]
              .filter((c) => !c.isHidden)
              .sort((a, b) => {
                const aImg = a.previewImage ? 1 : 0;
                const bImg = b.previewImage ? 1 : 0;
                if (bImg !== aImg) return bImg - aImg;
                return (b.checkAmount || 0) - (a.checkAmount || 0);
              })
              .slice(0, 4)
              .map((item) => {
                const href = safeHref(item.liveUrl);
                return (
                  <article
                    key={item.id}
                    className="group flex flex-col overflow-hidden rounded-xl border border-[#27272a] bg-[#09090b]/90 transition-colors hover:border-white/20"
                  >
                    <div className="relative aspect-[16/9] w-full overflow-hidden border-b border-white/[0.07] bg-[#121212]">
                      {item.previewImage ? (
                        <img
                          src={item.previewImage}
                          alt={item.clientName}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-neutral-600">
                          <ImageIcon className="h-5 w-5" />
                        </div>
                      )}
                      {item.checkAmount > 0 && (
                        <span className="absolute right-2 top-2 rounded-md border border-white/15 bg-black/75 px-2 py-0.5 font-mono text-[11px] font-semibold text-white backdrop-blur-md">
                          {formatRub(item.checkAmount)}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-1 flex-col justify-between p-3">
                      <div>
                        <p className="truncate text-[11px] text-neutral-500">
                          {item.nicheLabel} · {item.city}
                        </p>
                        <h3 className="mt-0.5 truncate font-display text-[13.5px] font-semibold text-white">
                          {item.clientName}
                        </h3>
                      </div>

                      <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-white/[0.06] pt-2 text-[11.5px]">
                        <button
                          type="button"
                          onClick={() => onOpenUserProfile(item.authorUsername)}
                          className="truncate font-mono text-neutral-400 hover:text-white"
                        >
                          @{item.authorUsername}
                        </button>
                        {href && (
                          <a
                            href={href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex shrink-0 items-center gap-1 font-medium text-neutral-200 hover:text-white"
                          >
                            <span>{language === 'en' ? 'Website' : 'Сайт'}</span>
                            <ArrowUpRight className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
          </div>
        </section>
      )}
      </div>

      {/* Modal: Crowd-Radar Add Lead (+50 XP) */}
      <AnimatePresence>
        {addLeadOpen && onSubmitCrowdLead && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={copy.search.addLeadModalTitle}
            onClick={() => !leadSubmitting && setAddLeadOpen(false)}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.97, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 6 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg rounded-2xl border border-[#27272a] bg-[#121212] p-5 shadow-[0_24px_70px_rgba(0,0,0,0.85)]"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-display text-[17px] font-bold text-white">
                      {copy.search.addLeadModalTitle}
                    </h3>
                    <span className="rounded-md border border-emerald-500/30 bg-emerald-500/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-300">
                      +{BONUS_REVEALS_LEAD}
                    </span>
                  </div>
                  <p className="mt-1 text-[12.5px] text-neutral-400">
                    {copy.search.addLeadModalDesc}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={leadSubmitting}
                  onClick={() => setAddLeadOpen(false)}
                  aria-label={copy.search.addLeadCancel}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#27272a] bg-[#09090b] text-neutral-400 hover:border-white/25 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={(e) => void handleSubmitAddLead(e)} className="mt-4 space-y-3">
                <div>
                  <label className="text-[11.5px] text-neutral-400">
                    {copy.search.addLeadName}
                  </label>
                  <input
                    type="text"
                    required
                    value={leadName}
                    onChange={(e) => setLeadName(e.target.value)}
                    placeholder={
                      language === 'en'
                        ? 'e.g. Granit Detailing Studio'
                        : 'Например: Детейлинг-студия Гранит'
                    }
                    className="mt-1 h-10 w-full rounded-xl border border-[#27272a] bg-[#09090b] px-3 text-[13px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="text-[11.5px] text-neutral-400">{copy.search.addLeadCity}</label>
                    <select
                      value={leadCity}
                      onChange={(e) => setLeadCity(e.target.value)}
                      className="mt-1 h-10 w-full rounded-xl border border-[#27272a] bg-[#09090b] px-3 text-[13px] text-white focus:border-white/30 focus:outline-none"
                    >
                      {CATALOG_CITIES.filter((c) => c !== 'Все города').map((city) => (
                        <option key={city} value={city} className="bg-[#09090b]">
                          {getCityLabel(city, language)}
                        </option>
                      ))}
                      <option value="__custom__" className="bg-[#09090b]">
                        {language === 'en' ? 'Other city...' : 'Другой город...'}
                      </option>
                    </select>
                  </div>

                  <div>
                    <label className="text-[11.5px] text-neutral-400">{copy.search.addLeadNiche}</label>
                    <select
                      value={leadNiche}
                      onChange={(e) =>
                        setLeadNiche(e.target.value as Exclude<NicheFilterId, 'all'>)
                      }
                      className="mt-1 h-10 w-full rounded-xl border border-[#27272a] bg-[#09090b] px-3 text-[13px] text-white focus:border-white/30 focus:outline-none"
                    >
                      {CATALOG_NICHES.filter((n) => n.id !== 'all').map((niche) => (
                        <option key={niche.id} value={niche.id} className="bg-[#09090b]">
                          {getNicheLabel(niche.id, language)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {leadCity === '__custom__' && (
                  <div>
                    <label className="text-[11.5px] text-neutral-400">
                      {copy.search.addLeadCity}
                    </label>
                    <input
                      type="text"
                      value={leadCustomCity}
                      onChange={(e) => setLeadCustomCity(e.target.value)}
                      placeholder={language === 'en' ? 'e.g. Sochi' : 'Например: Сочи'}
                      className="mt-1 h-10 w-full rounded-xl border border-[#27272a] bg-[#09090b] px-3 text-[13px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                    />
                  </div>
                )}

                <div>
                  <label className="text-[11.5px] text-neutral-400">
                    {copy.search.addLeadSphere}
                  </label>
                  <input
                    type="text"
                    value={leadSphere}
                    onChange={(e) => setLeadSphere(e.target.value)}
                    placeholder={
                      language === 'en'
                        ? 'e.g. Polishing, detailing, ceramic coating'
                        : 'Например: Полировка, химчистка и керамика'
                    }
                    className="mt-1 h-10 w-full rounded-xl border border-[#27272a] bg-[#09090b] px-3 text-[13px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="text-[11.5px] text-neutral-400">{copy.search.addLeadPhone}</label>
                    <input
                      type="text"
                      value={leadPhone}
                      onChange={(e) => setLeadPhone(e.target.value)}
                      placeholder="+7 (999) 123-45-67"
                      className="mt-1 h-10 w-full rounded-xl border border-[#27272a] bg-[#09090b] px-3 font-mono text-[12.5px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="text-[11.5px] text-neutral-400">{copy.search.addLeadTelegram}</label>
                    <input
                      type="text"
                      value={leadTelegram}
                      onChange={(e) => setLeadTelegram(e.target.value)}
                      placeholder="@company_tg"
                      className="mt-1 h-10 w-full rounded-xl border border-[#27272a] bg-[#09090b] px-3 font-mono text-[12.5px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="text-[11.5px] text-neutral-400">{copy.search.addLeadWhatsapp}</label>
                    <input
                      type="text"
                      value={leadWhatsapp}
                      onChange={(e) => setLeadWhatsapp(e.target.value)}
                      placeholder="+7 (999) 123-45-67"
                      className="mt-1 h-10 w-full rounded-xl border border-[#27272a] bg-[#09090b] px-3 font-mono text-[12.5px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[11.5px] text-neutral-400">
                    {copy.search.addLeadMapUrl}
                  </label>
                  <input
                    type="text"
                    value={leadMapUrl}
                    onChange={(e) => setLeadMapUrl(e.target.value)}
                    placeholder="https://yandex.ru/maps/org/..."
                    className="mt-1 h-10 w-full rounded-xl border border-[#27272a] bg-[#09090b] px-3 font-mono text-[12.5px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                  />
                </div>

                {leadFormError && (
                  <p className="text-[12.5px] text-rose-400">{leadFormError}</p>
                )}

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    disabled={leadSubmitting}
                    onClick={() => setAddLeadOpen(false)}
                    className="h-10 rounded-xl border border-[#27272a] bg-[#09090b] px-4 text-[13px] font-medium text-neutral-300 hover:border-white/25 hover:text-white"
                  >
                    {copy.search.addLeadCancel}
                  </button>
                  <button
                    type="submit"
                    disabled={leadSubmitting}
                    className="inline-flex h-10 items-center gap-2 rounded-xl bg-white px-4 text-[13px] font-semibold text-black transition-colors hover:bg-neutral-200 active:scale-[0.98] disabled:opacity-50"
                  >
                    {leadSubmitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>{language === 'en' ? 'Saving...' : 'Сохраняем...'}</span>
                      </>
                    ) : (
                      <>
                        <Plus className="h-4 w-4" />
                        <span>{copy.search.addLeadSubmit} (+{BONUS_REVEALS_LEAD})</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
