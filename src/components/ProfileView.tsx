import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  BarChart3,
  Briefcase,
  Calculator,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileText,
  FolderCheck,
  Heart,
  IdCard,
  Link2,
  Loader2,
  LogOut,
  MapPin,
  Plus,
  Settings,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  Business,
  CustomScript,
  DealRecord,
  DealStage,
  ProfileTab,
  UserProfile,
} from '../types';
import {
  exportFavoritesToCsv,
  formatRub,
  RANK_LADDER,
  RankProgress,
  validatePortfolioSubmission,
  XP_PER_VERIFIED_SITE,
} from '../utils/vesperHelpers';
import { STATUS_META } from '../data/businesses';
import { CompanyLogo } from './BrandIcons';
import {
  ProfileAnalyticsTab,
  ProfileBusinessCardTab,
  ProfileCalculatorTab,
} from './ProfileExtras';

interface ProfileViewProps {
  profile: UserProfile;
  rankInfo: RankProgress;
  businesses: Business[];
  favorites: string[];
  deals: Record<string, DealRecord>;
  customScripts: CustomScript[];
  onToggleFavorite: (businessId: string) => void;
  onAddBusinessToDeals: (business: Business) => void;
  onUpdateDealStage: (businessId: string, stage: DealStage) => void;
  onUpdateDealAmount: (businessId: string, amount: number) => void;
  onCompleteDealVerified: (params: {
    businessId: string;
    clientName: string;
    city: string;
    nicheLabel: string;
    liveUrl: string;
    amount: number;
    durationDays?: number;
    note?: string;
  }) => void;
  onRemoveDeal: (businessId: string) => void;
  onAddCustomScript: (title: string, category: 'outreach' | 'objection', body: string) => void;
  onDeleteCustomScript: (id: string) => void;
  onUpdateProfile: (patch: Partial<UserProfile>) => void | Promise<{ error?: string }>;
  onSignOut: () => void;
  onNotify: (message: string) => void;
}

const DEAL_STAGES: { id: DealStage; label: string }[] = [
  { id: 'contacted', label: 'Написал' },
  { id: 'negotiation', label: 'Переговоры' },
  { id: 'in_progress', label: 'В работе' },
  { id: 'completed', label: 'Сдано' },
];

