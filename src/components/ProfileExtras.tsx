import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  Copy,
  Globe,
  Link2,
  MapPin,
  ShieldCheck,
  Target,
} from 'lucide-react';
import { DealRecord, DealStage, UserProfile } from '../types';
import { formatRub, RankProgress } from '../utils/vesperHelpers';
import { MaxLogo, TelegramLogo, WhatsAppLogo } from './BrandIcons';

/* -------------------------------------------------------------------------- */
/* 1. АНАЛИТИКА                                                               */
/* -------------------------------------------------------------------------- */

interface ProfileAnalyticsTabProps {
  deals: DealRecord[];
  rankInfo: RankProgress;
  monthlyGoal: number;
  onUpdateMonthlyGoal: (goal: number) => void;
  onNotify: (message: string) => void;
}

const GOAL_MIN = 50000;
const GOAL_MAX = 1500000;
const GOAL_STEP = 10000;
const GOAL_PRESETS = [200000, 350000, 500000, 1000000];

const STAGE_META: { id: DealStage; label: string }[] = [
  { id: 'new', label: 'Новые' },
  { id: 'contacted', label: 'Написал' },
  { id: 'negotiation', label: 'Переговоры' },
  { id: 'in_progress', label: 'В работе' },
  { id: 'completed', label: 'Сдано' },
];

