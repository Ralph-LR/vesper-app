import React, { useMemo, useState } from 'react';
import {
  Briefcase,
  Check,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Heart,
  Link2,
  Loader2,
  MapPin,
  Settings,
  ShieldCheck,
  Trash2,
  Trophy,
} from 'lucide-react';
import {
  Business,
  DealRecord,
  DealStage,
  HistoryEntry,
  ProfileTab,
  UserProfile,
} from '../types';
import {
  exportFavoritesToCsv,
  formatRelativeDateRu,
  LevelProgress,
  validateSubmittedSiteUrl,
  XP_PER_VERIFIED_SITE,
} from '../utils/vesperHelpers';
import { BusinessCard } from './BusinessCard';

interface ProfileViewProps {
  profile: UserProfile;
  levelInfo: LevelProgress;
  businesses: Business[];
  favorites: string[];
  deals: Record<string, DealRecord>;
  history: HistoryEntry[];
  onOpenBusiness: (business: Business) => void;
  onToggleFavorite: (businessId: string) => void;
  onCopyPhone: (phone: string, companyName: string) => void;
  onOpenOffer: (business: Business, channel: 'whatsapp' | 'telegram') => void;
  onSetDealStage: (businessId: string, stage: DealStage, note?: string) => void;
  onCompleteDeal: (businessId: string, liveUrl: string, note?: string) => void;
  onRemoveDeal: (businessId: string) => void;
  onUpdateProfile: (patch: Partial<UserProfile>) => void;
  onClearHistory: () => void;
  onNotify: (message: string) => void;
}

const DEFAULT_AVATAR = '/src/assets/images/vesper_user_avatar_1797088028531.jpg';

