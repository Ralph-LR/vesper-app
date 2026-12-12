import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Briefcase,
  Check,
  Copy,
  Heart,
  Loader2,
  MessageCircle,
  Search,
  Send,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import { Business, DealRecord, OfferTone, UserProfile } from '../types';
import {
  SEARCH_HINTS,
  searchAndRankBusinesses,
  STATUS_META,
} from '../data/businesses';
import { generateInstantOffer } from '../data/offers';

interface SearchWorkspaceViewProps {
  businesses: Business[];
  favorites: string[];
  deals: Record<string, DealRecord>;
  profile: UserProfile;
  onToggleFavorite: (businessId: string) => void;
  onAddToDeals: (business: Business, note?: string) => void;
  onNotify: (message: string) => void;
}

const TONE_OPTIONS: { id: OfferTone; label: string }[] = [
  { id: 'short', label: 'Короткий' },
  { id: 'expert', label: 'Экспертный' },
  { id: 'soft', label: 'Мягкий' },
];

export const SearchWorkspaceView: React.FC<SearchWorkspaceViewProps> = ({
  businesses,
  favorites,
  deals,
  profile,
  onToggleFavorite,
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

  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const results = useMemo(
    () => searchAndRankBusinesses(businesses, query),
    [businesses, query]
  );

  // Keep selected company synced with current search results
  const selectedBusiness = useMemo(() => {
    if (results.length === 0) return null;
    return results.find((b) => b.id === selectedId) ?? results[0];
  }, [results, selectedId]);

  useEffect(() => {
    if (selectedBusiness && selectedBusiness.id !== selectedId) {
      setSelectedId(selectedBusiness.id);
    }
  }, [selectedBusiness, selectedId]);

  // Regenerate instant offer & reset AI state when company, tone, or profile changes
  useEffect(() => {
    if (!selectedBusiness) return;
    setOfferDraft(generateInstantOffer(selectedBusiness, tone, profile));
    setGrowthText(selectedBusiness.growthBreakdown);
    setAiError(null);
    setAiEnhanced(false);
  }, [selectedBusiness, tone, profile]);

  // Cmd+K / Ctrl+K focuses Spotlight search bar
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
        throw new Error(data.error || 'Не удалось получить ответ от ИИ-ассистента.');
      }

      if (data.growthPoint) {
        setGrowthText(data.growthPoint);
      }
      setOfferDraft(data.offerText);
      setAiEnhanced(true);
      onNotify('Оффер и разбор усилены через ИИ');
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
      onNotify('Оффер скопирован в буфер обмена');
      window.setTimeout(() => setCopiedOffer(false), 1800);
    } catch {
      onNotify('Не удалось скопировать текст');
    }
  };

  const handleOpenMessenger = async (channel: 'whatsapp' | 'telegram') => {
    if (!selectedBusiness) return;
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

    onNotify(
      channel === 'whatsapp'
        ? `Открыт WhatsApp для «${selectedBusiness.name}»`
        : `Текст скопирован и открыт Telegram @${selectedBusiness.telegramHandle}`
    );
  };

  const handleAddToDealsClick = () => {
    if (!selectedBusiness) return;
    onAddToDeals(selectedBusiness, `Подготовил оффер (${tone === 'short' ? 'короткий' : tone === 'expert' ? 'экспертный' : 'мягкий'} тон).`);
    onNotify(`«${selectedBusiness.name}» добавлена в ваши сделки`);
  };

  const activeDeal = selectedBusiness ? deals[selectedBusiness.id] : undefined;

  return (
    <div className="mx-auto max-w-[1360px] px-4 pb-20 pt-8 sm:px-6 lg:px-8">
      {/* Spotlight / Raycast Free-Form Search */}
      <section aria-label="Умный поиск" className="mx-auto max-w-[780px]">
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-zinc-500" />
          <input
            ref={searchInputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Город, район или задача — например, «кофейня Сочи» или «кому сделать лендинг в Екатеринбурге»"
            className="h-13 w-full rounded-2xl border border-white/[0.09] bg-[#111116] pl-12 pr-20 text-[14.5px] text-white placeholder:text-zinc-500 shadow-[0_12px_40px_-18px_rgba(0,0,0,0.85)] transition-colors focus:border-[#38BDF8]/45 focus:bg-[#13151D] focus:outline-none"
          />

          <div className="absolute right-3 top-1/2 flex -translate-y-1/2 items-center gap-1.5">
            {query ? (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Очистить поиск"
                className="flex h-7 w-7 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-white/[0.07] hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : (
              <kbd className="hidden sm:inline-flex h-6 items-center rounded-md border border-white/[0.08] bg-white/[0.03] px-1.5 font-mono text-[11px] text-zinc-500">
                ⌘K
              </kbd>
            )}
          </div>
        </div>

        {/* 4 Light One-Click Prompt Hints */}
        <div className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-[12.5px] text-zinc-500">
          <span>Попробуйте:</span>
          {SEARCH_HINTS.map((hint) => (
            <button
              key={hint}
              type="button"
              onClick={() => setQuery(hint)}
              className="text-zinc-400 underline decoration-white/[0.14] underline-offset-4 transition-colors hover:text-white hover:decoration-[#38BDF8]/60"
            >
              {hint}
            </button>
          ))}
        </div>
      </section>

      {/* Subtle Results Meta Line */}
      <div className="mt-8 flex items-center justify-between border-b border-white/[0.06] pb-3 text-[12.5px] text-zinc-500">
        <span>
          {query.trim()
            ? `По запросу «${query.trim()}» найдено ${results.length}`
            : `Приоритетная выдача по 12 городам РФ · ${results.length} компаний`}
        </span>
        <span className="hidden sm:inline">Сортировка: от самых горячих к остальным</span>
      </div>

      {/* Main 55% / 45% Split Workspace */}
      {results.length === 0 ? (
        <div className="mt-10 flex flex-col items-center justify-center rounded-2xl border border-white/[0.06] bg-[#111116]/60 px-6 py-16 text-center">
          <p className="font-display text-[17px] font-semibold text-white">
            По запросу «{query}» ничего не нашлось
          </p>
          <p className="mt-1.5 max-w-md text-[13.5px] text-zinc-400">
            Попробуйте указать город (Москва, Казань, Сочи, Екатеринбург, Самара, Тюмень, Нижний Новгород) или нишу.
          </p>
          <button
            type="button"
            onClick={() => setQuery('')}
            className="mt-5 rounded-xl bg-white/[0.09] px-4 py-2 text-[13px] font-medium text-white transition-colors hover:bg-white/[0.14]"
          >
            Показать все 24 компании
          </button>
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,55%)_minmax(0,45%)] lg:items-start">
          {/* LEFT COLUMN (55%): Minimal, High-Signal Priority Cards */}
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
                  className={`group cursor-pointer rounded-2xl border px-5 py-4 transition-all duration-150 ${
                    isSelected
                      ? 'border-[#38BDF8]/40 bg-[#131620] shadow-[0_12px_36px_-18px_rgba(56,189,248,0.3)]'
                      : 'border-white/[0.06] bg-[#111116]/90 hover:border-white/[0.13] hover:bg-[#14141B]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                        <h2 className="truncate font-display text-[15.5px] font-semibold tracking-[-0.01em] text-white">
                          {biz.name}
                        </h2>
                        <span className="text-[12.5px] text-zinc-500">
                          {biz.city}
                          {biz.district ? `, ${biz.district}` : ''}
                        </span>
                      </div>

                      <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12.5px]">
                        <span className="inline-flex items-center gap-1 font-mono font-medium tabular-nums text-zinc-100">
                          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                          {biz.rating.toFixed(1)}
                        </span>
                        <span className="font-mono tabular-nums text-zinc-500">
                          {biz.reviewCount} отзывов
                        </span>
                        <span aria-hidden="true" className="text-zinc-700">
                          ·
                        </span>
                        <span className={`inline-flex items-center gap-1.5 font-medium ${statusInfo.textClass}`}>
                          <span
                            className="h-1.5 w-1.5 rounded-full"
                            style={{ backgroundColor: statusInfo.dotColor }}
                          />
                          {statusInfo.label}
                        </span>
                        {deal && (
                          <>
                            <span aria-hidden="true" className="text-zinc-700">
                              ·
                            </span>
                            <span className="text-[#7DD3FC]">В сделках</span>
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
                          ? 'text-rose-400 hover:bg-rose-500/10'
                          : 'text-zinc-600 hover:bg-white/[0.05] hover:text-zinc-200'
                      }`}
                    >
                      <Heart className={`h-4 w-4 ${isFav ? 'fill-rose-400' : ''}`} />
                    </button>
                  </div>

                  {/* Single-line «Суть задачи» */}
                  <p className="mt-2.5 truncate text-[13.5px] text-zinc-300">
                    {biz.taskSummary}
                  </p>
                </article>
              );
            })}
          </div>

          {/* RIGHT COLUMN (45%, Sticky): «ИИ-ассистент сделки» */}
          {selectedBusiness && (
            <aside className="rounded-2xl border border-white/[0.08] bg-[#111116] p-6 lg:sticky lg:top-20">
              {/* Assistant Header */}
              <div className="flex items-start justify-between gap-4 border-b border-white/[0.07] pb-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-[12px] font-medium text-[#7DD3FC]">
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>ИИ-ассистент сделки</span>
                    {aiEnhanced && (
                      <span className="text-zinc-400">· усилено Gemini</span>
                    )}
                  </div>
                  <h3 className="mt-1.5 font-display text-[20px] font-bold tracking-[-0.02em] text-white">
                    {selectedBusiness.name}
                  </h3>
                  <p className="mt-0.5 text-[13px] text-zinc-400">
                    {selectedBusiness.city}
                    {selectedBusiness.district ? `, ${selectedBusiness.district}` : ''} ·{' '}
                    {selectedBusiness.nicheLabel}
                  </p>
                </div>

                <div className="shrink-0 text-right">
                  <p className="text-[11.5px] text-zinc-500">Ориентир чека</p>
                  <p className="mt-0.5 font-mono text-[14px] font-semibold tabular-nums text-white">
                    {selectedBusiness.estimatedCheck}
                  </p>
                </div>
              </div>

              {/* 1. Short Growth Point Breakdown */}
              <div className="mt-4">
                <div className="flex items-center justify-between gap-2 text-[12px]">
                  <span className="font-medium text-zinc-400">Точка роста</span>
                  <span className="text-zinc-500">{selectedBusiness.recommendedFormat}</span>
                </div>
                <p className="mt-1.5 text-[13.5px] leading-[1.6] text-zinc-200">
                  {growthText}
                </p>
                {selectedBusiness.currentUrl && (
                  <p className="mt-2 font-mono text-[12px] text-zinc-500">
                    Текущий домен: {selectedBusiness.currentUrl}
                    {selectedBusiness.adChannel ? ` · ${selectedBusiness.adChannel}` : ''}
                  </p>
                )}
              </div>

              {/* 2. Personalized Offer + Tone Switcher + Gemini Enhance Button */}
              <div className="mt-5 border-t border-white/[0.07] pt-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div
                    role="group"
                    aria-label="Тон оффера"
                    className="inline-flex items-center gap-0.5 rounded-xl border border-white/[0.08] bg-[#090A0E] p-1"
                  >
                    {TONE_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setTone(opt.id)}
                        className={`rounded-lg px-2.5 py-1 text-[12px] font-medium transition-colors whitespace-nowrap ${
                          tone === opt.id
                            ? 'bg-white/[0.12] text-white'
                            : 'text-zinc-400 hover:text-zinc-200'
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
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#38BDF8]/30 bg-[#3B82F6]/14 px-3 text-[12px] font-medium text-[#7DD3FC] transition-colors hover:border-[#38BDF8]/55 hover:bg-[#3B82F6]/24 disabled:opacity-55 whitespace-nowrap"
                  >
                    {aiLoading ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Усиливаем...
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-3.5 w-3.5" />
                        Усилить через ИИ
                      </>
                    )}
                  </button>
                </div>

                <div className="relative mt-3">
                  <textarea
                    rows={7}
                    value={offerDraft}
                    onChange={(e) => setOfferDraft(e.target.value)}
                    aria-label="Текст персонального оффера"
                    className="w-full resize-none rounded-xl border border-white/[0.08] bg-[#090A0E] p-3.5 text-[13.5px] leading-[1.6] text-zinc-100 focus:border-[#38BDF8]/45 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleCopyOffer}
                    title="Скопировать текст"
                    className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-lg border border-white/[0.09] bg-[#14151D]/90 px-2.5 py-1 text-[11.5px] text-zinc-300 transition-colors hover:text-white"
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

              {/* 3. One-Click Actions: WhatsApp, Telegram, В сделки + Yandex Maps external link */}
              <div className="mt-4 grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => handleOpenMessenger('whatsapp')}
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-emerald-500/25 bg-emerald-500/12 px-3 text-[13px] font-medium text-emerald-300 transition-colors hover:bg-emerald-500/22 whitespace-nowrap"
                >
                  <MessageCircle className="h-4 w-4 shrink-0" />
                  WhatsApp
                </button>

                <button
                  type="button"
                  onClick={() => handleOpenMessenger('telegram')}
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#3B82F6] px-3 text-[13px] font-medium text-white transition-colors hover:bg-[#2563EB] whitespace-nowrap"
                >
                  <Send className="h-4 w-4 shrink-0" />
                  Telegram
                </button>

                <button
                  type="button"
                  onClick={handleAddToDealsClick}
                  className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border px-3 text-[13px] font-medium transition-colors whitespace-nowrap ${
                    activeDeal
                      ? 'border-[#38BDF8]/35 bg-[#3B82F6]/14 text-[#7DD3FC]'
                      : 'border-white/[0.1] bg-white/[0.04] text-zinc-200 hover:bg-white/[0.09] hover:text-white'
                  }`}
                >
                  <Briefcase className="h-4 w-4 shrink-0" />
                  {activeDeal ? 'В сделках' : 'В сделки'}
                </button>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-white/[0.06] pt-3.5 text-[12.5px]">
                <span className="font-mono tabular-nums text-zinc-400">
                  {selectedBusiness.phone}
                </span>
                <a
                  href={selectedBusiness.yandexMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-zinc-300 transition-colors hover:text-[#7DD3FC]"
                >
                  Открыть в Яндекс.Картах
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </a>
              </div>
            </aside>
          )}
        </div>
      )}
    </div>
  );
};
