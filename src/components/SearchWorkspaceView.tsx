import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Briefcase,
  Check,
  Copy,
  FileText,
  Globe,
  Heart,
  MapPin,
  MessageSquare,
  Phone,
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
import { searchAndRankBusinesses, STATUS_META } from '../data/businesses';
import { searchPlatformUsers } from '../data/community';
import { fillScriptTemplate, LIBRARY_SCRIPTS } from '../data/offers';
import {
  CompanyLogo,
  CompanyPhotoCover,
  MaxLogo,
  SourceBadges,
  TelegramLogo,
  WhatsAppLogo,
} from './BrandIcons';
import { VesperProBadge } from './VesperProBadge';
import { CatalogPagination } from './CatalogPagination';
import {
  formatPhoneDigitsForLink,
  resolveCompanyTelegramTarget,
} from '../lib/supabase';

const PAGE_SIZE = 20;

interface SearchWorkspaceViewProps {
  businesses: Business[];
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

interface QuickScriptOption {
  id: string;
  label: string;
  group: 'VesperX' | 'Мои' | 'Участники';
  body: string;
}

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
}

function defaultScriptIdForBusiness(business: Business): string {
  if (business.status === 'no_site') return 'outreach-no-site';
  if (business.status === 'running_ads') return 'outreach-ads';
  if (business.status === 'broken_site') return 'outreach-broken';
  return 'outreach-no-site';
}

function SignalBadgesRow({ biz, compact = false }: { biz: Business; compact?: boolean }) {
  const sizeCls = compact
    ? 'px-2 py-0.5 text-[11px]'
    : 'px-2.5 py-1 text-[11.5px]';

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {biz.status === 'no_site' && (
        <span
          className={`inline-flex items-center gap-1 rounded-lg border border-emerald-400/35 bg-emerald-500/15 font-medium text-emerald-300 ${sizeCls}`}
        >
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
          Без сайта
        </span>
      )}
      {biz.rating >= 4.8 && (
        <span
          className={`inline-flex items-center gap-1 rounded-lg border border-amber-400/30 bg-amber-500/12 font-medium text-amber-200 ${sizeCls}`}
        >
          <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
          Рейтинг {biz.rating.toFixed(1)}
        </span>
      )}
      {biz.telegramHandle && (
        <span
          className={`inline-flex items-center gap-1 rounded-lg border border-sky-400/30 bg-sky-500/12 font-medium text-sky-300 ${sizeCls}`}
        >
          <TelegramLogo className="h-3 w-3 text-[#29A9EB]" />
          Есть Telegram
        </span>
      )}
      {biz.whatsappPhone && (
        <span
          className={`inline-flex items-center gap-1 rounded-lg border border-emerald-400/25 bg-emerald-500/10 font-medium text-emerald-300 ${sizeCls}`}
        >
          <WhatsAppLogo className="h-3 w-3 text-[#25D366]" />
          Есть WhatsApp
        </span>
      )}
      {biz.hasMax && (
        <span
          className={`inline-flex items-center gap-1 rounded-lg border border-white/[0.14] bg-white/[0.06] font-medium text-neutral-100 ${sizeCls}`}
        >
          <MaxLogo className="h-3 w-3" />
          Есть MAX
        </span>
      )}
      {biz.phone && !compact && (
        <span
          className={`inline-flex items-center gap-1 rounded-lg border border-white/[0.1] bg-white/[0.04] font-medium text-neutral-300 ${sizeCls}`}
        >
          <Phone className="h-3 w-3 text-neutral-400" />
          Телефон
        </span>
      )}
    </div>
  );
}

