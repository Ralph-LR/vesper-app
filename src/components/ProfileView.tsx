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
  CreditCard,
  Crown,
  Download,
  Eye,
  EyeOff,
  FolderCheck,
  Heart,
  IdCard,
  Image as ImageIcon,
  Kanban,
  KeyRound,
  Link2,
  List,
  Loader2,
  Lock,
  LogOut,
  Mail,
  MapPin,
  Phone,
  Plus,
  Send,
  Settings,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  AccountRole,
  AutoFlowLeadInput,
  Business,
  CaseStudy,
  DealRecord,
  DealStage,
  PlatformUser,
  ProfileTab,
  SiteReport,
  SiteStatus,
  SubscriptionTier,
  SupportTicket,
  SupportTicketStatus,
  UserProfile,
} from '../types';
import {
  exportFavoritesToCsv,
  formatRub,
  formatXp,
  ICON_LEVEL_BASE,
  RANK_LADDER,
  RankProgress,
  validatePortfolioSubmission,
  XP_PER_VERIFIED_SITE,
} from '../utils/vesperHelpers';
import { useLanguage } from '../contexts/LanguageContext';
import { getCityLabel, getDealStageLabel, getNicheLabel } from '../utils/i18n';
import { STATUS_META } from '../data/businesses';
import { CATALOG_CITIES, CATALOG_NICHES } from '../data/offerGenerator';
import {
  isValidUsername,
  normalizeUsername,
  supabase,
  uploadProfileMediaToAvatars,
  validateStrongPassword,
} from '../lib/supabase';
import { CompanyLogo } from './BrandIcons';
import {
  ProfileAnalyticsTab,
  ProfileBusinessCardTab,
  ProfileCalculatorTab,
} from './ProfileExtras';
import { AdminPanelTab } from './AdminPanelTab';
import { BillingPlansTab } from './BillingPlansTab';
import { VesperProBadge } from './VesperProBadge';
import { VesperLevelBadge } from './VesperLevelBadge';
import { isRalphIdentity } from './RalphBusinessCard';