export const ProfileView: React.FC<ProfileViewProps> = ({
  profile,
  levelInfo,
  businesses,
  favorites,
  deals,
  history,
  onOpenBusiness,
  onToggleFavorite,
  onCopyPhone,
  onOpenOffer,
  onSetDealStage,
  onCompleteDeal,
  onRemoveDeal,
  onUpdateProfile,
  onClearHistory,
  onNotify,
}) => {
  const [activeTab, setActiveTab] = useState<ProfileTab>('favorites');
  const [completingBusinessId, setCompletingBusinessId] = useState<string | null>(null);
  const [completeUrlInput, setCompleteUrlInput] = useState('');
  const [completeUrlError, setCompleteUrlError] = useState<string | null>(null);
  const [verifyingId, setVerifyingId] = useState<string | null>(null);

  // Account settings form state
  const [formName, setFormName] = useState(profile.name);
  const [formUsername, setFormUsername] = useState(profile.username);
  const [formCity, setFormCity] = useState(profile.city);
  const [formRole, setFormRole] = useState(profile.senderRole);
  const [formPortfolio, setFormPortfolio] = useState(profile.portfolioUrl);
  const [formAvatar, setFormAvatar] = useState(profile.avatarUrl);
  const [savedNotice, setSavedNotice] = useState(false);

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

  const activeDeals = useMemo(
    () =>
      Object.values(deals)
        .filter((d) => d.stage === 'contacted' || d.stage === 'in_progress')
        .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()),
    [deals]
  );

  const completedDeals = useMemo(
    () =>
      Object.values(deals)
        .filter((d) => d.stage === 'completed' && Boolean(d.liveUrl))
        .sort(
          (a, b) =>
            new Date(b.completedAt ?? b.updatedAt).getTime() -
            new Date(a.completedAt ?? a.updatedAt).getTime()
        ),
    [deals]
  );

  const handleExportCsv = () => {
    if (favoriteBusinesses.length === 0) {
      onNotify('Добавьте хотя бы одну компанию в избранное перед экспортом');
      return;
    }
    exportFavoritesToCsv(favoriteBusinesses);
    onNotify(`Экспортировано ${favoriteBusinesses.length} компаний в CSV`);
  };

  const handleVerifyAndComplete = (businessId: string) => {
    const check = validateSubmittedSiteUrl(completeUrlInput);
    if (!check.valid || !check.normalized) {
      setCompleteUrlError(check.error ?? 'Укажите корректный URL сайта');
      return;
    }
    setCompleteUrlError(null);
    setVerifyingId(businessId);
    window.setTimeout(() => {
      onCompleteDeal(businessId, check.normalized!);
      setVerifyingId(null);
      setCompletingBusinessId(null);
      setCompleteUrlInput('');
      onNotify(`Сайт подтверждён! +${XP_PER_VERIFIED_SITE} XP начислено в уровень профиля.`);
    }, 550);
  };

  const handleSaveAccount = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateProfile({
      name: formName.trim() || 'Алексей Морозов',
      username: formUsername.trim().replace(/^@/, '') || 'alex_vesper',
      city: formCity.trim() || 'Москва',
      senderRole: formRole.trim() || 'веб-разработчик',
      portfolioUrl: formPortfolio.trim(),
      avatarUrl: formAvatar.trim() || DEFAULT_AVATAR,
    });
    setSavedNotice(true);
    onNotify('Настройки профиля сохранены');
    window.setTimeout(() => setSavedNotice(false), 2000);
  };

  const tabs: { id: ProfileTab; label: string; count?: number; icon: React.ReactNode }[] = [
    {
      id: 'favorites',
      label: 'Избранное',
      count: favoriteBusinesses.length,
      icon: <Heart className="h-4 w-4" />,
    },
    {
      id: 'deals',
      label: 'Мои сделки',
      count: activeDeals.length,
      icon: <Briefcase className="h-4 w-4" />,
    },
    {
      id: 'history',
      label: 'История просмотров',
      count: history.length,
      icon: <Clock className="h-4 w-4" />,
    },
    {
      id: 'completed',
      label: 'Завершённые проекты',
      count: completedDeals.length,
      icon: <Trophy className="h-4 w-4" />,
    },
    {
      id: 'account',
      label: 'Аккаунт',
      icon: <Settings className="h-4 w-4" />,
    },
  ];

  const initials = profile.name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <div className="mx-auto max-w-[1240px] px-4 pb-20 pt-7 sm:px-6 lg:px-8">
      {/* Telegram-Style Profile Header */}
      <section className="relative overflow-hidden rounded-[28px] border border-white/[0.08] bg-[#111116]/95 p-6 sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#3B82F6]/16 blur-3xl"
        />

        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          {/* Left Identity */}
          <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center">
            <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-full border-2 border-[#38BDF8]/40 bg-gradient-to-br from-[#1E293B] to-[#0F172A] shadow-[0_0_32px_rgba(59,130,246,0.28)]">
              <div className="absolute inset-0 flex items-center justify-center font-display text-[22px] font-bold text-white">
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
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="font-display text-[24px] font-bold tracking-[-0.02em] text-white sm:text-[28px]">
                  {profile.name}
                </h1>
                <span className="rounded-lg bg-[#3B82F6]/18 px-2.5 py-0.5 font-mono text-[12.5px] font-semibold tabular-nums text-[#7DD3FC]">
                  Ур. {levelInfo.level}
                </span>
              </div>

              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13.5px] text-zinc-400">
                <span className="font-mono text-[#7DD3FC]">@{profile.username}</span>
                <span aria-hidden="true" className="text-zinc-600">
                  ·
                </span>
                <span className="inline-flex items-center gap-1 text-zinc-300">
                  <MapPin className="h-3.5 w-3.5 text-zinc-500" />
                  {profile.city}
                </span>
                <span aria-hidden="true" className="text-zinc-600">
                  ·
                </span>
                <span>{profile.joinedLabel}</span>
              </div>
            </div>
          </div>

          {/* Right Level Progress Bar (XP ONLY from verified delivered sites) */}
          <div className="w-full rounded-2xl border border-white/[0.08] bg-[#0B0C10]/90 p-4 lg:w-[390px]">
            <div className="flex items-center justify-between gap-2 text-[13px]">
              <span className="font-medium text-white">
                Уровень {levelInfo.level} · {levelInfo.rankTitle}
              </span>
              <span className="font-mono text-[12px] tabular-nums text-[#7DD3FC]">
                {levelInfo.xp} / {levelInfo.nextLevelXp} XP
              </span>
            </div>

            <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-white/[0.08]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#3B82F6] to-[#38BDF8] transition-all duration-500"
                style={{ width: `${Math.max(6, levelInfo.progressPercent)}%` }}
              />
            </div>

            <p className="mt-2.5 text-[12px] leading-snug text-zinc-400">
              Очки начисляются только за подтверждённые сданные сайты с проверкой ссылки (
              <span className="font-mono text-zinc-300">+{XP_PER_VERIFIED_SITE} XP</span> за проект).
              Сдано: <strong className="font-mono text-white">{levelInfo.completedCount}</strong>
            </p>
          </div>
        </div>
      </section>

      {/* Cabinet Tab Navigation */}
      <div className="no-scrollbar mt-6 flex items-center gap-1.5 overflow-x-auto border-b border-white/[0.08] pb-3">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-[13.5px] font-medium whitespace-nowrap shrink-0 transition-all duration-150 ${
                isActive
                  ? 'bg-white text-[#08080A]'
                  : 'text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-100'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
              {typeof tab.count === 'number' && (
                <span
                  className={`font-mono text-[11.5px] tabular-nums ${
                    isActive ? 'text-zinc-700' : 'text-zinc-500'
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Tab Content Panels */}
      <div className="mt-6">
        {/* TAB 1: ИЗБРАННОЕ (+ CSV Export) */}
        {activeTab === 'favorites' && (
          <div>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-[19px] font-semibold text-white">
                  Избранные компании
                </h2>
                <p className="text-[13.5px] text-zinc-400">
                  Сохранённые бизнесы из «Витрины» и «Волны» — можно выгрузить в таблицу для прозвона.
                </p>
              </div>
              <button
                type="button"
                onClick={handleExportCsv}
                disabled={favoriteBusinesses.length === 0}
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/[0.12] bg-[#111116] px-4 text-[13.5px] font-medium text-white transition-colors hover:border-[#38BDF8]/45 hover:bg-[#161A26] disabled:opacity-40"
              >
                <Download className="h-4 w-4 text-[#38BDF8]" />
                Экспорт в CSV
              </button>
            </div>

            {favoriteBusinesses.length === 0 ? (
              <div className="rounded-3xl border border-white/[0.08] bg-[#111116]/70 p-12 text-center">
                <p className="font-display text-[16px] font-semibold text-white">
                  В избранном пока пусто
                </p>
                <p className="mt-1 text-[13.5px] text-zinc-400">
                  Нажимайте на сердечко в «Витрине» или свайпайте влево в «Волне», чтобы собрать личную базу.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {favoriteBusinesses.map((biz) => (
                  <BusinessCard
                    key={biz.id}
                    business={biz}
                    isFavorite
                    deal={deals[biz.id]}
                    onOpen={onOpenBusiness}
                    onToggleFavorite={onToggleFavorite}
                    onCopyPhone={onCopyPhone}
                    onOpenOffer={(b, ch) => onOpenOffer(b, ch)}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: МОИ СДЕЛКИ (Написал / В работе / Завершить со ссылкой) */}
        {activeTab === 'deals' && (
          <div>
            <div className="mb-5">
              <h2 className="font-display text-[19px] font-semibold text-white">
                Активные сделки
              </h2>
              <p className="text-[13.5px] text-zinc-400">
                Переводите компании между этапами и прикрепляйте ссылку на готовый сайт после сдачи.
              </p>
            </div>

            {activeDeals.length === 0 ? (
              <div className="rounded-3xl border border-white/[0.08] bg-[#111116]/70 p-12 text-center">
                <p className="font-display text-[16px] font-semibold text-white">
                  Активных сделок пока нет
                </p>
                <p className="mt-1 text-[13.5px] text-zinc-400">
                  Отправьте оффер в WhatsApp или Telegram, либо отметьте этап на странице любой компании.
                </p>
              </div>
            ) : (
              <div className="space-y-3.5">
                {activeDeals.map((deal) => {
                  const biz = businessMap.get(deal.businessId);
                  if (!biz) return null;
                  const isCompleting = completingBusinessId === biz.id;

                  return (
                    <div
                      key={biz.id}
                      className="rounded-2xl border border-white/[0.08] bg-[#111116]/95 p-5"
                    >
                      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                        <div
                          onClick={() => onOpenBusiness(biz)}
                          className="flex cursor-pointer items-center gap-3.5"
                        >
                          <div
                            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/[0.1] bg-gradient-to-br ${biz.accentGradient} font-display text-[14px] font-bold text-white`}
                          >
                            {biz.monogram}
                          </div>
                          <div>
                            <h3 className="font-display text-[16px] font-semibold text-white hover:text-[#7DD3FC]">
                              {biz.name}
                            </h3>
                            <p className="text-[12.5px] text-zinc-400">
                              {biz.city}
                              {biz.district ? `, ${biz.district}` : ''} · {biz.nicheLabel} · Обновлено{' '}
                              {formatRelativeDateRu(deal.updatedAt)}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <div className="flex items-center gap-1 rounded-xl border border-white/[0.08] bg-[#0B0C10] p-1">
                            <button
                              type="button"
                              onClick={() => {
                                onSetDealStage(biz.id, 'contacted');
                                setCompletingBusinessId(null);
                              }}
                              className={`rounded-lg px-3 py-1.5 text-[12px] font-medium transition-colors ${
                                deal.stage === 'contacted' && !isCompleting
                                  ? 'bg-[#3B82F6] text-white'
                                  : 'text-zinc-400 hover:text-white'
                              }`}
                            >
                              Написал
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onSetDealStage(biz.id, 'in_progress');
                                setCompletingBusinessId(null);
                              }}
                              className={`rounded-lg px-3 py-1.5 text-[12px] font-medium transition-colors ${
                                deal.stage === 'in_progress' && !isCompleting
                                  ? 'bg-[#3B82F6] text-white'
                                  : 'text-zinc-400 hover:text-white'
                              }`}
                            >
                              В работе
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setCompletingBusinessId(isCompleting ? null : biz.id);
                                setCompleteUrlInput('');
                                setCompleteUrlError(null);
                              }}
                              className={`rounded-lg px-3 py-1.5 text-[12px] font-medium transition-colors ${
                                isCompleting
                                  ? 'bg-emerald-500/25 text-emerald-300'
                                  : 'text-emerald-300/80 hover:bg-emerald-500/12 hover:text-emerald-300'
                              }`}
                            >
                              Завершить
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              onRemoveDeal(biz.id);
                              onNotify(`Сделка «${biz.name}» удалена`);
                            }}
                            aria-label="Удалить сделку"
                            className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.08] text-zinc-500 transition-colors hover:border-rose-500/30 hover:text-rose-400"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      {deal.note && (
                        <p className="mt-3 rounded-xl bg-white/[0.03] px-3.5 py-2.5 text-[13px] text-zinc-300">
                          {deal.note}
                        </p>
                      )}

                      {isCompleting && (
                        <div className="mt-4 rounded-2xl border border-emerald-400/25 bg-[#0C1412] p-4">
                          <label className="block text-[12.5px] font-medium text-emerald-200">
                            Прикрепите ссылку на сданный сайт для проверки и начисления +{XP_PER_VERIFIED_SITE} XP
                          </label>
                          <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                            <input
                              type="text"
                              value={completeUrlInput}
                              onChange={(e) => {
                                setCompleteUrlInput(e.target.value);
                                if (completeUrlError) setCompleteUrlError(null);
                              }}
                              placeholder="https://client-project.ru"
                              className="h-10 flex-1 rounded-xl border border-white/[0.12] bg-[#08080A] px-3.5 font-mono text-[13px] text-white placeholder:text-zinc-500 focus:border-emerald-400 focus:outline-none"
                            />
                            <button
                              type="button"
                              disabled={verifyingId === biz.id}
                              onClick={() => handleVerifyAndComplete(biz.id)}
                              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 text-[13px] font-semibold text-[#04140D] transition-colors hover:bg-emerald-400 disabled:opacity-60 whitespace-nowrap"
                            >
                              {verifyingId === biz.id ? (
                                <>
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                  Проверяем...
                                </>
                              ) : (
                                <>
                                  <CheckCircle2 className="h-4 w-4" />
                                  Сдать и получить XP
                                </>
                              )}
                            </button>
                          </div>
                          {completeUrlError && (
                            <p className="mt-1.5 text-[12px] text-rose-400">{completeUrlError}</p>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: ИСТОРИЯ ПРОСМОТРОВ */}
        {activeTab === 'history' && (
          <div>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-[19px] font-semibold text-white">
                  История просмотров
                </h2>
                <p className="text-[13.5px] text-zinc-400">
                  Компании, карточки которых вы недавно открывали.
                </p>
              </div>
              {history.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onClearHistory();
                    onNotify('История просмотров очищена');
                  }}
                  className="rounded-xl border border-white/[0.09] px-3.5 py-2 text-[12.5px] text-zinc-400 transition-colors hover:border-white/[0.18] hover:text-white"
                >
                  Очистить историю
                </button>
              )}
            </div>

            {history.length === 0 ? (
              <div className="rounded-3xl border border-white/[0.08] bg-[#111116]/70 p-12 text-center">
                <p className="font-display text-[16px] font-semibold text-white">
                  История пока пуста
                </p>
                <p className="mt-1 text-[13.5px] text-zinc-400">
                  Откройте любую компанию на «Витрине», и она появится здесь.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-white/[0.07] overflow-hidden rounded-2xl border border-white/[0.08] bg-[#111116]/95">
                {history.map((entry) => {
                  const biz = businessMap.get(entry.businessId);
                  if (!biz) return null;
                  return (
                    <button
                      key={`${entry.businessId}-${entry.viewedAt}`}
                      type="button"
                      onClick={() => onOpenBusiness(biz)}
                      className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-white/[0.03]"
                    >
                      <div className="flex min-w-0 items-center gap-3.5">
                        <div
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/[0.09] bg-gradient-to-br ${biz.accentGradient} font-display text-[13px] font-bold text-white`}
                        >
                          {biz.monogram}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate font-display text-[15px] font-semibold text-white">
                            {biz.name}
                          </p>
                          <p className="truncate text-[12.5px] text-zinc-400">
                            {biz.city}
                            {biz.district ? `, ${biz.district}` : ''} · {biz.nicheLabel}
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 font-mono text-[12px] tabular-nums text-zinc-500">
                        {formatRelativeDateRu(entry.viewedAt)}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 4: ЗАВЕРШЁННЫЕ ПРОЕКТЫ */}
        {activeTab === 'completed' && (
          <div>
            <div className="mb-5">
              <h2 className="font-display text-[19px] font-semibold text-white">
                Завершённые проекты
              </h2>
              <p className="text-[13.5px] text-zinc-400">
                Подтверждённые сданные сайты, которые формируют ваш уровень и репутацию в Vesper.
              </p>
            </div>

            {completedDeals.length === 0 ? (
              <div className="rounded-3xl border border-white/[0.08] bg-[#111116]/70 p-12 text-center">
                <p className="font-display text-[16px] font-semibold text-white">
                  Сданных проектов пока нет
                </p>
                <p className="mt-1 text-[13.5px] text-zinc-400">
                  Завершите сделку и прикрепите ссылку на готовый сайт — проект появится здесь и начислит XP.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {completedDeals.map((deal) => {
                  const biz = businessMap.get(deal.businessId);
                  if (!biz) return null;
                  return (
                    <div
                      key={biz.id}
                      className="rounded-2xl border border-emerald-400/22 bg-[#111116]/95 p-5"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div
                            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/[0.1] bg-gradient-to-br ${biz.accentGradient} font-display text-[14px] font-bold text-white`}
                          >
                            {biz.monogram}
                          </div>
                          <div>
                            <button
                              type="button"
                              onClick={() => onOpenBusiness(biz)}
                              className="text-left font-display text-[16px] font-semibold text-white hover:text-[#7DD3FC]"
                            >
                              {biz.name}
                            </button>
                            <p className="text-[12.5px] text-zinc-400">
                              {biz.city} · {biz.nicheLabel}
                            </p>
                          </div>
                        </div>

                        <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 px-2.5 py-1 font-mono text-[12px] font-semibold text-emerald-300">
                          <ShieldCheck className="h-3.5 w-3.5" />+
                          {deal.xpAwarded ?? XP_PER_VERIFIED_SITE} XP
                        </span>
                      </div>

                      {deal.note && (
                        <p className="mt-3 text-[13.5px] leading-relaxed text-zinc-300">
                          {deal.note}
                        </p>
                      )}

                      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] pt-3.5">
                        <a
                          href={deal.liveUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 font-mono text-[12.5px] text-[#7DD3FC] hover:text-white"
                        >
                          <Link2 className="h-3.5 w-3.5" />
                          {deal.liveUrl}
                          <ExternalLink className="h-3 w-3" />
                        </a>
                        {deal.completedAt && (
                          <span className="font-mono text-[11.5px] text-zinc-500">
                            {new Date(deal.completedAt).toLocaleDateString('ru-RU', {
                              day: 'numeric',
                              month: 'long',
                              year: 'numeric',
                            })}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 5: АККАУНТ */}
        {activeTab === 'account' && (
          <form
            onSubmit={handleSaveAccount}
            className="max-w-[680px] rounded-3xl border border-white/[0.08] bg-[#111116]/95 p-6 sm:p-8"
          >
            <h2 className="font-display text-[19px] font-semibold text-white">
              Редактирование профиля
            </h2>
            <p className="mt-1 text-[13.5px] text-zinc-400">
              Имя и специализация автоматически подставляются в ваши офферы для WhatsApp и Telegram.
            </p>

            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-[12.5px] font-medium text-zinc-400">
                  Имя и фамилия
                </label>
                <input
                  type="text"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="mt-1.5 h-11 w-full rounded-xl border border-white/[0.09] bg-[#0B0C10] px-3.5 text-[14px] text-white focus:border-[#38BDF8]/50 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[12.5px] font-medium text-zinc-400">
                  Username в Vesper
                </label>
                <div className="relative mt-1.5">
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-[14px] text-zinc-500">
                    @
                  </span>
                  <input
                    type="text"
                    value={formUsername}
                    onChange={(e) => setFormUsername(e.target.value.replace(/^@/, ''))}
                    className="h-11 w-full rounded-xl border border-white/[0.09] bg-[#0B0C10] pl-8 pr-3.5 font-mono text-[13.5px] text-white focus:border-[#38BDF8]/50 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[12.5px] font-medium text-zinc-400">Город</label>
                <input
                  type="text"
                  value={formCity}
                  onChange={(e) => setFormCity(e.target.value)}
                  className="mt-1.5 h-11 w-full rounded-xl border border-white/[0.09] bg-[#0B0C10] px-3.5 text-[14px] text-white focus:border-[#38BDF8]/50 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[12.5px] font-medium text-zinc-400">
                  Портфолио / сайт
                </label>
                <input
                  type="text"
                  value={formPortfolio}
                  onChange={(e) => setFormPortfolio(e.target.value)}
                  placeholder="https://my-studio.ru"
                  className="mt-1.5 h-11 w-full rounded-xl border border-white/[0.09] bg-[#0B0C10] px-3.5 font-mono text-[13px] text-white focus:border-[#38BDF8]/50 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[12.5px] font-medium text-zinc-400">
                  Роль для автоподстановки в офферах
                </label>
                <input
                  type="text"
                  value={formRole}
                  onChange={(e) => setFormRole(e.target.value)}
                  placeholder="продуктовый дизайнер и веб-разработчик"
                  className="mt-1.5 h-11 w-full rounded-xl border border-white/[0.09] bg-[#0B0C10] px-3.5 text-[14px] text-white focus:border-[#38BDF8]/50 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <div className="flex items-center justify-between">
                  <label className="block text-[12.5px] font-medium text-zinc-400">
                    Ссылка на аватарку (изображение или GIF)
                  </label>
                  <button
                    type="button"
                    onClick={() => setFormAvatar(DEFAULT_AVATAR)}
                    className="text-[12px] text-[#7DD3FC] hover:text-white"
                  >
                    Вернуть стандартную
                  </button>
                </div>
                <input
                  type="text"
                  value={formAvatar}
                  onChange={(e) => setFormAvatar(e.target.value)}
                  className="mt-1.5 h-11 w-full rounded-xl border border-white/[0.09] bg-[#0B0C10] px-3.5 font-mono text-[12.5px] text-white focus:border-[#38BDF8]/50 focus:outline-none"
                />
              </div>
            </div>

            <div className="mt-6 flex items-center gap-3">
              <button
                type="submit"
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#3B82F6] px-6 text-[14px] font-medium text-white transition-colors hover:bg-[#2563EB]"
              >
                {savedNotice ? (
                  <>
                    <Check className="h-4 w-4" />
                    Сохранено
                  </>
                ) : (
                  'Сохранить изменения'
                )}
              </button>
              <span className="text-[12.5px] text-zinc-500">
                Хранится локально в вашем браузере
              </span>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
