import React from 'react';
import {
  ArrowUpRight,
  Check,
  Clock,
  Crown,
  Headphones,
  Layers,
  Sparkles,
  Users,
} from 'lucide-react';
import { SubscriptionTier } from '../types';
import { useLanguage } from '../contexts/LanguageContext';
import { TelegramLogo } from './BrandIcons';
import { VesperProBadge } from './VesperProBadge';

interface BillingPlansTabProps {
  currentTier: SubscriptionTier;
  onOpenSupportChat?: () => void;
  onNotify?: (message: string) => void;
}

const FOUNDER_TG_URL = 'https://t.me/ralphnco';

interface PlanConfig {
  id: SubscriptionTier;
  name: string;
  taglineRu: string;
  taglineEn: string;
  priceRu: string;
  priceEn: string;
  periodRu: string;
  periodEn: string;
  featuresRu: string[];
  featuresEn: string[];
  ctaRu: string;
  ctaEn: string;
  icon: React.ReactNode;
}

const PLANS: PlanConfig[] = [
  {
    id: 'free',
    name: 'Free',
    taglineRu: 'Базовый доступ для старта и первых сделок',
    taglineEn: 'Core access to start discovering leads and closing deals',
    priceRu: '0 ₽',
    priceEn: '$0',
    periodRu: '/ мес',
    periodEn: '/ mo',
    featuresRu: [
      'Поиск компаний без сайта и CRM-канбан',
      'Базовый дневной лимит контактов',
      'Базовые шаблоны Offer Agent',
      'Портфолио, калькулятор цены и визитка',
      'Личные сообщения и приватные группы VesperX',
    ],
    featuresEn: [
      'No-website company search & CRM Kanban',
      'Standard daily contact quota',
      'Starter Offer Agent templates',
      'Portfolio, price calculator & public card',
      'VesperX direct messages & private groups',
    ],
    ctaRu: 'Базовый план',
    ctaEn: 'Base Plan',
    icon: <Layers className="h-4.5 w-4.5 text-neutral-300" />,
  },
  {
    id: 'pro',
    name: 'Pro',
    taglineRu: 'Для активной охоты за заказами без лимитов',
    taglineEn: 'For builders scaling daily outreach without limits',
    priceRu: '990 ₽',
    priceEn: '$12',
    periodRu: '/ мес',
    periodEn: '/ mo',
    featuresRu: [
      'Безлимитные контакты каждый день',
      'Все 6 вариантов Offer Agent',
      'Множитель XP x1.5 за сделки и вклад',
      'Значок Pro в профиле, чатах и визитке',
      'Приоритетная поддержка команды',
    ],
    featuresEn: [
      'Unlimited daily contacts',
      'All 6 Offer Agent variants',
      'XP multiplier x1.5 on deals & contributions',
      'Pro badge on profile, chats & business card',
      'Priority team support',
    ],
    ctaRu: 'Подключить Pro',
    ctaEn: 'Activate Pro',
    icon: <Crown className="h-4.5 w-4.5 text-white" />,
  },
  {
    id: 'team',
    name: 'Team',
    taglineRu: 'Для студий и команд до 5 участников',
    taglineEn: 'For studios and teams of up to 5 members',
    priceRu: '2 490 ₽',
    priceEn: '$29',
    periodRu: '/ мес',
    periodEn: '/ mo',
    featuresRu: [
      'Всё из тарифа Pro для всей команды',
      'До 5 рабочих мест с бейджем Team',
      'Закрытые групповые комнаты и кейсы',
      'Прямой канал с основателем VesperX',
      'Ранний доступ к новым модулям',
    ],
    featuresEn: [
      'Everything in Pro for your whole team',
      'Up to 5 seats with Team badge',
      'Private group rooms & studio showcase',
      'Direct line to the VesperX founder',
      'Early access to upcoming modules',
    ],
    ctaRu: 'Подключить Team',
    ctaEn: 'Activate Team',
    icon: <Users className="h-4.5 w-4.5 text-slate-200" />,
  },
];