interface ProfileViewProps {
  profile: UserProfile;
  isAdmin: boolean;
  rankInfo: RankProgress;
  businesses: Business[];
  allCases: CaseStudy[];
  platformUsers: PlatformUser[];
  favorites: string[];
  deals: Record<string, DealRecord>;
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
    previewImageUrl?: string;
    previewFile?: File | null;
  }) => void;
  onRemoveDeal: (businessId: string) => void;
  onUpdateProfile: (patch: Partial<UserProfile>) => void | Promise<{ error?: string }>;
  onChangePassword?: (params: {
    currentPassword: string;
    newPassword: string;
  }) => Promise<{ error?: string }>;
  onRefreshProfiles?: () => Promise<{ count: number; error?: string }>;
  onAdminUpdateUser: (
    targetUserId: string,
    patch: {
      accountRole?: AccountRole;
      badges?: string[];
      isVerified?: boolean;
      isPro?: boolean;
      subscriptionTier?: SubscriptionTier;
      level?: number;
      xp?: number;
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
      mapUrl?: string;
    }
  ) => Promise<{ error?: string }>;
  onAdminDeleteCompany: (companyId: string) => Promise<{ error?: string }>;
  onBulkInsertCompanies: (
    items: AutoFlowLeadInput[]
  ) => Promise<{ insertedCount: number; duplicateCount: number; error?: string }>;
  onAdminToggleCaseHidden: (caseId: string, hidden: boolean) => Promise<{ error?: string }>;
  siteReports?: SiteReport[];
  onModerateSiteReport?: (
    reportId: string,
    action: 'approve' | 'reject'
  ) => Promise<{ error?: string }>;
  supportTickets?: SupportTicket[];
  onRefreshSupportTickets?: () => Promise<{ count: number; error?: string }>;
  onUpdateSupportTicketStatus?: (
    ticketId: string,
    status: SupportTicketStatus
  ) => Promise<{ error?: string }>;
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
  onOpenSupportChat?: () => void;
  onOpenFounderCard?: () => void;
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
  onToggleFavorite,
  onAddBusinessToDeals,
  onCreateManualDeal,
  onUpdateDealStage,
  onUpdateDealAmount,
  onUpdateDealReminder,
  onCompleteDealVerified,
  onRemoveDeal,
  onUpdateProfile,
  onChangePassword,
  onRefreshProfiles,
  onAdminUpdateUser,
  onAdminCreateCompany,
  onAdminUpdateCompany,
  onAdminDeleteCompany,
  onBulkInsertCompanies,
  onAdminToggleCaseHidden,
  siteReports = [],
  onModerateSiteReport,
  supportTickets = [],
  onRefreshSupportTickets,
  onUpdateSupportTicketStatus,
  onPublishCase,
  onOpenPublicCard,
  onOpenSupportChat,
  onOpenFounderCard,
  onSignOut,
  onNotify,
}) => {
  const { language, setLanguage, copy } = useLanguage();
  const [activeTab, setActiveTab] = useState<ProfileTab>(() => {
    if (typeof window === 'undefined') return 'deals';
    try {
      const saved = window.localStorage.getItem('vesperx_profile_subtab');
      if (
        saved === 'deals' ||
        saved === 'favorites' ||
        saved === 'portfolio' ||
        saved === 'analytics' ||
        saved === 'calculator' ||
        saved === 'card' ||
        saved === 'billing' ||
        saved === 'settings' ||
        saved === 'admin'
      ) {
        if (saved === 'admin' && !isAdmin) return 'deals';
        return saved;
      }
    } catch {
      // ignore storage errors
    }
    return 'deals';
  });

  useEffect(() => {
    if (!isAdmin && activeTab === 'admin') {
      setActiveTab('deals');
      return;
    }
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem('vesperx_profile_subtab', activeTab);
    } catch {
      // ignore storage errors
    }
  }, [isAdmin, activeTab]);
  const [dealsViewMode, setDealsViewMode] = useState<'list' | 'kanban'>('kanban');
  const [draggingDealId, setDraggingDealId] = useState<string | null>(null);

  // Manual deal creation modal state
  const [newDealModalOpen, setNewDealModalOpen] = useState(false);
  const [newDealClient, setNewDealClient] = useState('');
  const [newDealAmount, setNewDealAmount] = useState('15000');
  const [newDealContact, setNewDealContact] = useState('');
  const [newDealStage, setNewDealStage] = useState<DealStage>('new');
  const [newDealError, setNewDealError] = useState<string | null>(null);
  const [creatingDeal, setCreatingDeal] = useState(false);

  const [completingId, setCompletingId] = useState<string | null>(null);
  const [completeClientName, setCompleteClientName] = useState('');
  const [completeUrl, setCompleteUrl] = useState('');
  const [completeAmount, setCompleteAmount] = useState('');
  const [completeDuration, setCompleteDuration] = useState('7');
  const [completePreviewUrl, setCompletePreviewUrl] = useState('');
  const [uploadingCompletePreview, setUploadingCompletePreview] = useState(false);
  const [completeError, setCompleteError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);

  const [showAddPortfolio, setShowAddPortfolio] = useState(false);
  const [pfClient, setPfClient] = useState('');
  const [pfCity, setPfCity] = useState(profile.city);
  const [pfNiche, setPfNiche] = useState('Авто и детейлинг');
  const [pfUrl, setPfUrl] = useState('');
  const [pfAmount, setPfAmount] = useState('10000');
  const [pfDays, setPfDays] = useState('5');
  const [pfNote, setPfNote] = useState('');
  const [pfPreviewUrl, setPfPreviewUrl] = useState('');
  const [uploadingPfPreview, setUploadingPfPreview] = useState(false);
  const [pfError, setPfError] = useState<string | null>(null);

  // Settings Block 1: Profile & Card + Live Preview state
  const [formName, setFormName] = useState(profile.name);
  const [formUsername, setFormUsername] = useState(profile.username);
  const [formCity, setFormCity] = useState(profile.city);
  const [formRole, setFormRole] = useState(profile.senderRole);
  const [formTelegram, setFormTelegram] = useState(profile.telegramUrl ?? '');
  const [formWhatsapp, setFormWhatsapp] = useState(profile.whatsapp ?? '');
  const [formPortfolio, setFormPortfolio] = useState(profile.portfolioUrl);
  const [formBio, setFormBio] = useState(profile.bio ?? '');
  const [formAvatar, setFormAvatar] = useState(profile.avatarUrl);
  const [formBanner, setFormBanner] = useState(profile.bannerUrl ?? '');
  const [uploadingMedia, setUploadingMedia] = useState<'avatar' | 'banner' | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  // Settings Block 2: Work Preferences state
  const [workDefaultCity, setWorkDefaultCity] = useState(profile.city || 'Все города');
  const [workDefaultNiche, setWorkDefaultNiche] = useState(profile.defaultNiche || 'all');
  const [workLanguage, setWorkLanguage] = useState<'ru' | 'en'>(profile.language ?? 'ru');
  const [savingWorkPrefs, setSavingWorkPrefs] = useState(false);
  const [savedWorkNotice, setSavedWorkNotice] = useState(false);

  // Settings Block 3: Security state
  const [currentPassword, setCurrentPassword] = useState('');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSaved, setPasswordSaved] = useState(false);
  const [sendingResetEmail, setSendingResetEmail] = useState(false);
  const [resetEmailSent, setResetEmailSent] = useState(false);
  const [resetEmailError, setResetEmailError] = useState<string | null>(null);

  const passwordRulesCheck = useMemo(
    () => validateStrongPassword(newPassword, language),
    [newPassword, language]
  );

  const passwordCooldownHours = useMemo(() => {
    let changedIso = profile.passwordChangedAt;
    if (!changedIso && typeof window !== 'undefined' && profile.id) {
      try {
        changedIso = window.localStorage.getItem(`vesperx_pwd_changed_${profile.id}`) ?? undefined;
      } catch {
        // ignore storage errors
      }
    }
    if (!changedIso) return 0;
    const ts = new Date(changedIso).getTime();
    if (!Number.isFinite(ts)) return 0;
    const diff = Date.now() - ts;
    const dayMs = 24 * 60 * 60 * 1000;
    if (diff >= 0 && diff < dayMs) {
      return Math.max(1, Math.ceil((dayMs - diff) / (60 * 60 * 1000)));
    }
    return 0;
  }, [profile.id, profile.passwordChangedAt, passwordSaved]);

  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const bannerInputRef = useRef<HTMLInputElement | null>(null);
  const pfPreviewInputRef = useRef<HTMLInputElement | null>(null);
  const completePreviewInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setFormName(profile.name);
    setFormUsername(profile.username);
    setFormCity(profile.city);
    setFormRole(profile.senderRole);
    setFormTelegram(profile.telegramUrl ?? '');
    setFormWhatsapp(profile.whatsapp ?? '');
    setFormPortfolio(profile.portfolioUrl);
    setFormBio(profile.bio ?? '');
    setFormAvatar(profile.avatarUrl);
    setFormBanner(profile.bannerUrl ?? '');
    setWorkDefaultCity(profile.city || 'Все города');
    setWorkDefaultNiche(profile.defaultNiche || 'all');
    setWorkLanguage(profile.language ?? 'ru');
  }, [
    profile.name,
    profile.username,
    profile.city,
    profile.senderRole,
    profile.telegramUrl,
    profile.whatsapp,
    profile.portfolioUrl,
    profile.bio,
    profile.avatarUrl,
    profile.bannerUrl,
    profile.defaultNiche,
    profile.language,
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
      setNewDealError(
        language === 'en'
          ? 'Please enter client or project name.'
          : 'Укажите название клиента или проекта.'
      );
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
    onNotify(language === 'en' ? 'Deal added to pipeline' : 'Сделка добавлена в воронку');
  };

  const openCompleteFormForDeal = (deal: DealRecord) => {
    setCompletingId(deal.businessId);
    setCompleteClientName(deal.clientName);
    setCompleteUrl(deal.liveUrl ?? '');
    setCompleteAmount(String(deal.amount || 15000));
    setCompleteDuration(String(deal.durationDays ?? 7));
    setCompletePreviewUrl(deal.previewImage ?? '');
    setCompleteError(null);
  };

  const handleUploadCaseScreenshot = async (
    file: File | undefined,
    target: 'portfolio' | 'complete'
  ) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onNotify('Поддерживаются изображения PNG, JPG и WebP');
      return;
    }
    if (file.size > MAX_MEDIA_BYTES) {
      onNotify('Скриншот больше 4 МБ — выберите файл полегче');
      return;
    }

    if (target === 'portfolio') {
      setUploadingPfPreview(true);
      setPfError(null);
    } else {
      setUploadingCompletePreview(true);
      setCompleteError(null);
    }

    const res = await uploadProfileMediaToAvatars(file, profile.id, 'case', MAX_MEDIA_BYTES);

    if (target === 'portfolio') {
      setUploadingPfPreview(false);
      if (res.error || !res.publicUrl) {
        const msg = res.error ?? 'Не удалось загрузить скриншот в облако';
        setPfError(msg);
        onNotify(msg);
        return;
      }
      setPfPreviewUrl(res.publicUrl);
      onNotify('Скриншот сайта загружен в облако');
    } else {
      setUploadingCompletePreview(false);
      if (res.error || !res.publicUrl) {
        const msg = res.error ?? 'Не удалось загрузить скриншот в облако';
        setCompleteError(msg);
        onNotify(msg);
        return;
      }
      setCompletePreviewUrl(res.publicUrl);
      onNotify('Скриншот сайта загружен в облако');
    }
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
        durationDays: Math.max(1, Number(completeDuration) || 7),
        note: deal.note,
        previewImageUrl: completePreviewUrl || undefined,
      });
      setVerifying(false);
      setCompletingId(null);
      setCompletePreviewUrl('');
      onNotify(`Проект подтверждён! +${XP_PER_VERIFIED_SITE} XP начислено и кейс опубликован.`);
    }, 350);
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
        amount: Number(pfAmount) || 10000,
        durationDays: Math.max(1, Number(pfDays) || 5),
        note: pfNote.trim() || 'Разработка и запуск современного сайта',
        previewImageUrl: pfPreviewUrl || undefined,
      });
      setVerifying(false);
      setShowAddPortfolio(false);
      setPfClient('');
      setPfUrl('');
      setPfNote('');
      setPfPreviewUrl('');
      onNotify(`Работа добавлена в портфолио, визитку и витрину (+${XP_PER_VERIFIED_SITE} XP)`);
    }, 350);
  };

  const handleUploadMediaFile = async (
    file: File | undefined,
    kind: 'avatar' | 'banner'
  ) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onNotify(
        language === 'en'
          ? 'Supported formats: PNG, JPG, WebP, GIF'
          : 'Поддерживаются изображения PNG, JPG, WebP и GIF'
      );
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      onNotify(
        language === 'en'
          ? 'File exceeds 8 MB — choose a smaller image'
          : 'Файл больше 8 МБ — выберите изображение или GIF полегче'
      );
      return;
    }

    setUploadingMedia(kind);
    setSettingsError(null);
    const res = await uploadProfileMediaToAvatars(file, profile.id, kind, 8 * 1024 * 1024);
    if (res.error || !res.publicUrl) {
      setUploadingMedia(null);
      const msg =
        res.error ??
        (language === 'en' ? 'Failed to upload image' : 'Не удалось загрузить файл');
      setSettingsError(msg);
      onNotify(msg);
      return;
    }

    const publicUrl = res.publicUrl;
    if (kind === 'avatar') {
      setFormAvatar(publicUrl);
      const saveRes = await onUpdateProfile({ avatarUrl: publicUrl });
      setUploadingMedia(null);
      if (saveRes && saveRes.error) {
        setSettingsError(saveRes.error);
        onNotify(saveRes.error);
      } else {
        onNotify(language === 'en' ? 'Avatar updated and saved' : 'Аватар сохранён и синхронизирован');
      }
    } else {
      setFormBanner(publicUrl);
      const saveRes = await onUpdateProfile({ bannerUrl: publicUrl });
      setUploadingMedia(null);
      if (saveRes && saveRes.error) {
        setSettingsError(saveRes.error);
        onNotify(saveRes.error);
      } else {
        onNotify(language === 'en' ? 'Banner updated and saved' : 'Баннер сохранён и синхронизирован');
      }
    }
  };

  const handleMediaPaste = (
    e: React.ClipboardEvent<HTMLElement>,
    kind: 'avatar' | 'banner'
  ) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.type.startsWith('image/')) {
        const blob = item.getAsFile();
        if (blob) {
          e.preventDefault();
          const ext = blob.type.split('/')[1] || 'png';
          const pastedFile = new File([blob], `pasted-${kind}-${Date.now()}.${ext}`, {
            type: blob.type,
          });
          void handleUploadMediaFile(pastedFile, kind);
          return;
        }
      }
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSettingsError(null);
    setSavedNotice(false);

    const cleanName = formName.trim();
    const cleanUsername = normalizeUsername(formUsername);
    const cleanCity = formCity.trim();
    const cleanRole = formRole.trim();

    if (cleanName.length < 2) {
      setSettingsError(
        language === 'en' ? 'Enter your name (min 2 characters).' : 'Укажите имя (минимум 2 символа).'
      );
      return;
    }
    if (!isValidUsername(cleanUsername)) {
      setSettingsError(
        language === 'en'
          ? 'Username must be 3–24 characters (a-z, 0-9, _).'
          : 'Никнейм @username должен содержать от 3 до 24 латинских букв, цифр или _.'
      );
      return;
    }
    if (cleanCity.length < 2) {
      setSettingsError(language === 'en' ? 'Enter your city.' : 'Укажите ваш город.');
      return;
    }
    if (cleanRole.length < 2) {
      setSettingsError(language === 'en' ? 'Enter your role / specialization.' : 'Укажите вашу специализацию.');
      return;
    }

    setSavingSettings(true);
    const res = await onUpdateProfile({
      name: cleanName,
      username: cleanUsername,
      city: cleanCity,
      senderRole: cleanRole,
      telegramUrl: formTelegram.trim(),
      whatsapp: formWhatsapp.trim(),
      portfolioUrl: formPortfolio.trim(),
      bio: formBio.trim(),
      avatarUrl: formAvatar.trim(),
      bannerUrl: formBanner.trim(),
    });
    setSavingSettings(false);

    if (res && res.error) {
      setSettingsError(res.error);
      onNotify(
        language === 'en' ? `Save error: ${res.error}` : `Ошибка сохранения: ${res.error}`
      );
      return;
    }
    setSavedNotice(true);
    onNotify(
      language === 'en'
        ? 'Profile and business card saved'
        : 'Профиль и визитка сохранены в облаке'
    );
    window.setTimeout(() => setSavedNotice(false), 2000);
  };

  const handleSaveWorkPrefs = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingWorkPrefs(true);
    setLanguage(workLanguage);
    const cleanCity = workDefaultCity.trim() || 'Россия';
    const res = await onUpdateProfile({
      city: cleanCity,
      defaultNiche: workDefaultNiche || 'all',
      language: workLanguage,
    });
    setSavingWorkPrefs(false);
    if (res && res.error) {
      onNotify(res.error);
      return;
    }
    setSavedWorkNotice(true);
    onNotify(
      workLanguage === 'en'
        ? 'Workspace preferences saved'
        : 'Параметры работы сохранены в облаке'
    );
    window.setTimeout(() => setSavedWorkNotice(false), 2000);
  };

  const handleSwitchLanguage = async (nextLang: 'ru' | 'en') => {
    setWorkLanguage(nextLang);
    setLanguage(nextLang);
    const res = await onUpdateProfile({ language: nextLang });
    if (res && res.error) {
      onNotify(res.error);
      return;
    }
    onNotify(
      nextLang === 'en'
        ? 'Interface language switched to English'
        : 'Язык интерфейса переключён на русский'
    );
  };

  const handleChangePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    if (profile.email && !currentPassword) {
      setPasswordError(
        language === 'en'
          ? 'Please enter your current password.'
          : 'Введите текущий пароль для подтверждения.'
      );
      return;
    }
    if (!passwordRulesCheck.valid) {
      setPasswordError(passwordRulesCheck.error ?? copy.settings.passwordRulesHint);
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError(
        language === 'en' ? 'Passwords do not match.' : 'Пароли не совпадают.'
      );
      return;
    }
    if (currentPassword && currentPassword === newPassword) {
      setPasswordError(
        language === 'en'
          ? 'New password must be different from your current password.'
          : 'Новый пароль должен отличаться от текущего.'
      );
      return;
    }
    if (!onChangePassword) return;
    setSavingPassword(true);
    const res = await onChangePassword({
      currentPassword,
      newPassword,
    });
    setSavingPassword(false);
    if (res.error) {
      setPasswordError(res.error);
      onNotify(res.error);
      return;
    }
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setPasswordSaved(true);
    onNotify(copy.settings.updatedPasswordBtn);
    window.setTimeout(() => setPasswordSaved(false), 2500);
  };

  const handleSendPasswordResetEmail = async () => {
    const targetEmail = (profile.email ?? '').trim();
    setResetEmailError(null);
    if (!targetEmail || !targetEmail.includes('@')) {
      const msg =
        language === 'en'
          ? 'No verified email linked to this account.'
          : 'К аккаунту не привязан корректный email.';
      setResetEmailError(msg);
      onNotify(msg);
      return;
    }

    setSendingResetEmail(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(targetEmail, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) {
        const lower = error.message.toLowerCase();
        const friendly =
          lower.includes('rate limit') || lower.includes('too many')
            ? language === 'en'
              ? 'Too many requests. Please wait a minute and try again.'
              : 'Слишком много запросов. Повторите попытку через минуту.'
            : error.message;
        setResetEmailError(friendly);
        onNotify(friendly);
      } else {
        setResetEmailSent(true);
        onNotify(
          language === 'en'
            ? `Confirmation link sent to ${targetEmail}`
            : `Ссылка для смены пароля отправлена на ${targetEmail}`
        );
      }
    } catch {
      const msg =
        language === 'en'
          ? 'Network error. Please try again.'
          : 'Ошибка сети. Проверьте подключение и попробуйте ещё раз.';
      setResetEmailError(msg);
      onNotify(msg);
    } finally {
      setSendingResetEmail(false);
    }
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
    { id: 'deals', label: copy.profileTabs.deals, count: allDealsList.length, icon: <Briefcase className="h-3.5 w-3.5" /> },
    { id: 'favorites', label: copy.profileTabs.favorites, count: favoriteBusinesses.length, icon: <Heart className="h-3.5 w-3.5" /> },
    { id: 'portfolio', label: copy.profileTabs.portfolio, count: completedPortfolio.length, icon: <FolderCheck className="h-3.5 w-3.5" /> },
    { id: 'analytics', label: copy.profileTabs.analytics, icon: <BarChart3 className="h-3.5 w-3.5" /> },
    { id: 'calculator', label: copy.profileTabs.calculator, icon: <Calculator className="h-3.5 w-3.5" /> },
    { id: 'card', label: copy.profileTabs.card, icon: <IdCard className="h-3.5 w-3.5" /> },
    { id: 'billing', label: copy.profileTabs.billing, icon: <CreditCard className="h-3.5 w-3.5" /> },
    { id: 'settings', label: copy.profileTabs.settings, icon: <Settings className="h-3.5 w-3.5" /> },
    ...(isAdmin
      ? [{ id: 'admin' as ProfileTab, label: copy.profileTabs.admin, icon: <Shield className="h-3.5 w-3.5" /> }]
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
              <span className="hidden sm:inline">
                {language === 'en' ? 'Customize' : 'Оформление'}
              </span>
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
                  {onOpenFounderCard && isRalphIdentity(profile.name, profile.username) ? (
                    <button
                      type="button"
                      onClick={onOpenFounderCard}
                      className="cursor-pointer text-left font-display text-[23px] font-bold tracking-[-0.02em] text-white transition-opacity hover:opacity-80 focus:outline-none sm:text-[26px]"
                    >
                      {profile.name}
                    </button>
                  ) : (
                    <h1 className="font-display text-[23px] font-bold tracking-[-0.02em] text-white sm:text-[26px]">
                      {profile.name}
                    </h1>
                  )}
                  {isVerifiedProfile && (
                    <span
                      title={language === 'en' ? 'Verified' : 'Верифицирован'}
                      aria-label={language === 'en' ? 'Verified' : 'Верифицирован'}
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
                  {(profile.accountRole === 'admin' ||
                    profile.accountRole === 'moderator' ||
                    profile.accountRole === 'curator') && (
                    <span className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-white/[0.05] px-2 py-0.5 text-[11px] font-medium text-zinc-300">
                      <Shield className="h-3 w-3 text-zinc-400" />
                      {profile.accountRole === 'admin'
                        ? language === 'en'
                          ? 'Admin'
                          : 'Админ'
                        : language === 'en'
                          ? 'Moderator'
                          : 'Модератор'}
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
                    {getCityLabel(profile.city, language)}
                  </span>
                </div>

                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <VesperLevelBadge
                    level={rankInfo.level}
                    labelPrefix="Lv."
                    suffix={rankInfo.rankTitle}
                    size="sm"
                    variant="pill"
                  />
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 py-0.5 text-[11.5px] font-medium text-neutral-400 transition-colors hover:border-white/[0.2] hover:bg-white/[0.08] hover:text-white"
                  >
                    <LogOut className="h-3 w-3" />
                    {language === 'en' ? 'Sign out' : 'Выйти'}
                  </button>
                </div>
              </div>
            </div>

            {/* Right Metrics */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-stretch">
              <div className="rounded-2xl border border-white/[0.08] bg-black/55 px-4.5 py-3 sm:min-w-[180px]">
                <p className="text-[11.5px] text-neutral-400">
                  {language === 'en' ? 'Monthly revenue' : 'Доход за месяц'}
                </p>
                <p className="mt-0.5 font-mono text-[20px] font-bold tabular-nums text-white">
                  {formatRub(rankInfo.monthlyIncome)}
                </p>
                <p className="text-[11px] text-neutral-500">
                  {language === 'en' ? 'From closed deals' : 'По закрытым сделкам'}
                </p>
              </div>

              <div className="rounded-2xl border border-white/[0.08] bg-black/55 px-4.5 py-3 sm:w-[290px]">
                <div className="flex items-center justify-between gap-2 text-[11.5px]">
                  <span className="font-medium text-neutral-200">
                    {rankInfo.level >= ICON_LEVEL_BASE
                      ? `Lv. ${rankInfo.level} · ${rankInfo.rankTitle}`
                      : `Lv. ${rankInfo.level} / ${RANK_LADDER.length} · ${rankInfo.rankTitle}`}
                  </span>
                  <span className="shrink-0 font-mono tabular-nums text-white">
                    {formatXp(rankInfo.xp)} / {formatXp(rankInfo.nextRankXp)} XP
                  </span>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.1]">
                  <div
                    className="h-full rounded-full bg-white transition-all duration-500"
                    style={{ width: `${Math.max(4, rankInfo.progressPercent)}%` }}
                  />
                </div>
                <p className="mt-1.5 text-[11px] text-neutral-400">
                  {`Next: ${rankInfo.nextRankTitle ?? 'VesperX Icon'} · ${formatXp(rankInfo.nextRankXp)} XP`}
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
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 text-[13px] font-medium whitespace-nowrap transition-all active:scale-[0.98] ${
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
                  {language === 'en' ? 'Deal pipeline' : 'Воронка сделок'}
                </h2>
                <p className="text-[12.5px] text-neutral-400">
                  {language === 'en'
                    ? 'Switch between List and Kanban views and set follow-up reminders.'
                    : 'Переключайтесь между списком и Канбан-доской, задавайте даты напоминаний.'}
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
                  <span>{copy.profile.newDealBtn}</span>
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
                    {copy.profile.listMode}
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
                    {copy.profile.kanbanMode}
                  </button>
                </div>
              </div>
            </div>

            {/* Inline Completion Verification Modal/Banner if triggered from Kanban or List */}
            {completingId && deals[completingId] && (
              <div className="rounded-2xl border border-white/[0.16] bg-black/75 p-5 shadow-2xl backdrop-blur-2xl">
                <p className="text-[14px] font-semibold text-white">
                  {language === 'en'
                    ? `Confirm launch "${deals[completingId].clientName}" (+${XP_PER_VERIFIED_SITE} XP & case)`
                    : `Подтверждение сдачи «${deals[completingId].clientName}» (+${XP_PER_VERIFIED_SITE} XP и кейс)`}
                </p>
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <input
                    type="text"
                    value={completeClientName}
                    onChange={(e) => setCompleteClientName(e.target.value)}
                    placeholder={language === 'en' ? 'Client name' : 'Название клиента'}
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
                    placeholder={language === 'en' ? 'Amount (₽)' : 'Чек в ₽'}
                    className="h-10 rounded-xl border border-white/[0.1] bg-white/[0.04] px-3 font-mono text-[13px] text-white placeholder:text-neutral-500 focus:border-white/30 focus:outline-none"
                  />
                  <input
                    type="number"
                    min={1}
                    value={completeDuration}
                    onChange={(e) => setCompleteDuration(e.target.value)}
                    placeholder={language === 'en' ? 'Timeline (days)' : 'Срок (дней)'}
                    className="h-10 rounded-xl border border-white/[0.1] bg-white/[0.04] px-3 font-mono text-[13px] text-white placeholder:text-neutral-500 focus:border-white/30 focus:outline-none"
                  />
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <input
                    ref={completePreviewInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      void handleUploadCaseScreenshot(e.target.files?.[0], 'complete');
                      e.target.value = '';
                    }}
                  />
                  <button
                    type="button"
                    disabled={uploadingCompletePreview}
                    onClick={() => completePreviewInputRef.current?.click()}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/[0.12] bg-white/[0.05] px-3 text-[12.5px] font-medium text-neutral-200 hover:border-white/25 hover:text-white disabled:opacity-50"
                  >
                    {uploadingCompletePreview ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Upload className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {uploadingCompletePreview
                        ? language === 'en'
                          ? 'Uploading screenshot...'
                          : 'Загружаем скриншот...'
                        : completePreviewUrl
                          ? language === 'en'
                            ? 'Replace screenshot'
                            : 'Заменить скриншот сайта'
                          : language === 'en'
                            ? 'Upload screenshot'
                            : 'Загрузить скриншот сайта'}
                    </span>
                  </button>
                  {completePreviewUrl && (
                    <div className="flex items-center gap-2">
                      <img
                        src={completePreviewUrl}
                        alt={language === 'en' ? 'Screenshot preview' : 'Превью скриншота'}
                        className="h-9 w-16 rounded-lg border border-white/15 object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => setCompletePreviewUrl('')}
                        className="text-[11.5px] text-neutral-400 hover:text-white"
                      >
                        {language === 'en' ? 'Remove' : 'Убрать'}
                      </button>
                    </div>
                  )}
                </div>
                {completeError && (
                  <p className="mt-2 text-[12.5px] text-rose-400">{completeError}</p>
                )}
                <div className="mt-3 flex items-center gap-2">
                  <button
                    type="button"
                    disabled={verifying || uploadingCompletePreview}
                    onClick={() => handleConfirmDealCompletion(deals[completingId])}
                    className="inline-flex h-9 items-center gap-2 rounded-xl bg-white px-4 text-[13px] font-semibold text-black hover:bg-neutral-200 disabled:opacity-60"
                  >
                    {verifying ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        {language === 'en' ? 'Checking link...' : 'Проверяем ссылку...'}
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="h-4 w-4" />
                        {language === 'en' ? 'Confirm launch' : 'Подтвердить сдачу'}
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCompletingId(null)}
                    className="h-9 rounded-xl px-3 text-[12.5px] text-neutral-400 hover:text-white"
                  >
                    {language === 'en' ? 'Cancel' : 'Отмена'}
                  </button>
                </div>
              </div>
            )}

            {allDealsList.length === 0 ? (
              <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-12 text-center backdrop-blur-2xl">
                <p className="font-display text-[16px] font-semibold text-white">
                  {copy.profile.emptyDealsTitle}
                </p>
                <p className="mt-1 text-[13.5px] text-neutral-400">
                  {copy.profile.emptyDealsDesc}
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
                  {copy.profile.newDealBtn}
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
                            {getDealStageLabel(stage.id, language)}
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
                            {language === 'en' ? 'Drop deal here' : 'Перетащите сюда'}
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
                                    aria-label={language === 'en' ? 'Delete deal' : 'Удалить сделку'}
                                    className="text-neutral-500 hover:text-rose-400"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                                <p className="mt-0.5 text-[11.5px] text-neutral-400">
                                  {getCityLabel(deal.city, language)} · {deal.nicheLabel}
                                </p>
                                {deal.contact && (
                                  <p className="mt-1 inline-flex items-center gap-1 font-mono text-[11px] text-sky-300">
                                    <Phone className="h-3 w-3 shrink-0 opacity-80" />
                                    <span className="truncate">{deal.contact}</span>
                                  </p>
                                )}

                                {/* Amount */}
                                <div className="mt-2.5 flex items-center gap-1.5 rounded-lg border border-white/[0.07] bg-white/[0.03] px-2.5 py-1">
                                  <span className="text-[11px] text-neutral-500">
                                    {language === 'en' ? 'Amount:' : 'Чек:'}
                                  </span>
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
                                    aria-label={language === 'en' ? 'Reminder date' : 'Дата напоминания'}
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
                                  aria-label={language === 'en' ? 'Change deal stage' : 'Сменить этап сделки'}
                                  className="mt-2 h-8 w-full rounded-lg border border-white/[0.08] bg-[#0B0B0F] px-2 text-[11.5px] text-neutral-200 focus:border-white/25 focus:outline-none"
                                >
                                  {DEAL_STAGES.map((st) => (
                                    <option key={st.id} value={st.id} className="bg-[#0B0B0F]">
                                      {language === 'en' ? 'Stage: ' : 'Этап: '}
                                      {getDealStageLabel(st.id, language)}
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
                            <span className="text-[11.5px] text-neutral-500">
                              {language === 'en' ? 'Amount:' : 'Чек:'}
                            </span>
                            <input
                              type="number"
                              min={0}
                              step={5000}
                              value={deal.amount}
                              onChange={(e) =>
                                onUpdateDealAmount(deal.businessId, Number(e.target.value) || 0)
                              }
                              aria-label={language === 'en' ? 'Deal amount in RUB' : 'Сумма чека в рублях'}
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
                              aria-label={language === 'en' ? 'Reminder date' : 'Дата напоминания'}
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
                                  {st.label && getDealStageLabel(st.id, language)}
                                </button>
                              );
                            })}
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              onRemoveDeal(deal.businessId);
                              onNotify(
                                language === 'en'
                                  ? `Deal "${deal.clientName}" deleted`
                                  : `Сделка «${deal.clientName}» удалена`
                              );
                            }}
                            aria-label={language === 'en' ? 'Delete deal' : 'Удалить сделку'}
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
                            {deal.xpAwarded ?? XP_PER_VERIFIED_SITE} XP{' '}
                            {language === 'en' ? 'verified' : 'подтверждено'}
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
                {language === 'en'
                  ? 'Saved businesses from Search.'
                  : 'Сохранённые компании из «Поиска».'}
              </p>
              <button
                type="button"
                onClick={handleExportCsv}
                disabled={favoriteBusinesses.length === 0}
                className="inline-flex h-9 items-center gap-2 rounded-xl border border-white/[0.12] bg-white/[0.06] px-3.5 text-[13px] font-medium text-white transition-all hover:border-white/[0.22] hover:bg-white/[0.12] disabled:opacity-40"
              >
                <Download className="h-4 w-4 text-neutral-300" />
                {copy.profile.exportCsvBtn}
              </button>
            </div>

            {favoriteBusinesses.length === 0 ? (
              <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-12 text-center backdrop-blur-2xl">
                <p className="font-display text-[16px] font-semibold text-white">
                  {copy.profile.emptyFavoritesTitle}
                </p>
                <p className="mt-1 text-[13.5px] text-neutral-400">
                  {copy.profile.emptyFavoritesDesc}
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
                          onNotify(
                            language === 'en'
                              ? `"${biz.name}" added to deals`
                              : `«${biz.name}» добавлена в сделки`
                          );
                        }}
                        className="h-8.5 rounded-lg border border-white/[0.12] bg-white/[0.06] px-3 text-[12px] font-medium text-white hover:bg-white/[0.12]"
                      >
                        {language === 'en' ? 'Add to deals' : 'В сделки'}
                      </button>
                      <a
                        href={biz.yandexMapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-8.5 items-center gap-1 rounded-lg border border-white/[0.09] px-2.5 text-[12px] text-neutral-400 hover:border-white/[0.2] hover:text-white"
                      >
                        {language === 'en' ? 'Maps' : 'Карты'}
                        <ArrowUpRight className="h-3 w-3" />
                      </a>
                      <button
                        type="button"
                        onClick={() => onToggleFavorite(biz.id)}
                        aria-label={language === 'en' ? 'Remove from favorites' : 'Убрать из избранного'}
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

        {/* 3. ПОРТФОЛИО */}
        {activeTab === 'portfolio' && (
          <div>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <p className="text-[13.5px] text-neutral-400">
                {language === 'en' ? (
                  <>
                    Upload a website screenshot, niche, and fee — the project will appear on your card and the VesperX showcase (+
                    <span className="font-mono text-emerald-300">{XP_PER_VERIFIED_SITE} XP</span>).
                  </>
                ) : (
                  <>
                    Загружайте скриншот сайта, нишу и чек — проект сразу попадёт в вашу визитку и витрину работ VesperX (+
                    <span className="font-mono text-emerald-300">{XP_PER_VERIFIED_SITE} XP</span>).
                  </>
                )}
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
                {language === 'en' ? 'Submit project' : 'Сдать проект'}
              </button>
            </div>

            {showAddPortfolio && (
              <form
                onSubmit={handleSubmitStandalonePortfolio}
                className="mb-6 rounded-2xl border border-[#27272a] bg-[#121212]/95 p-5 backdrop-blur-2xl"
              >
                <h3 className="font-display text-[15.5px] font-semibold text-white">
                  {language === 'en'
                    ? 'Add a completed website to your portfolio'
                    : 'Добавить выполненный сайт в портфолио'}
                </h3>
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <div>
                    <label className="text-[11.5px] text-neutral-400">
                      {language === 'en' ? 'Client name *' : 'Название клиента *'}
                    </label>
                    <input
                      type="text"
                      value={pfClient}
                      onChange={(e) => setPfClient(e.target.value)}
                      placeholder={language === 'en' ? 'e.g. Granit Detailing' : 'Например: Детейлинг Гранит'}
                      className="mt-1 h-10 w-full rounded-xl border border-[#27272a] bg-[#09090b] px-3 text-[13px] text-white placeholder:text-neutral-500 focus:border-white/30 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[11.5px] text-neutral-400">
                      {language === 'en' ? 'Website URL *' : 'Ссылка на сайт *'}
                    </label>
                    <input
                      type="text"
                      value={pfUrl}
                      onChange={(e) => {
                        setPfUrl(e.target.value);
                        if (pfError) setPfError(null);
                      }}
                      placeholder="https://client-site.ru"
                      className="mt-1 h-10 w-full rounded-xl border border-[#27272a] bg-[#09090b] px-3 font-mono text-[13px] text-white placeholder:text-neutral-500 focus:border-white/30 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[11.5px] text-neutral-400">
                      {language === 'en' ? 'City' : 'Город'}
                    </label>
                    <input
                      type="text"
                      value={pfCity}
                      onChange={(e) => setPfCity(e.target.value)}
                      placeholder={language === 'en' ? 'Moscow' : 'Москва'}
                      className="mt-1 h-10 w-full rounded-xl border border-[#27272a] bg-[#09090b] px-3 text-[13px] text-white placeholder:text-neutral-500 focus:border-white/30 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[11.5px] text-neutral-400">
                      {language === 'en' ? 'Niche' : 'Ниша'}
                    </label>
                    <input
                      type="text"
                      list="vesper-portfolio-niches"
                      value={pfNiche}
                      onChange={(e) => setPfNiche(e.target.value)}
                      placeholder={language === 'en' ? 'e.g. Auto & detailing' : 'Например: Авто и детейлинг'}
                      className="mt-1 h-10 w-full rounded-xl border border-[#27272a] bg-[#09090b] px-3 text-[13px] text-white placeholder:text-neutral-500 focus:border-white/30 focus:outline-none"
                    />
                    <datalist id="vesper-portfolio-niches">
                      {CATALOG_NICHES.filter((n) => n.id !== 'all').map((niche) => (
                        <option key={niche.id} value={niche.label} />
                      ))}
                    </datalist>
                  </div>
                  <div>
                    <label className="text-[11.5px] text-neutral-400">
                      {language === 'en' ? 'Final fee (₽)' : 'Итоговый чек (₽)'}
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={500}
                      value={pfAmount}
                      onChange={(e) => setPfAmount(e.target.value)}
                      placeholder="10000"
                      className="mt-1 h-10 w-full rounded-xl border border-[#27272a] bg-[#09090b] px-3 font-mono text-[13px] text-white placeholder:text-neutral-500 focus:border-white/30 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[11.5px] text-neutral-400">
                      {language === 'en' ? 'Timeline (days)' : 'Срок (дней)'}
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={pfDays}
                      onChange={(e) => setPfDays(e.target.value)}
                      placeholder="5"
                      className="mt-1 h-10 w-full rounded-xl border border-[#27272a] bg-[#09090b] px-3 font-mono text-[13px] text-white placeholder:text-neutral-500 focus:border-white/30 focus:outline-none"
                    />
                  </div>
                </div>

                {/* Screenshot Upload to Cloud Storage */}
                <div className="mt-3 rounded-xl border border-[#27272a] bg-[#09090b] p-3.5">
                  <input
                    ref={pfPreviewInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      void handleUploadCaseScreenshot(e.target.files?.[0], 'portfolio');
                      e.target.value = '';
                    }}
                  />
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-[12.5px] font-medium text-neutral-200">
                        {language === 'en'
                          ? 'Website screenshot (for card & showcase)'
                          : 'Скриншот готового сайта (для визитки и витрины)'}
                      </p>
                      <p className="mt-0.5 text-[11.5px] text-neutral-500">
                        {language === 'en'
                          ? 'PNG, JPG or WebP up to 4 MB — saved to platform cloud'
                          : 'PNG, JPG или WebP до 4 МБ — загружается в облако платформы'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={uploadingPfPreview}
                        onClick={() => pfPreviewInputRef.current?.click()}
                        className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#27272a] bg-[#121212] px-3.5 text-[12.5px] font-medium text-white transition-colors hover:border-white/25 disabled:opacity-50"
                      >
                        {uploadingPfPreview ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Upload className="h-3.5 w-3.5" />
                        )}
                        <span>
                          {uploadingPfPreview
                            ? language === 'en'
                              ? 'Uploading...'
                              : 'Загружаем...'
                            : pfPreviewUrl
                              ? language === 'en'
                                ? 'Replace screenshot'
                                : 'Заменить скриншот'
                              : language === 'en'
                                ? 'Upload screenshot'
                                : 'Загрузить скриншот'}
                        </span>
                      </button>
                      {pfPreviewUrl && (
                        <button
                          type="button"
                          onClick={() => setPfPreviewUrl('')}
                          className="h-9 rounded-xl border border-[#27272a] px-3 text-[12px] text-neutral-400 hover:text-white"
                        >
                          {language === 'en' ? 'Reset' : 'Сброс'}
                        </button>
                      )}
                    </div>
                  </div>
                  {pfPreviewUrl && (
                    <div className="mt-3 overflow-hidden rounded-xl border border-white/10">
                      <img
                        src={pfPreviewUrl}
                        alt={language === 'en' ? 'Website screenshot preview' : 'Предпросмотр скриншота сайта'}
                        className="aspect-[16/9] max-h-52 w-full object-cover"
                      />
                    </div>
                  )}
                </div>

                <input
                  type="text"
                  value={pfNote}
                  onChange={(e) => setPfNote(e.target.value)}
                  placeholder={
                    language === 'en'
                      ? 'Short summary: what you built and the client outcome'
                      : 'Кратко: что сделали и какой результат получил клиент'
                  }
                  className="mt-3 h-10 w-full rounded-xl border border-[#27272a] bg-[#09090b] px-3 text-[13px] text-white placeholder:text-neutral-500 focus:border-white/30 focus:outline-none"
                />
                {pfError && <p className="mt-2.5 text-[12.5px] text-rose-400">{pfError}</p>}
                <div className="mt-4 flex items-center gap-2">
                  <button
                    type="submit"
                    disabled={verifying || uploadingPfPreview}
                    className="inline-flex h-9.5 items-center gap-2 rounded-xl bg-white px-4 text-[13px] font-semibold text-black hover:bg-neutral-200 disabled:opacity-60"
                  >
                    {verifying ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        {language === 'en' ? 'Saving...' : 'Сохраняем...'}
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="h-4 w-4" />
                        {language === 'en'
                          ? `Publish (+${XP_PER_VERIFIED_SITE} XP)`
                          : `Опубликовать (+${XP_PER_VERIFIED_SITE} XP)`}
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAddPortfolio(false)}
                    className="h-9.5 px-3 text-[12.5px] text-neutral-400 hover:text-white"
                  >
                    {language === 'en' ? 'Cancel' : 'Отмена'}
                  </button>
                </div>
              </form>
            )}

            {completedPortfolio.length === 0 ? (
              <div className="rounded-2xl border border-[#27272a] bg-[#121212]/80 p-10 text-center">
                <p className="font-display text-[16px] font-semibold text-white">
                  {language === 'en'
                    ? 'No completed projects in your portfolio yet'
                    : 'В портфолио пока нет сданных проектов'}
                </p>
                <p className="mt-1 text-[13px] text-neutral-400">
                  {language === 'en'
                    ? 'Click "Submit project" to add your first work with a screenshot — it will show up on your card and the VesperX showcase.'
                    : 'Нажмите «Сдать проект», чтобы добавить первую работу со скриншотом — она сразу попадёт в визитку и витрину VesperX.'}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {completedPortfolio.map((proj) => {
                  const matchedCase = allCases.find(
                    (c) =>
                      c.liveUrl &&
                      proj.liveUrl &&
                      c.liveUrl.toLowerCase() === proj.liveUrl.toLowerCase()
                  );
                  const thumb = proj.previewImage || matchedCase?.previewImage;
                  return (
                    <div
                      key={proj.businessId}
                      className="vesper-glass vesper-glass-hover overflow-hidden rounded-2xl"
                    >
                      {thumb && (
                        <div className="aspect-[16/9] w-full overflow-hidden border-b border-white/[0.07] bg-[#09090b]">
                          <img
                            src={thumb}
                            alt={proj.clientName}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                        </div>
                      )}
                      <div className="p-5">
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
                    </div>
                  );
                })}
              </div>
            )}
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

        {/* 6. КАЛЬКУЛЯТОР ЦЕНЫ */}
        {activeTab === 'calculator' && (
          <ProfileCalculatorTab profile={profile} onNotify={onNotify} />
        )}

        {/* 7. ВИЗИТКА */}
        {activeTab === 'card' && (
          <ProfileBusinessCardTab
            profile={profile}
            rankInfo={rankInfo}
            completedPortfolio={completedPortfolio}
            userCases={allCases.filter(
              (c) =>
                !c.isHidden &&
                (c.authorId === profile.id ||
                  normalizeUsername(c.authorUsername) === normalizeUsername(profile.username))
            )}
            onOpenPublicCard={onOpenPublicCard}
            onOpenFounderCard={onOpenFounderCard}
            onNotify={onNotify}
          />
        )}

        {/* 7b. ТАРИФЫ / ПОДПИСКА */}
        {activeTab === 'billing' && (
          <BillingPlansTab
            currentTier={profile.subscriptionTier ?? (profile.isPro ? 'pro' : 'free')}
            onOpenSupportChat={onOpenSupportChat}
            onNotify={onNotify}
          />
        )}

        {/* 8. НАСТРОЙКИ — 3 ЧЁТКИХ БЛОКА */}
        {activeTab === 'settings' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,380px)] lg:items-start">
            {/* LEFT COLUMN: 3 Structured Settings Blocks */}
            <div className="space-y-5">
              {/* BLOCK 1: Профиль и визитка */}
              <form
                onSubmit={handleSaveSettings}
                className="rounded-3xl border border-[#27272a] bg-[#121212]/90 p-6 backdrop-blur-2xl space-y-5"
              >
                <div>
                  <h2 className="font-display text-[17px] font-bold text-white">
                    {copy.settings.blockProfileTitle}
                  </h2>
                  <p className="mt-0.5 text-[13px] text-neutral-400">
                    {copy.settings.blockProfileDesc}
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

                {/* Media Uploads: Cloud Avatar & Banner (File upload + Ctrl+V paste) */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div
                    tabIndex={0}
                    onPaste={(e) => handleMediaPaste(e, 'avatar')}
                    className="rounded-2xl border border-[#27272a] bg-[#09090b] p-3.5 outline-none transition-colors focus:border-white/30"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[12px] font-medium text-neutral-300">
                        {language === 'en' ? 'Avatar (Photo / GIF)' : 'Аватар (Фото / GIF)'}
                      </p>
                      <span className="font-mono text-[10px] text-neutral-500">Ctrl+V</span>
                    </div>
                    <div className="mt-2.5 flex items-center gap-3">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/[0.15] bg-neutral-900 font-display text-[14px] font-bold text-white">
                        {formAvatar ? (
                          <img src={formAvatar} alt="Avatar" className="h-full w-full object-cover" />
                        ) : (
                          previewInitials
                        )}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          disabled={uploadingMedia !== null}
                          onClick={() => avatarInputRef.current?.click()}
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-white px-2.5 text-[12px] font-semibold text-black hover:bg-neutral-200 disabled:opacity-60"
                        >
                          {uploadingMedia === 'avatar' ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Camera className="h-3.5 w-3.5" />
                          )}
                          {uploadingMedia === 'avatar'
                            ? language === 'en'
                              ? 'Uploading...'
                              : 'Загрузка...'
                            : copy.settings.avatarUploadBtn}
                        </button>
                        {formAvatar && (
                          <button
                            type="button"
                            disabled={uploadingMedia !== null}
                            onClick={() => {
                              setFormAvatar('');
                              void onUpdateProfile({ avatarUrl: '' });
                            }}
                            className="h-8 rounded-lg border border-[#27272a] px-2 text-[11.5px] text-neutral-400 hover:text-white"
                          >
                            {language === 'en' ? 'Reset' : 'Сброс'}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  <div
                    tabIndex={0}
                    onPaste={(e) => handleMediaPaste(e, 'banner')}
                    className="rounded-2xl border border-[#27272a] bg-[#09090b] p-3.5 outline-none transition-colors focus:border-white/30"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[12px] font-medium text-neutral-300">
                        {language === 'en' ? 'Banner (Photo / GIF)' : 'Баннер (Фото / GIF)'}
                      </p>
                      <span className="font-mono text-[10px] text-neutral-500">Ctrl+V</span>
                    </div>
                    <div className="mt-2.5 flex items-center gap-3">
                      <div className="flex h-12 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/[0.15] bg-neutral-900 text-neutral-500">
                        {formBanner ? (
                          <img src={formBanner} alt="Banner" className="h-full w-full object-cover" />
                        ) : (
                          <ImageIcon className="h-4 w-4" />
                        )}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          disabled={uploadingMedia !== null}
                          onClick={() => bannerInputRef.current?.click()}
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-white px-2.5 text-[12px] font-semibold text-black hover:bg-neutral-200 disabled:opacity-60"
                        >
                          {uploadingMedia === 'banner' ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <ImageIcon className="h-3.5 w-3.5" />
                          )}
                          {uploadingMedia === 'banner'
                            ? language === 'en'
                              ? 'Uploading...'
                              : 'Загрузка...'
                            : copy.settings.bannerUploadBtn}
                        </button>
                        {formBanner && (
                          <button
                            type="button"
                            disabled={uploadingMedia !== null}
                            onClick={() => {
                              setFormBanner('');
                              void onUpdateProfile({ bannerUrl: '' });
                            }}
                            className="h-8 rounded-lg border border-[#27272a] px-2 text-[11.5px] text-neutral-400 hover:text-white"
                          >
                            {language === 'en' ? 'Reset' : 'Сброс'}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Fields */}
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label className="text-[12px] text-neutral-400">{copy.settings.nameLabel}</label>
                    <input
                      type="text"
                      value={formName}
                      onChange={(e) => setFormName(e.target.value)}
                      className="mt-1 h-10 w-full rounded-xl border border-[#27272a] bg-[#09090b] px-3 text-[13.5px] text-white focus:border-white/30 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[12px] text-neutral-400">{copy.settings.usernameLabel}</label>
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
                        className="h-10 w-full rounded-xl border border-[#27272a] bg-[#09090b] pl-7 pr-3 font-mono text-[13.5px] text-white focus:border-white/30 focus:outline-none"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-[12px] text-neutral-400">{copy.settings.cityLabel}</label>
                    <input
                      type="text"
                      value={formCity}
                      onChange={(e) => setFormCity(e.target.value)}
                      className="mt-1 h-10 w-full rounded-xl border border-[#27272a] bg-[#09090b] px-3 text-[13.5px] text-white focus:border-white/30 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[12px] text-neutral-400">{copy.settings.roleLabel}</label>
                    <input
                      type="text"
                      value={formRole}
                      onChange={(e) => setFormRole(e.target.value)}
                      className="mt-1 h-10 w-full rounded-xl border border-[#27272a] bg-[#09090b] px-3 text-[13.5px] text-white focus:border-white/30 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label className="text-[12px] text-neutral-400">{copy.settings.telegramLabel}</label>
                    <input
                      type="text"
                      value={formTelegram}
                      onChange={(e) => setFormTelegram(e.target.value)}
                      placeholder="https://t.me/username / @username"
                      className="mt-1 h-10 w-full rounded-xl border border-[#27272a] bg-[#09090b] px-3 font-mono text-[13px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="text-[12px] text-neutral-400">WhatsApp</label>
                    <input
                      type="text"
                      value={formWhatsapp}
                      onChange={(e) => setFormWhatsapp(e.target.value)}
                      placeholder="+7 999 123-45-67 / wa.me/..."
                      className="mt-1 h-10 w-full rounded-xl border border-[#27272a] bg-[#09090b] px-3 font-mono text-[13px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[12px] text-neutral-400">{copy.settings.portfolioLabel}</label>
                  <input
                    type="text"
                    value={formPortfolio}
                    onChange={(e) => setFormPortfolio(e.target.value)}
                    placeholder="https://my-portfolio.ru"
                    className="mt-1 h-10 w-full rounded-xl border border-[#27272a] bg-[#09090b] px-3 font-mono text-[13px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-[12px] text-neutral-400">{copy.settings.bioLabel}</label>
                  <textarea
                    rows={3}
                    value={formBio}
                    onChange={(e) => setFormBio(e.target.value)}
                    placeholder={
                      language === 'en'
                        ? 'Describe the websites and products you build...'
                        : 'Расскажите, какие сайты и продукты создаёте...'
                    }
                    className="mt-1 w-full resize-none rounded-xl border border-[#27272a] bg-[#09090b] p-3 text-[13.5px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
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
                  className="inline-flex h-10.5 items-center gap-2 rounded-xl bg-white px-5 text-[13.5px] font-semibold text-black transition-colors hover:bg-neutral-200 active:scale-[0.98] disabled:opacity-50"
                >
                  {savingSettings ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>{copy.settings.savingProfileBtn}</span>
                    </>
                  ) : savedNotice ? (
                    <>
                      <Check className="h-4 w-4 text-emerald-700" />
                      <span>{copy.settings.savedProfileBtn}</span>
                    </>
                  ) : (
                    <span>{copy.settings.saveProfileBtn}</span>
                  )}
                </button>
              </form>

              {/* BLOCK 2: Параметры работы */}
              <form
                onSubmit={handleSaveWorkPrefs}
                className="rounded-3xl border border-[#27272a] bg-[#121212]/90 p-6 backdrop-blur-2xl space-y-4"
              >
                <div className="flex items-start gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#27272a] bg-[#09090b] text-neutral-300">
                    <SlidersHorizontal className="h-4 w-4" />
                  </span>
                  <div>
                    <h2 className="font-display text-[17px] font-bold text-white">
                      {copy.settings.blockWorkTitle}
                    </h2>
                    <p className="mt-0.5 text-[13px] text-neutral-400">
                      {copy.settings.blockWorkDesc}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label className="text-[12px] text-neutral-400">
                      {copy.settings.defaultCityLabel}
                    </label>
                    <select
                      value={
                        (CATALOG_CITIES as readonly string[]).includes(workDefaultCity)
                          ? workDefaultCity
                          : 'Все города'
                      }
                      onChange={(e) => setWorkDefaultCity(e.target.value)}
                      className="mt-1 h-10 w-full rounded-xl border border-[#27272a] bg-[#09090b] px-3 text-[13.5px] text-white focus:border-white/30 focus:outline-none"
                    >
                      {CATALOG_CITIES.map((city) => (
                        <option key={city} value={city} className="bg-[#09090b]">
                          {getCityLabel(city, language)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-[12px] text-neutral-400">
                      {copy.settings.defaultNicheLabel}
                    </label>
                    <select
                      value={workDefaultNiche}
                      onChange={(e) => setWorkDefaultNiche(e.target.value)}
                      className="mt-1 h-10 w-full rounded-xl border border-[#27272a] bg-[#09090b] px-3 text-[13.5px] text-white focus:border-white/30 focus:outline-none"
                    >
                      {CATALOG_NICHES.map((niche) => (
                        <option key={niche.id} value={niche.id} className="bg-[#09090b]">
                          {getNicheLabel(niche.id, language)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#27272a] bg-[#09090b] px-4 py-3">
                  <div>
                    <p className="text-[13px] font-medium text-white">
                      {copy.settings.languageLabel}
                    </p>
                    <p className="text-[11.5px] text-neutral-500">
                      RU / EN
                    </p>
                  </div>
                  <div
                    role="group"
                    aria-label={copy.settings.languageLabel}
                    className="inline-flex rounded-xl border border-[#27272a] bg-[#121212] p-1"
                  >
                    <button
                      type="button"
                      onClick={() => void handleSwitchLanguage('ru')}
                      className={`rounded-lg px-3.5 py-1.5 text-[12px] font-semibold transition-colors ${
                        workLanguage === 'ru'
                          ? 'bg-white text-black'
                          : 'text-neutral-400 hover:text-white'
                      }`}
                    >
                      RU
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleSwitchLanguage('en')}
                      className={`rounded-lg px-3.5 py-1.5 text-[12px] font-semibold transition-colors ${
                        workLanguage === 'en'
                          ? 'bg-white text-black'
                          : 'text-neutral-400 hover:text-white'
                      }`}
                    >
                      EN
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={savingWorkPrefs}
                  className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/15 bg-white/[0.08] px-4.5 text-[13px] font-semibold text-white transition-colors hover:bg-white/[0.14] active:scale-[0.98] disabled:opacity-50"
                >
                  {savingWorkPrefs ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>{copy.settings.savingWorkBtn}</span>
                    </>
                  ) : savedWorkNotice ? (
                    <>
                      <Check className="h-4 w-4 text-emerald-400" />
                      <span>{copy.settings.savedWorkBtn}</span>
                    </>
                  ) : (
                    <span>{copy.settings.saveWorkBtn}</span>
                  )}
                </button>
              </form>

              {/* BLOCK 3: Безопасность (Google-Style Current Password + Complexity + History + 24h Cooldown) */}
              <div className="rounded-3xl border border-[#27272a] bg-[#121212]/90 p-6 backdrop-blur-2xl space-y-5">
                <div className="flex items-start gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#27272a] bg-[#09090b] text-neutral-300">
                    <KeyRound className="h-4 w-4" />
                  </span>
                  <div>
                    <h2 className="font-display text-[17px] font-bold text-white">
                      {copy.settings.blockSecurityTitle}
                    </h2>
                    <p className="mt-0.5 text-[13px] text-neutral-400">
                      {copy.settings.blockSecurityDesc}
                    </p>
                  </div>
                </div>

                {passwordCooldownHours > 0 && (
                  <div className="flex items-center gap-2.5 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-[12.5px] text-amber-200">
                    <Lock className="h-4 w-4 shrink-0 text-amber-300" />
                    <span>
                      {copy.settings.passwordCooldownNotice}{' '}
                      <strong className="font-mono text-white">
                        ~{passwordCooldownHours} {language === 'en' ? 'h' : 'ч.'}
                      </strong>
                    </span>
                  </div>
                )}

                {profile.email && (
                  <div className="rounded-2xl border border-[#27272a] bg-[#09090b] p-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0">
                        <p className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-white">
                          <Mail className="h-3.5 w-3.5 text-neutral-300" />
                          <span>{copy.settings.resetViaEmailTitle}</span>
                        </p>
                        <p className="mt-0.5 text-[12px] text-neutral-400">
                          {copy.settings.resetViaEmailDesc}{' '}
                          <span className="font-mono text-neutral-200">{profile.email}</span>
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={sendingResetEmail}
                        onClick={() => void handleSendPasswordResetEmail()}
                        className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.08] px-3.5 text-[12.5px] font-medium text-white transition-colors hover:bg-white/[0.15] disabled:opacity-50"
                      >
                        {sendingResetEmail ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            <span>{copy.settings.sendingResetLinkBtn}</span>
                          </>
                        ) : resetEmailSent ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-400" />
                            <span>{copy.settings.resetLinkSentBtn}</span>
                          </>
                        ) : (
                          <span>{copy.settings.sendResetLinkBtn}</span>
                        )}
                      </button>
                    </div>
                    {resetEmailSent && (
                      <p className="mt-2.5 text-[11.5px] text-emerald-300">
                        {language === 'en'
                          ? 'Check your inbox and spam folder to confirm the password change.'
                          : 'Проверьте входящие и папку «Спам», чтобы подтвердить смену пароля.'}
                      </p>
                    )}
                    {resetEmailError && (
                      <p className="mt-2.5 text-[11.5px] text-rose-300">{resetEmailError}</p>
                    )}
                  </div>
                )}

                <form
                  onSubmit={handleChangePasswordSubmit}
                  autoComplete="off"
                  className="space-y-3.5"
                >
                  {profile.email && (
                    <div>
                      <label className="text-[12px] text-neutral-400">
                        {copy.settings.currentPasswordLabel}
                      </label>
                      <div className="relative mt-1">
                        <input
                          type={showCurrentPassword ? 'text' : 'password'}
                          name="vesperx_manual_current_pwd"
                          autoComplete="off"
                          data-lpignore="true"
                          data-1p-ignore="true"
                          value={currentPassword}
                          onChange={(e) => {
                            setCurrentPassword(e.target.value);
                            if (passwordError) setPasswordError(null);
                          }}
                          placeholder={copy.settings.currentPasswordPlaceholder}
                          className="h-10 w-full rounded-xl border border-[#27272a] bg-[#09090b] pl-3 pr-10 text-[13.5px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowCurrentPassword((prev) => !prev)}
                          aria-label={
                            showCurrentPassword
                              ? language === 'en'
                                ? 'Hide current password'
                                : 'Скрыть текущий пароль'
                              : language === 'en'
                                ? 'Show current password'
                                : 'Показать текущий пароль'
                          }
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-neutral-200"
                        >
                          {showCurrentPassword ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <div>
                      <label className="text-[12px] text-neutral-400">
                        {copy.settings.newPasswordLabel}
                      </label>
                      <div className="relative mt-1">
                        <input
                          type={showNewPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          minLength={8}
                          value={newPassword}
                          onChange={(e) => {
                            setNewPassword(e.target.value);
                            if (passwordError) setPasswordError(null);
                          }}
                          placeholder={copy.settings.newPasswordPlaceholder}
                          className="h-10 w-full rounded-xl border border-[#27272a] bg-[#09090b] pl-3 pr-10 text-[13.5px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewPassword((prev) => !prev)}
                          aria-label={
                            showNewPassword
                              ? language === 'en'
                                ? 'Hide new password'
                                : 'Скрыть новый пароль'
                              : language === 'en'
                                ? 'Show new password'
                                : 'Показать новый пароль'
                          }
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-neutral-200"
                        >
                          {showNewPassword ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </div>
                    <div>
                      <label className="text-[12px] text-neutral-400">
                        {copy.settings.confirmPasswordLabel}
                      </label>
                      <input
                        type={showNewPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        minLength={8}
                        value={confirmPassword}
                        onChange={(e) => {
                          setConfirmPassword(e.target.value);
                          if (passwordError) setPasswordError(null);
                        }}
                        placeholder={copy.settings.confirmPasswordPlaceholder}
                        className="mt-1 h-10 w-full rounded-xl border border-[#27272a] bg-[#09090b] px-3 text-[13.5px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Live Google-style complexity checklist */}
                  <div className="rounded-xl border border-white/[0.06] bg-[#09090b] px-3.5 py-2.5 text-[11.5px] text-neutral-400">
                    <div className="flex flex-wrap gap-x-4 gap-y-1">
                      <span className={passwordRulesCheck.hasMinLength ? 'text-emerald-400' : 'text-neutral-500'}>
                        {passwordRulesCheck.hasMinLength ? '✓' : '•'}{' '}
                        {language === 'en' ? '8+ characters' : 'От 8 символов'}
                      </span>
                      <span className={passwordRulesCheck.hasLetter ? 'text-emerald-400' : 'text-neutral-500'}>
                        {passwordRulesCheck.hasLetter ? '✓' : '•'}{' '}
                        {language === 'en' ? '1 letter' : '1 буква'}
                      </span>
                      <span className={passwordRulesCheck.hasDigit ? 'text-emerald-400' : 'text-neutral-500'}>
                        {passwordRulesCheck.hasDigit ? '✓' : '•'}{' '}
                        {language === 'en' ? '1 digit' : '1 цифра'}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-neutral-500">
                      {copy.settings.passwordRulesHint}
                    </p>
                  </div>

                  {passwordError && (
                    <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-[12.5px] text-rose-200">
                      {passwordError}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <button
                      type="submit"
                      disabled={
                        savingPassword ||
                        passwordCooldownHours > 0 ||
                        !newPassword ||
                        !confirmPassword ||
                        (Boolean(profile.email) && !currentPassword)
                      }
                      className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/15 bg-white/[0.08] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-white/[0.15] active:scale-[0.98] disabled:opacity-45"
                    >
                      {savingPassword ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          <span>{copy.settings.updatingPasswordBtn}</span>
                        </>
                      ) : passwordSaved ? (
                        <>
                          <Check className="h-4 w-4 text-emerald-400" />
                          <span>{copy.settings.updatedPasswordBtn}</span>
                        </>
                      ) : (
                        <span>{copy.settings.updatePasswordBtn}</span>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={onSignOut}
                      className="inline-flex h-10 items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 text-[13px] font-semibold text-rose-200 transition-colors hover:border-rose-500/50 hover:bg-rose-500/20 active:scale-[0.98]"
                    >
                      <LogOut className="h-4 w-4" />
                      <span>{copy.settings.signOutBtn}</span>
                    </button>
                  </div>
                </form>
              </div>
            </div>

            {/* RIGHT COLUMN: Live Profile Preview */}
            <aside className="lg:sticky lg:top-20">
              <p className="mb-2.5 text-[12px] font-medium uppercase tracking-[0.06em] text-neutral-500">
                {copy.settings.previewHeading}
              </p>

              <div className="vesper-glass overflow-hidden rounded-3xl !bg-[#09090D]/95">
                {/* Preview Banner */}
                <div className="relative h-28 w-full overflow-hidden bg-gradient-to-br from-white/[0.12] via-neutral-900 to-black">
                  {formBanner && (
                    <img
                      src={formBanner}
                      alt="Banner preview"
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
                          alt="Avatar preview"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        previewInitials
                      )}
                    </div>
                    <VesperLevelBadge
                      level={rankInfo.level}
                      labelPrefix="Lv."
                      suffix={rankInfo.rankTitle}
                      size="xs"
                      variant="pill"
                      className="mb-1"
                    />
                  </div>

                  <div className="mt-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h3 className="font-display text-[19px] font-bold text-white">
                        {formName || (language === 'en' ? 'Your name' : 'Ваше имя')}
                      </h3>
                      {isVerifiedProfile && (
                        <span
                          title={language === 'en' ? 'Verified' : 'Верифицирован'}
                          aria-label={language === 'en' ? 'Verified' : 'Верифицирован'}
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
                      {formRole || (language === 'en' ? 'Web Designer & Developer' : 'Веб-дизайнер и разработчик')}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-neutral-400">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3 w-3" />
                        {getCityLabel(formCity || 'Россия', language)}
                      </span>
                      {formTelegram.trim() && (
                        <span className="inline-flex items-center gap-1 font-mono text-[11.5px] text-sky-300">
                          <Send className="h-3 w-3" />
                          {formTelegram
                            .trim()
                            .replace(/^https?:\/\/(www\.)?(t\.me|telegram\.me)\//i, '@')}
                        </span>
                      )}
                      {formWhatsapp.trim() && (
                        <span className="inline-flex items-center gap-1 font-mono text-[11.5px] text-emerald-400">
                          <Phone className="h-3 w-3" />
                          {formWhatsapp.trim()}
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
            siteReports={siteReports}
            supportTickets={supportTickets}
            activeDealsCount={activeDealsCount}
            defaultCity={profile.city}
            onAdminUpdateUser={onAdminUpdateUser}
            onAdminCreateCompany={onAdminCreateCompany}
            onAdminUpdateCompany={onAdminUpdateCompany}
            onAdminDeleteCompany={onAdminDeleteCompany}
            onBulkInsertCompanies={onBulkInsertCompanies}
            onAdminToggleCaseHidden={onAdminToggleCaseHidden}
            onModerateSiteReport={onModerateSiteReport}
            onRefreshSupportTickets={onRefreshSupportTickets}
            onUpdateSupportTicketStatus={onUpdateSupportTicketStatus}
            onPublishCase={onPublishCase}
            onRefreshProfiles={onRefreshProfiles}
            onNotify={onNotify}
          />
        )}
      </div>

      {/* Modal: Manual Deal Creation */}
      {newDealModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={language === 'en' ? 'New deal' : 'Новая сделка'}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
          onClick={() => setNewDealModalOpen(false)}
        >
          <div
            className="vesper-glass w-full max-w-[460px] rounded-3xl !bg-[#0A0A0E]/96 p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/[0.07] pb-4">
              <div>
                <h3 className="font-display text-[18px] font-bold text-white">
                  {language === 'en' ? 'New deal' : 'Новая сделка'}
                </h3>
                <p className="mt-0.5 text-[12.5px] text-neutral-400">
                  {language === 'en'
                    ? 'Add a client manually — saved in your pipeline and cloud'
                    : 'Добавьте клиента вручную — сделка сохранится в воронке и облаке'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setNewDealModalOpen(false)}
                aria-label={language === 'en' ? 'Close modal' : 'Закрыть окно'}
                className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.04] text-neutral-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateManualDealSubmit} className="mt-4 space-y-3.5">
              <div>
                <label className="text-[12px] text-neutral-400">
                  {language === 'en' ? 'Client / project name *' : 'Название клиента / проекта *'}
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
                  placeholder={
                    language === 'en'
                      ? 'Example: DentaLux Clinic — redesign'
                      : 'Например: Клиника ДентаЛюкс — редизайн'
                  }
                  className="mt-1 h-10.5 w-full rounded-xl border border-white/[0.1] bg-black/55 px-3 text-[13.5px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="text-[12px] text-neutral-400">
                    {language === 'en' ? 'Budget (RUB)' : 'Бюджет в ₽'}
                  </label>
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
                  <label className="text-[12px] text-neutral-400">
                    {language === 'en' ? 'Pipeline stage' : 'Этап воронки'}
                  </label>
                  <select
                    value={newDealStage}
                    onChange={(e) => setNewDealStage(e.target.value as DealStage)}
                    className="mt-1 h-10.5 w-full rounded-xl border border-white/[0.1] bg-[#0B0B0F] px-3 text-[13px] text-white focus:border-white/30 focus:outline-none"
                  >
                    {DEAL_STAGES.map((st) => (
                      <option key={st.id} value={st.id} className="bg-[#0B0B0F]">
                        {getDealStageLabel(st.id, language)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-[12px] text-neutral-400">
                  {language === 'en' ? 'Phone or Telegram' : 'Телефон или Telegram'}
                </label>
                <input
                  type="text"
                  value={newDealContact}
                  onChange={(e) => setNewDealContact(e.target.value)}
                  placeholder="+7 (999) 123-45-67 / @client_tg"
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
                  {language === 'en' ? 'Cancel' : 'Отмена'}
                </button>
                <button
                  type="submit"
                  disabled={creatingDeal}
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-white px-5 text-[13px] font-semibold text-black transition-colors hover:bg-neutral-200 active:scale-[0.98] disabled:opacity-50"
                >
                  {creatingDeal ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      {language === 'en' ? 'Saving...' : 'Сохраняем...'}
                    </>
                  ) : (
                    <>
                      <Plus className="h-4 w-4" />
                      {language === 'en' ? 'Create deal' : 'Создать сделку'}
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