export const ProfileAnalyticsTab: React.FC<ProfileAnalyticsTabProps> = ({
  deals,
  rankInfo,
  monthlyGoal,
  onUpdateMonthlyGoal,
  onNotify,
}) => {
  const [goalDraft, setGoalDraft] = useState(String(monthlyGoal));

  const stats = useMemo(() => {
    const total = deals.length;
    const completed = deals.filter((d) => d.stage === 'completed');
    const active = deals.filter((d) => d.stage !== 'completed');

    const conversion = total > 0 ? Math.round((completed.length / total) * 100) : 0;

    const avgSource = completed.length > 0 ? completed : deals;
    const avgCheck =
      avgSource.length > 0
        ? Math.round(avgSource.reduce((acc, d) => acc + d.amount, 0) / avgSource.length)
        : 0;

    const pipelineSum = active.reduce((acc, d) => acc + d.amount, 0);

    const byStage = STAGE_META.map((st) => {
      const items = deals.filter((d) => d.stage === st.id);
      const sum = items.reduce((acc, d) => acc + d.amount, 0);
      const share = total > 0 ? Math.round((items.length / total) * 100) : 0;
      return { ...st, count: items.length, sum, share };
    });

    return {
      total,
      completedCount: completed.length,
      conversion,
      avgCheck,
      pipelineSum,
      byStage,
    };
  }, [deals]);

  const safeGoal = Math.min(GOAL_MAX, Math.max(GOAL_MIN, monthlyGoal));
  const goalPercent = Math.min(100, Math.round((rankInfo.monthlyIncome / safeGoal) * 100));
  const sliderFillPercent = ((safeGoal - GOAL_MIN) / (GOAL_MAX - GOAL_MIN)) * 100;
  const remaining = Math.max(0, safeGoal - rankInfo.monthlyIncome);

  const handleSliderChange = (value: number) => {
    const clamped = Math.min(GOAL_MAX, Math.max(GOAL_MIN, Math.round(value / GOAL_STEP) * GOAL_STEP));
    setGoalDraft(String(clamped));
    onUpdateMonthlyGoal(clamped);
  };

  const handleApplyGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Math.min(
      GOAL_MAX,
      Math.max(GOAL_MIN, Math.round((Number(goalDraft) || 350000) / GOAL_STEP) * GOAL_STEP)
    );
    setGoalDraft(String(numeric));
    onUpdateMonthlyGoal(numeric);
    onNotify(`Цель на месяц обновлена: ${formatRub(numeric)}`);
  };

  return (
    <div className="space-y-6">
      {/* Top 3 Monochrome Glass KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="vesper-glass vesper-glass-hover rounded-2xl p-5">
          <p className="text-[12px] text-neutral-400">Конверсия в закрытую сделку</p>
          <p className="mt-2 font-mono text-[28px] font-bold tabular-nums text-white">
            {stats.conversion}%
          </p>
          <p className="mt-1 text-[12px] text-neutral-500">
            Сдано {stats.completedCount} из {stats.total} сделок
          </p>
        </div>

        <div className="vesper-glass vesper-glass-hover rounded-2xl p-5">
          <p className="text-[12px] text-neutral-400">Средний чек</p>
          <p className="mt-2 font-mono text-[28px] font-bold tabular-nums text-white">
            {formatRub(stats.avgCheck)}
          </p>
          <p className="mt-1 text-[12px] text-neutral-500">
            По {stats.completedCount > 0 ? 'сданным проектам' : 'текущей воронке'}
          </p>
        </div>

        <div className="vesper-glass vesper-glass-hover rounded-2xl p-5">
          <p className="text-[12px] text-neutral-400">Потенциал активных сделок</p>
          <p className="mt-2 font-mono text-[28px] font-bold tabular-nums text-white">
            {formatRub(stats.pipelineSum)}
          </p>
          <p className="mt-1 text-[12px] text-neutral-500">
            На этапах «Написал», «Переговоры» и «В работе»
          </p>
        </div>
      </div>

      {/* Interactive Monthly Goal Slider Card */}
      <div className="vesper-glass rounded-3xl p-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <div className="flex items-center gap-2 text-[12.5px] font-medium text-neutral-400">
              <Target className="h-4 w-4 text-white" />
              <span>Цель на месяц</span>
              <span className="font-mono text-[11.5px] text-neutral-500">
                · выполнено {goalPercent}%
              </span>
            </div>
            <div className="mt-2 flex flex-wrap items-baseline gap-3">
              <span className="font-mono text-[26px] font-bold tabular-nums text-white">
                {formatRub(rankInfo.monthlyIncome)}
              </span>
              <span className="font-mono text-[14px] tabular-nums text-neutral-400">
                из {formatRub(safeGoal)}
              </span>
            </div>
          </div>

          <form onSubmit={handleApplyGoal} className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 rounded-xl border border-white/[0.1] bg-black/50 px-3 py-1.5">
              <span className="text-[12px] text-neutral-500">Цель:</span>
              <input
                type="number"
                min={GOAL_MIN}
                max={GOAL_MAX}
                step={GOAL_STEP}
                value={goalDraft}
                onChange={(e) => setGoalDraft(e.target.value)}
                aria-label="Сумма цели на месяц в рублях"
                className="w-28 bg-transparent font-mono text-[13.5px] font-medium tabular-nums text-white focus:outline-none"
              />
              <span className="font-mono text-[12px] text-neutral-500">₽</span>
            </div>
            <button
              type="submit"
              className="h-9 rounded-xl bg-white px-3.5 text-[12.5px] font-semibold text-black transition-colors hover:bg-neutral-200 active:scale-[0.98]"
            >
              Задать
            </button>
          </form>
        </div>

        {/* Interactive Range Slider (50 000 ₽ – 1 500 000 ₽, step 10 000 ₽) */}
        <div className="mt-6">
          <div className="relative flex h-6 items-center">
            <div className="pointer-events-none relative h-2.5 w-full overflow-hidden rounded-full bg-white/[0.09] shadow-[inset_0_1px_2px_rgba(0,0,0,0.45)]">
              <div
                className="h-full rounded-full bg-white transition-[width] duration-75"
                style={{ width: `${sliderFillPercent}%` }}
              />
            </div>
            <input
              type="range"
              min={GOAL_MIN}
              max={GOAL_MAX}
              step={GOAL_STEP}
              value={safeGoal}
              onChange={(e) => handleSliderChange(Number(e.target.value))}
              aria-label="Ползунок цели на месяц от 50 000 до 1 500 000 рублей"
              className="vesper-range-slider absolute inset-0 h-full w-full cursor-pointer"
            />
          </div>

          <div className="mt-2 flex items-center justify-between font-mono text-[11px] tabular-nums text-neutral-500">
            <span>50 000 ₽</span>
            <span className="hidden sm:inline">500 000 ₽</span>
            <span className="hidden sm:inline">1 000 000 ₽</span>
            <span>1 500 000 ₽</span>
          </div>
        </div>

        <div className="mt-4 flex flex-col justify-between gap-3 border-t border-white/[0.07] pt-4 sm:flex-row sm:items-center">
          <p className="text-[12.5px] text-neutral-400">
            {remaining > 0
              ? `До выполнения цели осталось ${formatRub(remaining)} (${goalPercent}%)`
              : 'Цель на месяц выполнена — отличный темп!'}
          </p>

          <div className="flex flex-wrap items-center gap-1.5">
            {GOAL_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => handleSliderChange(preset)}
                className={`rounded-lg border px-2.5 py-1 font-mono text-[11.5px] tabular-nums transition-colors ${
                  safeGoal === preset
                    ? 'border-white/30 bg-white text-black font-semibold'
                    : 'border-white/[0.09] bg-white/[0.04] text-neutral-400 hover:border-white/[0.18] hover:text-white'
                }`}
              >
                {(preset / 1000).toFixed(0)} тыс. ₽
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Funnel Stage Distribution */}
      <div className="vesper-glass rounded-3xl p-6">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-[16px] font-semibold text-white">
            Распределение сделок по этапам
          </h2>
          <span className="font-mono text-[12px] text-neutral-500">
            Всего: {stats.total}
          </span>
        </div>

        <div className="mt-5 space-y-4">
          {stats.byStage.map((row) => (
            <div key={row.id}>
              <div className="flex items-center justify-between text-[13px]">
                <span className="font-medium text-neutral-200">{row.label}</span>
                <div className="flex items-center gap-3 font-mono text-[12.5px] tabular-nums">
                  <span className="text-neutral-400">{formatRub(row.sum)}</span>
                  <span className="w-16 text-right text-white">
                    {row.count} ({row.share}%)
                  </span>
                </div>
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.07]">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    row.id === 'completed' ? 'bg-white' : 'bg-white/45'
                  }`}
                  style={{ width: `${row.count > 0 ? Math.max(6, row.share) : 0}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. КАЛЬКУЛЯТОР КП                                                          */
/* -------------------------------------------------------------------------- */

interface ProfileCalculatorTabProps {
  profile: UserProfile;
  onNotify: (message: string) => void;
}

interface ProjectTypeOption {
  id: 'landing' | 'multipage' | 'catalog';
  title: string;
  subtitle: string;
  price: number;
  days: number;
}

interface AddonModule {
  id: string;
  label: string;
  detail: string;
  price: number;
  days: number;
}

const PROJECT_TYPES: ProjectTypeOption[] = [
  {
    id: 'landing',
    title: 'Лендинг',
    subtitle: 'Продающая посадочная страница под одну ключевую услугу или акцию',
    price: 90000,
    days: 7,
  },
  {
    id: 'multipage',
    title: 'Многостраничный сайт',
    subtitle: 'Главная, услуги, кейсы, команда, контакты и удобная запись',
    price: 170000,
    days: 15,
  },
  {
    id: 'catalog',
    title: 'Каталог / Интернет-магазин',
    subtitle: 'Фильтры, карточки товаров, корзина и онлайн-заявка',
    price: 260000,
    days: 22,
  },
];

const ADDON_MODULES: AddonModule[] = [
  {
    id: 'quiz',
    label: 'Квиз-форма расчёта стоимости',
    detail: 'Интерактивный подбор услуги и сбор горячих контактов',
    price: 25000,
    days: 2,
  },
  {
    id: 'crm_wa',
    label: 'Интеграция с WhatsApp и CRM',
    detail: 'Мгновенная отправка заявок в WhatsApp, Telegram, amoCRM / Битрикс24',
    price: 30000,
    days: 3,
  },
  {
    id: 'seo',
    label: 'Адаптив + базовое SEO',
    detail: 'Мобильная оптимизация, мета-теги, Яндекс.Метрика и скорость загрузки',
    price: 20000,
    days: 2,
  },
  {
    id: 'copywriting',
    label: 'Структура и тексты под ключ',
    detail: 'Интервью, прототип смыслов и редактура офферов на основе отзывов',
    price: 25000,
    days: 3,
  },
];

export const ProfileCalculatorTab: React.FC<ProfileCalculatorTabProps> = ({
  profile,
  onNotify,
}) => {
  const [clientName, setClientName] = useState('');
  const [selectedTypeId, setSelectedTypeId] = useState<ProjectTypeOption['id']>('landing');
  const [selectedAddons, setSelectedAddons] = useState<string[]>(['quiz', 'crm_wa', 'seo']);
  const [copiedQuote, setCopiedQuote] = useState(false);

  const projectType = PROJECT_TYPES.find((p) => p.id === selectedTypeId) ?? PROJECT_TYPES[0];
  const activeAddons = ADDON_MODULES.filter((a) => selectedAddons.includes(a.id));

  const totalPrice =
    projectType.price + activeAddons.reduce((sum, mod) => sum + mod.price, 0);
  const totalDays =
    projectType.days + activeAddons.reduce((sum, mod) => sum + mod.days, 0);
  const prepay = Math.round(totalPrice * 0.5);

  const toggleAddon = (id: string) => {
    setSelectedAddons((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleCopyProposal = async () => {
    const header = clientName.trim()
      ? `Предварительная смета для «${clientName.trim()}»`
      : 'Предварительная смета на разработку сайта';

    const lines = [
      header,
      '',
      `Формат проекта: ${projectType.title} — ${formatRub(projectType.price)} (${projectType.days} р.д.)`,
      ...(activeAddons.length > 0
        ? [
            'Дополнительные модули:',
            ...activeAddons.map((m) => `• ${m.label} — ${formatRub(m.price)}`),
          ]
        : []),
      '',
      `Итого стоимость: ${formatRub(totalPrice)}`,
      `Ориентировочный срок: ${totalDays} рабочих дней`,
      `Условия оплаты: 50% старт (${formatRub(prepay)}) / 50% после запуска`,
      '',
      `Подготовил: ${profile.name} (${profile.senderRole})${
        profile.portfolioUrl ? ` · ${profile.portfolioUrl}` : ''
      }`,
    ];

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedQuote(true);
      onNotify('Смета скопирована — можно отправлять клиенту');
      window.setTimeout(() => setCopiedQuote(false), 1800);
    } catch {
      onNotify('Не удалось скопировать смету');
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.25fr_0.95fr] lg:items-start">
      {/* Left: Configurator */}
      <div className="vesper-glass space-y-5 rounded-3xl p-6">
        <div>
          <label className="block text-[12px] font-medium text-neutral-400">
            Клиент (необязательно — подставится в заголовок сметы)
          </label>
          <input
            type="text"
            value={clientName}
            onChange={(e) => setClientName(e.target.value)}
            placeholder="Например, название компании клиента"
            className="mt-2 h-10 w-full rounded-xl border border-white/[0.1] bg-black/50 px-3.5 text-[13.5px] text-white placeholder:text-neutral-500 focus:border-white/30 focus:outline-none"
          />
        </div>

        {/* Project Type */}
        <div>
          <p className="text-[12px] font-medium text-neutral-400">1. Тип проекта</p>
          <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {PROJECT_TYPES.map((option) => {
              const active = option.id === selectedTypeId;
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setSelectedTypeId(option.id)}
                  className={`flex flex-col justify-between rounded-2xl border p-4 text-left transition-all active:scale-[0.98] ${
                    active
                      ? 'border-white/35 bg-white text-black'
                      : 'border-white/[0.09] bg-white/[0.03] text-white hover:border-white/[0.2] hover:bg-white/[0.06]'
                  }`}
                >
                  <div>
                    <p className="font-display text-[14.5px] font-semibold">{option.title}</p>
                    <p
                      className={`mt-1 text-[12px] leading-snug ${
                        active ? 'text-neutral-700' : 'text-neutral-400'
                      }`}
                    >
                      {option.subtitle}
                    </p>
                  </div>
                  <div className="mt-4 flex items-center justify-between font-mono text-[12px] tabular-nums">
                    <span className="font-semibold">{formatRub(option.price)}</span>
                    <span className={active ? 'text-neutral-700' : 'text-neutral-500'}>
                      {option.days} дн.
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Addon Modules */}
        <div>
          <p className="text-[12px] font-medium text-neutral-400">2. Дополнительные модули</p>
          <div className="mt-2.5 space-y-2">
            {ADDON_MODULES.map((mod) => {
              const checked = selectedAddons.includes(mod.id);
              return (
                <button
                  key={mod.id}
                  type="button"
                  onClick={() => toggleAddon(mod.id)}
                  className={`flex w-full items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left transition-all active:scale-[0.99] ${
                    checked
                      ? 'border-white/[0.22] bg-white/[0.07]'
                      : 'border-white/[0.08] bg-white/[0.02] hover:border-white/[0.16] hover:bg-white/[0.04]'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <span
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                        checked
                          ? 'border-white bg-white text-black'
                          : 'border-white/25 bg-transparent text-transparent'
                      }`}
                    >
                      <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
                    </span>
                    <div>
                      <p className="text-[13.5px] font-medium text-white">{mod.label}</p>
                      <p className="mt-0.5 text-[12px] text-neutral-400">{mod.detail}</p>
                    </div>
                  </div>

                  <div className="shrink-0 text-right font-mono text-[12.5px] tabular-nums">
                    <p className="font-medium text-white">+{formatRub(mod.price)}</p>
                    <p className="text-[11px] text-neutral-500">+{mod.days} дн.</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right: Client Proposal Card */}
      <aside className="vesper-glass rounded-3xl p-6 lg:sticky lg:top-20">
        <div className="border-b border-white/[0.08] pb-4">
          <p className="text-[11.5px] text-neutral-400">Коммерческое предложение</p>
          <h3 className="mt-1 font-display text-[19px] font-bold text-white">
            {clientName.trim() ? `Смета для «${clientName.trim()}»` : 'Расчёт проекта'}
          </h3>
        </div>

        <div className="mt-4 divide-y divide-white/[0.07] text-[13.5px]">
          <div className="flex items-center justify-between gap-2 py-2.5">
            <span className="text-neutral-200">{projectType.title}</span>
            <span className="font-mono tabular-nums text-white">
              {formatRub(projectType.price)}
            </span>
          </div>
          {activeAddons.map((mod) => (
            <div key={mod.id} className="flex items-center justify-between gap-2 py-2.5">
              <span className="text-neutral-300">{mod.label}</span>
              <span className="font-mono tabular-nums text-neutral-200">
                {formatRub(mod.price)}
              </span>
            </div>
          ))}
        </div>

        <div className="mt-4 space-y-2 rounded-2xl border border-white/[0.09] bg-black/50 p-4">
          <div className="flex items-baseline justify-between">
            <span className="text-[13px] text-neutral-400">Итоговая стоимость</span>
            <span className="font-mono text-[22px] font-bold tabular-nums text-white">
              {formatRub(totalPrice)}
            </span>
          </div>
          <div className="flex items-center justify-between text-[12.5px] text-neutral-400">
            <span>Срок реализации</span>
            <span className="font-mono tabular-nums text-neutral-200">
              {totalDays} рабочих дн.
            </span>
          </div>
          <div className="flex items-center justify-between text-[12.5px] text-neutral-400">
            <span>Оплата 50 / 50</span>
            <span className="font-mono tabular-nums text-neutral-300">
              {formatRub(prepay)} старт
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={handleCopyProposal}
          className="mt-5 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-white px-4 text-[13.5px] font-semibold text-black transition-colors hover:bg-neutral-200 active:scale-[0.98]"
        >
          {copiedQuote ? (
            <>
              <Check className="h-4 w-4 text-emerald-600" />
              Смета скопирована
            </>
          ) : (
            <>
              <Copy className="h-4 w-4" />
              Скопировать смету для клиента
            </>
          )}
        </button>
      </aside>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 3. ВИЗИТКА                                                                 */
/* -------------------------------------------------------------------------- */

interface ProfileBusinessCardTabProps {
  profile: UserProfile;
  rankInfo: RankProgress;
  completedPortfolio: DealRecord[];
  onNotify: (message: string) => void;
}

export const ProfileBusinessCardTab: React.FC<ProfileBusinessCardTabProps> = ({
  profile,
  rankInfo,
  completedPortfolio,
  onNotify,
}) => {
  const [copiedLink, setCopiedLink] = useState(false);

  const cardUrl = `https://vesperx.ru/@${profile.username || 'developer'}`;
  const initials = profile.name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  const handleCopyCardLink = async () => {
    try {
      await navigator.clipboard.writeText(cardUrl);
      setCopiedLink(true);
      onNotify('Ссылка на визитку скопирована');
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      onNotify('Не удалось скопировать ссылку');
    }
  };

  return (
    <div className="mx-auto max-w-[880px]">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[13.5px] text-neutral-400">
            Превью вашей публичной страницы-визитки для отправки клиентам в мессенджерах.
          </p>
        </div>

        <button
          type="button"
          onClick={handleCopyCardLink}
          className="inline-flex h-9.5 items-center gap-2 rounded-xl bg-white px-4 text-[13px] font-semibold text-black transition-colors hover:bg-neutral-200 active:scale-[0.98]"
        >
          {copiedLink ? (
            <>
              <Check className="h-4 w-4 text-emerald-600" />
              Ссылка скопирована
            </>
          ) : (
            <>
              <Link2 className="h-4 w-4" />
              Скопировать ссылку на визитку
            </>
          )}
        </button>
      </div>

      {/* Public Card Preview Frame */}
      <article className="vesper-glass overflow-hidden rounded-3xl">
        {/* Subtle Browser Bar */}
        <div className="flex items-center justify-between border-b border-white/[0.08] bg-black/45 px-5 py-3">
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
            <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
            <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
          </div>
          <span className="inline-flex items-center gap-1.5 font-mono text-[11.5px] text-neutral-400">
            <Globe className="h-3 w-3" />
            {cardUrl.replace(/^https?:\/\//, '')}
          </span>
          <span className="text-[11px] text-neutral-500">VesperX ID</span>
        </div>

        <div className="p-6 sm:p-8">
          {/* Developer Identity */}
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
            <div className="flex items-center gap-4">
              <div className="relative h-18 w-18 shrink-0 overflow-hidden rounded-full border border-white/[0.18] bg-neutral-900">
                <div className="absolute inset-0 flex items-center justify-center font-display text-[20px] font-bold text-white">
                  {initials || 'V'}
                </div>
                <img
                  src={profile.avatarUrl}
                  alt={profile.name}
                  referrerPolicy="no-referrer"
                  className="relative z-10 h-full w-full object-cover"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).style.display = 'none';
                  }}
                />
              </div>

              <div>
                <h2 className="font-display text-[22px] font-bold tracking-[-0.02em] text-white">
                  {profile.name}
                </h2>
                <p className="mt-0.5 text-[14px] text-neutral-300 capitalize">
                  {profile.senderRole}
                </p>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12.5px] text-neutral-400">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-neutral-500" />
                    {profile.city}
                  </span>
                  <span aria-hidden="true" className="text-neutral-600">
                    ·
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono text-white">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Ур. {rankInfo.level} · {rankInfo.rankTitle}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <a
                href={profile.telegramUrl || `https://t.me/${profile.username}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-white/[0.1] bg-white/[0.05] px-3.5 text-[13px] font-medium text-white transition-colors hover:border-white/[0.2] hover:bg-white/[0.1]"
              >
                <TelegramLogo className="h-4 w-4 text-[#29A9EB]" />
                Telegram
              </a>
              <button
                type="button"
                onClick={handleCopyCardLink}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-white/[0.1] bg-white/[0.05] px-3.5 text-[13px] font-medium text-white transition-colors hover:border-white/[0.2] hover:bg-white/[0.1]"
              >
                <WhatsAppLogo className="h-4 w-4 text-[#25D366]" />
                WhatsApp
              </button>
              <a
                href="https://web.max.ru"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.04] px-3.5 text-[13px] font-medium text-white transition-colors hover:border-white/[0.18] hover:bg-white/[0.09]"
              >
                <MaxLogo className="h-4 w-4" />
                MAX
              </a>
            </div>
          </div>

          {/* Verified Cases inside Business Card */}
          <div className="mt-8 border-t border-white/[0.08] pt-6">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-[15px] font-semibold text-white">
                Подтверждённые запуски ({completedPortfolio.length})
              </h3>
              {profile.portfolioUrl && (
                <a
                  href={profile.portfolioUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-mono text-[12px] text-neutral-400 hover:text-white"
                >
                  {profile.portfolioUrl.replace(/^https?:\/\//, '')}
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </a>
              )}
            </div>

            {completedPortfolio.length === 0 ? (
              <p className="mt-4 text-[13px] text-neutral-500">
                Добавьте первый сданный сайт во вкладке «Портфолио», чтобы он отобразился в вашей визитке.
              </p>
            ) : (
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {completedPortfolio.map((proj) => (
                  <a
                    key={proj.businessId}
                    href={proj.liveUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-black/45 p-4 transition-colors hover:border-white/[0.2]"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-[11.5px] text-neutral-500">
                        <span>
                          {proj.nicheLabel} · {proj.city}
                        </span>
                        <ArrowUpRight className="h-3.5 w-3.5 text-neutral-500 transition-colors group-hover:text-white" />
                      </div>
                      <p className="mt-1.5 font-display text-[15px] font-semibold text-white">
                        {proj.clientName}
                      </p>
                      {proj.note && (
                        <p className="mt-1 line-clamp-2 text-[12.5px] text-neutral-400">
                          {proj.note}
                        </p>
                      )}
                    </div>
                    <div className="mt-3 flex items-center justify-between border-t border-white/[0.07] pt-2.5 font-mono text-[11.5px] text-neutral-400">
                      <span className="truncate">{proj.liveUrl?.replace(/^https?:\/\//, '')}</span>
                      <span className="shrink-0 text-neutral-300">
                        {proj.durationDays ?? 14} дн.
                      </span>
                    </div>
                  </a>
                ))}
              </div>
            )}
          </div>
        </div>
      </article>
    </div>
  );
};