export const BillingPlansTab: React.FC<BillingPlansTabProps> = ({
  currentTier,
  onOpenSupportChat,
  onNotify,
}) => {
  const { language } = useLanguage();
  const isEn = language === 'en';

  const handleOpenSupport = () => {
    if (onOpenSupportChat) {
      onOpenSupportChat();
      return;
    }
    onNotify?.(
      isEn
        ? 'Open the Chats tab and select Support to request activation.'
        : 'Откройте раздел «Чаты» и выберите «Поддержка», чтобы оставить заявку.'
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.12] bg-white/[0.04] px-2.5 py-1 text-[11.5px] font-medium text-neutral-300 backdrop-blur-xl">
            <Sparkles className="h-3.5 w-3.5 text-neutral-200" />
            <span>{isEn ? 'VesperX Membership' : 'Подписка VesperX'}</span>
          </div>
          <h2 className="mt-2.5 font-display text-[22px] font-bold tracking-[-0.02em] text-white sm:text-[26px]">
            {isEn ? 'Billing & Plans' : 'Подписка и тарифы'}
          </h2>
          <p className="mt-1 max-w-[60ch] text-[13.5px] text-neutral-400">
            {isEn
              ? 'Choose the plan that fits your workflow. Early access activation is handled manually through the founder or Support chat.'
              : 'Выберите формат участия под свои задачи. В раннем доступе подключение тарифов происходит вручную через основателя или чат «Поддержка».'}
          </p>
        </div>

        <div className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-white/[0.14] bg-white/[0.05] px-3.5 py-2 text-[12px] font-medium text-zinc-200 backdrop-blur-xl">
          <Clock className="h-3.5 w-3.5 text-neutral-300" />
          <span>
            {isEn ? 'Coming Soon · In Development' : 'В разработке · Скоро запуск'}
          </span>
        </div>
      </div>

      {/* Pricing Cards Stage with Soft Translucent Online-Billing Overlay */}
      <div className="relative">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 lg:items-stretch">
          {PLANS.map((plan) => {
            const isCurrent = currentTier === plan.id;
            const isProCard = plan.id === 'pro';
            const isTeamCard = plan.id === 'team';
            const features = isEn ? plan.featuresEn : plan.featuresRu;

            return (
              <div
                key={plan.id}
                className={`relative flex flex-col justify-between overflow-hidden rounded-3xl border p-6 backdrop-blur-xl transition-all duration-200 ${
                  isProCard
                    ? 'border-white/30 bg-gradient-to-b from-white/[0.11] via-[#121216]/85 to-[#09090b]/90 shadow-[0_0_48px_rgba(226,232,240,0.12),inset_0_1px_0_rgba(255,255,255,0.28)]'
                    : isTeamCard
                      ? 'border-white/[0.16] bg-gradient-to-b from-white/[0.07] via-[#101014]/82 to-[#09090b]/88 shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]'
                      : 'border-white/[0.12] bg-[#0e0e12]/72 shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]'
                }`}
              >
                {/* Ambient top glow on Pro plan */}
                {isProCard && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-20 left-1/2 h-44 w-72 -translate-x-1/2 rounded-full bg-white/[0.14] blur-3xl"
                  />
                )}

                <div className="relative z-10">
                  {/* Top Row: Plan Identity + Badges */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${
                          isProCard
                            ? 'border-white/25 bg-white/[0.12]'
                            : 'border-white/[0.12] bg-white/[0.05]'
                        }`}
                      >
                        {plan.icon}
                      </span>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-display text-[19px] font-bold text-white">
                            {plan.name}
                          </h3>
                          {isProCard && <VesperProBadge size="xs" />}
                          {isTeamCard && (
                            <span className="rounded-md border border-slate-200/30 bg-white/[0.08] px-1.5 py-0.5 font-mono text-[9.5px] font-bold uppercase tracking-[0.1em] text-zinc-100">
                              TEAM
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {isCurrent && (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-200">
                        <Check className="h-3 w-3" />
                        {isEn ? 'Current Plan' : 'Текущий план'}
                      </span>
                    )}
                  </div>

                  <p className="mt-3 text-[12.5px] leading-relaxed text-neutral-400">
                    {isEn ? plan.taglineEn : plan.taglineRu}
                  </p>

                  {/* Price */}
                  <div className="mt-5 flex items-baseline gap-1.5 border-b border-white/[0.08] pb-5">
                    <span className="font-display text-[32px] font-bold tracking-[-0.03em] text-white tabular-nums">
                      {isEn ? plan.priceEn : plan.priceRu}
                    </span>
                    <span className="text-[13px] text-neutral-400">
                      {isEn ? plan.periodEn : plan.periodRu}
                    </span>
                  </div>

                  {/* Feature List */}
                  <ul className="mt-5 space-y-2.5">
                    {features.map((feat) => (
                      <li
                        key={feat}
                        className="flex items-start gap-2.5 text-[13px] leading-snug text-neutral-200"
                      >
                        <span
                          className={`mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full border ${
                            isProCard
                              ? 'border-white/30 bg-white/[0.12] text-white'
                              : 'border-white/[0.14] bg-white/[0.05] text-neutral-300'
                          }`}
                        >
                          <Check className="h-2.5 w-2.5" />
                        </span>
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Action Footer */}
                <div className="relative z-10 mt-6 space-y-2 pt-4">
                  {plan.id === 'free' ? (
                    <div
                      className={`flex h-10.5 w-full items-center justify-center rounded-xl border text-[13px] font-medium ${
                        isCurrent
                          ? 'border-white/[0.18] bg-white/[0.07] text-white'
                          : 'border-white/[0.1] bg-white/[0.03] text-neutral-400'
                      }`}
                    >
                      {isCurrent
                        ? isEn
                          ? 'Current Plan'
                          : 'Текущий план'
                        : isEn
                          ? plan.ctaEn
                          : plan.ctaRu}
                    </div>
                  ) : isCurrent ? (
                    <div className="flex h-10.5 w-full items-center justify-center gap-1.5 rounded-xl border border-emerald-400/35 bg-emerald-500/12 text-[13px] font-semibold text-emerald-200">
                      <Check className="h-4 w-4" />
                      <span>{isEn ? 'Current Plan' : 'Текущий план'}</span>
                    </div>
                  ) : (
                    <>
                      <a
                        href={FOUNDER_TG_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`inline-flex h-10.5 w-full items-center justify-center gap-2 rounded-xl px-4 text-[13px] font-semibold transition-all active:scale-[0.98] ${
                          isProCard
                            ? 'bg-white text-black shadow-[0_6px_24px_rgba(255,255,255,0.18)] hover:bg-neutral-200'
                            : 'border border-white/25 bg-white/[0.1] text-white hover:bg-white/[0.18]'
                        }`}
                      >
                        <TelegramLogo
                          className={`h-4 w-4 ${isProCard ? 'text-black' : 'text-[#38bdf8]'}`}
                        />
                        <span>{isEn ? plan.ctaEn : plan.ctaRu}</span>
                        <ArrowUpRight className="h-3.5 w-3.5 opacity-75" />
                      </a>
                      <button
                        type="button"
                        onClick={handleOpenSupport}
                        className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-white/[0.1] bg-white/[0.03] px-3 text-[12px] font-medium text-neutral-300 transition-colors hover:border-white/25 hover:bg-white/[0.08] hover:text-white"
                      >
                        <Headphones className="h-3.5 w-3.5" />
                        <span>
                          {isEn ? 'Request via Support' : 'Заявка в чат «Поддержка»'}
                        </span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Refined Translucent «Coming Soon · In Development» Checkout Strip */}
        <div className="mt-5 flex flex-col items-center justify-between gap-3 rounded-2xl border border-white/[0.14] bg-[#0b0b0f]/75 px-5 py-4 text-center backdrop-blur-xl sm:flex-row sm:text-left">
          <div className="flex flex-col items-center gap-2 sm:flex-row sm:gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/[0.08] px-2.5 py-1 text-[11.5px] font-semibold text-white">
              <Clock className="h-3.5 w-3.5 text-neutral-200" />
              {isEn ? 'Coming Soon · In Development' : 'В разработке · Скоро запуск'}
            </span>
            <p className="text-[12.5px] text-neutral-300">
              {isEn
                ? 'Online card payments will be enabled later. For now, contact the founder on Telegram or send a request in Support.'
                : 'Онлайн-оплата картой подключится позже. Пока доступ можно активировать напрямую через Telegram основателя или чат «Поддержка».'}
            </p>
          </div>
          <a
            href={FOUNDER_TG_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-[#0088cc]/35 bg-[#0088cc]/15 px-3.5 text-[12px] font-semibold text-[#38bdf8] transition-colors hover:bg-[#0088cc]/25"
          >
            <TelegramLogo className="h-3.5 w-3.5 text-[#38bdf8]" />
            <span>@ralphnco</span>
          </a>
        </div>
      </div>
    </div>
  );
};
