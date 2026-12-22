import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Globe,
  Link2,
  RotateCcw,
  Target,
} from 'lucide-react';
import { CaseStudy, DealRecord, DealStage, UserProfile } from '../types';
import {
  CALCULATOR_ADDONS,
  CalculatorMode,
  getDefaultCalculatorState,
  getServicePackagesForCard,
  getTierBasePrice,
  getTierDays,
  loadSavedCalculatorState,
  PROJECT_TIERS,
  ProjectTierId,
  saveCalculatorState,
} from '../utils/calculatorPrefs';
import { formatRub, RankProgress } from '../utils/vesperHelpers';
import { useLanguage } from '../contexts/LanguageContext';
import { getCityLabel, getDealStageLabel } from '../utils/i18n';
import { VesperIdCard, VesperIdProject } from './VesperIdCard';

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
  const { language, copy } = useLanguage();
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
    onNotify(
      language === 'en'
        ? `Monthly goal updated: ${formatRub(numeric)}`
        : `Цель на месяц обновлена: ${formatRub(numeric)}`
    );
  };

  return (
    <div className="space-y-6">
      {/* Top 3 Monochrome Glass KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="vesper-glass vesper-glass-hover rounded-2xl p-5">
          <p className="text-[12px] text-neutral-400">{copy.analytics.conversionTitle}</p>
          <p className="mt-2 font-mono text-[28px] font-bold tabular-nums text-white">
            {stats.conversion}%
          </p>
          <p className="mt-1 text-[12px] text-neutral-500">
            {language === 'en'
              ? `${stats.completedCount} closed out of ${stats.total} deals`
              : `Сдано ${stats.completedCount} из ${stats.total} сделок`}
          </p>
        </div>

        <div className="vesper-glass vesper-glass-hover rounded-2xl p-5">
          <p className="text-[12px] text-neutral-400">{copy.analytics.avgCheckTitle}</p>
          <p className="mt-2 font-mono text-[28px] font-bold tabular-nums text-white">
            {formatRub(stats.avgCheck)}
          </p>
          <p className="mt-1 text-[12px] text-neutral-500">
            {language === 'en'
              ? stats.completedCount > 0
                ? 'Across completed projects'
                : 'Across current pipeline'
              : `По ${stats.completedCount > 0 ? 'сданным проектам' : 'текущей воронке'}`}
          </p>
        </div>

        <div className="vesper-glass vesper-glass-hover rounded-2xl p-5">
          <p className="text-[12px] text-neutral-400">{copy.analytics.pipelineTitle}</p>
          <p className="mt-2 font-mono text-[28px] font-bold tabular-nums text-white">
            {formatRub(stats.pipelineSum)}
          </p>
          <p className="mt-1 text-[12px] text-neutral-500">
            {language === 'en'
              ? 'In Contacted, Negotiation & In progress'
              : 'На этапах «Написал», «Переговоры» и «В работе»'}
          </p>
        </div>
      </div>

      {/* Interactive Monthly Goal Slider Card */}
      <div className="vesper-glass rounded-3xl p-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <div className="flex items-center gap-2 text-[12.5px] font-medium text-neutral-400">
              <Target className="h-4 w-4 text-white" />
              <span>{copy.analytics.monthlyGoalTitle}</span>
              <span className="font-mono text-[11.5px] text-neutral-500">
                · {copy.analytics.donePercent} {goalPercent}%
              </span>
            </div>
            <div className="mt-2 flex flex-wrap items-baseline gap-3">
              <span className="font-mono text-[26px] font-bold tabular-nums text-white">
                {formatRub(rankInfo.monthlyIncome)}
              </span>
              <span className="font-mono text-[14px] tabular-nums text-neutral-400">
                {copy.analytics.fromWord} {formatRub(safeGoal)}
              </span>
            </div>
          </div>

          <form onSubmit={handleApplyGoal} className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 rounded-xl border border-white/[0.1] bg-black/50 px-3 py-1.5">
              <span className="text-[12px] text-neutral-500">{copy.analytics.goalInputLabel}</span>
              <input
                type="number"
                min={GOAL_MIN}
                max={GOAL_MAX}
                step={GOAL_STEP}
                value={goalDraft}
                onChange={(e) => setGoalDraft(e.target.value)}
                aria-label={copy.analytics.monthlyGoalTitle}
                className="w-28 bg-transparent font-mono text-[13.5px] font-medium tabular-nums text-white focus:outline-none"
              />
              <span className="font-mono text-[12px] text-neutral-500">₽</span>
            </div>
            <button
              type="submit"
              className="h-9 rounded-xl bg-white px-3.5 text-[12.5px] font-semibold text-black transition-colors hover:bg-neutral-200 active:scale-[0.98]"
            >
              {copy.analytics.applyGoalBtn}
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
              aria-label={copy.analytics.monthlyGoalTitle}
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
              ? language === 'en'
                ? `${formatRub(remaining)} remaining to hit your goal (${goalPercent}%)`
                : `До выполнения цели осталось ${formatRub(remaining)} (${goalPercent}%)`
              : language === 'en'
                ? 'Monthly goal achieved — great momentum!'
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
                {(preset / 1000).toFixed(0)} {language === 'en' ? 'k ₽' : 'тыс. ₽'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Funnel Stage Distribution */}
      <div className="vesper-glass rounded-3xl p-6">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-[16px] font-semibold text-white">
            {copy.analytics.funnelTitle}
          </h2>
          <span className="font-mono text-[12px] text-neutral-500">
            {copy.analytics.totalLabel}: {stats.total}
          </span>
        </div>

        <div className="mt-5 space-y-4">
          {stats.byStage.map((row) => (
            <div key={row.id}>
              <div className="flex items-center justify-between text-[13px]">
                <span className="font-medium text-neutral-200">
                  {getDealStageLabel(row.id, language)}
                </span>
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
/* 2. КАЛЬКУЛЯТОР ЦЕНЫ                                                        */
/* -------------------------------------------------------------------------- */

interface ProfileCalculatorTabProps {
  profile: UserProfile;
  onNotify: (message: string) => void;
}

export const ProfileCalculatorTab: React.FC<ProfileCalculatorTabProps> = ({
  profile,
  onNotify,
}) => {
  const { language, copy } = useLanguage();
  const [initialState] = useState(() => loadSavedCalculatorState(profile.id));
  const [mode, setMode] = useState<CalculatorMode>(initialState.mode);
  const [clientName, setClientName] = useState<string>(initialState.clientName);
  const [selectedTypeId, setSelectedTypeId] = useState<ProjectTierId>(initialState.selectedTypeId);
  const [customBasePrices, setCustomBasePrices] = useState<Partial<Record<ProjectTierId, number>>>(
    initialState.customBasePrices
  );
  const [selectedAddons, setSelectedAddons] = useState<string[]>(initialState.selectedAddons);
  const [copiedQuote, setCopiedQuote] = useState(false);

  // Sync from localStorage if profile.id settles after initial render
  useEffect(() => {
    if (!profile.id) return;
    const loaded = loadSavedCalculatorState(profile.id);
    setMode(loaded.mode);
    setClientName(loaded.clientName);
    setSelectedTypeId(loaded.selectedTypeId);
    setCustomBasePrices(loaded.customBasePrices);
    setSelectedAddons(loaded.selectedAddons);
  }, [profile.id]);

  // Auto-persist every change in localStorage
  useEffect(() => {
    saveCalculatorState(profile.id, {
      mode,
      selectedTypeId,
      customBasePrices,
      selectedAddons,
      clientName,
    });
  }, [profile.id, mode, selectedTypeId, customBasePrices, selectedAddons, clientName]);

  const projectTier = PROJECT_TIERS.find((p) => p.id === selectedTypeId) ?? PROJECT_TIERS[0];
  const presetPrice = getTierBasePrice(projectTier, mode);
  const basePrice =
    typeof customBasePrices[selectedTypeId] === 'number'
      ? (customBasePrices[selectedTypeId] as number)
      : presetPrice;
  const baseDays = getTierDays(projectTier, mode);

  const activeAddons = CALCULATOR_ADDONS.filter((a) => selectedAddons.includes(a.id)).map(
    (mod) => ({
      ...mod,
      price: mode === 'experienced' ? mod.experiencedPrice : mod.startPrice,
    })
  );

  const addonsSum = activeAddons.reduce((sum, mod) => sum + mod.price, 0);
  const totalPrice = basePrice + addonsSum;
  const totalDays = baseDays + activeAddons.reduce((sum, mod) => sum + mod.days, 0);
  const prepay = Math.round(totalPrice * 0.5);

  const handleModeSwitch = (nextMode: CalculatorMode) => {
    if (nextMode === mode) return;
    setMode(nextMode);
    // Reset custom price overrides when intentionally switching Start <-> Experienced tiers
    setCustomBasePrices({});
  };

  const handleBasePriceInput = (raw: string) => {
    const cleaned = raw.replace(/[^\d]/g, '');
    const numeric = cleaned === '' ? 0 : Math.max(0, Math.min(5000000, Number(cleaned)));
    setCustomBasePrices((prev) => ({
      ...prev,
      [selectedTypeId]: numeric,
    }));
  };

  const handleResetBasePrice = () => {
    setCustomBasePrices((prev) => {
      const next = { ...prev };
      delete next[selectedTypeId];
      return next;
    });
  };

  const handleResetAll = () => {
    const def = getDefaultCalculatorState();
    setMode(def.mode);
    setSelectedTypeId(def.selectedTypeId);
    setCustomBasePrices({});
    setSelectedAddons(def.selectedAddons);
    setClientName('');
    onNotify(
      language === 'en'
        ? 'Price calculator reset to starter rates'
        : 'Калькулятор цены сброшен к стартовым чекам'
    );
  };

  const toggleAddon = (id: string) => {
    setSelectedAddons((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleCopyProposal = async () => {
    const isEn = language === 'en';
    const header = clientName.trim()
      ? isEn
        ? `Price estimate for "${clientName.trim()}"`
        : `Расчёт стоимости для «${clientName.trim()}»`
      : isEn
        ? 'Preliminary website cost estimate'
        : 'Предварительный расчёт стоимости сайта';

    const lines = isEn
      ? [
          header,
          '',
          `Project format: ${projectTier.titleEn} — ${formatRub(basePrice)} (${baseDays} business days)`,
          ...(activeAddons.length > 0
            ? [
                'Add-on modules:',
                ...activeAddons.map((m) => `• ${m.labelEn} — ${formatRub(m.price)}`),
              ]
            : []),
          '',
          `Total price: ${formatRub(totalPrice)}`,
          `Estimated timeline: ${totalDays} business days`,
          `Payment terms: 50% upfront (${formatRub(prepay)}) / 50% on launch`,
          '',
          `Prepared by: ${profile.name} (${profile.senderRole})${
            profile.portfolioUrl ? ` · ${profile.portfolioUrl}` : ''
          }`,
        ]
      : [
          header,
          '',
          `Формат проекта: ${projectTier.title} — ${formatRub(basePrice)} (${baseDays} р.д.)`,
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
      onNotify(
        isEn
          ? 'Estimate copied — ready to send to the client'
          : 'Расчёт цены скопирован — можно отправлять клиенту'
      );
      window.setTimeout(() => setCopiedQuote(false), 1800);
    } catch {
      onNotify(isEn ? 'Failed to copy estimate' : 'Не удалось скопировать расчёт');
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.25fr_0.95fr] lg:items-start">
      {/* Left: Configurator */}
      <div className="vesper-glass space-y-5 rounded-3xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
          <div>
            <h2 className="font-display text-[17px] font-bold text-white">
              {copy.calculator.title}
            </h2>
            <p className="mt-0.5 text-[12.5px] text-neutral-400">
              {copy.calculator.subtitle}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div
              role="group"
              aria-label={copy.calculator.title}
              className="inline-flex rounded-xl border border-[#27272a] bg-[#09090b] p-1"
            >
              <button
                type="button"
                onClick={() => handleModeSwitch('start')}
                className={`rounded-lg px-3 py-1 text-[12px] font-medium transition-colors ${
                  mode === 'start'
                    ? 'bg-white font-semibold text-black'
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                {copy.calculator.modeStart}
              </button>
              <button
                type="button"
                onClick={() => handleModeSwitch('experienced')}
                className={`rounded-lg px-3 py-1 text-[12px] font-medium transition-colors ${
                  mode === 'experienced'
                    ? 'bg-white font-semibold text-black'
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                {copy.calculator.modeExperienced}
              </button>
            </div>

            <button
              type="button"
              onClick={handleResetAll}
              title={language === 'en' ? 'Reset calculation' : 'Сбросить расчёт'}
              className="inline-flex h-8.5 w-8.5 items-center justify-center rounded-xl border border-[#27272a] bg-[#09090b] text-neutral-400 transition-colors hover:border-white/25 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div>
          <label className="block text-[12px] font-medium text-neutral-400">
            {copy.calculator.clientLabel}
          </label>
          <input
            type="text"
            value={clientName}
            onChange={(e) => setClientName(e.target.value)}
            placeholder={copy.calculator.clientPlaceholder}
            className="mt-2 h-10 w-full rounded-xl border border-white/[0.1] bg-black/50 px-3.5 text-[13.5px] text-white placeholder:text-neutral-500 focus:border-white/30 focus:outline-none"
          />
        </div>

        {/* Project Type (4 accessible tiers) */}
        <div>
          <p className="text-[12px] font-medium text-neutral-400">
            {copy.calculator.projectTypeStep}
          </p>
          <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {PROJECT_TIERS.map((option) => {
              const active = option.id === selectedTypeId;
              const tierPreset = getTierBasePrice(option, mode);
              const tierPrice =
                typeof customBasePrices[option.id] === 'number'
                  ? (customBasePrices[option.id] as number)
                  : tierPreset;
              const tierDays = getTierDays(option, mode);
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
                    <p className="font-display text-[14.5px] font-semibold">
                      {language === 'en' ? option.titleEn : option.title}
                    </p>
                    <p
                      className={`mt-1 text-[12px] leading-snug ${
                        active ? 'text-neutral-700' : 'text-neutral-400'
                      }`}
                    >
                      {language === 'en' ? option.subtitleEn : option.subtitle}
                    </p>
                  </div>
                  <div className="mt-4 flex items-center justify-between font-mono text-[12.5px] tabular-nums">
                    <span className="font-semibold">{formatRub(tierPrice)}</span>
                    <span className={active ? 'text-neutral-700' : 'text-neutral-500'}>
                      {tierDays} {language === 'en' ? 'd' : 'дн.'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Editable Base Price Field */}
        <div className="rounded-2xl border border-[#27272a] bg-[#09090b]/85 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="calc-base-price"
              className="text-[12.5px] font-medium text-neutral-300"
            >
              {language === 'en'
                ? `Base price for "${projectTier.titleEn}"`
                : `Базовая цена за «${projectTier.title}»`}
            </label>
            {typeof customBasePrices[selectedTypeId] === 'number' &&
              customBasePrices[selectedTypeId] !== presetPrice && (
                <button
                  type="button"
                  onClick={handleResetBasePrice}
                  className="text-[11.5px] text-neutral-400 underline decoration-white/20 underline-offset-4 hover:text-white"
                >
                  {language === 'en'
                    ? `Reset to ${formatRub(presetPrice)}`
                    : `Вернуть ${formatRub(presetPrice)}`}
                </button>
              )}
          </div>
          <div className="mt-2 flex items-center gap-2 rounded-xl border border-white/[0.1] bg-[#121212] px-3.5 py-2 focus-within:border-white/30">
            <input
              id="calc-base-price"
              type="number"
              min={0}
              step={500}
              value={basePrice}
              onChange={(e) => handleBasePriceInput(e.target.value)}
              className="w-full bg-transparent font-mono text-[16px] font-bold tabular-nums text-white focus:outline-none"
            />
            <span className="font-mono text-[14px] text-neutral-400">₽</span>
          </div>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {[5000, 10000, 25000, 45000, 65000].map((quick) => (
              <button
                key={quick}
                type="button"
                onClick={() =>
                  setCustomBasePrices((prev) => ({ ...prev, [selectedTypeId]: quick }))
                }
                className={`rounded-lg border px-2.5 py-1 font-mono text-[11px] tabular-nums transition-colors ${
                  basePrice === quick
                    ? 'border-white/35 bg-white font-semibold text-black'
                    : 'border-[#27272a] bg-[#121212] text-neutral-400 hover:border-white/20 hover:text-white'
                }`}
              >
                {formatRub(quick)}
              </button>
            ))}
          </div>
        </div>

        {/* Addon Modules */}
        <div>
          <p className="text-[12px] font-medium text-neutral-400">{copy.calculator.addonsStep}</p>
          <div className="mt-2.5 space-y-2">
            {CALCULATOR_ADDONS.map((mod) => {
              const checked = selectedAddons.includes(mod.id);
              const modPrice = mode === 'experienced' ? mod.experiencedPrice : mod.startPrice;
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
                      <p className="text-[13.5px] font-medium text-white">
                        {language === 'en' ? mod.labelEn : mod.label}
                      </p>
                      <p className="mt-0.5 text-[12px] text-neutral-400">
                        {language === 'en' ? mod.detailEn : mod.detail}
                      </p>
                    </div>
                  </div>

                  <div className="shrink-0 text-right font-mono text-[12.5px] tabular-nums">
                    <p className="font-medium text-white">+{formatRub(modPrice)}</p>
                    <p className="text-[11px] text-neutral-500">
                      +{mod.days} {language === 'en' ? 'd' : 'дн.'}
                    </p>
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
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11.5px] text-neutral-400">{copy.calculator.summaryLabel}</p>
            <span className="rounded-md border border-[#27272a] bg-[#09090b] px-2 py-0.5 text-[10.5px] font-medium text-neutral-300">
              {mode === 'start' ? copy.calculator.modeStart : copy.calculator.modeExperienced}
            </span>
          </div>
          <h3 className="mt-1 font-display text-[19px] font-bold text-white">
            {clientName.trim()
              ? language === 'en'
                ? `Estimate for «${clientName.trim()}»`
                : `Смета для «${clientName.trim()}»`
              : copy.calculator.summaryHeading}
          </h3>
        </div>

        <div className="mt-4 divide-y divide-white/[0.07] text-[13.5px]">
          <div className="flex items-center justify-between gap-2 py-2.5">
            <span className="text-neutral-200">
              {language === 'en' ? projectTier.titleEn : projectTier.title}
            </span>
            <span className="font-mono tabular-nums text-white">
              {formatRub(basePrice)}
            </span>
          </div>
          {activeAddons.map((mod) => (
            <div key={mod.id} className="flex items-center justify-between gap-2 py-2.5">
              <span className="text-neutral-300">
                {language === 'en' ? mod.labelEn : mod.label}
              </span>
              <span className="font-mono tabular-nums text-neutral-200">
                {formatRub(mod.price)}
              </span>
            </div>
          ))}
        </div>

        <div className="mt-4 space-y-2 rounded-2xl border border-white/[0.09] bg-black/50 p-4">
          <div className="flex items-baseline justify-between">
            <span className="text-[13px] text-neutral-400">{copy.calculator.totalPriceLabel}</span>
            <span className="font-mono text-[22px] font-bold tabular-nums text-white">
              {formatRub(totalPrice)}
            </span>
          </div>
          <div className="flex items-center justify-between text-[12.5px] text-neutral-400">
            <span>{copy.calculator.timelineLabel}</span>
            <span className="font-mono tabular-nums text-neutral-200">
              {totalDays} {language === 'en' ? 'business days' : 'рабочих дн.'}
            </span>
          </div>
          <div className="flex items-center justify-between text-[12.5px] text-neutral-400">
            <span>{copy.calculator.prepayLabel}</span>
            <span className="font-mono tabular-nums text-neutral-300">
              {formatRub(prepay)} {language === 'en' ? 'upfront' : 'старт'}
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
              {copy.calculator.copiedQuoteBtn}
            </>
          ) : (
            <>
              <Copy className="h-4 w-4" />
              {copy.calculator.copyQuoteBtn}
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
  userCases?: CaseStudy[];
  onOpenPublicCard?: (username: string) => void;
  onOpenFounderCard?: () => void;
  onNotify: (message: string) => void;
}

export const ProfileBusinessCardTab: React.FC<ProfileBusinessCardTabProps> = ({
  profile,
  rankInfo,
  completedPortfolio,
  userCases = [],
  onOpenPublicCard,
  onOpenFounderCard,
  onNotify,
}) => {
  const { language, copy } = useLanguage();
  const [copiedLink, setCopiedLink] = useState(false);

  const cleanUsername = profile.username.trim().replace(/^@+/, '') || 'developer';
  const cardUrl = `https://vesperx.ru/@${cleanUsername}`;
  const shareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/@${cleanUsername}`
      : cardUrl;

  const projects = useMemo<VesperIdProject[]>(() => {
    const out: VesperIdProject[] = [];
    const seen = new Set<string>();
    const pushUnique = (item: VesperIdProject) => {
      const key = `${item.clientName.toLowerCase()}::${(item.liveUrl ?? '').toLowerCase()}`;
      if (seen.has(key)) return;
      seen.add(key);
      out.push(item);
    };

    completedPortfolio.forEach((proj) =>
      pushUnique({
        id: proj.businessId,
        clientName: proj.clientName,
        city: proj.city,
        nicheLabel: proj.nicheLabel,
        liveUrl: proj.liveUrl,
        previewImage: proj.previewImage,
        checkAmount: proj.amount,
        note: proj.note,
        durationLabel: `${proj.durationDays ?? 14} ${language === 'en' ? 'd' : 'дн.'}`,
      })
    );

    userCases
      .filter((c) => !c.isHidden)
      .forEach((c) =>
        pushUnique({
          id: `case-${c.id}`,
          clientName: c.clientName,
          city: c.city,
          nicheLabel: c.nicheLabel,
          liveUrl: c.liveUrl,
          previewImage: c.previewImage,
          checkAmount: c.checkAmount,
          note: c.resultMetric || c.format,
          durationLabel: c.duration,
        })
      );

    return out;
  }, [completedPortfolio, userCases, language]);

  const services = useMemo(() => getServicePackagesForCard(profile.id), [profile.id]);

  const handleCopyCardLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      onNotify(copy.card.copiedLinkBtn);
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      onNotify(language === 'en' ? 'Failed to copy link' : 'Не удалось скопировать ссылку');
    }
  };

  return (
    <div className="mx-auto max-w-[880px]">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[13.5px] text-neutral-400">
            {copy.card.previewDesc}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onOpenPublicCard && (
            <button
              type="button"
              onClick={() => onOpenPublicCard(cleanUsername)}
              className="inline-flex h-9.5 items-center gap-1.5 rounded-xl border border-white/[0.12] bg-white/[0.05] px-3.5 text-[13px] font-medium text-white transition-colors hover:border-white/[0.24] hover:bg-white/[0.1] active:scale-[0.98]"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              {copy.card.openCardBtn}
            </button>
          )}

          <button
            type="button"
            onClick={handleCopyCardLink}
            className="inline-flex h-9.5 items-center gap-2 rounded-xl bg-white px-4 text-[13px] font-semibold text-black transition-colors hover:bg-neutral-200 active:scale-[0.98]"
          >
            {copiedLink ? (
              <>
                <Check className="h-4 w-4 text-emerald-600" />
                {copy.card.copiedLinkBtn}
              </>
            ) : (
              <>
                <Link2 className="h-4 w-4" />
                {copy.card.copyLinkBtn}
              </>
            )}
          </button>
        </div>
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

        <VesperIdCard
          data={{
            name: profile.name,
            username: cleanUsername,
            role: profile.senderRole,
            city: getCityLabel(profile.city, language),
            level: rankInfo.level,
            rankTitle: rankInfo.rankTitle,
            avatarUrl: profile.avatarUrl,
            bannerUrl: profile.bannerUrl,
            bio: profile.bio,
            telegramUrl: profile.telegramUrl,
            portfolioUrl: profile.portfolioUrl,
            isVerified: Boolean(profile.isVerified ?? profile.badges?.includes('verified')),
            isPro: Boolean(profile.isPro),
            customBadge: profile.customBadge,
            services,
          }}
          projects={projects}
          cardUrl={shareUrl}
          onOpenFounderCard={onOpenFounderCard}
        />
      </article>
    </div>
  );
};
