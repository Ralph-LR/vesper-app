import React from 'react';
import {
  Check,
  Copy,
  Heart,
  MapPin,
  MessageCircle,
  Send,
  Star,
} from 'lucide-react';
import { Business, DealRecord } from '../types';
import { STATUS_META } from '../data/businesses';

interface BusinessCardProps {
  business: Business;
  isFavorite: boolean;
  deal?: DealRecord;
  isHighlighted?: boolean;
  compact?: boolean;
  onOpen: (business: Business) => void;
  onToggleFavorite: (businessId: string) => void;
  onCopyPhone: (phone: string, companyName: string) => void;
  onOpenOffer: (business: Business, channel: 'whatsapp' | 'telegram') => void;
  onHoverChange?: (businessId: string | null) => void;
}

const DEAL_LABEL: Record<DealRecord['stage'], string> = {
  contacted: 'Написал',
  in_progress: 'В работе',
  completed: 'Сдан',
};

export const BusinessCard: React.FC<BusinessCardProps> = ({
  business,
  isFavorite,
  deal,
  isHighlighted = false,
  compact = false,
  onOpen,
  onToggleFavorite,
  onCopyPhone,
  onOpenOffer,
  onHoverChange,
}) => {
  const [copied, setCopied] = React.useState(false);
  const statusInfo = STATUS_META[business.status];

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    onCopyPhone(business.phone, business.name);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <article
      onClick={() => onOpen(business)}
      onMouseEnter={() => onHoverChange?.(business.id)}
      onMouseLeave={() => onHoverChange?.(null)}
      className={`group relative flex cursor-pointer flex-col justify-between rounded-2xl border bg-[#111116]/92 transition-all duration-200 ${
        compact ? 'p-4' : 'p-5'
      } ${
        isHighlighted
          ? 'border-[#38BDF8]/50 bg-[#141722] shadow-[0_12px_40px_-12px_rgba(56,189,248,0.28)]'
          : 'border-white/[0.08] hover:border-white/[0.16] hover:bg-[#14141B] hover:shadow-[0_18px_40px_-18px_rgba(0,0,0,0.75)]'
      }`}
    >
      <div>
        {/* Card Header: Logo, Name, Sources (Yandex Maps / 2GIS), Favorite Heart */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/[0.09] bg-gradient-to-br ${business.accentGradient} font-display text-[14px] font-bold tracking-tight text-white`}
            >
              {business.monogram}
            </div>
            <div className="min-w-0">
              <h3 className="truncate font-display text-[16px] font-semibold tracking-[-0.01em] text-white transition-colors group-hover:text-[#7DD3FC]">
                {business.name}
              </h3>
              <div className="mt-0.5 flex items-center gap-2 text-[12px] text-zinc-400">
                <span className="truncate">{business.nicheLabel}</span>
                <span aria-hidden="true" className="text-zinc-600">
                  ·
                </span>
                {/* Sources Icons: Yandex Maps / 2GIS */}
                <span className="inline-flex items-center gap-1.5 shrink-0">
                  {business.sources.includes('yandex') && (
                    <span
                      title="Есть на Яндекс Картах"
                      className="inline-flex h-[18px] w-[18px] items-center justify-center rounded-[5px] bg-[#FC3F1D]/18 font-display text-[10px] font-bold text-[#FF6B4A]"
                    >
                      Я
                    </span>
                  )}
                  {business.sources.includes('2gis') && (
                    <span
                      title="Есть в 2ГИС"
                      className="inline-flex h-[18px] px-1 items-center justify-center rounded-[5px] bg-emerald-500/16 font-mono text-[9.5px] font-semibold text-emerald-400"
                    >
                      2Г
                    </span>
                  )}
                </span>
                {deal && (
                  <>
                    <span aria-hidden="true" className="text-zinc-600">
                      ·
                    </span>
                    <span className="text-[#38BDF8] font-medium">
                      {DEAL_LABEL[deal.stage]}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite(business.id);
            }}
            aria-label={isFavorite ? 'Убрать из избранного' : 'В избранное'}
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-all duration-150 ${
              isFavorite
                ? 'border-rose-400/35 bg-rose-500/15 text-rose-400'
                : 'border-white/[0.07] bg-white/[0.02] text-zinc-400 hover:border-white/[0.15] hover:text-white'
            }`}
          >
            <Heart
              className={`h-4 w-4 transition-transform duration-150 ${
                isFavorite ? 'fill-rose-400 scale-105' : ''
              }`}
            />
          </button>
        </div>

        {/* Rating + Reviews + Clear Colored Status Badge */}
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[13px]">
            <span className="inline-flex items-center gap-1 font-mono font-semibold tabular-nums text-white">
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
              {business.rating.toFixed(1)}
            </span>
            <span className="font-mono text-[12px] tabular-nums text-zinc-400">
              {business.reviewCount} отзывов
            </span>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-0.5 text-[11.5px] font-medium whitespace-nowrap ${statusInfo.colorClass}`}
          >
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: statusInfo.dotColor }}
            />
            {statusInfo.label}
          </span>
        </div>

        {/* Human-language block «Чем помочь бизнесу» */}
        <div className="mt-3.5 rounded-xl bg-white/[0.03] px-3.5 py-3">
          <p className="text-[11.5px] font-medium text-[#7DD3FC]/90">
            Чем помочь бизнесу
          </p>
          <p className="mt-1 text-[13.5px] leading-[1.52] text-zinc-300 line-clamp-3">
            {business.howToHelp}
          </p>
        </div>

        {/* City, District (for Moscow), Exact Address */}
        <div className="mt-3.5 flex items-start gap-2 text-[12.5px] text-zinc-400">
          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-500" />
          <p className="leading-snug">
            <span className="text-zinc-200 font-medium">{business.city}</span>
            {business.district && (
              <span>
                , {business.okrug ? `${business.okrug} · ` : ''}
                {business.district}
              </span>
            )}
            <span className="text-zinc-500"> — {business.address}</span>
          </p>
        </div>
      </div>

      {/* Footer: Phone + Copy + Quick WhatsApp & Telegram buttons */}
      <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/[0.07] pt-3.5">
        <button
          type="button"
          onClick={handleCopy}
          title="Скопировать телефон"
          className="inline-flex min-w-0 items-center gap-1.5 rounded-lg px-2 py-1.5 font-mono text-[12.5px] tabular-nums text-zinc-300 transition-colors hover:bg-white/[0.06] hover:text-white"
        >
          <span className="truncate">{business.phone}</span>
          {copied ? (
            <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
          ) : (
            <Copy className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
          )}
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenOffer(business, 'whatsapp');
            }}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-2.5 text-[12px] font-medium text-emerald-300 transition-colors hover:border-emerald-400/45 hover:bg-emerald-500/20 whitespace-nowrap"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            WhatsApp
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenOffer(business, 'telegram');
            }}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#38BDF8]/25 bg-[#3B82F6]/14 px-2.5 text-[12px] font-medium text-[#7DD3FC] transition-colors hover:border-[#38BDF8]/50 hover:bg-[#3B82F6]/24 whitespace-nowrap"
          >
            <Send className="h-3.5 w-3.5" />
            Telegram
          </button>
        </div>
      </div>
    </article>
  );
};
