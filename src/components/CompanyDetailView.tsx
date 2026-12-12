import React, { useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Globe,
  Heart,
  Link2,
  Loader2,
  MapPin,
  MessageCircle,
  Send,
  ShieldCheck,
  Star,
  Trash2,
} from 'lucide-react';
import { Business, DealRecord, DealStage } from '../types';
import { STATUS_META } from '../data/businesses';
import { VesperMap } from './VesperMap';
import { validateSubmittedSiteUrl, XP_PER_VERIFIED_SITE } from '../utils/vesperHelpers';

interface CompanyDetailViewProps {
  business: Business;
  isFavorite: boolean;
  deal?: DealRecord;
  onBack: () => void;
  onToggleFavorite: (businessId: string) => void;
  onCopyPhone: (phone: string, companyName: string) => void;
  onOpenOffer: (business: Business, channel: 'whatsapp' | 'telegram') => void;
  onSetDealStage: (businessId: string, stage: DealStage, note?: string) => void;
  onUpdateDealNote: (businessId: string, note: string) => void;
  onCompleteDeal: (businessId: string, liveUrl: string, note?: string) => void;
  onRemoveDeal: (businessId: string) => void;
  onNotify: (message: string) => void;
}

export const CompanyDetailView: React.FC<CompanyDetailViewProps> = ({
  business,
  isFavorite,
  deal,
  onBack,
  onToggleFavorite,
  onCopyPhone,
  onOpenOffer,
  onSetDealStage,
  onUpdateDealNote,
  onCompleteDeal,
  onRemoveDeal,
  onNotify,
}) => {
  const [copiedPhone, setCopiedPhone] = useState(false);
  const [noteDraft, setNoteDraft] = useState(deal?.note ?? '');
  const [showCompleteForm, setShowCompleteForm] = useState(false);
  const [siteUrlInput, setSiteUrlInput] = useState(deal?.liveUrl ?? '');
  const [urlError, setUrlError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);

  const statusInfo = STATUS_META[business.status];

  const handleCopy = () => {
    onCopyPhone(business.phone, business.name);
    setCopiedPhone(true);
    window.setTimeout(() => setCopiedPhone(false), 1800);
  };

  const handleStageButton = (stage: DealStage) => {
    if (stage === 'completed') {
      setShowCompleteForm(true);
      setUrlError(null);
      return;
    }
    setShowCompleteForm(false);
    onSetDealStage(business.id, stage, noteDraft);
    onNotify(
      stage === 'contacted'
        ? `Сделка «${business.name}» отмечена как «Написал»`
        : `Сделка «${business.name}» переведена «В работе»`
    );
  };

  const handleSubmitCompletedSite = (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateSubmittedSiteUrl(siteUrlInput);
    if (!check.valid || !check.normalized) {
      setUrlError(check.error ?? 'Проверьте ссылку на сайт');
      return;
    }

    setUrlError(null);
    setVerifying(true);
    window.setTimeout(() => {
      setVerifying(false);
      onCompleteDeal(business.id, check.normalized!, noteDraft);
      setShowCompleteForm(false);
      onNotify(`Сайт подтверждён! Начислено +${XP_PER_VERIFIED_SITE} XP к уровню профиля.`);
    }, 550);
  };

  return (
    <div className="mx-auto max-w-[1280px] px-4 pb-20 pt-6 sm:px-6 lg:px-8">
      {/* Top Back Bar */}
      <div className="mb-6 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 rounded-xl border border-white/[0.09] bg-[#111116] px-4 py-2 text-[13.5px] font-medium text-zinc-200 transition-colors hover:border-white/[0.18] hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Назад
        </button>

        <button
          type="button"
          onClick={() => onToggleFavorite(business.id)}
          className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-[13.5px] font-medium transition-colors ${
            isFavorite
              ? 'border-rose-400/40 bg-rose-500/14 text-rose-300'
              : 'border-white/[0.09] bg-[#111116] text-zinc-300 hover:border-white/[0.18] hover:text-white'
          }`}
        >
          <Heart className={`h-4 w-4 ${isFavorite ? 'fill-rose-400 text-rose-400' : ''}`} />
          {isFavorite ? 'В избранном' : 'В избранное'}
        </button>
      </div>

      {/* Company Hero Header */}
      <div className="rounded-3xl border border-white/[0.08] bg-[#111116]/95 p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div className="flex items-start gap-4 sm:items-center">
            <div
              className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-white/[0.12] bg-gradient-to-br ${business.accentGradient} font-display text-[20px] font-bold text-white`}
            >
              {business.monogram}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2 text-[13px] text-zinc-400">
                <span>{business.nicheLabel}</span>
                <span aria-hidden="true" className="text-zinc-600">
                  ·
                </span>
                <span className="inline-flex items-center gap-1 font-mono font-semibold tabular-nums text-white">
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                  {business.rating.toFixed(1)}
                </span>
                <span className="font-mono tabular-nums text-zinc-400">
                  ({business.reviewCount} отзывов)
                </span>
                <span aria-hidden="true" className="text-zinc-600">
                  ·
                </span>
                <span className="inline-flex items-center gap-1.5">
                  {business.sources.includes('yandex') && (
                    <span className="inline-flex h-5 items-center rounded bg-[#FC3F1D]/18 px-1.5 text-[11px] font-semibold text-[#FF6B4A]">
                      Яндекс Карты
                    </span>
                  )}
                  {business.sources.includes('2gis') && (
                    <span className="inline-flex h-5 items-center rounded bg-emerald-500/15 px-1.5 text-[11px] font-semibold text-emerald-400">
                      2ГИС
                    </span>
                  )}
                </span>
              </div>

              <h1 className="mt-1.5 font-display text-[26px] font-bold tracking-[-0.02em] text-white sm:text-[32px]">
                {business.name}
              </h1>

              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[13.5px] text-zinc-400">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-[#38BDF8]" />
                  <span className="text-zinc-200">{business.city}</span>
                  {business.district && (
                    <span>
                      , {business.okrug ? `${business.okrug} · ` : ''}
                      {business.district}
                    </span>
                  )}
                  <span> — {business.address}</span>
                </span>
                {business.metro && (
                  <span className="text-zinc-400">м. {business.metro}</span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 lg:flex-col lg:items-end">
            <span
              className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-1.5 text-[13px] font-medium whitespace-nowrap ${statusInfo.colorClass}`}
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: statusInfo.dotColor }}
              />
              {statusInfo.label}
            </span>
            {business.currentUrl && (
              <span className="inline-flex items-center gap-1.5 font-mono text-[12px] text-zinc-400">
                <Globe className="h-3.5 w-3.5 text-zinc-500" />
                {business.currentUrl}
              </span>
            )}
            {business.adChannel && (
              <span className="text-[12px] text-emerald-300/90">{business.adChannel}</span>
            )}
          </div>
        </div>
      </div>

      {/* Main 2-Column Content */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[1.35fr_0.95fr] lg:items-start">
        {/* Left Column: Pitch, Site Audit, Embedded Address Map, Socials */}
        <div className="space-y-6">
          {/* «Чем помочь бизнесу» */}
          <section className="rounded-3xl border border-white/[0.08] bg-[#111116]/90 p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-[18px] font-semibold text-white">
                Чем помочь бизнесу
              </h2>
              <span className="font-mono text-[13px] tabular-nums text-[#7DD3FC]">
                Ориентир проекта: {business.estimatedCheck}
              </span>
            </div>
            <p className="mt-3 text-[15px] leading-[1.65] text-zinc-200">
              {business.howToHelp}
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-white/[0.07] pt-4 text-[13.5px] text-zinc-400">
              <div>
                <span>Рекомендуемый формат: </span>
                <strong className="font-medium text-white">{business.recommendedFormat}</strong>
              </div>
              <div className="inline-flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-zinc-500" />
                <span>{business.workingHours}</span>
              </div>
            </div>
          </section>

          {/* Detailed Website Breakdown */}
          <section className="rounded-3xl border border-white/[0.08] bg-[#111116]/90 p-6">
            <h2 className="font-display text-[18px] font-semibold text-white">
              Подробный разбор сайта и точек роста
            </h2>
            <p className="mt-1 text-[13.5px] text-zinc-400">
              Что мешает компании получать больше заявок прямо сейчас и на чём построить оффер.
            </p>

            <div className="mt-5 divide-y divide-white/[0.07]">
              {business.auditPoints.map((point, index) => (
                <div key={point.title} className="py-4 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display text-[15px] font-semibold text-white">
                      {index + 1}. {point.title}
                    </h3>
                    <span
                      className={`text-[12px] font-medium ${
                        point.impact === 'high' ? 'text-amber-300' : 'text-sky-300'
                      }`}
                    >
                      {point.impact === 'high' ? 'Сильное влияние на заявки' : 'Точка усиления'}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[14px] leading-relaxed text-zinc-400">
                    {point.detail}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* Embedded Address Map + Social Links */}
          <section className="overflow-hidden rounded-3xl border border-white/[0.08] bg-[#111116]/90">
            <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
              <div>
                <h2 className="font-display text-[17px] font-semibold text-white">
                  Расположение и площадки
                </h2>
                <p className="mt-0.5 text-[13px] text-zinc-400">
                  {business.city}
                  {business.district ? `, ${business.district}` : ''} · {business.address}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={business.socials.yandexMaps}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.09] bg-white/[0.03] px-3 py-1.5 text-[12.5px] text-zinc-200 transition-colors hover:border-white/[0.18] hover:text-white"
                >
                  Яндекс Карты
                  <ExternalLink className="h-3 w-3 text-zinc-500" />
                </a>
                {business.socials.twoGis && (
                  <a
                    href={business.socials.twoGis}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.09] bg-white/[0.03] px-3 py-1.5 text-[12.5px] text-zinc-200 transition-colors hover:border-white/[0.18] hover:text-white"
                  >
                    2ГИС
                    <ExternalLink className="h-3 w-3 text-zinc-500" />
                  </a>
                )}
                {business.socials.vk && (
                  <a
                    href={business.socials.vk}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.09] bg-white/[0.03] px-3 py-1.5 text-[12.5px] text-zinc-200 transition-colors hover:border-white/[0.18] hover:text-white"
                  >
                    VK
                    <ExternalLink className="h-3 w-3 text-zinc-500" />
                  </a>
                )}
                {business.socials.telegram && (
                  <a
                    href={business.socials.telegram}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.09] bg-white/[0.03] px-3 py-1.5 text-[12.5px] text-zinc-200 transition-colors hover:border-white/[0.18] hover:text-white"
                  >
                    Telegram
                    <ExternalLink className="h-3 w-3 text-zinc-500" />
                  </a>
                )}
              </div>
            </div>

            <div className="h-[280px] w-full border-t border-white/[0.07]">
              <VesperMap businesses={[business]} singleMode />
            </div>
          </section>
        </div>

        {/* Right Sticky Column: Direct Contacts + Deal Tracker */}
        <aside className="space-y-6 lg:sticky lg:top-24">
          {/* Quick Outreach Panel */}
          <div className="rounded-3xl border border-white/[0.08] bg-[#111116]/95 p-6">
            <h2 className="font-display text-[17px] font-semibold text-white">
              Связаться с бизнесом
            </h2>
            <p className="mt-1 text-[13px] text-zinc-400">
              Данные компании автоматически подставятся в шаблон первого сообщения.
            </p>

            <button
              type="button"
              onClick={handleCopy}
              className="mt-4 flex w-full items-center justify-between rounded-2xl border border-white/[0.09] bg-[#0B0C10] px-4 py-3 font-mono text-[14.5px] tabular-nums text-white transition-colors hover:border-white/[0.18]"
            >
              <span>{business.phone}</span>
              <span className="inline-flex items-center gap-1.5 font-sans text-[12px] text-zinc-400">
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

            <div className="mt-3 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onOpenOffer(business, 'whatsapp')}
                className="flex h-11 items-center justify-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/14 px-4 text-[13.5px] font-medium text-emerald-300 transition-colors hover:bg-emerald-500/24"
              >
                <MessageCircle className="h-4 w-4" />
                WhatsApp
              </button>
              <button
                type="button"
                onClick={() => onOpenOffer(business, 'telegram')}
                className="flex h-11 items-center justify-center gap-2 rounded-xl bg-[#3B82F6] px-4 text-[13.5px] font-medium text-white transition-colors hover:bg-[#2563EB]"
              >
                <Send className="h-4 w-4" />
                Telegram
              </button>
            </div>
          </div>

          {/* Interactive Deal Tracker */}
          <div className="rounded-3xl border border-white/[0.08] bg-[#111116]/95 p-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-[17px] font-semibold text-white">
                Трекер сделки
              </h2>
              {deal && (
                <button
                  type="button"
                  onClick={() => {
                    onRemoveDeal(business.id);
                    setShowCompleteForm(false);
                    onNotify('Сделка удалена из трекера');
                  }}
                  title="Удалить из сделок"
                  className="rounded-lg p-1.5 text-zinc-500 transition-colors hover:bg-white/[0.06] hover:text-rose-400"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
            <p className="mt-1 text-[13px] text-zinc-400">
              Отмечайте этапы переговоров — после сдачи сайта со ссылкой начислятся очки уровня.
            </p>

            {/* 3 Stage Buttons */}
            <div className="mt-4 grid grid-cols-3 gap-1.5 rounded-2xl border border-white/[0.08] bg-[#0B0C10] p-1.5">
              {(
                [
                  { id: 'contacted', label: 'Написал' },
                  { id: 'in_progress', label: 'В работе' },
                  { id: 'completed', label: 'Завершить' },
                ] as { id: DealStage; label: string }[]
              ).map((step) => {
                const isActive = deal?.stage === step.id || (step.id === 'completed' && showCompleteForm);
                return (
                  <button
                    key={step.id}
                    type="button"
                    onClick={() => handleStageButton(step.id)}
                    className={`rounded-xl py-2 text-[12.5px] font-medium transition-all duration-150 whitespace-nowrap ${
                      isActive
                        ? step.id === 'completed'
                          ? 'bg-emerald-500/22 text-emerald-300 ring-1 ring-emerald-400/40'
                          : 'bg-[#3B82F6] text-white'
                        : 'text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-200'
                    }`}
                  >
                    {step.label}
                  </button>
                );
              })}
            </div>

            {/* Completed Project Verified Card */}
            {deal?.stage === 'completed' && deal.liveUrl && !showCompleteForm && (
              <div className="mt-4 rounded-2xl border border-emerald-400/30 bg-emerald-500/10 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-emerald-300">
                    <ShieldCheck className="h-4 w-4" />
                    Проект подтверждён
                  </span>
                  <span className="font-mono text-[12px] font-semibold text-emerald-300">
                    +{deal.xpAwarded ?? XP_PER_VERIFIED_SITE} XP
                  </span>
                </div>
                <a
                  href={deal.liveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-flex items-center gap-1.5 break-all font-mono text-[12.5px] text-white underline decoration-emerald-400/40 underline-offset-4 hover:text-emerald-200"
                >
                  <Link2 className="h-3.5 w-3.5 shrink-0" />
                  {deal.liveUrl}
                </a>
              </div>
            )}

            {/* URL Verification Form when finishing a deal */}
            {showCompleteForm && (
              <form
                onSubmit={handleSubmitCompletedSite}
                className="mt-4 rounded-2xl border border-[#38BDF8]/30 bg-[#0D121D] p-4"
              >
                <label
                  htmlFor="complete-site-url"
                  className="block text-[12.5px] font-medium text-white"
                >
                  Ссылка на сданный сайт (для проверки и +{XP_PER_VERIFIED_SITE} XP)
                </label>
                <input
                  id="complete-site-url"
                  type="text"
                  value={siteUrlInput}
                  onChange={(e) => {
                    setSiteUrlInput(e.target.value);
                    if (urlError) setUrlError(null);
                  }}
                  placeholder="https://new-client-site.ru"
                  className="mt-2 h-10 w-full rounded-xl border border-white/[0.12] bg-[#08080A] px-3 font-mono text-[13px] text-white placeholder:text-zinc-500 focus:border-[#38BDF8] focus:outline-none"
                />
                {urlError && (
                  <p className="mt-1.5 text-[12px] text-rose-400">{urlError}</p>
                )}
                <div className="mt-3 flex items-center gap-2">
                  <button
                    type="submit"
                    disabled={verifying}
                    className="inline-flex h-9 flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-3 text-[13px] font-semibold text-[#04140D] transition-colors hover:bg-emerald-400 disabled:opacity-60"
                  >
                    {verifying ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Проверяем домен...
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="h-4 w-4" />
                        Подтвердить сайт
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowCompleteForm(false)}
                    className="h-9 rounded-xl border border-white/[0.1] px-3 text-[12.5px] text-zinc-400 hover:text-white"
                  >
                    Отмена
                  </button>
                </div>
              </form>
            )}

            {/* Deal Note Field */}
            <div className="mt-4">
              <label
                htmlFor="deal-note-input"
                className="block text-[12px] font-medium text-zinc-400"
              >
                Личная заметка по сделке
              </label>
              <textarea
                id="deal-note-input"
                rows={3}
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                onBlur={() => {
                  if (deal) {
                    onUpdateDealNote(business.id, noteDraft);
                  }
                }}
                placeholder="Например: созвон с владельцем в четверг в 14:00, бюджет 160к..."
                className="mt-1.5 w-full resize-none rounded-xl border border-white/[0.08] bg-[#0B0C10] p-3 text-[13px] text-zinc-200 placeholder:text-zinc-600 focus:border-[#38BDF8]/45 focus:outline-none"
              />
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
