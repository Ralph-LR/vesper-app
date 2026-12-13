import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Briefcase,
  Check,
  Copy,
  Heart,
  Loader2,
  MapPin,
  MessageSquare,
  Phone,
  Search,
  Star,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import {
  Business,
  DealRecord,
  OfferTone,
  PlatformUser,
  UserProfile,
} from '../types';
import { searchAndRankBusinesses, STATUS_META } from '../data/businesses';
import { searchPlatformUsers } from '../data/community';
import { generateInstantOffer } from '../data/offers';
import {
  CompanyLogo,
  MaxLogo,
  SourceBadges,
  TelegramLogo,
  WhatsAppLogo,
} from './BrandIcons';

interface SearchWorkspaceViewProps {
  businesses: Business[];
  platformUsers: PlatformUser[];
  favorites: string[];
  friendUsernames: string[];
  deals: Record<string, DealRecord>;
  profile: UserProfile;
  onToggleFavorite: (businessId: string) => void;
  onToggleFriend: (username: string) => void;
  onOpenUserProfile: (username: string) => void;
  onMessageUser: (username: string) => void;
  onAddToDeals: (business: Business, note?: string) => void;
  onNotify: (message: string) => void;
}

const TONE_OPTIONS: { id: OfferTone; label: string }[] = [
  { id: 'short', label: 'Короткий' },
  { id: 'expert', label: 'Экспертный' },
  { id: 'soft', label: 'Мягкий' },
];

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
}

