import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  BadgeCheck,
  BarChart3,
  Briefcase,
  Calculator,
  CalendarClock,
  Camera,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Crown,
  Download,
  FileText,
  FolderCheck,
  Heart,
  IdCard,
  Image as ImageIcon,
  Kanban,
  Link2,
  List,
  Loader2,
  LogOut,
  MapPin,
  Phone,
  Plus,
  Send,
  Settings,
  Shield,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import {
  AccountRole,
  AutoFlowLeadInput,
  Business,
  CaseStudy,
  CustomScript,
  DealRecord,
  DealStage,
  PlatformUser,
  ProfileTab,
  SiteStatus,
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
import { isValidUsername, normalizeUsername, readFileAsDataUrl } from '../lib/supabase';
import { CompanyLogo } from './BrandIcons';
import {
  ProfileAnalyticsTab,
  ProfileBusinessCardTab,
  ProfileCalculatorTab,
} from './ProfileExtras';
import { AdminPanelTab } from './AdminPanelTab';
import { VesperProBadge } from './VesperProBadge';

interface ProfileViewProps {
  profile: UserProfile;
  isAdmin: boolean;
  rankInfo: RankProgress;
  businesses: Business[];
  allCases: CaseStudy[];
  platformUsers: PlatformUser[];
  favorites: string[];
  deals: Record<string, DealRecord>;
  customScripts: CustomScript[];
  onToggleFavorite: (businessId: string) => void;
  onAddBusinessToDeals: (business: Business) => void;
  onCreateManualDeal: (params: {
    clientName: string;
    amount: number;
    contact?: string;
    stage: DealStage;
    city?: string;
    nicheLabel?: string;
  }) => Promise<{ deal?: DealRecord; error?: string }>;
  onUpdateDealStage: (businessId: string, stage: DealStage) => void;
  onUpdateDealAmount: (businessId: string, amount: number) => void;
  onUpdateDealReminder: (businessId: string, reminderDate: string) => void;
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
  onAdminUpdateUser: (
    targetUserId: string,
    patch: {
      accountRole?: AccountRole;
      badges?: string[];
      isVerified?: boolean;
      isPro?: boolean;
      customBadge?: string;
    }
  ) => Promise<{ error?: string }>;
  onAdminCreateCompany: (params: {
    name: string;
    city: string;
    category: string;
    phone: string;
    telegram: string;
    rating?: number;
    mapUrl?: string;
    logoUrl?: string;
    websiteStatus: SiteStatus;
  }) => Promise<{ company?: Business; error?: string }>;
  onAdminUpdateCompany: (
    companyId: string,
    patch: {
      phone?: string;
      telegram?: string;
      rating?: number;
      websiteStatus?: SiteStatus;
      logoUrl?: string;
    }
  ) => Promise<{ error?: string }>;
  onAdminDeleteCompany: (companyId: string) => Promise<{ error?: string }>;
  onBulkInsertCompanies: (
    items: AutoFlowLeadInput[]
  ) => Promise<{ insertedCount: number; duplicateCount: number; error?: string }>;
  onAdminToggleCaseHidden: (caseId: string, hidden: boolean) => Promise<{ error?: string }>;
  onPublishCase: (params: {
    clientName: string;
    city: string;
    nicheLabel: string;
    format: string;
    duration: string;
    checkAmount: number;
    resultMetric: string;
    liveUrl: string;
    previewFile?: File | null;
  }) => Promise<{ error?: string }>;
  onOpenPublicCard?: (username: string) => void;
  onSignOut: () => void;
  onNotify: (message: string) => void;
}

const DEAL_STAGES: { id: DealStage; label: string; dot: string }[] = [
  { id: 'new', label: 'Новые', dot: '#A3A3A3' },
  { id: 'contacted', label: 'Написал', dot: '#38BDF8' },
  { id: 'negotiation', label: 'Переговоры', dot: '#FBBF24' },
  { id: 'in_progress', label: 'В работе', dot: '#FFFFFF' },
  { id: 'completed', label: 'Сдано', dot: '#34D399' },
];

const MAX_MEDIA_BYTES = 4 * 1024 * 1024;

export const ProfileView: React.FC<ProfileViewProps> = ({
  profile,
  isAdmin,
  rankInfo,
  businesses,
  allCases,
  platformUsers,
  favorites,
  deals,
  customScripts,
  onToggleFavorite,
  onAddBusinessToDeals,
  onCreateManualDeal,
  onUpdateDealStage,
  onUpdateDealAmount,
  onUpdateDealReminder,
  onCompleteDealVerified,
  onRemoveDeal,
  onAddCustomScript,
  onDeleteCustomScript,
  onUpdateProfile,
  onAdminUpdateUser,
  onAdminCreateCompany,
  onAdminUpdateCompany,
  onAdminDeleteCompany,
  onBulkInsertCompanies,
  onAdminToggleCaseHidden,
  onPublishCase,
  onOpenPublicCard,
  onSignOut,
  onNotify,
}) => {
  const [activeTab, setActiveTab] = useState<ProfileTab>('deals');

  useEffect(() => {
    if (!isAdmin && activeTab === 'admin') {
      setActiveTab('deals');
    }
  }, [isAdmin, activeTab]);
  const [dealsViewMode, setDealsViewMode] = useState<'list' | 'kanban'>('kanban');
  const [draggingDealId, setDraggingDealId] = useState<string | null>(null);

  // Manual deal creation modal state
  const [newDealModalOpen, setNewDealModalOpen] = useState(false);
  const [newDealClient, setNewDealClient] = useState('');
  const [newDealAmount, setNewDealAmount] = useState('80000');
  const [newDealContact, setNewDealContact] = useState('');
  const [newDealStage, setNewDealStage] = useState<DealStage>('new');
  const [newDealError, setNewDealError] = useState<string | null>(null);
  const [creatingDeal, setCreatingDeal] = useState(false);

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

  // Settings + Live Preview state
  const [formName, setFormName] = useState(profile.name);
  const [formUsername, setFormUsername] = useState(profile.username);
  const [formCity, setFormCity] = useState(profile.city);
  const [formRole, setFormRole] = useState(profile.senderRole);
  const [formTelegram, setFormTelegram] = useState(profile.telegramUrl ?? '');
  const [formPortfolio, setFormPortfolio] = useState(profile.portfolioUrl);
  const [formBio, setFormBio] = useState(profile.bio ?? '');
  const [formAvatar, setFormAvatar] = useState(profile.avatarUrl);
  const [formBanner, setFormBanner] = useState(profile.bannerUrl ?? '');
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const bannerInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setFormName(profile.name);
    setFormUsername(profile.username);
    setFormCity(profile.city);
    setFormRole(profile.senderRole);
    setFormTelegram(profile.telegramUrl ?? '');
    setFormPortfolio(profile.portfolioUrl);
    setFormBio(profile.bio ?? '');
    setFormAvatar(profile.avatarUrl);
    setFormBanner(profile.bannerUrl ?? '');
  }, [
    profile.name,
    profile.username,
    profile.city,
    profile.senderRole,
    profile.telegramUrl,
    profile.portfolioUrl,
    profile.bio,
    profile.avatarUrl,
    profile.bannerUrl,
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

  const handleCreateManualDealSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNewDealError(null);
    if (newDealClient.trim().length < 2) {
      setNewDealError('Укажите название клиента или проекта.');
      return;
    }

    setCreatingDeal(true);
    const res = await onCreateManualDeal({
      clientName: newDealClient.trim(),
      amount: Math.max(0, Number(newDealAmount) || 0),
      contact: newDealContact.trim() || undefined,
      stage: newDealStage,
      city: profile.city,
    });
    setCreatingDeal(false);

    if (res.error) {
      setNewDealError(res.error);
      return;
    }

    setNewDealClient('');
    setNewDealAmount('80000');
    setNewDealContact('');
    setNewDealStage('new');
    setNewDealModalOpen(false);
    onNotify('Сделка добавлена в воронку');
  };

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

  const handleUploadMediaFile = async (
    file: File | undefined,
    kind: 'avatar' | 'banner'
  ) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onNotify('Поддерживаются изображения PNG, JPG, WebP и GIF');
      return;
    }
    if (file.size > MAX_MEDIA_BYTES) {
      onNotify('Файл больше 4 МБ — выберите изображение или GIF полегче');
      return;
    }
    try {
      const dataUrl = await readFileAsDataUrl(file);
      if (kind === 'avatar') {
        setFormAvatar(dataUrl);
        onNotify('Аватар загружен — нажмите «Сохранить» для применения');
      } else {
        setFormBanner(dataUrl);
        onNotify('Баннер загружен — нажмите «Сохранить» для применения');
      }
    } catch {
      onNotify('Не удалось прочитать файл');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSettingsError(null);

    const cleanName = formName.trim();
    const cleanUsername = normalizeUsername(formUsername);
    const cleanCity = formCity.trim();
    const cleanRole = formRole.trim();

    if (cleanName.length < 2) {
      setSettingsError('Укажите имя (минимум 2 символа).');
      return;
    }
    if (!isValidUsername(cleanUsername)) {
      setSettingsError('Никнейм @username должен содержать от 3 до 24 латинских букв, цифр или _.');
      return;
    }
    if (cleanCity.length < 2) {
      setSettingsError('Укажите ваш город.');
      return;
    }
    if (cleanRole.length < 2) {
      setSettingsError('Укажите вашу специализацию.');
      return;
    }

    setSavingSettings(true);
    const res = await onUpdateProfile({
      name: cleanName,
      username: cleanUsername,
      city: cleanCity,
      senderRole: cleanRole,
      telegramUrl: formTelegram.trim(),
      portfolioUrl: formPortfolio.trim(),
      bio: formBio.trim(),
      avatarUrl: formAvatar.trim(),
      bannerUrl: formBanner.trim(),
    });
    setSavingSettings(false);

    if (res && res.error) {
      setSettingsError(res.error);
      onNotify(res.error);
      return;
    }
    setSavedNotice(true);
    onNotify('Профиль сохранён в Supabase');
    window.setTimeout(() => setSavedNotice(false), 2000);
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
    { id: 'deals', label: 'Сделки', count: allDealsList.length, icon: <Briefcase className="h-3.5 w-3.5" /> },
    { id: 'favorites', label: 'Избранное', count: favoriteBusinesses.length, icon: <Heart className="h-3.5 w-3.5" /> },
    { id: 'my_scripts', label: 'Мои скрипты', count: customScripts.length, icon: <FileText className="h-3.5 w-3.5" /> },
    { id: 'portfolio', label: 'Портфолио', count: completedPortfolio.length, icon: <FolderCheck className="h-3.5 w-3.5" /> },
    { id: 'analytics', label: 'Аналитика', icon: <BarChart3 className="h-3.5 w-3.5" /> },
    { id: 'calculator', label: 'Калькулятор КП', icon: <Calculator className="h-3.5 w-3.5" /> },
    { id: 'card', label: 'Визитка', icon: <IdCard className="h-3.5 w-3.5" /> },
    { id: 'settings', label: 'Настройки', icon: <Settings className="h-3.5 w-3.5" /> },
    ...(isAdmin
      ? [{ id: 'admin' as ProfileTab, label: 'Админ-панель', icon: <Shield className="h-3.5 w-3.5" /> }]
      : []),
  ];

  const initials = (profile.name || 'VX')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  const previewInitials = (formName || 'VX')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  const isVerifiedProfile = Boolean(
    profile.isVerified ?? profile.badges?.includes('verified')
  );
  const customBadgeLabel = profile.customBadge?.trim() || '';
  const activeDealsCount = useMemo(
    () => allDealsList.filter((d) => d.stage !== 'completed').length,
    [allDealsList]
  );

  const todayIso = new Date().toISOString().slice(0, 10);

  return (
    <div className="mx-auto max-w-[1200px] px-4 pb-24 pt-6 sm:px-6 md:pb-16 lg:px-8">
      {/* Discord-Style Profile Header with Photo/GIF Banner + Avatar + Badges + Metrics */}
      <section className="vesper-glass overflow-hidden rounded-3xl">
        {/* Banner */}
        <div className="relative h-32 w-full overflow-hidden bg-gradient-to-r from-white/[0.08] via-[#121218] to-white/[0.05] sm:h-40">
          {profile.bannerUrl && (
            <img
              src={profile.bannerUrl}
              alt="Баннер профиля"
              className="h-full w-full object-cover"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#08080C] via-black/30 to-transparent" />
          <div className="absolute right-4 top-4 flex items-center gap-2">
            {profile.isPro && <VesperProBadge size="md" label="VESPERX PRO" />}
            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.14] bg-black/60 px-3 py-1.5 text-[12px] font-medium text-neutral-200 backdrop-blur-md transition-colors hover:bg-black hover:text-white"
            >
              <Camera className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Оформление</span>
            </button>
          </div>
        </div>

        <div className="relative -mt-12 px-5 pb-6 sm:px-7">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            {/* Identity */}
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
              <div className="relative h-22 w-22 shrink-0 overflow-hidden rounded-full border-4 border-[#08080C] bg-neutral-900 shadow-2xl">
                <div className="absolute inset-0 flex items-center justify-center font-display text-[22px] font-bold text-white">
                  {initials || 'VX'}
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

              <div className="pb-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-display text-[23px] font-bold tracking-[-0.02em] text-white sm:text-[26px]">
                    {profile.name}
                  </h1>
                  {isVerifiedProfile && (
                    <span
                      title="Верифицирован"
                      aria-label="Верифицирован"
                      className="inline-flex items-center text-sky-400"
                    >
                      <BadgeCheck className="h-5 w-5" />
                    </span>
                  )}
                  {profile.isPro && <VesperProBadge size="sm" />}
                  {customBadgeLabel && (
                    <span className="inline-flex items-center gap-1 rounded-md border border-white/20 bg-white/[0.08] px-2 py-0.5 text-[11px] font-medium text-neutral-100">
                      {customBadgeLabel === 'Основатель' ? (
                        <Crown className="h-3 w-3" />
                      ) : (
                        <Code2 className="h-3 w-3" />
                      )}
                      {customBadgeLabel}
                    </span>
                  )}
                </div>

                <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px] text-neutral-400">
                  <span className="font-mono text-neutral-200">@{profile.username}</span>
                  <span aria-hidden="true" className="text-neutral-600">·</span>
                  <span>{profile.senderRole}</span>
                  <span aria-hidden="true" className="text-neutral-600">·</span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-neutral-500" />
                    {profile.city}
                  </span>
                </div>

                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[11.5px] text-neutral-400">
                    Ур. {rankInfo.level} · {rankInfo.rankTitle}
                  </span>
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 py-0.5 text-[11.5px] font-medium text-neutral-400 transition-colors hover:border-white/[0.2] hover:bg-white/[0.08] hover:text-white"
                  >
                    <LogOut className="h-3 w-3" />
                    Выйти
                  </button>
                </div>
              </div>
            </div>

            {/* Right Metrics */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-stretch">
              <div className="rounded-2xl border border-white/[0.08] bg-black/55 px-4.5 py-3 sm:min-w-[180px]">
                <p className="text-[11.5px] text-neutral-400">Доход за месяц</p>
                <p className="mt-0.5 font-mono text-[20px] font-bold tabular-nums text-white">
                  {formatRub(rankInfo.monthlyIncome)}
                </p>
                <p className="text-[11px] text-neutral-500">По закрытым сделкам</p>
              </div>

              <div className="rounded-2xl border border-white/[0.08] bg-black/55 px-4.5 py-3 sm:w-[270px]">
                <div className="flex items-center justify-between text-[11.5px]">
                  <span className="font-medium text-neutral-200">
                    Ранг {rankInfo.level} из {RANK_LADDER.length}
                  </span>
                  <span className="font-mono tabular-nums text-white">
                    {rankInfo.xp}{' '}
                    {rankInfo.nextRankTitle ? `/ ${rankInfo.nextRankXp} XP` : 'XP'}
                  </span>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.1]">
                  <div
                    className="h-full rounded-full bg-white transition-all duration-500"
                    style={{ width: `${Math.max(5, rankInfo.progressPercent)}%` }}
                  />
                </div>
                <p className="mt-1.5 text-[11px] text-neutral-400">
                  {rankInfo.nextRankTitle
                    ? `До «${rankInfo.nextRankTitle}»: +${XP_PER_VERIFIED_SITE} XP за сайт`
                    : 'Высший ранг «Агентство»'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Profile Tabs — clean flex-wrap layout so all 9 tabs fit cleanly without right-edge clipping */}
      <div className="mt-6 flex flex-wrap items-center gap-1.5 border-b border-white/[0.08] pb-3">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[13px] font-medium whitespace-nowrap transition-all active:scale-[0.98] ${
                isActive
                  ? 'bg-white text-black'
                  : tab.id === 'admin'
                    ? 'border border-white/[0.16] bg-white/[0.05] text-white hover:bg-white/[0.12]'
                    : 'text-neutral-400 hover:bg-white/[0.06] hover:text-white'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
              {typeof tab.count === 'number' && (
                <span
                  className={`font-mono text-[11px] tabular-nums ${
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
        {/* 1. СДЕЛКИ (List / Kanban Switcher + 5 Stages + Reminder Dates) */}
        {activeTab === 'deals' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-[17px] font-semibold text-white">
                  Воронка сделок
                </h2>
                <p className="text-[12.5px] text-neutral-400">
                  Переключайтесь между списком и Канбан-доской, задавайте даты напоминаний.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setNewDealError(null);
                    setNewDealModalOpen(true);
                  }}
                  className="inline-flex h-9.5 items-center gap-1.5 rounded-xl bg-white px-3.5 text-[13px] font-semibold text-black transition-colors hover:bg-neutral-200 active:scale-[0.98]"
                >
                  <Plus className="h-4 w-4" />
                  <span>Новая сделка</span>
                </button>

                <div className="inline-flex items-center gap-1 rounded-xl border border-white/[0.09] bg-white/[0.04] p-1">
                  <button
                    type="button"
                    onClick={() => setDealsViewMode('list')}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12.5px] font-medium transition-colors ${
                      dealsViewMode === 'list'
                        ? 'bg-white text-black'
                        : 'text-neutral-400 hover:text-white'
                    }`}
                  >
                    <List className="h-3.5 w-3.5" />
                    Список
                  </button>
                  <button
                    type="button"
                    onClick={() => setDealsViewMode('kanban')}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12.5px] font-medium transition-colors ${
                      dealsViewMode === 'kanban'
                        ? 'bg-white text-black'
                        : 'text-neutral-400 hover:text-white'
                    }`}
                  >
                    <Kanban className="h-3.5 w-3.5" />
                    Канбан-доска
                  </button>
                </div>
              </div>
            </div>

            {/* Inline Completion Verification Modal/Banner if triggered from Kanban or List */}
            {completingId && deals[completingId] && (
              <div className="rounded-2xl border border-white/[0.16] bg-black/75 p-5 shadow-2xl backdrop-blur-2xl">
                <p className="text-[14px] font-semibold text-white">
                  Подтверждение сдачи «{deals[completingId].clientName}» (+{XP_PER_VERIFIED_SITE} XP и кейс)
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
                    onClick={() => handleConfirmDealCompletion(deals[completingId])}
                    className="inline-flex h-9 items-center gap-2 rounded-xl bg-white px-4 text-[13px] font-semibold text-black hover:bg-neutral-200 disabled:opacity-60"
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

            {allDealsList.length === 0 ? (
              <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-12 text-center backdrop-blur-2xl">
                <p className="font-display text-[16px] font-semibold text-white">
                  Сделок пока нет
                </p>
                <p className="mt-1 text-[13.5px] text-neutral-400">
                  Добавьте компанию из «Поиска» / «Волны» или создайте сделку вручную.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setNewDealError(null);
                    setNewDealModalOpen(true);
                  }}
                  className="mt-5 inline-flex h-10 items-center gap-1.5 rounded-xl bg-white px-4 text-[13px] font-semibold text-black transition-colors hover:bg-neutral-200 active:scale-[0.98]"
                >
                  <Plus className="h-4 w-4" />
                  Новая сделка
                </button>
              </div>
            ) : dealsViewMode === 'kanban' ? (
              /* KANBAN BOARD: 5 Columns with Drag & Drop + Reminder Date */
              <div className="flex gap-3.5 overflow-x-auto pb-3">
                {DEAL_STAGES.map((stage) => {
                  const colDeals = allDealsList.filter((d) => d.stage === stage.id);
                  const colSum = colDeals.reduce((sum, d) => sum + (d.amount || 0), 0);

                  return (
                    <div
                      key={stage.id}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => {
                        if (!draggingDealId) return;
                        const deal = deals[draggingDealId];
                        setDraggingDealId(null);
                        if (!deal || deal.stage === stage.id) return;
                        if (stage.id === 'completed') {
                          openCompleteFormForDeal(deal);
                        } else {
                          onUpdateDealStage(deal.businessId, stage.id);
                        }
                      }}
                      className="vesper-glass flex w-[270px] shrink-0 flex-col rounded-2xl p-3.5"
                    >
                      <div className="mb-3 flex items-center justify-between gap-2 border-b border-white/[0.06] pb-2.5">
                        <div className="flex items-center gap-2">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: stage.dot }}
                          />
                          <h3 className="font-display text-[13.5px] font-semibold text-white">
                            {stage.label}
                          </h3>
                          <span className="rounded-md bg-white/[0.08] px-1.5 py-0.5 font-mono text-[11px] text-neutral-300">
                            {colDeals.length}
                          </span>
                        </div>
                        <span className="font-mono text-[11px] tabular-nums text-neutral-400">
                          {formatRub(colSum)}
                        </span>
                      </div>

                      <div className="flex-1 space-y-2.5">
                        {colDeals.length === 0 ? (
                          <div className="rounded-xl border border-dashed border-white/[0.07] py-8 text-center text-[12px] text-neutral-500">
                            Перетащите сюда
                          </div>
                        ) : (
                          colDeals.map((deal) => {
                            const isOverdue =
                              deal.reminderDate && deal.reminderDate <= todayIso && deal.stage !== 'completed';
                            return (
                              <div
                                key={deal.businessId}
                                draggable
                                onDragStart={() => setDraggingDealId(deal.businessId)}
                                onDragEnd={() => setDraggingDealId(null)}
                                className="cursor-grab rounded-xl border border-white/[0.09] bg-black/55 p-3.5 transition-all hover:border-white/[0.2] active:cursor-grabbing"
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <h4 className="font-display text-[14px] font-semibold text-white">
                                    {deal.clientName}
                                  </h4>
                                  <button
                                    type="button"
                                    onClick={() => onRemoveDeal(deal.businessId)}
                                    aria-label="Удалить сделку"
                                    className="text-neutral-500 hover:text-rose-400"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                                <p className="mt-0.5 text-[11.5px] text-neutral-400">
                                  {deal.city} · {deal.nicheLabel}
                                </p>
                                {deal.contact && (
                                  <p className="mt-1 inline-flex items-center gap-1 font-mono text-[11px] text-sky-300">
                                    <Phone className="h-3 w-3 shrink-0 opacity-80" />
                                    <span className="truncate">{deal.contact}</span>
                                  </p>
                                )}

                                {/* Amount */}
                                <div className="mt-2.5 flex items-center gap-1.5 rounded-lg border border-white/[0.07] bg-white/[0.03] px-2.5 py-1">
                                  <span className="text-[11px] text-neutral-500">Чек:</span>
                                  <input
                                    type="number"
                                    min={0}
                                    step={5000}
                                    value={deal.amount}
                                    onChange={(e) =>
                                      onUpdateDealAmount(deal.businessId, Number(e.target.value) || 0)
                                    }
                                    className="w-full bg-transparent font-mono text-[12px] font-medium text-white focus:outline-none"
                                  />
                                  <span className="font-mono text-[11px] text-neutral-500">₽</span>
                                </div>

                                {/* Reminder Date */}
                                <div
                                  className={`mt-2 flex items-center gap-1.5 rounded-lg border px-2.5 py-1 ${
                                    isOverdue
                                      ? 'border-amber-400/40 bg-amber-500/12 text-amber-200'
                                      : 'border-white/[0.07] bg-white/[0.03] text-neutral-300'
                                  }`}
                                >
                                  <CalendarClock className="h-3.5 w-3.5 shrink-0 opacity-75" />
                                  <input
                                    type="date"
                                    value={deal.reminderDate ?? ''}
                                    onChange={(e) =>
                                      onUpdateDealReminder(deal.businessId, e.target.value)
                                    }
                                    aria-label="Дата напоминания"
                                    className="w-full bg-transparent font-mono text-[11.5px] focus:outline-none [color-scheme:dark]"
                                  />
                                </div>

                                {/* Mobile/Quick Stage Selector */}
                                <select
                                  value={deal.stage}
                                  onChange={(e) => {
                                    const next = e.target.value as DealStage;
                                    if (next === 'completed') {
                                      openCompleteFormForDeal(deal);
                                    } else {
                                      onUpdateDealStage(deal.businessId, next);
                                    }
                                  }}
                                  aria-label="Сменить этап сделки"
                                  className="mt-2 h-8 w-full rounded-lg border border-white/[0.08] bg-[#0B0B0F] px-2 text-[11.5px] text-neutral-200 focus:border-white/25 focus:outline-none"
                                >
                                  {DEAL_STAGES.map((st) => (
                                    <option key={st.id} value={st.id} className="bg-[#0B0B0F]">
                                      Этап: {st.label}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            );
                          })
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              /* LIST VIEW */
              <div className="space-y-3">
                {allDealsList.map((deal) => {
                  const isOverdue =
                    deal.reminderDate && deal.reminderDate <= todayIso && deal.stage !== 'completed';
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
                          {deal.contact && (
                            <p className="mt-1 inline-flex items-center gap-1.5 font-mono text-[12px] text-sky-300">
                              <Phone className="h-3 w-3 shrink-0 opacity-80" />
                              {deal.contact}
                            </p>
                          )}
                          {deal.note && (
                            <p className="mt-1 text-[13px] text-neutral-300">{deal.note}</p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5">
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

                          <div
                            className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 ${
                              isOverdue
                                ? 'border-amber-400/40 bg-amber-500/12 text-amber-200'
                                : 'border-white/[0.09] bg-black/50 text-neutral-300'
                            }`}
                          >
                            <CalendarClock className="h-3.5 w-3.5 shrink-0" />
                            <input
                              type="date"
                              value={deal.reminderDate ?? ''}
                              onChange={(e) =>
                                onUpdateDealReminder(deal.businessId, e.target.value)
                              }
                              aria-label="Дата напоминания"
                              className="bg-transparent font-mono text-[12px] focus:outline-none [color-scheme:dark]"
                            />
                          </div>

                          <div className="inline-flex flex-wrap items-center gap-0.5 rounded-xl border border-white/[0.09] bg-black/50 p-1">
                            {DEAL_STAGES.map((st) => {
                              const active = deal.stage === st.id;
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
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* 2. ИЗБРАННОЕ */}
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
                className="inline-flex h-9 items-center gap-2 rounded-xl border border-white/[0.12] bg-white/[0.06] px-3.5 text-[13px] font-medium text-white transition-all hover:border-white/[0.22] hover:bg-white/[0.12] disabled:opacity-40"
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
                      <CompanyLogo
                        logoUrl={biz.logoUrl}
                        websiteUrl={biz.currentUrl}
                        niche={biz.niche}
                        nicheLabel={biz.nicheLabel}
                        monogram={biz.monogram}
                        name={biz.name}
                        size="sm"
                      />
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

                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onAddBusinessToDeals(biz);
                          onNotify(`«${biz.name}» добавлена в сделки`);
                        }}
                        className="h-8.5 rounded-lg border border-white/[0.12] bg-white/[0.06] px-3 text-[12px] font-medium text-white hover:bg-white/[0.12]"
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
            <form onSubmit={handleCreateScript} className="vesper-glass rounded-2xl p-5">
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
                  placeholder="Текст вашего шаблона (поддерживает [Компания], [Город])..."
                  className="w-full resize-none rounded-xl border border-white/[0.1] bg-black/50 p-3.5 text-[13.5px] text-white placeholder:text-neutral-500 focus:border-white/30 focus:outline-none"
                />
                <button
                  type="submit"
                  className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-white text-[13.5px] font-semibold text-black hover:bg-neutral-200"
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
                  <div key={script.id} className="vesper-glass vesper-glass-hover rounded-2xl p-5">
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
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/[0.1] bg-white/[0.05] px-2.5 text-[12px] text-neutral-200 hover:bg-white/[0.12] hover:text-white"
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
              <p className="text-[13.5px] text-neutral-400">
                Каждый сданный сайт проходит проверку ссылки{' '}
                <span className="font-mono text-white">https://</span> и уникальности домена — после чего начисляется{' '}
                <span className="font-mono text-emerald-300">+{XP_PER_VERIFIED_SITE} XP</span>.
              </p>
              <button
                type="button"
                onClick={() => {
                  setShowAddPortfolio((prev) => !prev);
                  setPfError(null);
                }}
                className="inline-flex h-9.5 items-center gap-1.5 rounded-xl bg-white px-4 text-[13px] font-semibold text-black hover:bg-neutral-200 whitespace-nowrap"
              >
                <Plus className="h-4 w-4" />
                Сдать проект
              </button>
            </div>

            {showAddPortfolio && (
              <form
                onSubmit={handleSubmitStandalonePortfolio}
                className="mb-6 rounded-2xl border border-white/[0.14] bg-white/[0.04] p-5 backdrop-blur-2xl"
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
                    placeholder="Ниша"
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
                  placeholder="Кратко: что сделали"
                  className="mt-3 h-10 w-full rounded-xl border border-white/[0.1] bg-black/50 px-3 text-[13px] text-white placeholder:text-neutral-500 focus:border-white/30 focus:outline-none"
                />
                {pfError && <p className="mt-2.5 text-[12.5px] text-rose-400">{pfError}</p>}
                <div className="mt-4 flex items-center gap-2">
                  <button
                    type="submit"
                    disabled={verifying}
                    className="inline-flex h-9 items-center gap-2 rounded-xl bg-white px-4 text-[13px] font-semibold text-black hover:bg-neutral-200 disabled:opacity-60"
                  >
                    {verifying ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Проверяем...
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="h-4 w-4" />
                        Подтвердить (+{XP_PER_VERIFIED_SITE} XP)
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
                <div key={proj.businessId} className="vesper-glass vesper-glass-hover rounded-2xl p-5">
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
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] pt-3">
                    <a
                      href={proj.liveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-mono text-[12px] text-neutral-300 hover:text-white"
                    >
                      <Link2 className="h-3.5 w-3.5" />
                      {proj.liveUrl?.replace(/^https?:\/\//, '')}
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </a>
                    <span className="font-mono text-[13px] font-semibold text-white">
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
            monthlyGoal={profile.monthlyGoal ?? 300000}
            onUpdateMonthlyGoal={(goal) => onUpdateProfile({ monthlyGoal: goal })}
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
            onOpenPublicCard={onOpenPublicCard}
            onNotify={onNotify}
          />
        )}

        {/* 8. НАСТРОЙКИ (Two-Column Discord Layout with Photo/GIF Upload + Live Preview) */}
        {activeTab === 'settings' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,380px)] lg:items-start">
            {/* LEFT COLUMN: Editing Form */}
            <form onSubmit={handleSaveSettings} className="vesper-glass rounded-3xl p-6 space-y-5">
              <div>
                <h2 className="font-display text-[18px] font-bold text-white">
                  Профиль и оформление
                </h2>
                <p className="mt-0.5 text-[13px] text-neutral-400">
                  Загрузите фото или GIF для аватара и баннера напрямую с устройства — всё открыто бесплатно.
                </p>
              </div>

              {/* Hidden File Inputs */}
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/*,.gif"
                className="hidden"
                onChange={(e) => {
                  void handleUploadMediaFile(e.target.files?.[0], 'avatar');
                  e.target.value = '';
                }}
              />
              <input
                ref={bannerInputRef}
                type="file"
                accept="image/*,.gif"
                className="hidden"
                onChange={(e) => {
                  void handleUploadMediaFile(e.target.files?.[0], 'banner');
                  e.target.value = '';
                }}
              />

              {/* Media Uploads: Photo/GIF Avatar & Banner */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border border-white/[0.08] bg-black/45 p-3.5">
                  <p className="text-[12px] font-medium text-neutral-300">Аватар (Фото / GIF)</p>
                  <div className="mt-2.5 flex items-center gap-3">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/[0.15] bg-neutral-900 font-display text-[14px] font-bold text-white">
                      {formAvatar ? (
                        <img src={formAvatar} alt="Аватар" className="h-full w-full object-cover" />
                      ) : (
                        previewInitials
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => avatarInputRef.current?.click()}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-white px-2.5 text-[12px] font-semibold text-black hover:bg-neutral-200"
                      >
                        <Camera className="h-3.5 w-3.5" />
                        Загрузить
                      </button>
                      {formAvatar && (
                        <button
                          type="button"
                          onClick={() => setFormAvatar('')}
                          className="h-8 rounded-lg border border-white/[0.1] px-2 text-[11.5px] text-neutral-400 hover:text-white"
                        >
                          Сброс
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl border border-white/[0.08] bg-black/45 p-3.5">
                  <p className="text-[12px] font-medium text-neutral-300">Баннер (Фото / GIF)</p>
                  <div className="mt-2.5 flex items-center gap-3">
                    <div className="flex h-12 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/[0.15] bg-neutral-900 text-neutral-500">
                      {formBanner ? (
                        <img src={formBanner} alt="Баннер" className="h-full w-full object-cover" />
                      ) : (
                        <ImageIcon className="h-4 w-4" />
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => bannerInputRef.current?.click()}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-white px-2.5 text-[12px] font-semibold text-black hover:bg-neutral-200"
                      >
                        <ImageIcon className="h-3.5 w-3.5" />
                        Загрузить
                      </button>
                      {formBanner && (
                        <button
                          type="button"
                          onClick={() => setFormBanner('')}
                          className="h-8 rounded-lg border border-white/[0.1] px-2 text-[11.5px] text-neutral-400 hover:text-white"
                        >
                          Сброс
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Fields */}
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="text-[12px] text-neutral-400">Имя и фамилия</label>
                  <input
                    type="text"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    className="mt-1 h-10 w-full rounded-xl border border-white/[0.1] bg-black/55 px-3 text-[13.5px] text-white focus:border-white/30 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-[12px] text-neutral-400">Никнейм (@username)</label>
                  <div className="relative mt-1">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-neutral-500">
                      @
                    </span>
                    <input
                      type="text"
                      value={formUsername}
                      onChange={(e) =>
                        setFormUsername(
                          e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 24)
                        )
                      }
                      className="h-10 w-full rounded-xl border border-white/[0.1] bg-black/55 pl-7 pr-3 font-mono text-[13.5px] text-white focus:border-white/30 focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-[12px] text-neutral-400">Город</label>
                  <input
                    type="text"
                    value={formCity}
                    onChange={(e) => setFormCity(e.target.value)}
                    className="mt-1 h-10 w-full rounded-xl border border-white/[0.1] bg-black/55 px-3 text-[13.5px] text-white focus:border-white/30 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-[12px] text-neutral-400">Специализация</label>
                  <input
                    type="text"
                    value={formRole}
                    onChange={(e) => setFormRole(e.target.value)}
                    className="mt-1 h-10 w-full rounded-xl border border-white/[0.1] bg-black/55 px-3 text-[13.5px] text-white focus:border-white/30 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="text-[12px] text-neutral-400">Ссылка на Telegram</label>
                  <input
                    type="text"
                    value={formTelegram}
                    onChange={(e) => setFormTelegram(e.target.value)}
                    placeholder="https://t.me/username или @username"
                    className="mt-1 h-10 w-full rounded-xl border border-white/[0.1] bg-black/55 px-3 font-mono text-[13px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-[12px] text-neutral-400">Ссылка на портфолио</label>
                  <input
                    type="text"
                    value={formPortfolio}
                    onChange={(e) => setFormPortfolio(e.target.value)}
                    placeholder="https://my-portfolio.ru"
                    className="mt-1 h-10 w-full rounded-xl border border-white/[0.1] bg-black/55 px-3 font-mono text-[13px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="text-[12px] text-neutral-400">О себе (отображается в карточке)</label>
                <textarea
                  rows={3}
                  value={formBio}
                  onChange={(e) => setFormBio(e.target.value)}
                  placeholder="Расскажите, какие сайты и продукты создаёте..."
                  className="mt-1 w-full resize-none rounded-xl border border-white/[0.1] bg-black/55 p-3 text-[13.5px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                />
              </div>

              {settingsError && (
                <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-[12.5px] text-rose-200">
                  {settingsError}
                </div>
              )}

              <button
                type="submit"
                disabled={savingSettings}
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-white px-5 text-[13.5px] font-semibold text-black transition-colors hover:bg-neutral-200 active:scale-[0.98] disabled:opacity-50"
              >
                {savingSettings ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Сохраняем...</span>
                  </>
                ) : savedNotice ? (
                  <>
                    <Check className="h-4 w-4 text-emerald-700" />
                    <span>Сохранено в Supabase</span>
                  </>
                ) : (
                  <span>Сохранить изменения</span>
                )}
              </button>
            </form>

            {/* RIGHT COLUMN: Live Profile Preview */}
            <aside className="lg:sticky lg:top-20">
              <p className="mb-2.5 text-[12px] font-medium uppercase tracking-[0.06em] text-neutral-500">
                Как ваш профиль видят другие
              </p>

              <div className="vesper-glass overflow-hidden rounded-3xl !bg-[#09090D]/95">
                {/* Preview Banner */}
                <div className="relative h-28 w-full overflow-hidden bg-gradient-to-br from-white/[0.12] via-neutral-900 to-black">
                  {formBanner && (
                    <img
                      src={formBanner}
                      alt="Предпросмотр баннера"
                      className="h-full w-full object-cover"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#09090D] via-transparent to-transparent" />
                  {profile.isPro && (
                    <div className="absolute right-3 top-3">
                      <VesperProBadge size="xs" />
                    </div>
                  )}
                </div>

                {/* Preview Avatar & Info */}
                <div className="relative -mt-10 px-5 pb-5">
                  <div className="flex items-end justify-between">
                    <div className="relative flex h-18 w-18 items-center justify-center overflow-hidden rounded-full border-4 border-[#09090D] bg-neutral-900 font-display text-[19px] font-bold text-white shadow-xl">
                      {formAvatar ? (
                        <img
                          src={formAvatar}
                          alt="Предпросмотр аватара"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        previewInitials
                      )}
                    </div>
                    <span className="mb-1 rounded-lg border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 font-mono text-[11px] text-neutral-300">
                      Ур. {rankInfo.level} · {rankInfo.rankTitle}
                    </span>
                  </div>

                  <div className="mt-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h3 className="font-display text-[19px] font-bold text-white">
                        {formName || 'Ваше имя'}
                      </h3>
                      {isVerifiedProfile && (
                        <span
                          title="Верифицирован"
                          aria-label="Верифицирован"
                          className="inline-flex items-center text-sky-400"
                        >
                          <BadgeCheck className="h-4.5 w-4.5" />
                        </span>
                      )}
                      {profile.isPro && <VesperProBadge size="xs" />}
                      {customBadgeLabel && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-white/20 bg-white/[0.08] px-1.5 py-0.5 text-[10px] font-medium text-neutral-100">
                          {customBadgeLabel === 'Основатель' ? (
                            <Crown className="h-2.5 w-2.5" />
                          ) : (
                            <Code2 className="h-2.5 w-2.5" />
                          )}
                          {customBadgeLabel}
                        </span>
                      )}
                    </div>
                    <p className="font-mono text-[12.5px] text-neutral-400">
                      @{formUsername || 'username'}
                    </p>
                  </div>

                  <div className="mt-4 rounded-2xl border border-white/[0.07] bg-black/50 p-3.5 text-[12.5px]">
                    <p className="font-medium text-neutral-200">
                      {formRole || 'Веб-дизайнер и разработчик'}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-neutral-400">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3 w-3" />
                        {formCity || 'Россия'}
                      </span>
                      {formTelegram.trim() && (
                        <span className="inline-flex items-center gap-1 font-mono text-[11.5px] text-sky-300">
                          <Send className="h-3 w-3" />
                          {formTelegram
                            .trim()
                            .replace(/^https?:\/\/(www\.)?(t\.me|telegram\.me)\//i, '@')}
                        </span>
                      )}
                    </div>
                    {formBio && (
                      <p className="mt-2.5 border-t border-white/[0.06] pt-2.5 leading-relaxed text-neutral-300">
                        {formBio}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </aside>
          </div>
        )}

        {/* 9. АДМИН-ПАНЕЛЬ (СТРОГО ДЛЯ АДМИНИСТРАТОРОВ) */}
        {activeTab === 'admin' && isAdmin && (
          <AdminPanelTab
            platformUsers={platformUsers}
            businesses={businesses}
            cases={allCases}
            activeDealsCount={activeDealsCount}
            defaultCity={profile.city}
            onAdminUpdateUser={onAdminUpdateUser}
            onAdminCreateCompany={onAdminCreateCompany}
            onAdminUpdateCompany={onAdminUpdateCompany}
            onAdminDeleteCompany={onAdminDeleteCompany}
            onBulkInsertCompanies={onBulkInsertCompanies}
            onAdminToggleCaseHidden={onAdminToggleCaseHidden}
            onPublishCase={onPublishCase}
            onNotify={onNotify}
          />
        )}
      </div>

      {/* Modal: Manual Deal Creation */}
      {newDealModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Новая сделка"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
          onClick={() => setNewDealModalOpen(false)}
        >
          <div
            className="vesper-glass w-full max-w-[460px] rounded-3xl !bg-[#0A0A0E]/96 p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/[0.07] pb-4">
              <div>
                <h3 className="font-display text-[18px] font-bold text-white">
                  Новая сделка
                </h3>
                <p className="mt-0.5 text-[12.5px] text-neutral-400">
                  Добавьте клиента вручную — сделка сохранится в воронке и Supabase
                </p>
              </div>
              <button
                type="button"
                onClick={() => setNewDealModalOpen(false)}
                aria-label="Закрыть окно"
                className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.04] text-neutral-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateManualDealSubmit} className="mt-4 space-y-3.5">
              <div>
                <label className="text-[12px] text-neutral-400">
                  Название клиента / проекта *
                </label>
                <input
                  type="text"
                  autoFocus
                  required
                  value={newDealClient}
                  onChange={(e) => {
                    setNewDealClient(e.target.value);
                    if (newDealError) setNewDealError(null);
                  }}
                  placeholder="Например: Клиника ДентаЛюкс — редизайн"
                  className="mt-1 h-10.5 w-full rounded-xl border border-white/[0.1] bg-black/55 px-3 text-[13.5px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="text-[12px] text-neutral-400">Бюджет в ₽</label>
                  <input
                    type="number"
                    min={0}
                    step={5000}
                    value={newDealAmount}
                    onChange={(e) => setNewDealAmount(e.target.value)}
                    placeholder="80000"
                    className="mt-1 h-10.5 w-full rounded-xl border border-white/[0.1] bg-black/55 px-3 font-mono text-[13.5px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-[12px] text-neutral-400">Этап воронки</label>
                  <select
                    value={newDealStage}
                    onChange={(e) => setNewDealStage(e.target.value as DealStage)}
                    className="mt-1 h-10.5 w-full rounded-xl border border-white/[0.1] bg-[#0B0B0F] px-3 text-[13px] text-white focus:border-white/30 focus:outline-none"
                  >
                    {DEAL_STAGES.map((st) => (
                      <option key={st.id} value={st.id} className="bg-[#0B0B0F]">
                        {st.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-[12px] text-neutral-400">
                  Телефон или Telegram
                </label>
                <input
                  type="text"
                  value={newDealContact}
                  onChange={(e) => setNewDealContact(e.target.value)}
                  placeholder="+7 (999) 123-45-67 или @client_tg"
                  className="mt-1 h-10.5 w-full rounded-xl border border-white/[0.1] bg-black/55 px-3 font-mono text-[13px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                />
              </div>

              {newDealError && (
                <p className="text-[12.5px] text-rose-400">{newDealError}</p>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setNewDealModalOpen(false)}
                  className="h-10 rounded-xl border border-white/[0.1] px-4 text-[13px] text-neutral-300 hover:bg-white/[0.06] hover:text-white"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  disabled={creatingDeal}
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-white px-5 text-[13px] font-semibold text-black transition-colors hover:bg-neutral-200 active:scale-[0.98] disabled:opacity-50"
                >
                  {creatingDeal ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Сохраняем...
                    </>
                  ) : (
                    <>
                      <Plus className="h-4 w-4" />
                      Создать сделку
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