export const SearchWorkspaceView: React.FC<SearchWorkspaceViewProps> = ({
  businesses,
  isLoading = false,
  companiesError = null,
  isRefreshing = false,
  onRefreshCompanies,
  platformUsers,
  favorites,
  friendUsernames,
  deals,
  customScripts,
  communityScripts,
  profile,
  onToggleFavorite,
  onToggleFriend,
  onOpenUserProfile,
  onMessageUser,
  onAddToDeals,
  onNotify,
}) => {
  const [query, setQuery] = useState('');
  const [onlyNoSite, setOnlyNoSite] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string>('');
  const [selectedScriptId, setSelectedScriptId] = useState<string>('outreach-no-site');
  const [messageDraft, setMessageDraft] = useState('');
  const [copiedOffer, setCopiedOffer] = useState(false);
  const [copiedPhone, setCopiedPhone] = useState(false);
  const [copiedTgPhone, setCopiedTgPhone] = useState(false);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const catalogTopRef = useRef<HTMLDivElement | null>(null);
  const detailPanelRef = useRef<HTMLElement | null>(null);

  const scriptOptions = useMemo<QuickScriptOption[]>(() => {
    const team = LIBRARY_SCRIPTS.filter((s) => s.category === 'outreach').map((s) => ({
      id: s.id,
      label: s.title,
      group: 'VesperX' as const,
      body: s.body,
    }));
    const mine = customScripts.map((s) => ({
      id: s.id,
      label: s.title,
      group: 'Мои' as const,
      body: s.body,
    }));
    const comm = communityScripts.map((s) => ({
      id: s.id,
      label: `${s.title} (@${s.authorUsername})`,
      group: 'Участники' as const,
      body: s.body,
    }));
    return [...team, ...mine, ...comm];
  }, [customScripts, communityScripts]);

  const trimmedQuery = query.trim();
  const isAtMentionQuery = trimmedQuery.startsWith('@');

  const matchedUsers = useMemo(
    () => searchPlatformUsers(platformUsers, trimmedQuery),
    [platformUsers, trimmedQuery]
  );

  const results = useMemo(() => {
    if (isAtMentionQuery) return [];
    const ranked = searchAndRankBusinesses(businesses, trimmedQuery);
    return onlyNoSite ? ranked.filter((b) => b.status === 'no_site') : ranked;
  }, [businesses, trimmedQuery, isAtMentionQuery, onlyNoSite]);

  const noSiteTotal = useMemo(
    () => businesses.filter((b) => b.status === 'no_site').length,
    [businesses]
  );

  const totalPages = Math.max(1, Math.ceil(results.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);

  useEffect(() => {
    setCurrentPage(1);
  }, [trimmedQuery, onlyNoSite]);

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
      setSelectedScriptId(defaultScriptIdForBusiness(selectedBusiness));
    }
  }, [selectedBusiness, selectedId]);

  useEffect(() => {
    if (!selectedBusiness) return;
    const chosen =
      scriptOptions.find((s) => s.id === selectedScriptId) ?? scriptOptions[0];
    if (chosen) {
      setMessageDraft(fillScriptTemplate(chosen.body, selectedBusiness, profile));
    }
    setCopiedPhone(false);
    setCopiedTgPhone(false);
  }, [selectedBusiness, selectedScriptId, scriptOptions, profile]);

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

  const handleCopyOffer = async () => {
    try {
      await navigator.clipboard.writeText(messageDraft);
      setCopiedOffer(true);
      onNotify('Текст скрипта скопирован в буфер обмена');
      window.setTimeout(() => setCopiedOffer(false), 1800);
    } catch {
      onNotify('Не удалось скопировать текст');
    }
  };

  const handleCopyPhone = async () => {
    if (!selectedBusiness) return;
    try {
      await navigator.clipboard.writeText(selectedBusiness.phone);
      setCopiedPhone(true);
      onNotify(`Номер ${selectedBusiness.phone} скопирован`);
      window.setTimeout(() => setCopiedPhone(false), 1800);
    } catch {
      onNotify('Не удалось скопировать номер');
    }
  };

  const handleOpenMessenger = async (channel: 'whatsapp' | 'telegram' | 'max') => {
    if (!selectedBusiness) return;

    if (channel === 'max') {
      try {
        await navigator.clipboard.writeText(selectedBusiness.phone);
      } catch {
        // Ignore clipboard denial
      }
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

    const telegramTarget = resolveCompanyTelegramTarget(selectedBusiness);
    const waDigits =
      selectedBusiness.whatsappPhone || selectedBusiness.phone.replace(/\D/g, '');
    if (channel === 'whatsapp' && !waDigits) {
      onNotify('У компании не указан номер для WhatsApp');
      return;
    }
    if (channel === 'telegram' && telegramTarget.kind === 'none') {
      onNotify('У компании не указан Telegram или номер телефона');
      return;
    }

    try {
      await navigator.clipboard.writeText(messageDraft);
    } catch {
      // Ignore clipboard denial
    }

    const url =
      channel === 'whatsapp'
        ? `https://wa.me/${waDigits}?text=${encodeURIComponent(messageDraft)}`
        : telegramTarget.url!;

    const a = document.createElement('a');
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);

    if (channel === 'whatsapp') {
      onNotify(`Открыт WhatsApp для «${selectedBusiness.name}»`);
    } else if (telegramTarget.kind === 'username') {
      onNotify(`Скрипт скопирован и открыт Telegram @${telegramTarget.username}`);
    } else {
      onNotify(`Скрипт скопирован и открыт Telegram (${telegramTarget.formattedPhone})`);
    }
  };

  const handleCopyTelegramPhone = async (formattedPhone: string) => {
    try {
      await navigator.clipboard.writeText(formattedPhone);
      setCopiedTgPhone(true);
      onNotify(`Номер ${formattedPhone} скопирован для поиска в Telegram`);
      window.setTimeout(() => setCopiedTgPhone(false), 1800);
    } catch {
      onNotify('Не удалось скопировать номер');
    }
  };

  const handleAddToDealsClick = () => {
    if (!selectedBusiness) return;
    const chosen = scriptOptions.find((s) => s.id === selectedScriptId);
    onAddToDeals(
      selectedBusiness,
      chosen ? `Скрипт: ${chosen.label}` : selectedBusiness.recommendedFormat
    );
    onNotify(`«${selectedBusiness.name}» добавлена в сделки`);
  };

  const handleSelectCompany = (bizId: string) => {
    setSelectedId(bizId);
    if (typeof window === 'undefined') return;
    if (window.innerWidth < 1024) {
      window.requestAnimationFrame(() => {
        detailPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    } else {
      detailPanelRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handlePageChange = (nextPage: number) => {
    setCurrentPage(nextPage);
    setSelectedId('');
    if (typeof window !== 'undefined') {
      if (catalogTopRef.current) {
        catalogTopRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      detailPanelRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const activeDeal = selectedBusiness ? deals[selectedBusiness.id] : undefined;
  const selectedTelegramTarget = selectedBusiness
    ? resolveCompanyTelegramTarget(selectedBusiness)
    : { kind: 'none' as const };
  const selectedTelegramCopyPhone = useMemo(() => {
    if (!selectedBusiness) return '';
    if (selectedTelegramTarget.formattedPhone) return selectedTelegramTarget.formattedPhone;
    const digits =
      formatPhoneDigitsForLink(selectedBusiness.phone) ||
      formatPhoneDigitsForLink(selectedBusiness.whatsappPhone);
    return digits ? `+${digits}` : '';
  }, [selectedBusiness, selectedTelegramTarget.formattedPhone]);
  const totalMatches = results.length + matchedUsers.length;

  return (
    <div className="mx-auto max-w-[1360px] px-4 pb-24 pt-6 sm:px-6 md:pb-16 lg:px-8">
      {/* Global Spotlight Search + «Без сайта» Quick Filter Toggle */}
      <section aria-label="Глобальный поиск" className="mx-auto max-w-[860px]">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-neutral-500" />
            <input
              ref={searchInputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Поиск компаний по городу и нише или участников по @username..."
              className="h-13.5 w-full rounded-2xl border border-white/[0.08] bg-white/[0.035] pl-12 pr-20 text-[14.5px] text-white placeholder:text-neutral-500 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.08)] backdrop-blur-2xl transition-all focus:border-white/[0.22] focus:bg-white/[0.055] focus:outline-none"
            />

            <div className="absolute right-3 top-1/2 flex -translate-y-1/2 items-center gap-1.5">
              {query ? (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Очистить поиск"
                  className="flex h-7 w-7 items-center justify-center rounded-lg text-neutral-400 transition-colors hover:bg-white/[0.08] hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : (
                <kbd className="hidden sm:inline-flex h-6 items-center rounded-md border border-white/[0.08] bg-white/[0.04] px-1.5 font-mono text-[11px] text-neutral-400">
                  ⌘K
                </kbd>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setOnlyNoSite((v) => !v)}
            className={`inline-flex h-13.5 shrink-0 items-center justify-center gap-2 rounded-2xl border px-4 text-[13px] font-semibold transition-all active:scale-[0.98] whitespace-nowrap ${
              onlyNoSite
                ? 'border-emerald-400/50 bg-emerald-500/18 text-emerald-200 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.16)]'
                : 'border-white/[0.09] bg-white/[0.035] text-neutral-300 hover:border-white/[0.2] hover:bg-white/[0.07] hover:text-white'
            }`}
          >
            <Globe className={`h-4 w-4 ${onlyNoSite ? 'text-emerald-300' : 'text-neutral-400'}`} />
            <span>Без сайта</span>
            {noSiteTotal > 0 && (
              <span
                className={`rounded-md px-1.5 py-0.5 font-mono text-[11px] tabular-nums ${
                  onlyNoSite ? 'bg-emerald-400/20 text-emerald-200' : 'bg-white/[0.07] text-neutral-400'
                }`}
              >
                {noSiteTotal}
              </span>
            )}
          </button>
        </div>
      </section>

      {/* Matched Platform Users Section (when searching @username or member name) */}
      {matchedUsers.length > 0 && (
        <section aria-label="Участники VesperX" className="mt-7">
          <div className="mb-3 flex items-center justify-between text-[12.5px] text-neutral-400">
            <span>Участники VesperX · {matchedUsers.length}</span>
            <span className="font-mono text-[11.5px] text-neutral-500">@username</span>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {matchedUsers.map((user) => {
              const isSelf = user.id === profile.id;
              const isFriend = friendUsernames.includes(user.username);
              return (
                <article
                  key={user.id}
                  onClick={() => onOpenUserProfile(user.username)}
                  className="vesper-glass vesper-glass-hover flex cursor-pointer flex-col justify-between rounded-2xl p-4"
                >
                  <div className="flex items-start gap-3">
                    <div className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/[0.1] bg-white/[0.05] font-display text-[13px] font-semibold text-white">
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

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="truncate font-display text-[15px] font-semibold text-white">
                          {user.name}
                        </h3>
                        <span className="shrink-0 font-mono text-[11px] text-neutral-400">
                          Ур. {user.level}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="font-mono text-[12px] text-neutral-400">@{user.username}</p>
                        {user.isPro && <VesperProBadge size="xs" />}
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-neutral-500">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3 w-3" />
                          {user.city}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{user.role}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums text-neutral-400">
                          {user.casesCount} кейсов
                        </span>
                      </div>
                    </div>
                  </div>

                  {!isSelf ? (
                    <div
                      className="mt-4 flex items-center gap-2 border-t border-white/[0.06] pt-3"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => onToggleFriend(user.username)}
                        className={`inline-flex h-8.5 flex-1 items-center justify-center gap-1.5 rounded-xl border px-2.5 text-[12px] font-medium transition-colors active:scale-[0.98] ${
                          isFriend
                            ? 'border-white/[0.14] bg-white/[0.08] text-white hover:bg-white/[0.12]'
                            : 'border-white/[0.08] bg-white/[0.04] text-neutral-200 hover:border-white/[0.18] hover:bg-white/[0.09] hover:text-white'
                        }`}
                      >
                        {isFriend ? (
                          <>
                            <UserCheck className="h-3.5 w-3.5" />
                            В друзьях
                          </>
                        ) : (
                          <>
                            <UserPlus className="h-3.5 w-3.5" />
                            В друзья
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => onMessageUser(user.username)}
                        className="inline-flex h-8.5 flex-1 items-center justify-center gap-1.5 rounded-xl bg-white px-2.5 text-[12px] font-semibold text-black transition-colors hover:bg-neutral-200 active:scale-[0.98]"
                      >
                        <MessageSquare className="h-3.5 w-3.5" />
                        Написать
                      </button>
                    </div>
                  ) : (
                    <div className="mt-4 flex items-center justify-between border-t border-white/[0.06] pt-3 text-[12px] text-neutral-500">
                      <span>Ваш профиль</span>
                      <span className="text-neutral-300">Открыть →</span>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Results Meta Line */}
      <div ref={catalogTopRef} className="scroll-mt-18" />
      {!isLoading && (!isAtMentionQuery || results.length > 0) && businesses.length > 0 && (
        <div className="mt-7 flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] pb-3 text-[12.5px] text-neutral-400">
          <span>
            {trimmedQuery
              ? `Компании по запросу «${trimmedQuery}» · ${results.length}`
              : onlyNoSite
                ? `Компании без сайта · ${results.length}`
                : `Компании из базы Supabase · ${results.length}`}
          </span>
          <span className="hidden sm:inline text-neutral-500">
            Сортировка: Нет сайта (TG/WA → остальные) · Слабый сайт · Есть сайт
          </span>
        </div>
      )}

      {/* Main 55% / 45% Split Workspace, Smooth Loading Skeleton, or Clean Empty States */}
      {isLoading && businesses.length === 0 ? (
        <div aria-busy="true" aria-label="Загрузка базы компаний" className="mt-7">
          <div className="flex items-center justify-between border-b border-white/[0.06] pb-3">
            <div className="h-3.5 w-52 animate-pulse rounded-md bg-white/[0.07]" />
            <div className="hidden h-3.5 w-44 animate-pulse rounded-md bg-white/[0.05] sm:block" />
          </div>

          <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,55%)_minmax(0,45%)] lg:items-start">
            {/* Left Skeleton Cards */}
            <div className="space-y-2.5">
              {[0, 1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="vesper-glass rounded-2xl px-4.5 py-4"
                >
                  <div className="flex items-start gap-3.5 animate-pulse">
                    <div className="h-10 w-10 shrink-0 rounded-xl bg-white/[0.07]" />
                    <div className="min-w-0 flex-1 space-y-2.5">
                      <div className="flex items-center justify-between gap-3">
                        <div className="h-4 w-48 rounded-md bg-white/[0.09]" />
                        <div className="h-5 w-16 rounded-md bg-white/[0.05]" />
                      </div>
                      <div className="h-3 w-64 max-w-full rounded-md bg-white/[0.05]" />
                      <div className="h-3.5 w-full rounded-md bg-white/[0.06]" />
                      <div className="flex gap-1.5 pt-0.5">
                        <div className="h-5 w-18 rounded-lg bg-white/[0.06]" />
                        <div className="h-5 w-24 rounded-lg bg-white/[0.05]" />
                        <div className="h-5 w-20 rounded-lg bg-white/[0.04]" />
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Right Sticky Quick Actions Skeleton */}
            <aside className="vesper-glass hidden rounded-3xl p-6 lg:block">
              <div className="animate-pulse space-y-5">
                <div className="flex items-start gap-3.5 border-b border-white/[0.06] pb-4">
                  <div className="h-11 w-11 shrink-0 rounded-xl bg-white/[0.08]" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3 w-32 rounded bg-white/[0.05]" />
                    <div className="h-5 w-52 rounded-md bg-white/[0.09]" />
                    <div className="h-3 w-40 rounded bg-white/[0.05]" />
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="h-3 w-28 rounded bg-white/[0.06]" />
                  <div className="h-3.5 w-full rounded bg-white/[0.05]" />
                  <div className="h-3.5 w-5/6 rounded bg-white/[0.05]" />
                </div>
                <div className="space-y-2.5 border-t border-white/[0.06] pt-4">
                  <div className="h-10 w-full rounded-xl bg-white/[0.06]" />
                  <div className="h-28 w-full rounded-2xl bg-white/[0.04]" />
                </div>
                <div className="grid grid-cols-3 gap-2 pt-1">
                  <div className="h-11 rounded-xl bg-white/[0.06]" />
                  <div className="h-11 rounded-xl bg-white/[0.06]" />
                  <div className="h-11 rounded-xl bg-white/[0.06]" />
                </div>
              </div>
            </aside>
          </div>
        </div>
      ) : !isAtMentionQuery && businesses.length === 0 ? (
        <div className="vesper-glass mt-10 flex flex-col items-center justify-center rounded-3xl px-6 py-16 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/[0.08] bg-white/[0.04] text-neutral-300">
            <Briefcase className="h-5 w-5" />
          </div>
          <p className="mt-4 font-display text-[17.5px] font-semibold text-white">
            {companiesError
              ? 'Не удалось загрузить базу компаний из Supabase'
              : 'В таблице companies пока нет доступных записей'}
          </p>
          <p className="mt-1.5 max-w-md text-[13.5px] leading-relaxed text-neutral-400">
            {companiesError
              ? `Ответ Supabase: ${companiesError}. Проверьте политику чтения (RLS SELECT) для таблицы companies и попробуйте обновить.`
              : 'Запрос к таблице companies вернул пустой список. Проверьте права доступа (RLS) в Supabase или добавьте первую компанию через Админ-панель.'}
          </p>
          {onRefreshCompanies && (
            <button
              type="button"
              disabled={isRefreshing}
              onClick={() => void onRefreshCompanies()}
              className="mt-5 inline-flex h-10 items-center gap-2 rounded-xl bg-white px-4.5 text-[13px] font-semibold text-black transition-colors hover:bg-neutral-200 active:scale-[0.98] disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>{isRefreshing ? 'Обновляем...' : 'Обновить базу'}</span>
            </button>
          )}
        </div>
      ) : totalMatches === 0 ? (
        <div className="vesper-glass mt-10 flex flex-col items-center justify-center rounded-3xl px-6 py-16 text-center">
          <p className="font-display text-[17px] font-semibold text-white">
            По заданным условиям ничего не найдено
          </p>
          <p className="mt-1.5 max-w-md text-[13.5px] text-neutral-400">
            Измените запрос, отключите фильтр «Без сайта» или найдите участника платформы по @username.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setOnlyNoSite(false);
              setCurrentPage(1);
              setSelectedId('');
            }}
            className="mt-5 rounded-xl bg-white px-4 py-2 text-[13px] font-semibold text-black transition-colors hover:bg-neutral-200 active:scale-[0.98]"
          >
            Сбросить фильтры
          </button>
        </div>
      ) : results.length > 0 ? (
        <>
        <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,55%)_minmax(0,45%)] lg:items-start">
          {/* LEFT COLUMN (55%): Priority Business Cards */}
          <div className="space-y-2.5">
            {paginatedResults.map((biz) => {
              const isSelected = selectedBusiness?.id === biz.id;
              const isFav = favorites.includes(biz.id);
              const statusInfo = STATUS_META[biz.status];
              const deal = deals[biz.id];

              return (
                <article
                  key={biz.id}
                  onClick={() => handleSelectCompany(biz.id)}
                  className={`group vesper-glass vesper-glass-hover cursor-pointer rounded-2xl px-4.5 py-4 active:scale-[0.99] ${
                    isSelected
                      ? '!border-white/[0.22] !bg-white/[0.06] !shadow-[inset_0_1px_0_0_rgba(255,255,255,0.16),0_22px_50px_-24px_rgba(0,0,0,0.92)]'
                      : ''
                  }`}
                >
                  <div className="flex items-start gap-3.5">
                    <CompanyPhotoCover
                      photoUrl={biz.photoUrl}
                      photos={biz.photos}
                      name={biz.name}
                      niche={biz.niche}
                      nicheLabel={biz.nicheLabel}
                      sources={biz.sources}
                      variant="thumbnail"
                      className="h-[74px] w-[88px] sm:h-[82px] sm:w-[112px]"
                    />

                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                            <h2 className="truncate font-display text-[15.5px] font-semibold tracking-[-0.01em] text-white">
                              {biz.name}
                            </h2>
                            <SourceBadges sources={biz.sources} compact />
                          </div>

                          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px]">
                            <span className="text-neutral-400">
                              {biz.city}
                              {biz.district ? `, ${biz.district}` : ''}
                            </span>
                            <span aria-hidden="true" className="text-neutral-700">
                              ·
                            </span>
                            <span className="inline-flex items-center gap-1 font-mono font-medium tabular-nums text-neutral-100">
                              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                              {biz.rating.toFixed(1)}
                            </span>
                            <span className="font-mono tabular-nums text-neutral-500">
                              ({biz.reviewCount})
                            </span>
                            <span aria-hidden="true" className="text-neutral-700">
                              ·
                            </span>
                            <span
                              className={`inline-flex items-center gap-1.5 font-medium ${statusInfo.textClass}`}
                            >
                              <span
                                className="h-1.5 w-1.5 rounded-full"
                                style={{ backgroundColor: statusInfo.dotColor }}
                              />
                              {statusInfo.label}
                            </span>
                            {deal && (
                              <>
                                <span aria-hidden="true" className="text-neutral-700">
                                  ·
                                </span>
                                <span className="text-white">В сделках</span>
                              </>
                            )}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleFavorite(biz.id);
                          }}
                          aria-label={isFav ? 'Убрать из избранного' : 'В избранное'}
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors ${
                            isFav
                              ? 'text-rose-400 hover:bg-white/[0.06]'
                              : 'text-neutral-600 hover:bg-white/[0.06] hover:text-neutral-200'
                          }`}
                        >
                          <Heart className={`h-4 w-4 ${isFav ? 'fill-rose-400' : ''}`} />
                        </button>
                      </div>

                      <p className="mt-2 truncate text-[13.5px] text-neutral-300">
                        {biz.taskSummary}
                      </p>

                      <div className="mt-2.5">
                        <SignalBadgesRow biz={biz} compact />
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* RIGHT COLUMN (45%, Sticky): Clean Quick Actions Panel (Zero AI Clutter) */}
          {selectedBusiness && (
            <aside
              ref={detailPanelRef}
              className="vesper-glass scroll-mt-18 rounded-3xl p-5 sm:p-6 lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto"
            >
              {/* Company Photo Cover (Yandex Maps / 2GIS or stylish VesperX fallback) */}
              <CompanyPhotoCover
                photoUrl={selectedBusiness.photoUrl}
                photos={selectedBusiness.photos}
                name={selectedBusiness.name}
                niche={selectedBusiness.niche}
                nicheLabel={selectedBusiness.nicheLabel}
                sources={selectedBusiness.sources}
                variant="banner"
                className="mb-4 h-[156px] w-full"
              />

              {/* Header */}
              <div className="border-b border-white/[0.06] pb-4">
                <div className="flex min-w-0 items-start gap-3.5">
                  <CompanyLogo
                    logoUrl={selectedBusiness.logoUrl}
                    websiteUrl={selectedBusiness.currentUrl}
                    niche={selectedBusiness.niche}
                    nicheLabel={selectedBusiness.nicheLabel}
                    monogram={selectedBusiness.monogram}
                    name={selectedBusiness.name}
                    size="md"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-[11.5px] font-medium text-neutral-500">
                      <span>Панель быстрых действий</span>
                    </div>
                    <h3 className="mt-0.5 font-display text-[19.5px] font-bold leading-snug tracking-[-0.02em] text-white">
                      {selectedBusiness.name}
                    </h3>
                    <div className="mt-1 text-[12.5px] text-neutral-400">
                      {selectedBusiness.city}
                      {selectedBusiness.district ? `, ${selectedBusiness.district}` : ''} ·{' '}
                      {selectedBusiness.nicheLabel}
                    </div>
                    <div className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
                      <SourceBadges sources={selectedBusiness.sources} />
                      <span className="font-mono text-xs tabular-nums text-white/60">
                        Ориентир чека: {selectedBusiness.estimatedCheck}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Bright Signal Badges */}
                <div className="mt-4">
                  <SignalBadgesRow biz={selectedBusiness} />
                </div>
              </div>

              {/* 1. Growth Point & Solution Pitch */}
              <div className="mt-4 space-y-3">
                <div>
                  <div className="flex items-center justify-between gap-2 text-[12px]">
                    <span className="font-medium text-neutral-300">Точка роста</span>
                    <span className="text-neutral-500">{selectedBusiness.nicheLabel}</span>
                  </div>
                  <p className="mt-1 text-[13.5px] leading-[1.6] text-neutral-200">
                    {selectedBusiness.taskSummary}
                  </p>
                </div>

                {selectedBusiness.growthBreakdown &&
                  selectedBusiness.growthBreakdown !== selectedBusiness.taskSummary && (
                    <div className="rounded-2xl border border-white/[0.07] bg-white/[0.025] px-3.5 py-3">
                      <p className="text-[11.5px] font-medium text-neutral-400">
                        Что предложить клиенту
                      </p>
                      <p className="mt-1 text-[13px] leading-[1.58] text-neutral-200">
                        {selectedBusiness.growthBreakdown}
                      </p>
                    </div>
                  )}

                {selectedBusiness.currentUrl && (
                  <a
                    href={selectedBusiness.currentUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 font-mono text-[12px] text-neutral-400 transition-colors hover:text-white"
                  >
                    <Globe className="h-3.5 w-3.5 text-neutral-500" />
                    <span>{selectedBusiness.currentUrl.replace(/^https?:\/\//, '')}</span>
                    <ArrowUpRight className="h-3 w-3" />
                  </a>
                )}
              </div>

              {/* 2. Quick Script Selector with Auto-Substitution */}
              <div className="mt-5 border-t border-white/[0.06] pt-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="quick-script-select"
                    className="inline-flex items-center gap-1.5 text-[12px] font-medium text-neutral-300"
                  >
                    <FileText className="h-3.5 w-3.5 text-neutral-400" />
                    Готовый скрипт с автоподстановкой
                  </label>
                  <span className="font-mono text-[11px] text-neutral-500">
                    [Компания] · [Город]
                  </span>
                </div>

                <select
                  id="quick-script-select"
                  value={selectedScriptId}
                  onChange={(e) => setSelectedScriptId(e.target.value)}
                  className="mt-2.5 h-10 w-full rounded-xl border border-white/[0.1] bg-[#0B0B0F] px-3 text-[13px] text-white transition-colors focus:border-white/25 focus:outline-none"
                >
                  {scriptOptions.map((opt) => (
                    <option key={opt.id} value={opt.id} className="bg-[#0B0B0F] text-white">
                      [{opt.group}] {opt.label}
                    </option>
                  ))}
                </select>

                <div className="relative mt-3">
                  <textarea
                    rows={6}
                    value={messageDraft}
                    onChange={(e) => setMessageDraft(e.target.value)}
                    aria-label="Текст сообщения клиенту"
                    className="w-full resize-none rounded-2xl border border-white/[0.08] bg-black/55 p-3.5 pb-11 text-[13.5px] leading-[1.6] text-neutral-100 transition-colors focus:border-white/25 focus:bg-black/70 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleCopyOffer}
                    title="Скопировать текст в 1 клик"
                    className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-lg border border-white/[0.12] bg-[#121218]/95 px-2.5 py-1 text-[11.5px] font-medium text-neutral-100 backdrop-blur-md transition-colors hover:border-white/[0.25] hover:bg-white/[0.1] active:scale-[0.97]"
                  >
                    {copiedOffer ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-400" />
                        Скопировано
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        Копировать в 1 клик
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* 3. Direct Phone + Messengers + Add to Deals */}
              <div className="mt-5 space-y-3 border-t border-white/[0.06] pt-5">
                <button
                  type="button"
                  onClick={handleCopyPhone}
                  className="group flex w-full items-center justify-between gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.03] px-4 py-3 text-left transition-all hover:border-white/[0.16] hover:bg-white/[0.06] active:scale-[0.99]"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-8.5 w-8.5 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.04] text-white/85">
                      <Phone className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-[11px] text-neutral-500">Прямой номер компании</p>
                      <p className="font-mono text-[14.5px] font-semibold tabular-nums text-white">
                        {selectedBusiness.phone || 'Не указан'}
                      </p>
                    </div>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[12px] font-medium transition-colors ${
                      copiedPhone
                        ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                        : 'border-white/[0.08] bg-white/[0.04] text-neutral-300 group-hover:border-white/[0.18] group-hover:text-white'
                    }`}
                  >
                    {copiedPhone ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                        Скопировано
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Копировать
                      </>
                    )}
                  </span>
                </button>

                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => handleOpenMessenger('whatsapp')}
                    className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.04] px-2.5 text-[13px] font-medium text-white transition-all hover:border-white/[0.18] hover:bg-white/[0.09] active:scale-[0.97] whitespace-nowrap"
                  >
                    <WhatsAppLogo className="h-4 w-4 shrink-0 text-[#25D366]" />
                    <span>WhatsApp</span>
                  </button>

                  {selectedTelegramCopyPhone ? (
                    <div className="flex h-11 min-w-0 items-stretch overflow-hidden rounded-xl border border-white/[0.08] bg-white/[0.04] transition-all hover:border-white/[0.18]">
                      <button
                        type="button"
                        onClick={() => handleOpenMessenger('telegram')}
                        title={
                          selectedTelegramTarget.kind === 'username'
                            ? `Открыть Telegram @${selectedTelegramTarget.username}`
                            : `Открыть Telegram (${selectedTelegramCopyPhone})`
                        }
                        className="inline-flex h-full min-w-0 flex-1 items-center justify-center gap-1.5 px-2 text-[13px] font-medium text-white transition-colors hover:bg-white/[0.09] active:scale-[0.98] whitespace-nowrap"
                      >
                        <TelegramLogo className="h-4 w-4 shrink-0 text-[#29A9EB]" />
                        <span className="truncate">Telegram</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopyTelegramPhone(selectedTelegramCopyPhone)}
                        title={`Скопировать ${selectedTelegramCopyPhone} для поиска в Telegram`}
                        aria-label="Скопировать номер телефона для Telegram"
                        className="inline-flex h-full w-8.5 shrink-0 items-center justify-center border-l border-white/[0.08] text-neutral-400 transition-colors hover:bg-white/[0.09] hover:text-white active:scale-[0.96]"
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
                      onClick={() => handleOpenMessenger('telegram')}
                      title={
                        selectedTelegramTarget.kind === 'username'
                          ? `Открыть Telegram @${selectedTelegramTarget.username}`
                          : 'Открыть Telegram'
                      }
                      className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.04] px-2.5 text-[13px] font-medium text-white transition-all hover:border-white/[0.18] hover:bg-white/[0.09] active:scale-[0.97] whitespace-nowrap"
                    >
                      <TelegramLogo className="h-4 w-4 shrink-0 text-[#29A9EB]" />
                      <span>Telegram</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleOpenMessenger('max')}
                    title="Скопировать номер и открыть MAX (web.max.ru)"
                    className="relative inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.04] px-2.5 text-[13px] font-medium text-white transition-all hover:border-white/[0.18] hover:bg-white/[0.09] active:scale-[0.97] whitespace-nowrap"
                  >
                    <MaxLogo className="h-4 w-4 shrink-0" />
                    <span>MAX</span>
                    {selectedBusiness.hasMax && (
                      <span
                        aria-label="Доступен в MAX"
                        className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400"
                      />
                    )}
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleAddToDealsClick}
                    className={`inline-flex h-10 items-center gap-1.5 rounded-xl border px-4 text-[13px] font-semibold transition-all active:scale-[0.98] whitespace-nowrap ${
                      activeDeal
                        ? 'border-white/25 bg-white text-black hover:bg-neutral-200'
                        : 'border-white/[0.12] bg-white text-black hover:bg-neutral-200'
                    }`}
                  >
                    <Briefcase className="h-3.5 w-3.5" />
                    {activeDeal ? 'Уже в сделках' : 'Добавить в сделки'}
                  </button>

                  <a
                    href={selectedBusiness.yandexMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[12.5px] font-medium text-neutral-400 transition-colors hover:text-white"
                  >
                    Открыть на карте
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
            </aside>
          )}
        </div>

        <CatalogPagination
          currentPage={safePage}
          totalItems={results.length}
          pageSize={PAGE_SIZE}
          onPageChange={handlePageChange}
        />
        </>
      ) : null}
    </div>
  );
};