export const SearchWorkspaceView: React.FC<SearchWorkspaceViewProps> = ({
  businesses,
  platformUsers,
  favorites,
  friendUsernames,
  deals,
  profile,
  onToggleFavorite,
  onToggleFriend,
  onOpenUserProfile,
  onMessageUser,
  onAddToDeals,
  onNotify,
}) => {
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>('');
  const [tone, setTone] = useState<OfferTone>('short');
  const [offerDraft, setOfferDraft] = useState('');
  const [growthText, setGrowthText] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiEnhanced, setAiEnhanced] = useState(false);
  const [copiedOffer, setCopiedOffer] = useState(false);
  const [copiedPhone, setCopiedPhone] = useState(false);

  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const trimmedQuery = query.trim();
  const isAtMentionQuery = trimmedQuery.startsWith('@');

  const matchedUsers = useMemo(
    () => searchPlatformUsers(platformUsers, trimmedQuery),
    [platformUsers, trimmedQuery]
  );

  const results = useMemo(() => {
    if (isAtMentionQuery) return [];
    return searchAndRankBusinesses(businesses, trimmedQuery);
  }, [businesses, trimmedQuery, isAtMentionQuery]);

  const selectedBusiness = useMemo(() => {
    if (results.length === 0) return null;
    return results.find((b) => b.id === selectedId) ?? results[0];
  }, [results, selectedId]);

  useEffect(() => {
    if (selectedBusiness && selectedBusiness.id !== selectedId) {
      setSelectedId(selectedBusiness.id);
    }
  }, [selectedBusiness, selectedId]);

  useEffect(() => {
    if (!selectedBusiness) return;
    setOfferDraft(generateInstantOffer(selectedBusiness, tone, profile));
    setGrowthText(selectedBusiness.growthBreakdown);
    setAiError(null);
    setAiEnhanced(false);
    setCopiedPhone(false);
  }, [selectedBusiness, tone, profile]);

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

  const handleEnhanceWithAi = async () => {
    if (!selectedBusiness || aiLoading) return;
    setAiLoading(true);
    setAiError(null);

    try {
      const response = await fetch('/api/ai/offer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          business: {
            name: selectedBusiness.name,
            city: selectedBusiness.city,
            district: selectedBusiness.district,
            nicheLabel: selectedBusiness.nicheLabel,
            rating: selectedBusiness.rating,
            reviewCount: selectedBusiness.reviewCount,
            statusLabel: STATUS_META[selectedBusiness.status].label,
            currentUrl: selectedBusiness.currentUrl,
            taskSummary: selectedBusiness.taskSummary,
            estimatedCheck: selectedBusiness.estimatedCheck,
          },
          tone,
          senderName: profile.name,
          senderRole: profile.senderRole,
          portfolioUrl: profile.portfolioUrl,
          currentDraft: offerDraft,
        }),
      });

      const data = (await response.json()) as {
        growthPoint?: string;
        offerText?: string;
        error?: string;
      };

      if (!response.ok || !data.offerText) {
        throw new Error(data.error || 'Не удалось обновить формулировку.');
      }

      if (data.growthPoint) {
        setGrowthText(data.growthPoint);
      }
      setOfferDraft(data.offerText);
      setAiEnhanced(true);
      onNotify('Текст предложения доработан');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Ошибка соединения с сервером.';
      setAiError(msg);
    } finally {
      setAiLoading(false);
    }
  };

  const handleCopyOffer = async () => {
    try {
      await navigator.clipboard.writeText(offerDraft);
      setCopiedOffer(true);
      onNotify('Текст скопирован в буфер обмена');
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

    try {
      await navigator.clipboard.writeText(offerDraft);
    } catch {
      // Ignore clipboard denial
    }

    const url =
      channel === 'whatsapp'
        ? `https://wa.me/${selectedBusiness.whatsappPhone}?text=${encodeURIComponent(offerDraft)}`
        : `https://t.me/${selectedBusiness.telegramHandle}?text=${encodeURIComponent(offerDraft)}`;

    const a = document.createElement('a');
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);

    if (channel === 'whatsapp') {
      onNotify(`Открыт WhatsApp для «${selectedBusiness.name}»`);
    } else {
      onNotify(`Текст скопирован и открыт Telegram @${selectedBusiness.telegramHandle}`);
    }
  };

  const handleAddToDealsClick = () => {
    if (!selectedBusiness) return;
    onAddToDeals(
      selectedBusiness,
      `Подготовил оффер (${tone === 'short' ? 'короткий' : tone === 'expert' ? 'экспертный' : 'мягкий'} тон).`
    );
    onNotify(`«${selectedBusiness.name}» добавлена в ваши сделки`);
  };

  const activeDeal = selectedBusiness ? deals[selectedBusiness.id] : undefined;
  const totalMatches = results.length + matchedUsers.length;

  return (
    <div className="mx-auto max-w-[1360px] px-4 pb-16 pt-8 sm:px-6 lg:px-8">
      {/* Pure Spotlight / Raycast Global Search Bar (No Hints Row) */}
      <section aria-label="Глобальный поиск" className="mx-auto max-w-[820px]">
        <div className="relative">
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
      </section>

      {/* Matched Platform Users Section (when searching @username or member name) */}
      {matchedUsers.length > 0 && (
        <section aria-label="Участники Vesper" className="mt-7">
          <div className="mb-3 flex items-center justify-between text-[12.5px] text-neutral-400">
            <span>Участники Vesper · {matchedUsers.length}</span>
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
                      <p className="font-mono text-[12px] text-neutral-400">@{user.username}</p>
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
                            Добавить в друзья
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => onMessageUser(user.username)}
                        className="inline-flex h-8.5 flex-1 items-center justify-center gap-1.5 rounded-xl bg-white px-2.5 text-[12px] font-semibold text-black transition-colors hover:bg-neutral-200 active:scale-[0.98]"
                      >
                        <MessageSquare className="h-3.5 w-3.5" />
                        Написать в чат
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
      {(!isAtMentionQuery || results.length > 0) && businesses.length > 0 && (
        <div className="mt-7 flex items-center justify-between border-b border-white/[0.06] pb-3 text-[12.5px] text-neutral-400">
          <span>
            {trimmedQuery
              ? `Компании по запросу «${trimmedQuery}» · ${results.length}`
              : `Компании из облачной базы · ${results.length}`}
          </span>
          <span className="hidden sm:inline text-neutral-500">
            Сортировка: по приоритету сделки
          </span>
        </div>
      )}

      {/* Main 55% / 45% Split Workspace or Clean Empty States */}
      {!isAtMentionQuery && businesses.length === 0 ? (
        <div className="vesper-glass mt-10 flex flex-col items-center justify-center rounded-3xl px-6 py-16 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/[0.08] bg-white/[0.04] text-neutral-300">
            <Briefcase className="h-5 w-5" />
          </div>
          <p className="mt-4 font-display text-[17.5px] font-semibold text-white">
            База компаний ожидает синхронизации парсера
          </p>
          <p className="mt-1.5 max-w-md text-[13.5px] leading-relaxed text-neutral-400">
            Как только парсер загрузит компании в облачную таблицу, они автоматически появятся здесь с разбором и быстрым переходом в мессенджеры. Поиск участников по @username уже работает.
          </p>
        </div>
      ) : totalMatches === 0 ? (
        <div className="vesper-glass mt-10 flex flex-col items-center justify-center rounded-3xl px-6 py-16 text-center">
          <p className="font-display text-[17px] font-semibold text-white">
            По запросу «{trimmedQuery}» ничего не найдено
          </p>
          <p className="mt-1.5 max-w-md text-[13.5px] text-neutral-400">
            Введите город, нишу компании или найдите участника платформы по @username (или введите «@», чтобы увидеть зарегистрированных пользователей).
          </p>
          <button
            type="button"
            onClick={() => setQuery('')}
            className="mt-5 rounded-xl bg-white px-4 py-2 text-[13px] font-semibold text-black transition-colors hover:bg-neutral-200 active:scale-[0.98]"
          >
            Сбросить поиск
          </button>
        </div>
      ) : results.length > 0 ? (
        <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,55%)_minmax(0,45%)] lg:items-start">
          {/* LEFT COLUMN (55%): Priority Business Cards */}
          <div className="space-y-2.5">
            {results.map((biz) => {
              const isSelected = selectedBusiness?.id === biz.id;
              const isFav = favorites.includes(biz.id);
              const statusInfo = STATUS_META[biz.status];
              const deal = deals[biz.id];

              return (
                <article
                  key={biz.id}
                  onClick={() => setSelectedId(biz.id)}
                  className={`group vesper-glass vesper-glass-hover cursor-pointer rounded-2xl px-4.5 py-4 active:scale-[0.99] ${
                    isSelected
                      ? '!border-white/[0.2] !bg-white/[0.06] !shadow-[inset_0_1px_0_0_rgba(255,255,255,0.16),0_22px_50px_-24px_rgba(0,0,0,0.92)]'
                      : ''
                  }`}
                >
                  <div className="flex items-start gap-3.5">
                    <CompanyLogo monogram={biz.monogram} name={biz.name} size="sm" />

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
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* RIGHT COLUMN (45%, Sticky): Clean Deal Workspace Card */}
          {selectedBusiness && (
            <aside className="vesper-glass rounded-3xl p-6 lg:sticky lg:top-20">
              {/* Header: Typographic Monogram + Full-Width Title + Inline Sources & Check */}
              <div className="border-b border-white/[0.06] pb-4">
                <div className="flex min-w-0 items-start gap-3.5">
                  <CompanyLogo
                    monogram={selectedBusiness.monogram}
                    name={selectedBusiness.name}
                    size="md"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-[11.5px] font-medium text-neutral-500">
                      <span>Карточка сделки</span>
                      {aiEnhanced && (
                        <span className="text-neutral-400">· текст обновлён</span>
                      )}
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
                      <span className="font-mono text-xs tabular-nums text-white/50">
                        Ориентир чека: {selectedBusiness.estimatedCheck}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* 1. Short Growth Point Breakdown */}
              <div className="mt-4">
                <div className="flex items-center justify-between gap-2 text-[12px]">
                  <span className="font-medium text-neutral-300">Точка роста</span>
                  <span className="text-neutral-500">{selectedBusiness.recommendedFormat}</span>
                </div>
                <p className="mt-1.5 text-[13.5px] leading-[1.6] text-neutral-200">
                  {growthText}
                </p>
                {selectedBusiness.currentUrl && (
                  <p className="mt-2 font-mono text-[12px] text-neutral-500">
                    Текущий домен: {selectedBusiness.currentUrl}
                    {selectedBusiness.adChannel ? ` · ${selectedBusiness.adChannel}` : ''}
                  </p>
                )}
              </div>

              {/* 2. Personalized Offer + Tone Switcher */}
              <div className="mt-5 border-t border-white/[0.06] pt-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div
                    role="group"
                    aria-label="Тон оффера"
                    className="inline-flex items-center gap-0.5 rounded-xl border border-white/[0.06] bg-black/50 p-1"
                  >
                    {TONE_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setTone(opt.id)}
                        className={`rounded-lg px-2.5 py-1 text-[12px] font-medium whitespace-nowrap transition-all active:scale-[0.97] ${
                          tone === opt.id
                            ? 'bg-white text-black'
                            : 'text-neutral-400 hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    disabled={aiLoading}
                    onClick={handleEnhanceWithAi}
                    className={`inline-flex h-8.5 items-center gap-1.5 rounded-xl px-3.5 text-[12px] font-semibold transition-all active:scale-[0.97] disabled:opacity-80 whitespace-nowrap ${
                      aiLoading
                        ? 'vesper-shimmer-bg border border-white/15 text-white'
                        : 'bg-white text-black hover:bg-neutral-200'
                    }`}
                  >
                    {aiLoading ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Дорабатываем...
                      </>
                    ) : (
                      <span>Усилить текст</span>
                    )}
                  </button>
                </div>

                <div className="relative mt-3">
                  <textarea
                    rows={6}
                    value={offerDraft}
                    onChange={(e) => setOfferDraft(e.target.value)}
                    aria-label="Текст персонального оффера"
                    className={`w-full resize-none rounded-2xl border bg-black/50 p-3.5 text-[13.5px] leading-[1.6] text-neutral-100 transition-colors focus:border-white/25 focus:bg-black/65 focus:outline-none ${
                      aiLoading ? 'border-white/20 opacity-80' : 'border-white/[0.06]'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={handleCopyOffer}
                    title="Скопировать текст"
                    className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-lg border border-white/[0.1] bg-[#0D0D10]/90 px-2.5 py-1 text-[11.5px] font-medium text-neutral-200 backdrop-blur-md transition-colors hover:border-white/[0.2] hover:text-white active:scale-[0.97]"
                  >
                    {copiedOffer ? (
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

                {aiError && (
                  <p className="mt-2 text-[12px] leading-snug text-rose-400">{aiError}</p>
                )}
              </div>

              {/* 3. Contacts Block: Phone Pill + WhatsApp / Telegram / Smart MAX */}
              <div className="mt-5 space-y-3 border-t border-white/[0.06] pt-5">
                <button
                  type="button"
                  onClick={handleCopyPhone}
                  className="group flex w-full items-center justify-between gap-3 rounded-2xl border border-white/[0.06] bg-white/[0.03] px-4 py-3 text-left transition-all hover:border-white/[0.14] hover:bg-white/[0.05] active:scale-[0.99]"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-8.5 w-8.5 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.04] text-white/85">
                      <Phone className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-[11px] text-neutral-500">Прямой номер компании</p>
                      <p className="font-mono text-[14.5px] font-semibold tabular-nums text-white">
                        {selectedBusiness.phone}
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

                  <button
                    type="button"
                    onClick={() => handleOpenMessenger('telegram')}
                    className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.04] px-2.5 text-[13px] font-medium text-white transition-all hover:border-white/[0.18] hover:bg-white/[0.09] active:scale-[0.97] whitespace-nowrap"
                  >
                    <TelegramLogo className="h-4 w-4 shrink-0 text-[#29A9EB]" />
                    <span>Telegram</span>
                  </button>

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
                    className={`inline-flex h-9.5 items-center gap-1.5 rounded-xl border px-3.5 text-[12.5px] font-medium transition-all active:scale-[0.98] whitespace-nowrap ${
                      activeDeal
                        ? 'border-white/25 bg-white text-black hover:bg-neutral-200'
                        : 'border-white/[0.08] bg-white/[0.04] text-neutral-200 hover:border-white/[0.18] hover:bg-white/[0.09] hover:text-white'
                    }`}
                  >
                    <Briefcase className="h-3.5 w-3.5" />
                    {activeDeal ? 'Уже в сделках' : 'В сделки'}
                  </button>

                  <a
                    href={selectedBusiness.yandexMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[12.5px] font-medium text-neutral-400 transition-colors hover:text-white"
                  >
                    Открыть в Яндекс.Картах
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
            </aside>
          )}
        </div>
      ) : null}
    </div>
  );
};