export const ProfileView: React.FC<ProfileViewProps> = ({
  profile,
  rankInfo,
  businesses,
  favorites,
  deals,
  customScripts,
  onToggleFavorite,
  onAddBusinessToDeals,
  onUpdateDealStage,
  onUpdateDealAmount,
  onCompleteDealVerified,
  onRemoveDeal,
  onAddCustomScript,
  onDeleteCustomScript,
  onUpdateProfile,
  onSignOut,
  onNotify,
}) => {
  const [activeTab, setActiveTab] = useState<ProfileTab>('deals');

  const [completingId, setCompletingId] = useState<string | null>(null);
  const [completeClientName, setCompleteClientName] = useState('');
  const [completeUrl, setCompleteUrl] = useState('');
  const [completeAmount, setCompleteAmount] = useState('');
  const [completeDuration, setCompleteDuration] = useState('14');
  const [completeError, setCompleteError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);

  const [showAddPortfolio, setShowAddPortfolio] = useState(false);
  const [pfClient, setPfClient] = useState('');
  const [pfCity, setPfCity] = useState(profile.city);
  const [pfNiche, setPfNiche] = useState('Локальный бизнес');
  const [pfUrl, setPfUrl] = useState('');
  const [pfAmount, setPfAmount] = useState('150000');
  const [pfDays, setPfDays] = useState('14');
  const [pfNote, setPfNote] = useState('');
  const [pfError, setPfError] = useState<string | null>(null);

  const [newScriptTitle, setNewScriptTitle] = useState('');
  const [newScriptCategory, setNewScriptCategory] = useState<'outreach' | 'objection'>('outreach');
  const [newScriptBody, setNewScriptBody] = useState('');
  const [copiedScriptId, setCopiedScriptId] = useState<string | null>(null);

  const [formName, setFormName] = useState(profile.name);
  const [formUsername, setFormUsername] = useState(profile.username);
  const [formCity, setFormCity] = useState(profile.city);
  const [formRole, setFormRole] = useState(profile.senderRole);
  const [formPortfolio, setFormPortfolio] = useState(profile.portfolioUrl);
  const [formAvatar, setFormAvatar] = useState(profile.avatarUrl);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setFormName(profile.name);
    setFormUsername(profile.username);
    setFormCity(profile.city);
    setFormRole(profile.senderRole);
    setFormPortfolio(profile.portfolioUrl);
    setFormAvatar(profile.avatarUrl);
  }, [
    profile.name,
    profile.username,
    profile.city,
    profile.senderRole,
    profile.portfolioUrl,
    profile.avatarUrl,
  ]);

  const businessMap = useMemo(() => {
    const map = new Map<string, Business>();
    businesses.forEach((b) => map.set(b.id, b));
    return map;
  }, [businesses]);

  const favoriteBusinesses = useMemo(
    () =>
      favorites
        .map((id) => businessMap.get(id))
        .filter((b): b is Business => Boolean(b)),
    [favorites, businessMap]
  );

  const allDealsList = useMemo(
    () =>
      Object.values(deals).sort(
        (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      ),
    [deals]
  );

  const completedPortfolio = useMemo(
    () => allDealsList.filter((d) => d.stage === 'completed' && Boolean(d.liveUrl)),
    [allDealsList]
  );

  const openCompleteFormForDeal = (deal: DealRecord) => {
    setCompletingId(deal.businessId);
    setCompleteClientName(deal.clientName);
    setCompleteUrl(deal.liveUrl ?? '');
    setCompleteAmount(String(deal.amount || 140000));
    setCompleteDuration(String(deal.durationDays ?? 14));
    setCompleteError(null);
  };

  const handleConfirmDealCompletion = (deal: DealRecord) => {
    const check = validatePortfolioSubmission({
      rawUrl: completeUrl,
      clientName: completeClientName,
      existingDeals: deals,
      currentBusinessId: deal.businessId,
    });
    if (!check.valid || !check.normalizedUrl) {
      setCompleteError(check.error ?? 'Проверьте данные сдачи проекта.');
      return;
    }

    setCompleteError(null);
    setVerifying(true);
    window.setTimeout(() => {
      onCompleteDealVerified({
        businessId: deal.businessId,
        clientName: completeClientName,
        city: deal.city,
        nicheLabel: deal.nicheLabel,
        liveUrl: check.normalizedUrl!,
        amount: Number(completeAmount) || deal.amount,
        durationDays: Math.max(1, Number(completeDuration) || 14),
        note: deal.note,
      });
      setVerifying(false);
      setCompletingId(null);
      onNotify(`Проект подтверждён! +${XP_PER_VERIFIED_SITE} XP начислено и кейс опубликован.`);
    }, 450);
  };

  const handleSubmitStandalonePortfolio = (e: React.FormEvent) => {
    e.preventDefault();
    const check = validatePortfolioSubmission({
      rawUrl: pfUrl,
      clientName: pfClient,
      existingDeals: deals,
    });
    if (!check.valid || !check.normalizedUrl) {
      setPfError(check.error ?? 'Проверьте название клиента и ссылку https://');
      return;
    }

    setPfError(null);
    setVerifying(true);
    window.setTimeout(() => {
      onCompleteDealVerified({
        businessId: `custom-${Date.now()}`,
        clientName: pfClient,
        city: pfCity || profile.city,
        nicheLabel: pfNiche || 'Локальный бизнес',
        liveUrl: check.normalizedUrl!,
        amount: Number(pfAmount) || 120000,
        durationDays: Math.max(1, Number(pfDays) || 14),
        note: pfNote.trim() || 'Разработка и запуск современного сайта',
      });
      setVerifying(false);
      setShowAddPortfolio(false);
      setPfClient('');
      setPfUrl('');
      setPfNote('');
      onNotify(`Сайт добавлен в портфолио и «Кейсы» (+${XP_PER_VERIFIED_SITE} XP)`);
    }, 450);
  };

  const handleCreateScript = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newScriptTitle.trim() || !newScriptBody.trim()) {
      onNotify('Заполните название и текст скрипта');
      return;
    }
    onAddCustomScript(newScriptTitle, newScriptCategory, newScriptBody);
    setNewScriptTitle('');
    setNewScriptBody('');
    onNotify('Скрипт сохранён');
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await onUpdateProfile({
      name: formName.trim() || profile.name,
      username:
        formUsername
          .trim()
          .replace(/^@/, '')
          .toLowerCase()
          .replace(/[^a-z0-9_]/g, '') || profile.username,
      city: formCity.trim() || profile.city,
      senderRole: formRole.trim() || profile.senderRole,
      portfolioUrl: formPortfolio.trim(),
      avatarUrl: formAvatar.trim(),
    });
    if (res && res.error) {
      onNotify(res.error);
      return;
    }
    setSavedNotice(true);
    onNotify('Настройки профиля сохранены в облаке');
    window.setTimeout(() => setSavedNotice(false), 1800);
  };

  const handleExportCsv = () => {
    if (favoriteBusinesses.length === 0) {
      onNotify('В избранном пока нет компаний');
      return;
    }
    exportFavoritesToCsv(favoriteBusinesses);
    onNotify(`Экспортировано ${favoriteBusinesses.length} компаний в CSV`);
  };

  const tabs: { id: ProfileTab; label: string; count?: number; icon: React.ReactNode }[] = [
    { id: 'deals', label: 'Сделки', count: allDealsList.length, icon: <Briefcase className="h-4 w-4" /> },
    { id: 'favorites', label: 'Избранное', count: favoriteBusinesses.length, icon: <Heart className="h-4 w-4" /> },
    { id: 'my_scripts', label: 'Мои скрипты', count: customScripts.length, icon: <FileText className="h-4 w-4" /> },
    { id: 'portfolio', label: 'Портфолио', count: completedPortfolio.length, icon: <FolderCheck className="h-4 w-4" /> },
    { id: 'analytics', label: 'Аналитика', icon: <BarChart3 className="h-4 w-4" /> },
    { id: 'calculator', label: 'Калькулятор КП', icon: <Calculator className="h-4 w-4" /> },
    { id: 'card', label: 'Визитка', icon: <IdCard className="h-4 w-4" /> },
    { id: 'settings', label: 'Настройки', icon: <Settings className="h-4 w-4" /> },
  ];

  const initials = profile.name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <div className="mx-auto max-w-[1160px] px-4 pb-16 pt-8 sm:px-6 lg:px-8">
      {/* Telegram-Style Profile Header + Monthly Income + 10-Rank XP Bar */}
      <section className="vesper-glass rounded-3xl p-6 sm:p-7">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          {/* Identity */}
          <div className="flex items-center gap-4">
            <div className="relative h-18 w-18 shrink-0 overflow-hidden rounded-full border border-white/[0.16] bg-neutral-900">
              <div className="absolute inset-0 flex items-center justify-center font-display text-[20px] font-bold text-white">
                {initials || 'V'}
              </div>
              {profile.avatarUrl && (
                <img
                  src={profile.avatarUrl}
                  alt={profile.name}
                  referrerPolicy="no-referrer"
                  className="relative z-10 h-full w-full object-cover"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).style.display = 'none';
                  }}
                />
              )}
            </div>

            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="font-display text-[23px] font-bold tracking-[-0.02em] text-white sm:text-[26px]">
                  {profile.name}
                </h1>
                <span className="font-mono text-[12.5px] font-medium text-neutral-300">
                  Ур. {rankInfo.level} · {rankInfo.rankTitle}
                </span>
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-neutral-400">
                <span className="font-mono text-neutral-300">@{profile.username}</span>
                <span aria-hidden="true" className="text-neutral-600">
                  ·
                </span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-neutral-500" />
                  {profile.city}
                </span>
                <span aria-hidden="true" className="text-neutral-600">
                  ·
                </span>
                <span>{profile.joinedLabel}</span>
              </div>
              <button
                type="button"
                onClick={onSignOut}
                className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-[12px] font-medium text-neutral-400 transition-colors hover:border-white/[0.18] hover:bg-white/[0.08] hover:text-white active:scale-[0.98]"
              >
                <LogOut className="h-3.5 w-3.5" />
                Выйти из аккаунта
              </button>
            </div>
          </div>

          {/* Right Metrics: Monthly Income + XP Progress */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-stretch">
            <div className="rounded-2xl border border-white/[0.08] bg-black/45 px-5 py-3.5 sm:min-w-[200px]">
              <p className="text-[12px] text-neutral-400">Доход за месяц</p>
              <p className="mt-1 font-mono text-[22px] font-bold tabular-nums text-white">
                {formatRub(rankInfo.monthlyIncome)}
              </p>
              <p className="mt-0.5 text-[11.5px] text-neutral-500">По закрытым сделкам</p>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-black/45 px-5 py-3.5 sm:w-[310px]">
              <div className="flex items-center justify-between text-[12px]">
                <span className="font-medium text-neutral-200">
                  Ранг {rankInfo.level} из {RANK_LADDER.length}
                </span>
                <span className="font-mono tabular-nums text-white">
                  {rankInfo.xp}{' '}
                  {rankInfo.nextRankTitle ? `/ ${rankInfo.nextRankXp} XP` : 'XP (Макс.)'}
                </span>
              </div>

              <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.1]">
                <div
                  className="h-full rounded-full bg-white transition-all duration-500"
                  style={{ width: `${Math.max(5, rankInfo.progressPercent)}%` }}
                />
              </div>

              <p className="mt-2 text-[11.5px] text-neutral-400">
                {rankInfo.nextRankTitle
                  ? `До ранга «${rankInfo.nextRankTitle}»: +${XP_PER_VERIFIED_SITE} XP за каждый сданный сайт`
                  : 'Достигнут высший ранг «Агентство»'}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Profile Tabs */}
      <div className="no-scrollbar mt-6 flex items-center gap-1.5 overflow-x-auto border-b border-white/[0.08] pb-3">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-[13.5px] font-medium whitespace-nowrap shrink-0 transition-all active:scale-[0.98] ${
                isActive
                  ? 'bg-white text-black'
                  : 'text-neutral-400 hover:bg-white/[0.06] hover:text-white'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
              {typeof tab.count === 'number' && (
                <span
                  className={`font-mono text-[11.5px] tabular-nums ${
                    isActive ? 'text-neutral-700' : 'text-neutral-500'
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB CONTENT */}
      <div className="mt-6">
        {/* 1. СДЕЛКИ */}
        {activeTab === 'deals' && (
          <div className="space-y-3">
            {allDealsList.length === 0 ? (
              <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-12 text-center backdrop-blur-2xl">
                <p className="font-display text-[16px] font-semibold text-white">
                  Сделок пока нет
                </p>
                <p className="mt-1 text-[13.5px] text-neutral-400">
                  Нажмите «В сделки» в ИИ-ассистенте на экране «Поиск», чтобы начать вести клиента.
                </p>
              </div>
            ) : (
              allDealsList.map((deal) => {
                const isCompleting = completingId === deal.businessId;
                return (
                  <div
                    key={deal.businessId}
                    className="vesper-glass vesper-glass-hover rounded-2xl p-5"
                  >
                    <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-display text-[16px] font-semibold text-white">
                            {deal.clientName}
                          </h3>
                          <span className="text-[12.5px] text-neutral-400">
                            {deal.city} · {deal.nicheLabel}
                          </span>
                        </div>
                        {deal.note && (
                          <p className="mt-1 text-[13px] text-neutral-300">{deal.note}</p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <div className="flex items-center gap-1.5 rounded-xl border border-white/[0.09] bg-black/50 px-3 py-1.5">
                          <span className="text-[11.5px] text-neutral-500">Чек:</span>
                          <input
                            type="number"
                            min={0}
                            step={5000}
                            value={deal.amount}
                            onChange={(e) =>
                              onUpdateDealAmount(deal.businessId, Number(e.target.value) || 0)
                            }
                            aria-label="Сумма чека в рублях"
                            className="w-24 bg-transparent font-mono text-[13px] font-medium tabular-nums text-white focus:outline-none"
                          />
                          <span className="font-mono text-[12px] text-neutral-500">₽</span>
                        </div>

                        <div className="inline-flex items-center gap-0.5 rounded-xl border border-white/[0.09] bg-black/50 p-1">
                          {DEAL_STAGES.map((st) => {
                            const active = deal.stage === st.id && !isCompleting;
                            return (
                              <button
                                key={st.id}
                                type="button"
                                onClick={() => {
                                  if (st.id === 'completed') {
                                    if (deal.stage === 'completed' && deal.liveUrl) return;
                                    openCompleteFormForDeal(deal);
                                  } else {
                                    setCompletingId(null);
                                    onUpdateDealStage(deal.businessId, st.id);
                                  }
                                }}
                                className={`rounded-lg px-2.5 py-1 text-[12px] font-medium whitespace-nowrap transition-colors ${
                                  active
                                    ? st.id === 'completed'
                                      ? 'bg-emerald-500/20 text-emerald-300'
                                      : 'bg-white text-black'
                                    : st.id === 'completed' && isCompleting
                                      ? 'bg-emerald-500/20 text-emerald-300'
                                      : 'text-neutral-400 hover:text-white'
                                }`}
                              >
                                {st.label}
                              </button>
                            );
                          })}
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            onRemoveDeal(deal.businessId);
                            onNotify(`Сделка «${deal.clientName}» удалена`);
                          }}
                          aria-label="Удалить сделку"
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-neutral-500 transition-colors hover:bg-white/[0.06] hover:text-rose-400"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    {deal.stage === 'completed' && deal.liveUrl && (
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] pt-3 text-[12.5px]">
                        <a
                          href={deal.liveUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 font-mono text-neutral-300 hover:text-white"
                        >
                          <Link2 className="h-3.5 w-3.5" />
                          {deal.liveUrl}
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </a>
                        <span className="inline-flex items-center gap-1 font-mono text-emerald-300">
                          <ShieldCheck className="h-3.5 w-3.5" />+
                          {deal.xpAwarded ?? XP_PER_VERIFIED_SITE} XP подтверждено
                        </span>
                      </div>
                    )}

                    {isCompleting && (
                      <div className="mt-4 rounded-2xl border border-white/[0.14] bg-black/60 p-4">
                        <p className="text-[13px] font-medium text-white">
                          Подтверждение сдачи сайта (+{XP_PER_VERIFIED_SITE} XP и публикация в «Кейсы»)
                        </p>
                        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                          <input
                            type="text"
                            value={completeClientName}
                            onChange={(e) => setCompleteClientName(e.target.value)}
                            placeholder="Название клиента"
                            className="h-10 rounded-xl border border-white/[0.1] bg-white/[0.04] px-3 text-[13px] text-white placeholder:text-neutral-500 focus:border-white/30 focus:outline-none"
                          />
                          <input
                            type="text"
                            value={completeUrl}
                            onChange={(e) => {
                              setCompleteUrl(e.target.value);
                              if (completeError) setCompleteError(null);
                            }}
                            placeholder="https://client-site.ru"
                            className="h-10 rounded-xl border border-white/[0.1] bg-white/[0.04] px-3 font-mono text-[13px] text-white placeholder:text-neutral-500 focus:border-white/30 focus:outline-none"
                          />
                          <input
                            type="number"
                            min={0}
                            value={completeAmount}
                            onChange={(e) => setCompleteAmount(e.target.value)}
                            placeholder="Чек в ₽"
                            className="h-10 rounded-xl border border-white/[0.1] bg-white/[0.04] px-3 font-mono text-[13px] text-white placeholder:text-neutral-500 focus:border-white/30 focus:outline-none"
                          />
                          <input
                            type="number"
                            min={1}
                            value={completeDuration}
                            onChange={(e) => setCompleteDuration(e.target.value)}
                            placeholder="Срок (дней)"
                            className="h-10 rounded-xl border border-white/[0.1] bg-white/[0.04] px-3 font-mono text-[13px] text-white placeholder:text-neutral-500 focus:border-white/30 focus:outline-none"
                          />
                        </div>
                        {completeError && (
                          <p className="mt-2 text-[12.5px] text-rose-400">{completeError}</p>
                        )}
                        <div className="mt-3 flex items-center gap-2">
                          <button
                            type="button"
                            disabled={verifying}
                            onClick={() => handleConfirmDealCompletion(deal)}
                            className="inline-flex h-9 items-center gap-2 rounded-xl bg-white px-4 text-[13px] font-semibold text-black transition-colors hover:bg-neutral-200 active:scale-[0.98] disabled:opacity-60"
                          >
                            {verifying ? (
                              <>
                                <Loader2 className="h-4 w-4 animate-spin" />
                                Проверяем ссылку...
                              </>
                            ) : (
                              <>
                                <CheckCircle2 className="h-4 w-4" />
                                Подтвердить сдачу
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => setCompletingId(null)}
                            className="h-9 rounded-xl px-3 text-[12.5px] text-neutral-400 hover:text-white"
                          >
                            Отмена
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* 2. ИЗБРАННОЕ (+ CSV Export) */}
        {activeTab === 'favorites' && (
          <div>
            <div className="mb-4 flex items-center justify-between gap-3">
              <p className="text-[13.5px] text-neutral-400">
                Сохранённые компании из «Поиска» и «Волны».
              </p>
              <button
                type="button"
                onClick={handleExportCsv}
                disabled={favoriteBusinesses.length === 0}
                className="inline-flex h-9 items-center gap-2 rounded-xl border border-white/[0.12] bg-white/[0.06] px-3.5 text-[13px] font-medium text-white transition-all hover:border-white/[0.22] hover:bg-white/[0.12] active:scale-[0.98] disabled:opacity-40"
              >
                <Download className="h-4 w-4 text-neutral-300" />
                Экспорт в CSV
              </button>
            </div>

            {favoriteBusinesses.length === 0 ? (
              <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-12 text-center backdrop-blur-2xl">
                <p className="font-display text-[16px] font-semibold text-white">
                  Избранное пусто
                </p>
                <p className="mt-1 text-[13.5px] text-neutral-400">
                  Отмечайте перспективные компании сердечком, чтобы собрать базу для прозвона.
                </p>
              </div>
            ) : (
              <div className="vesper-glass divide-y divide-white/[0.07] overflow-hidden rounded-2xl">
                {favoriteBusinesses.map((biz) => (
                  <div
                    key={biz.id}
                    className="flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center"
                  >
                    <div className="flex min-w-0 items-center gap-3.5">
                      <CompanyLogo monogram={biz.monogram} name={biz.name} size="sm" />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-display text-[15px] font-semibold text-white">
                            {biz.name}
                          </span>
                          <span className="text-[12.5px] text-neutral-400">
                            {biz.city} · {STATUS_META[biz.status].label}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-[13px] text-neutral-400">
                          {biz.taskSummary}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          onAddBusinessToDeals(biz);
                          onNotify(`«${biz.name}» добавлена в сделки`);
                        }}
                        className="h-8.5 rounded-lg border border-white/[0.12] bg-white/[0.06] px-3 text-[12px] font-medium text-white transition-colors hover:bg-white/[0.12] active:scale-[0.98]"
                      >
                        В сделки
                      </button>
                      <a
                        href={biz.yandexMapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-8.5 items-center gap-1 rounded-lg border border-white/[0.09] px-2.5 text-[12px] text-neutral-400 hover:border-white/[0.2] hover:text-white"
                      >
                        Карты
                        <ArrowUpRight className="h-3 w-3" />
                      </a>
                      <button
                        type="button"
                        onClick={() => onToggleFavorite(biz.id)}
                        aria-label="Убрать из избранного"
                        className="flex h-8.5 w-8.5 items-center justify-center rounded-lg text-rose-400 hover:bg-white/[0.06]"
                      >
                        <Heart className="h-4 w-4 fill-rose-400" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 3. МОИ СКРИПТЫ */}
        {activeTab === 'my_scripts' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_1.35fr] lg:items-start">
            <form
              onSubmit={handleCreateScript}
              className="vesper-glass rounded-2xl p-5"
            >
              <h2 className="font-display text-[16px] font-semibold text-white">
                Новый шаблон
              </h2>
              <div className="mt-4 space-y-3">
                <input
                  type="text"
                  value={newScriptTitle}
                  onChange={(e) => setNewScriptTitle(e.target.value)}
                  placeholder="Название (например, Заход в стоматологии)"
                  className="h-10 w-full rounded-xl border border-white/[0.1] bg-black/50 px-3.5 text-[13.5px] text-white placeholder:text-neutral-500 focus:border-white/30 focus:outline-none"
                />
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setNewScriptCategory('outreach')}
                    className={`flex-1 rounded-lg py-1.5 text-[12.5px] font-medium transition-colors ${
                      newScriptCategory === 'outreach'
                        ? 'bg-white text-black'
                        : 'border border-white/[0.1] text-neutral-400 hover:text-white'
                    }`}
                  >
                    Первое сообщение
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewScriptCategory('objection')}
                    className={`flex-1 rounded-lg py-1.5 text-[12.5px] font-medium transition-colors ${
                      newScriptCategory === 'objection'
                        ? 'bg-white text-black'
                        : 'border border-white/[0.1] text-neutral-400 hover:text-white'
                    }`}
                  >
                    Возражение
                  </button>
                </div>
                <textarea
                  rows={5}
                  value={newScriptBody}
                  onChange={(e) => setNewScriptBody(e.target.value)}
                  placeholder="Текст вашего шаблона..."
                  className="w-full resize-none rounded-xl border border-white/[0.1] bg-black/50 p-3.5 text-[13.5px] text-white placeholder:text-neutral-500 focus:border-white/30 focus:outline-none"
                />
                <button
                  type="submit"
                  className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-white text-[13.5px] font-semibold text-black transition-colors hover:bg-neutral-200 active:scale-[0.98]"
                >
                  <Plus className="h-4 w-4" />
                  Сохранить скрипт
                </button>
              </div>
            </form>

            <div className="space-y-3">
              {customScripts.length === 0 ? (
                <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-10 text-center text-[13.5px] text-neutral-400 backdrop-blur-2xl">
                  У вас пока нет личных скриптов. Создайте свой слева или сохраните готовый из раздела «Скрипты».
                </div>
              ) : (
                customScripts.map((script) => (
                  <div
                    key={script.id}
                    className="vesper-glass vesper-glass-hover rounded-2xl p-5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="text-[11.5px] font-medium text-neutral-400">
                          {script.category === 'outreach' ? 'Первое сообщение' : 'Возражение'}
                        </span>
                        <h3 className="mt-0.5 font-display text-[15.5px] font-semibold text-white">
                          {script.title}
                        </h3>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await navigator.clipboard.writeText(script.body);
                              setCopiedScriptId(script.id);
                              onNotify('Скрипт скопирован');
                              window.setTimeout(() => setCopiedScriptId(null), 1600);
                            } catch {
                              onNotify('Не удалось скопировать');
                            }
                          }}
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/[0.1] bg-white/[0.05] px-2.5 text-[12px] text-neutral-200 hover:bg-white/[0.12] hover:text-white active:scale-[0.98]"
                        >
                          {copiedScriptId === script.id ? (
                            <Check className="h-3.5 w-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                          Копировать
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteCustomScript(script.id)}
                          aria-label="Удалить скрипт"
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-neutral-500 hover:bg-white/[0.06] hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="mt-2.5 text-[13.5px] leading-relaxed text-neutral-300">
                      {script.body}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* 4. ПОРТФОЛИО */}
        {activeTab === 'portfolio' && (
          <div>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[13.5px] text-neutral-400">
                  Каждый сданный сайт проходит проверку ссылки{' '}
                  <span className="font-mono text-white">https://</span>, названия клиента и уникальности домена — после этого начисляется{' '}
                  <span className="font-mono text-emerald-300">+{XP_PER_VERIFIED_SITE} XP</span> и кейс попадает в «Кейсы».
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowAddPortfolio((prev) => !prev);
                  setPfError(null);
                }}
                className="inline-flex h-9.5 items-center gap-1.5 rounded-xl bg-white px-4 text-[13px] font-semibold text-black transition-colors hover:bg-neutral-200 active:scale-[0.98] whitespace-nowrap"
              >
                <Plus className="h-4 w-4" />
                Сдать проект
              </button>
            </div>

            {showAddPortfolio && (
              <form
                onSubmit={handleSubmitStandalonePortfolio}
                className="mb-6 rounded-2xl border border-white/[0.14] bg-white/[0.04] p-5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.1)] backdrop-blur-2xl"
              >
                <h3 className="font-display text-[15.5px] font-semibold text-white">
                  Добавить подтверждённый сданный сайт
                </h3>
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <input
                    type="text"
                    value={pfClient}
                    onChange={(e) => setPfClient(e.target.value)}
                    placeholder="Название клиента *"
                    className="h-10 rounded-xl border border-white/[0.1] bg-black/50 px-3 text-[13px] text-white placeholder:text-neutral-500 focus:border-white/30 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={pfUrl}
                    onChange={(e) => {
                      setPfUrl(e.target.value);
                      if (pfError) setPfError(null);
                    }}
                    placeholder="https://client-site.ru *"
                    className="h-10 rounded-xl border border-white/[0.1] bg-black/50 px-3 font-mono text-[13px] text-white placeholder:text-neutral-500 focus:border-white/30 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={pfCity}
                    onChange={(e) => setPfCity(e.target.value)}
                    placeholder="Город"
                    className="h-10 rounded-xl border border-white/[0.1] bg-black/50 px-3 text-[13px] text-white placeholder:text-neutral-500 focus:border-white/30 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={pfNiche}
                    onChange={(e) => setPfNiche(e.target.value)}
                    placeholder="Ниша (например, Стоматология)"
                    className="h-10 rounded-xl border border-white/[0.1] bg-black/50 px-3 text-[13px] text-white placeholder:text-neutral-500 focus:border-white/30 focus:outline-none"
                  />
                  <input
                    type="number"
                    min={0}
                    value={pfAmount}
                    onChange={(e) => setPfAmount(e.target.value)}
                    placeholder="Итоговый чек (₽)"
                    className="h-10 rounded-xl border border-white/[0.1] bg-black/50 px-3 font-mono text-[13px] text-white placeholder:text-neutral-500 focus:border-white/30 focus:outline-none"
                  />
                  <input
                    type="number"
                    min={1}
                    value={pfDays}
                    onChange={(e) => setPfDays(e.target.value)}
                    placeholder="Срок (дней)"
                    className="h-10 rounded-xl border border-white/[0.1] bg-black/50 px-3 font-mono text-[13px] text-white placeholder:text-neutral-500 focus:border-white/30 focus:outline-none"
                  />
                </div>
                <input
                  type="text"
                  value={pfNote}
                  onChange={(e) => setPfNote(e.target.value)}
                  placeholder="Кратко: что сделали (например, Лендинг + калькулятор и запись в WhatsApp)"
                  className="mt-3 h-10 w-full rounded-xl border border-white/[0.1] bg-black/50 px-3 text-[13px] text-white placeholder:text-neutral-500 focus:border-white/30 focus:outline-none"
                />
                {pfError && <p className="mt-2.5 text-[12.5px] text-rose-400">{pfError}</p>}
                <div className="mt-4 flex items-center gap-2">
                  <button
                    type="submit"
                    disabled={verifying}
                    className="inline-flex h-9 items-center gap-2 rounded-xl bg-white px-4 text-[13px] font-semibold text-black hover:bg-neutral-200 active:scale-[0.98] disabled:opacity-60"
                  >
                    {verifying ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Проверяем уникальность...
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="h-4 w-4" />
                        Подтвердить и получить +{XP_PER_VERIFIED_SITE} XP
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAddPortfolio(false)}
                    className="h-9 px-3 text-[12.5px] text-neutral-400 hover:text-white"
                  >
                    Отмена
                  </button>
                </div>
              </form>
            )}

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {completedPortfolio.map((proj) => (
                <div
                  key={proj.businessId}
                  className="vesper-glass vesper-glass-hover rounded-2xl p-5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-display text-[16px] font-semibold text-white">
                        {proj.clientName}
                      </h3>
                      <p className="text-[12.5px] text-neutral-400">
                        {proj.city} · {proj.nicheLabel}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 font-mono text-[12px] font-semibold text-emerald-300">
                      <ShieldCheck className="h-3.5 w-3.5" />+
                      {proj.xpAwarded ?? XP_PER_VERIFIED_SITE} XP
                    </span>
                  </div>

                  {proj.note && (
                    <p className="mt-2.5 text-[13.5px] leading-relaxed text-neutral-300">
                      {proj.note}
                    </p>
                  )}

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] pt-3.5 text-[12.5px]">
                    <a
                      href={proj.liveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 font-mono text-neutral-300 hover:text-white"
                    >
                      <Link2 className="h-3.5 w-3.5" />
                      {proj.liveUrl}
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </a>
                    <span className="font-mono font-semibold tabular-nums text-white">
                      {formatRub(proj.amount)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 5. АНАЛИТИКА */}
        {activeTab === 'analytics' && (
          <ProfileAnalyticsTab
            deals={allDealsList}
            rankInfo={rankInfo}
            monthlyGoal={profile.monthlyGoal ?? 350000}
            onChangeMonthlyGoal={(goal) => onUpdateProfile({ monthlyGoal: goal })}
            onNotify={onNotify}
          />
        )}

        {/* 6. КАЛЬКУЛЯТОР КП */}
        {activeTab === 'calculator' && (
          <ProfileCalculatorTab profile={profile} onNotify={onNotify} />
        )}

        {/* 7. ВИЗИТКА */}
        {activeTab === 'card' && (
          <ProfileBusinessCardTab
            profile={profile}
            rankInfo={rankInfo}
            completedPortfolio={completedPortfolio}
            onNotify={onNotify}
          />
        )}

        {/* 8. НАСТРОЙКИ */}
        {activeTab === 'settings' && (
          <form
            onSubmit={handleSaveSettings}
            className="vesper-glass max-w-[660px] rounded-2xl p-6"
          >
            <h2 className="font-display text-[17px] font-semibold text-white">
              Настройки профиля и автоподстановки
            </h2>
            <p className="mt-1 text-[13px] text-neutral-400">
              Имя, специализация и ссылка на портфолио автоматически подставляются в офферы ИИ-ассистента.
            </p>

            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-[12px] font-medium text-neutral-400">
                  Имя и фамилия
                </label>
                <input
                  type="text"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-xl border border-white/[0.1] bg-black/50 px-3.5 text-[13.5px] text-white focus:border-white/30 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[12px] font-medium text-neutral-400">Username</label>
                <div className="relative mt-1.5">
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-[13.5px] text-neutral-500">
                    @
                  </span>
                  <input
                    type="text"
                    value={formUsername}
                    onChange={(e) => setFormUsername(e.target.value.replace(/^@/, ''))}
                    className="h-10 w-full rounded-xl border border-white/[0.1] bg-black/50 pl-8 pr-3.5 font-mono text-[13px] text-white focus:border-white/30 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[12px] font-medium text-neutral-400">Город</label>
                <input
                  type="text"
                  value={formCity}
                  onChange={(e) => setFormCity(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-xl border border-white/[0.1] bg-black/50 px-3.5 text-[13.5px] text-white focus:border-white/30 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[12px] font-medium text-neutral-400">
                  Ссылка на портфолио (в офферы)
                </label>
                <input
                  type="text"
                  value={formPortfolio}
                  onChange={(e) => setFormPortfolio(e.target.value)}
                  placeholder="https://my-studio.ru"
                  className="mt-1.5 h-10 w-full rounded-xl border border-white/[0.1] bg-black/50 px-3.5 font-mono text-[13px] text-white focus:border-white/30 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[12px] font-medium text-neutral-400">
                  Роль / специализация (в офферы)
                </label>
                <input
                  type="text"
                  value={formRole}
                  onChange={(e) => setFormRole(e.target.value)}
                  placeholder="продуктовый дизайнер и веб-разработчик"
                  className="mt-1.5 h-10 w-full rounded-xl border border-white/[0.1] bg-black/50 px-3.5 text-[13.5px] text-white focus:border-white/30 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <div className="flex items-center justify-between">
                  <label className="block text-[12px] font-medium text-neutral-400">
                    Аватар (URL изображения, опционально)
                  </label>
                  {formAvatar && (
                    <button
                      type="button"
                      onClick={() => setFormAvatar('')}
                      className="text-[12px] text-neutral-400 hover:text-white"
                    >
                      Убрать фото
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  value={formAvatar}
                  onChange={(e) => setFormAvatar(e.target.value)}
                  placeholder="https://..."
                  className="mt-1.5 h-10 w-full rounded-xl border border-white/[0.1] bg-black/50 px-3.5 font-mono text-[12.5px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                />
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-5">
              <div className="flex items-center gap-3">
                <button
                  type="submit"
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-white px-5 text-[13.5px] font-semibold text-black transition-colors hover:bg-neutral-200 active:scale-[0.98]"
                >
                  {savedNotice ? (
                    <>
                      <Check className="h-4 w-4" />
                      Сохранено
                    </>
                  ) : (
                    'Сохранить настройки'
                  )}
                </button>
                <span className="text-[12px] text-neutral-500">
                  Синхронизируется с облачным профилем
                </span>
              </div>

              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 text-[13px] font-medium text-neutral-300 transition-colors hover:border-white/[0.18] hover:bg-white/[0.08] hover:text-white active:scale-[0.98]"
              >
                <LogOut className="h-4 w-4" />
                Выйти из аккаунта
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
