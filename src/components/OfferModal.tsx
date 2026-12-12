import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  MessageCircle,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { Business, UserProfile } from '../types';
import {
  OFFER_TEMPLATES,
  renderOfferText,
  selectBestTemplateForBusiness,
} from '../data/offers';

interface OfferModalProps {
  isOpen: boolean;
  business: Business | null;
  allBusinesses: Business[];
  initialChannel: 'whatsapp' | 'telegram';
  profile: UserProfile;
  onClose: () => void;
  onMarkContacted: (businessId: string, note: string) => void;
  onNotify: (message: string) => void;
}

export const OfferModal: React.FC<OfferModalProps> = ({
  isOpen,
  business,
  allBusinesses,
  initialChannel,
  profile,
  onClose,
  onMarkContacted,
  onNotify,
}) => {
  const [selectedBusinessId, setSelectedBusinessId] = useState<string>(
    business?.id ?? allBusinesses[0]?.id ?? ''
  );
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(
    business ? selectBestTemplateForBusiness(business).id : OFFER_TEMPLATES[0].id
  );
  const [messageText, setMessageText] = useState('');
  const [markAsContacted, setMarkAsContacted] = useState(true);
  const [copied, setCopied] = useState(false);

  const activeBusiness =
    allBusinesses.find((b) => b.id === selectedBusinessId) ?? business ?? allBusinesses[0] ?? null;

  // Sync when modal opens for a new business
  useEffect(() => {
    if (!isOpen) return;
    const targetBiz = business ?? allBusinesses[0] ?? null;
    if (targetBiz) {
      setSelectedBusinessId(targetBiz.id);
      const bestTpl = selectBestTemplateForBusiness(targetBiz);
      setSelectedTemplateId(bestTpl.id);
      setMessageText(renderOfferText(bestTpl, targetBiz, profile));
    } else {
      setSelectedTemplateId(OFFER_TEMPLATES[0].id);
      setMessageText(renderOfferText(OFFER_TEMPLATES[0], null, profile));
    }
    setMarkAsContacted(Boolean(business));
  }, [isOpen, business, allBusinesses, profile]);

  // Escape to close
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSelectTemplate = (tplId: string) => {
    setSelectedTemplateId(tplId);
    const tpl = OFFER_TEMPLATES.find((t) => t.id === tplId) ?? OFFER_TEMPLATES[0];
    setMessageText(renderOfferText(tpl, activeBusiness, profile));
  };

  const handleChangePreviewBusiness = (bizId: string) => {
    setSelectedBusinessId(bizId);
    const biz = allBusinesses.find((b) => b.id === bizId) ?? null;
    const tpl = OFFER_TEMPLATES.find((t) => t.id === selectedTemplateId) ?? OFFER_TEMPLATES[0];
    setMessageText(renderOfferText(tpl, biz, profile));
  };

  const copyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(messageText);
      setCopied(true);
      onNotify('Текст оффера скопирован');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      onNotify('Не удалось скопировать текст');
    }
  };

  const handleLaunchMessenger = async (channel: 'whatsapp' | 'telegram') => {
    if (!activeBusiness) return;
    if (markAsContacted) {
      const channelName = channel === 'whatsapp' ? 'WhatsApp' : 'Telegram';
      onMarkContacted(
        activeBusiness.id,
        `Отправил персональный оффер в ${channelName}.`
      );
    }

    try {
      await navigator.clipboard.writeText(messageText);
    } catch {
      // Ignore clipboard denial
    }

    const url =
      channel === 'whatsapp'
        ? `https://wa.me/${activeBusiness.whatsappPhone}?text=${encodeURIComponent(messageText)}`
        : `https://t.me/${activeBusiness.telegramHandle}?text=${encodeURIComponent(messageText)}`;

    // Safe anchor click instead of window.open to play nicely with iframes
    const a = document.createElement('a');
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);

    onNotify(
      channel === 'whatsapp'
        ? `Оффер подготовлен для WhatsApp «${activeBusiness.name}»`
        : `Текст скопирован и открыт Telegram @${activeBusiness.telegramHandle}`
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-md"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="offer-modal-title"
    >
      <div
        className="relative flex max-h-[90vh] w-full max-w-[700px] flex-col overflow-hidden rounded-[26px] border border-white/[0.11] bg-[#111116] shadow-[0_32px_90px_rgba(0,0,0,0.85)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-white/[0.08] px-6 py-5">
          <div>
            <div className="flex items-center gap-2 text-[12px] font-medium text-[#7DD3FC]">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Автоподстановка данных компании</span>
            </div>
            <h2
              id="offer-modal-title"
              className="mt-1 font-display text-[20px] font-bold text-white"
            >
              {business ? `Оффер для «${business.name}»` : 'Шаблоны офферов Vesper'}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.03] text-zinc-400 transition-colors hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {/* Business Selector (allows switching target business when opened from Collection Card) */}
          {!business && (
            <div>
              <label
                htmlFor="offer-business-select"
                className="block text-[12.5px] font-medium text-zinc-400"
              >
                Подставить данные компании из витрины
              </label>
              <select
                id="offer-business-select"
                value={selectedBusinessId}
                onChange={(e) => handleChangePreviewBusiness(e.target.value)}
                className="mt-1.5 h-11 w-full rounded-xl border border-white/[0.09] bg-[#0B0C10] px-3.5 text-[13.5px] text-white focus:border-[#38BDF8]/50 focus:outline-none"
              >
                {allBusinesses.map((b) => (
                  <option key={b.id} value={b.id} className="bg-[#111116]">
                    {b.name} — {b.city}
                    {b.district ? ` (${b.district})` : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* 4 Scenario Template Selector */}
          <div>
            <p className="text-[12.5px] font-medium text-zinc-400">Сценарий первого сообщения</p>
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {OFFER_TEMPLATES.map((tpl) => {
                const isSelected = tpl.id === selectedTemplateId;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => handleSelectTemplate(tpl.id)}
                    className={`rounded-xl border p-3 text-left transition-all duration-150 ${
                      isSelected
                        ? 'border-[#38BDF8]/50 bg-[#3B82F6]/14 text-white'
                        : 'border-white/[0.07] bg-white/[0.02] text-zinc-300 hover:border-white/[0.15]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-[13.5px] font-semibold">
                        {tpl.title}
                      </span>
                      <span className="text-[11px] text-[#7DD3FC]">{tpl.tag}</span>
                    </div>
                    <p className="mt-1 text-[12px] leading-snug text-zinc-400">
                      {tpl.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Editable Pre-filled Message Box */}
          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor="offer-message-textarea"
                className="text-[12.5px] font-medium text-zinc-400"
              >
                Готовый текст (можно отредактировать перед отправкой)
              </label>
              <span className="font-mono text-[11.5px] tabular-nums text-zinc-500">
                {messageText.length} симв.
              </span>
            </div>
            <textarea
              id="offer-message-textarea"
              rows={7}
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              className="mt-2 w-full resize-none rounded-2xl border border-white/[0.09] bg-[#090A0E] p-4 text-[14px] leading-relaxed text-zinc-100 focus:border-[#38BDF8]/50 focus:outline-none"
            />
          </div>

          {/* Auto-track in Deals checkbox */}
          {activeBusiness && (
            <label className="flex cursor-pointer items-center gap-2.5 text-[13px] text-zinc-300 select-none">
              <input
                type="checkbox"
                checked={markAsContacted}
                onChange={(e) => setMarkAsContacted(e.target.checked)}
                className="h-4 w-4 rounded border-white/20 bg-[#090A0E] accent-[#3B82F6]"
              />
              <span>
                Автоматически перевести «{activeBusiness.name}» в статус{' '}
                <strong className="font-medium text-white">«Написал»</strong> в моих сделках
              </span>
            </label>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] bg-[#0D0D12] px-6 py-4">
          <button
            type="button"
            onClick={copyToClipboard}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/[0.1] bg-white/[0.04] px-4 text-[13.5px] font-medium text-zinc-200 transition-colors hover:bg-white/[0.09] hover:text-white"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 text-emerald-400" />
                Скопировано
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" />
                Скопировать текст
              </>
            )}
          </button>

          {activeBusiness && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleLaunchMessenger('whatsapp')}
                className={`inline-flex h-10 items-center gap-2 rounded-xl px-4 text-[13.5px] font-medium transition-colors ${
                  initialChannel === 'whatsapp'
                    ? 'bg-emerald-500 text-[#04140D] hover:bg-emerald-400'
                    : 'border border-emerald-500/30 bg-emerald-500/14 text-emerald-300 hover:bg-emerald-500/24'
                }`}
              >
                <MessageCircle className="h-4 w-4" />
                Открыть WhatsApp
              </button>
              <button
                type="button"
                onClick={() => handleLaunchMessenger('telegram')}
                className={`inline-flex h-10 items-center gap-2 rounded-xl px-4 text-[13.5px] font-medium transition-colors ${
                  initialChannel === 'telegram'
                    ? 'bg-[#3B82F6] text-white hover:bg-[#2563EB]'
                    : 'border border-[#38BDF8]/30 bg-[#3B82F6]/16 text-[#7DD3FC] hover:bg-[#3B82F6]/28'
                }`}
              >
                <Send className="h-4 w-4" />
                Открыть Telegram
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
