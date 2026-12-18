import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BadgeCheck,
  Briefcase,
  Bug,
  Building2,
  Check,
  Code2,
  Copy,
  Crown,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Flag,
  Globe,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  Radio,
  RefreshCw,
  Search,
  Send,
  Shield,
  Star,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  AccountRole,
  AutoFlowLeadInput,
  Business,
  CaseStudy,
  PlatformUser,
  SiteReport,
  SiteStatus,
  SupportTicket,
  SupportTicketCategory,
  SupportTicketStatus,
} from '../types';
import { STATUS_META } from '../data/businesses';
import { formatRub } from '../utils/vesperHelpers';
import { CompanyLogo } from './BrandIcons';
import { CatalogPagination } from './CatalogPagination';
import { VesperProBadge } from './VesperProBadge';
import { AdminAutoFlowTab } from './AdminAutoFlowTab';
import { useLanguage } from '../contexts/LanguageContext';

interface AdminPanelTabProps {
  platformUsers: PlatformUser[];
  businesses: Business[];
  cases: CaseStudy[];
  siteReports?: SiteReport[];
  supportTickets?: SupportTicket[];
  activeDealsCount: number;
  defaultCity?: string;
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
      mapUrl?: string;
    }
  ) => Promise<{ error?: string }>;
  onAdminDeleteCompany: (companyId: string) => Promise<{ error?: string }>;
  onBulkInsertCompanies: (
    items: AutoFlowLeadInput[]
  ) => Promise<{ insertedCount: number; duplicateCount: number; error?: string }>;
  onAdminToggleCaseHidden: (caseId: string, hidden: boolean) => Promise<{ error?: string }>;
  onModerateSiteReport?: (
    reportId: string,
    action: 'approve' | 'reject'
  ) => Promise<{ error?: string }>;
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
  onRefreshProfiles?: () => Promise<{ count: number; error?: string }>;
  onNotify: (message: string) => void;
}

const ADMIN_ROLE_OPTIONS: { value: AccountRole; label: string }[] = [
  { value: 'member', label: 'Участник' },
  { value: 'moderator', label: 'Модератор' },
  { value: 'admin', label: 'Админ' },
];

const CUSTOM_BADGE_OPTIONS = [
  { value: '', label: 'Без бейджа' },
  { value: 'Основатель', label: 'Основатель' },
  { value: 'Разработчик', label: 'Разработчик' },
];

const WEBSITE_STATUS_OPTIONS: { value: SiteStatus; label: string }[] = [
  { value: 'no_site', label: 'Нет сайта' },
  { value: 'weak_site', label: 'Слабый сайт' },
  { value: 'broken_site', label: 'Сломанный сайт' },
  { value: 'running_ads', label: 'Запускают рекламу' },
  { value: 'has_site', label: 'Есть сайт' },
];

const PAGE_SIZE = 20;

function normalizeKey(value: string): string {
  return value.toLowerCase().replace(/[^a-zа-яё0-9]+/gi, '').trim();
}

function normalizePhoneDigits(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  return digits.length >= 10 ? digits.slice(-10) : '';
}

const TICKET_STATUS_META: Record<
  SupportTicketStatus,
  { label: string; badgeCls: string }
> = {
  new: {
    label: 'Новая',
    badgeCls: 'border-amber-400/30 bg-amber-500/15 text-amber-300',
  },
  in_progress: {
    label: 'В работе',
    badgeCls: 'border-sky-400/30 bg-sky-500/15 text-sky-300',
  },
  resolved: {
    label: 'Решено',
    badgeCls: 'border-emerald-400/30 bg-emerald-500/15 text-emerald-300',
  },
};

const TICKET_CATEGORY_LABELS: Record<SupportTicketCategory, string> = {
  bug: 'Баг / ошибка',
  idea: 'Идея',
  question: 'Вопрос',
};

export const AdminPanelTab: React.FC<AdminPanelTabProps> = ({
  platformUsers,
  businesses,
  cases,
  siteReports = [],
  supportTickets = [],
  activeDealsCount,
  defaultCity = 'Москва',
  onAdminUpdateUser,
  onAdminCreateCompany,
  onAdminUpdateCompany,
  onAdminDeleteCompany,
  onBulkInsertCompanies,
  onAdminToggleCaseHidden,
  onModerateSiteReport,
  onRefreshSupportTickets,
  onUpdateSupportTicketStatus,
  onPublishCase,
  onRefreshProfiles,
  onNotify,
}) => {
  const { language, copy } = useLanguage();
  const [subTab, setSubTab] = useState<
    'companies' | 'autoflow' | 'reports' | 'tickets' | 'cases' | 'members'
  >('companies');
  const [busyReportId, setBusyReportId] = useState<string | null>(null);
  const [refreshingUsers, setRefreshingUsers] = useState(false);

  // Support tickets state
  const [ticketStatusFilter, setTicketStatusFilter] = useState<'all' | SupportTicketStatus>('all');
  const [refreshingTickets, setRefreshingTickets] = useState(false);
  const [busyTicketId, setBusyTicketId] = useState<string | null>(null);

  const pendingReportsCount = useMemo(
    () => siteReports.filter((r) => r.status === 'pending').length,
    [siteReports]
  );

  const newTicketsCount = useMemo(
    () => supportTickets.filter((t) => t.status === 'new').length,
    [supportTickets]
  );

  // Members state
  const [userQuery, setUserQuery] = useState('');
  const [busyUserId, setBusyUserId] = useState<string | null>(null);

  useEffect(() => {
    if (onRefreshProfiles && (subTab === 'members' || subTab === 'companies')) {
      void onRefreshProfiles();
    }
    if (onRefreshSupportTickets && subTab === 'tickets') {
      void onRefreshSupportTickets();
    }
  }, [subTab, onRefreshProfiles, onRefreshSupportTickets]);

  const handleManualRefreshUsers = async () => {
    if (!onRefreshProfiles || refreshingUsers) return;
    setRefreshingUsers(true);
    const res = await onRefreshProfiles();
    setRefreshingUsers(false);
    if (res.error) {
      onNotify(res.error);
    } else {
      onNotify(`Список участников обновлён: ${res.count}`);
    }
  };

  const handleManualRefreshTickets = async () => {
    if (!onRefreshSupportTickets || refreshingTickets) return;
    setRefreshingTickets(true);
    const res = await onRefreshSupportTickets();
    setRefreshingTickets(false);
    if (res.error) {
      onNotify(res.error);
    } else {
      onNotify(`Обращения обновлены: ${res.count}`);
    }
  };

  // Companies state
  const [companyQuery, setCompanyQuery] = useState('');
  const [onlyDuplicates, setOnlyDuplicates] = useState(false);
  const [showAddCompanyForm, setShowAddCompanyForm] = useState(false);
  const [companyPage, setCompanyPage] = useState(1);
  const companiesListTopRef = useRef<HTMLDivElement | null>(null);

  // Quick-add company form state
  const [newName, setNewName] = useState('');
  const [newCity, setNewCity] = useState('');
  const [newCategory, setNewCategory] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newTelegram, setNewTelegram] = useState('');
  const [newRating, setNewRating] = useState('4.8');
  const [newMapUrl, setNewMapUrl] = useState('');
  const [newLogoUrl, setNewLogoUrl] = useState('');
  const [newWebsiteStatus, setNewWebsiteStatus] = useState<SiteStatus>('no_site');
  const [creatingCompany, setCreatingCompany] = useState(false);
  const [companyFormError, setCompanyFormError] = useState<string | null>(null);

  // Inline company edit & 1-click delete state
  const [editingCompanyId, setEditingCompanyId] = useState<string | null>(null);
  const [editPhone, setEditPhone] = useState('');
  const [editTelegram, setEditTelegram] = useState('');
  const [editRating, setEditRating] = useState('');
  const [editLogoUrl, setEditLogoUrl] = useState('');
  const [editMapUrl, setEditMapUrl] = useState('');
  const [editStatus, setEditStatus] = useState<SiteStatus>('no_site');
  const [savingCompanyId, setSavingCompanyId] = useState<string | null>(null);
  const [deletingCompanyId, setDeletingCompanyId] = useState<string | null>(null);

  // Documents & templates / cases management state
  const [caseClient, setCaseClient] = useState('');
  const [caseCity, setCaseCity] = useState(defaultCity);
  const [caseNiche, setCaseNiche] = useState('');
  const [caseFormat, setCaseFormat] = useState('Лендинг под заявки');
  const [caseDuration, setCaseDuration] = useState('10 дней');
  const [caseAmount, setCaseAmount] = useState('120000');
  const [caseResult, setCaseResult] = useState('');
  const [caseUrl, setCaseUrl] = useState('');
  const [creatingCase, setCreatingCase] = useState(false);
  const [caseFormError, setCaseFormError] = useState<string | null>(null);
  const [togglingCaseId, setTogglingCaseId] = useState<string | null>(null);

  const noSiteCount = useMemo(
    () => businesses.filter((b) => b.status === 'no_site').length,
    [businesses]
  );

  // Detect duplicate company rows by (normalized name + city) or normalized 10-digit phone
  const duplicateCompanyIds = useMemo(() => {
    const nameCityCounts = new Map<string, number>();
    const phoneCounts = new Map<string, number>();

    businesses.forEach((b) => {
      const ncKey = `${normalizeKey(b.name)}::${normalizeKey(b.city)}`;
      if (ncKey !== '::') {
        nameCityCounts.set(ncKey, (nameCityCounts.get(ncKey) ?? 0) + 1);
      }
      const pKey = normalizePhoneDigits(b.phone);
      if (pKey) {
        phoneCounts.set(pKey, (phoneCounts.get(pKey) ?? 0) + 1);
      }
    });

    const dupIds = new Set<string>();
    businesses.forEach((b) => {
      const ncKey = `${normalizeKey(b.name)}::${normalizeKey(b.city)}`;
      const pKey = normalizePhoneDigits(b.phone);
      if ((nameCityCounts.get(ncKey) ?? 0) > 1 || (pKey && (phoneCounts.get(pKey) ?? 0) > 1)) {
        dupIds.add(b.id);
      }
    });
    return dupIds;
  }, [businesses]);

  const filteredUsers = useMemo(() => {
    const q = userQuery.trim().toLowerCase().replace(/^@/, '');
    if (!q) return platformUsers;
    return platformUsers.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q) ||
        u.city.toLowerCase().includes(q)
    );
  }, [platformUsers, userQuery]);

  const filteredCompanies = useMemo(() => {
    const q = companyQuery.trim().toLowerCase();
    return businesses.filter((b) => {
      if (onlyDuplicates && !duplicateCompanyIds.has(b.id)) return false;
      if (!q) return true;
      return (
        b.name.toLowerCase().includes(q) ||
        b.city.toLowerCase().includes(q) ||
        b.nicheLabel.toLowerCase().includes(q) ||
        b.phone.toLowerCase().includes(q) ||
        (b.telegramHandle ?? '').toLowerCase().includes(q)
      );
    });
  }, [businesses, companyQuery, onlyDuplicates, duplicateCompanyIds]);

  const totalCompanyPages = Math.max(1, Math.ceil(filteredCompanies.length / PAGE_SIZE));
  const safeCompanyPage = Math.min(companyPage, totalCompanyPages);

  useEffect(() => {
    setCompanyPage(1);
  }, [companyQuery, onlyDuplicates]);

  const paginatedCompanies = useMemo(() => {
    const start = (safeCompanyPage - 1) * PAGE_SIZE;
    return filteredCompanies.slice(start, start + PAGE_SIZE);
  }, [filteredCompanies, safeCompanyPage]);

  const handleCompanyPageChange = (page: number) => {
    setCompanyPage(page);
    setEditingCompanyId(null);
    companiesListTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleUpdateUser = async (
    targetUserId: string,
    patch: {
      accountRole?: AccountRole;
      isVerified?: boolean;
      isPro?: boolean;
      customBadge?: string;
    }
  ) => {
    setBusyUserId(targetUserId);
    const res = await onAdminUpdateUser(targetUserId, patch);
    setBusyUserId(null);
    if (res.error) {
      onNotify(res.error);
      return;
    }
    onNotify('Сохранено');
  };

  const handleCreateCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    setCompanyFormError(null);
    if (!newName.trim()) {
      setCompanyFormError('Укажите название компании.');
      return;
    }
    if (!newCity.trim()) {
      setCompanyFormError('Укажите город.');
      return;
    }
    if (!newCategory.trim()) {
      setCompanyFormError('Укажите нишу (категорию).');
      return;
    }

    const parsedRating = Number(newRating.replace(',', '.'));
    setCreatingCompany(true);
    const res = await onAdminCreateCompany({
      name: newName,
      city: newCity,
      category: newCategory,
      phone: newPhone,
      telegram: newTelegram,
      rating: Number.isFinite(parsedRating) && parsedRating > 0 ? parsedRating : undefined,
      mapUrl: newMapUrl.trim() || undefined,
      logoUrl: newLogoUrl.trim() || undefined,
      websiteStatus: newWebsiteStatus,
    });
    setCreatingCompany(false);

    if (res.error) {
      setCompanyFormError(res.error);
      onNotify(res.error);
      return;
    }

    setNewName('');
    setNewCity('');
    setNewCategory('');
    setNewPhone('');
    setNewTelegram('');
    setNewRating('4.8');
    setNewMapUrl('');
    setNewLogoUrl('');
    setNewWebsiteStatus('no_site');
    onNotify('Компания добавлена в базу платформы');
  };

  const startEditCompany = (company: Business) => {
    setEditingCompanyId(company.id);
    setEditPhone(company.phone || '');
    setEditTelegram(company.telegramHandle ? `@${company.telegramHandle}` : '');
    setEditRating(String(company.rating || ''));
    setEditLogoUrl(company.logoUrl || '');
    setEditMapUrl(company.mapUrl || '');
    setEditStatus(company.status);
  };

  const handleSaveCompanyEdit = async (companyId: string) => {
    const parsedRating = Number(editRating.replace(',', '.'));
    setSavingCompanyId(companyId);
    const res = await onAdminUpdateCompany(companyId, {
      phone: editPhone,
      telegram: editTelegram,
      rating: Number.isFinite(parsedRating) && editRating.trim() !== '' ? parsedRating : undefined,
      logoUrl: editLogoUrl,
      mapUrl: editMapUrl,
      websiteStatus: editStatus,
    });
    setSavingCompanyId(null);

    if (res.error) {
      onNotify(res.error);
      return;
    }

    setEditingCompanyId(null);
    onNotify('Изменения сохранены');
  };

  const handleDeleteCompany = async (companyId: string) => {
    setDeletingCompanyId(companyId);
    const res = await onAdminDeleteCompany(companyId);
    setDeletingCompanyId(null);
    if (editingCompanyId === companyId) setEditingCompanyId(null);
    if (res.error) {
      onNotify(res.error);
      return;
    }
    onNotify('Компания удалена');
  };

  const handleCreateCase = async (e: React.FormEvent) => {
    e.preventDefault();
    setCaseFormError(null);
    if (caseClient.trim().length < 2) {
      setCaseFormError('Укажите название клиента или проекта.');
      return;
    }
    if (!caseUrl.trim()) {
      setCaseFormError('Укажите ссылку на готовый сайт.');
      return;
    }

    setCreatingCase(true);
    const res = await onPublishCase({
      clientName: caseClient.trim(),
      city: caseCity.trim() || defaultCity,
      nicheLabel: caseNiche.trim() || 'Локальный бизнес',
      format: caseFormat.trim() || 'Разработка сайта',
      duration: caseDuration.trim() || '14 дней',
      checkAmount: Math.max(0, Number(caseAmount) || 0),
      resultMetric: caseResult.trim() || 'Сайт запущен на домене клиента',
      liveUrl: caseUrl.trim(),
    });
    setCreatingCase(false);

    if (res.error) {
      setCaseFormError(res.error);
      onNotify(res.error);
      return;
    }

    setCaseClient('');
    setCaseNiche('');
    setCaseResult('');
    setCaseUrl('');
    onNotify('Материал добавлен в раздел «Документы и шаблоны»');
  };

  const handleToggleCaseVisibility = async (item: CaseStudy) => {
    const nextHidden = !item.isHidden;
    setTogglingCaseId(item.id);
    const res = await onAdminToggleCaseHidden(item.id, nextHidden);
    setTogglingCaseId(null);
    if (res.error) {
      onNotify(res.error);
      return;
    }
    onNotify(
      nextHidden
        ? 'Материал скрыт из раздела «Документы и шаблоны»'
        : 'Материал снова отображается'
    );
  };

  const hiddenCasesCount = useMemo(
    () => cases.filter((c) => Boolean(c.isHidden)).length,
    [cases]
  );

  const filteredTickets = useMemo(() => {
    if (ticketStatusFilter === 'all') return supportTickets;
    return supportTickets.filter((t) => t.status === ticketStatusFilter);
  }, [supportTickets, ticketStatusFilter]);

  return (
    <div className="space-y-5">
      {/* Top 4 Summary KPI Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="vesper-glass flex items-center justify-between rounded-2xl px-5 py-4">
          <div>
            <p className="text-[12px] text-neutral-400">
              {language === 'en' ? 'Companies in DB' : 'Компаний в базе'}
            </p>
            <p className="mt-1 font-mono text-[24px] font-bold tabular-nums text-white">
              {businesses.length}
            </p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/[0.1] bg-white/[0.04] text-neutral-300">
            <Building2 className="h-4.5 w-4.5" />
          </div>
        </div>

        <div className="vesper-glass flex items-center justify-between rounded-2xl px-5 py-4">
          <div>
            <p className="text-[12px] text-neutral-400">
              {language === 'en' ? 'No website leads' : 'Компаний без сайта'}
            </p>
            <p className="mt-1 font-mono text-[24px] font-bold tabular-nums text-white">
              {noSiteCount}
            </p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/[0.1] bg-white/[0.04] text-amber-300">
            <Globe className="h-4.5 w-4.5" />
          </div>
        </div>

        <div className="vesper-glass flex items-center justify-between rounded-2xl px-5 py-4">
          <div>
            <p className="text-[12px] text-neutral-400">
              {copy.admin.tabMembers}
            </p>
            <p className="mt-1 font-mono text-[24px] font-bold tabular-nums text-white">
              {platformUsers.length}
            </p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/[0.1] bg-white/[0.04] text-neutral-300">
            <Users className="h-4.5 w-4.5" />
          </div>
        </div>

        <div className="vesper-glass flex items-center justify-between rounded-2xl px-5 py-4">
          <div>
            <p className="text-[12px] text-neutral-400">
              {language === 'en' ? 'Active deals' : 'Активных сделок'}
            </p>
            <p className="mt-1 font-mono text-[24px] font-bold tabular-nums text-white">
              {activeDealsCount}
            </p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/[0.1] bg-white/[0.04] text-neutral-300">
            <Briefcase className="h-4.5 w-4.5" />
          </div>
        </div>
      </div>

      {/* Header + Quick Company Search + Sub-Tabs Switcher */}
      <div className="vesper-glass space-y-3.5 rounded-2xl p-4 sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="inline-flex items-center gap-2">
              <Shield className="h-4.5 w-4.5 text-white" />
              <h2 className="font-display text-[17px] font-bold text-white">
                {copy.admin.title}
              </h2>
            </div>
            <p className="mt-0.5 text-[12.5px] text-neutral-400">
              {copy.admin.subtitle}
            </p>
          </div>

          {/* Global Quick Search by Companies directly inside Admin Header */}
          <div className="relative w-full lg:w-[360px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
            <input
              type="text"
              value={companyQuery}
              onChange={(e) => {
                setCompanyQuery(e.target.value);
                if (subTab !== 'companies' && e.target.value.trim()) {
                  setSubTab('companies');
                }
              }}
              placeholder={
                language === 'en'
                  ? 'Quick search company in database...'
                  : 'Быстрый поиск компании в базе...'
              }
              className="h-10 w-full rounded-xl border border-[#27272a] bg-[#09090b] pl-9.5 pr-9 text-[13px] text-white placeholder:text-neutral-500 focus:border-white/30 focus:outline-none"
            />
            {companyQuery && (
              <button
                type="button"
                onClick={() => setCompanyQuery('')}
                aria-label={copy.search.clearSearchAria}
                className="absolute right-2.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-neutral-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-white/[0.1] bg-black/55 p-1">
          <button
            type="button"
            onClick={() => setSubTab('companies')}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-[13px] font-medium transition-colors ${
              subTab === 'companies'
                ? 'bg-white text-black'
                : 'text-neutral-400 hover:text-white'
            }`}
          >
            <Building2 className="h-3.5 w-3.5" />
            {copy.admin.tabCompanies}
            <span
              className={`font-mono text-[11px] tabular-nums ${
                subTab === 'companies' ? 'text-neutral-700' : 'text-neutral-500'
              }`}
            >
              {businesses.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('autoflow')}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-[13px] font-medium transition-colors ${
              subTab === 'autoflow'
                ? 'bg-white text-black'
                : 'text-neutral-400 hover:text-white'
            }`}
          >
            <Radio
              className={`h-3.5 w-3.5 ${
                subTab === 'autoflow' ? 'text-emerald-700' : 'text-emerald-400'
              }`}
            />
            {copy.admin.tabAutoFlow}
          </button>

          <button
            type="button"
            onClick={() => setSubTab('reports')}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-[13px] font-medium transition-colors ${
              subTab === 'reports'
                ? 'bg-white text-black'
                : 'text-neutral-400 hover:text-white'
            }`}
          >
            <Flag
              className={`h-3.5 w-3.5 ${
                subTab === 'reports' ? 'text-amber-700' : 'text-amber-400'
              }`}
            />
            {copy.admin.tabReports}
            {pendingReportsCount > 0 && (
              <span
                className={`rounded-md px-1.5 py-0.5 font-mono text-[10.5px] font-bold tabular-nums ${
                  subTab === 'reports'
                    ? 'bg-black/15 text-black'
                    : 'bg-amber-500/20 text-amber-300'
                }`}
              >
                {pendingReportsCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setSubTab('tickets')}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-[13px] font-medium transition-colors ${
              subTab === 'tickets'
                ? 'bg-white text-black'
                : 'text-neutral-400 hover:text-white'
            }`}
          >
            <Bug
              className={`h-3.5 w-3.5 ${
                subTab === 'tickets' ? 'text-rose-700' : 'text-rose-400'
              }`}
            />
            {copy.admin.tabTickets}
            {newTicketsCount > 0 && (
              <span
                className={`rounded-md px-1.5 py-0.5 font-mono text-[10.5px] font-bold tabular-nums ${
                  subTab === 'tickets'
                    ? 'bg-black/15 text-black'
                    : 'bg-rose-500/20 text-rose-300'
                }`}
              >
                {newTicketsCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setSubTab('cases')}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-[13px] font-medium transition-colors ${
              subTab === 'cases'
                ? 'bg-white text-black'
                : 'text-neutral-400 hover:text-white'
            }`}
          >
            <FileText className="h-3.5 w-3.5" />
            {copy.admin.tabCases}
            <span
              className={`font-mono text-[11px] tabular-nums ${
                subTab === 'cases' ? 'text-neutral-700' : 'text-neutral-500'
              }`}
            >
              {cases.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('members')}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-[13px] font-medium transition-colors ${
              subTab === 'members'
                ? 'bg-white text-black'
                : 'text-neutral-400 hover:text-white'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            {copy.admin.tabMembers}
            <span
              className={`font-mono text-[11px] tabular-nums ${
                subTab === 'members' ? 'text-neutral-700' : 'text-neutral-500'
              }`}
            >
              {platformUsers.length}
            </span>
          </button>
        </div>
      </div>

      {/* SUB-TAB: АВТОПОТОК 24/7 */}
      {subTab === 'autoflow' && (
        <AdminAutoFlowTab
          businesses={businesses}
          onBulkInsertCompanies={onBulkInsertCompanies}
          onNotify={onNotify}
        />
      )}

      {/* SUB-TAB 1: БАЗА КОМПАНИЙ */}
      {subTab === 'companies' && (
        <div className="space-y-4">
          {/* Quick Toggle to Add Company Manually without blocking quick search */}
          <div className="vesper-glass rounded-2xl p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-[15px] font-semibold text-white">
                  Ручное добавление компании
                </h3>
                <p className="mt-0.5 text-[12.5px] text-neutral-400">
                  Запись сразу попадёт в облачную базу и появится в разделе «Поиск».
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddCompanyForm((v) => !v)}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/[0.12] bg-white/[0.06] px-3.5 text-[12.5px] font-medium text-white transition-colors hover:border-white/25 hover:bg-white/[0.12]"
              >
                {showAddCompanyForm ? (
                  <>
                    <X className="h-3.5 w-3.5" />
                    <span>Свернуть форму</span>
                  </>
                ) : (
                  <>
                    <Plus className="h-3.5 w-3.5" />
                    <span>Добавить компанию</span>
                  </>
                )}
              </button>
            </div>

            {showAddCompanyForm && (
              <form
                onSubmit={handleCreateCompany}
                className="mt-4 space-y-4 border-t border-white/[0.08] pt-4"
              >

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="text-[11.5px] text-neutral-400">Название *</label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Стоматология ДентаПро"
                  className="mt-1 h-10 w-full rounded-xl border border-white/[0.1] bg-black/55 px-3 text-[13px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-[11.5px] text-neutral-400">Ниша *</label>
                <input
                  type="text"
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  placeholder="Стоматология, Барбершоп..."
                  className="mt-1 h-10 w-full rounded-xl border border-white/[0.1] bg-black/55 px-3 text-[13px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-[11.5px] text-neutral-400">Город *</label>
                <input
                  type="text"
                  value={newCity}
                  onChange={(e) => setNewCity(e.target.value)}
                  placeholder="Москва"
                  className="mt-1 h-10 w-full rounded-xl border border-white/[0.1] bg-black/55 px-3 text-[13px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-[11.5px] text-neutral-400">Статус сайта</label>
                <select
                  value={newWebsiteStatus}
                  onChange={(e) => setNewWebsiteStatus(e.target.value as SiteStatus)}
                  className="mt-1 h-10 w-full rounded-xl border border-white/[0.1] bg-[#0B0B0F] px-3 text-[13px] text-white focus:border-white/30 focus:outline-none"
                >
                  {WEBSITE_STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value} className="bg-[#0B0B0F]">
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[11.5px] text-neutral-400">Телефон</label>
                <input
                  type="text"
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  placeholder="+7 (999) 123-45-67"
                  className="mt-1 h-10 w-full rounded-xl border border-white/[0.1] bg-black/55 px-3 font-mono text-[13px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-[11.5px] text-neutral-400">Telegram</label>
                <input
                  type="text"
                  value={newTelegram}
                  onChange={(e) => setNewTelegram(e.target.value)}
                  placeholder="@company_tg"
                  className="mt-1 h-10 w-full rounded-xl border border-white/[0.1] bg-black/55 px-3 font-mono text-[13px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-[11.5px] text-neutral-400">Рейтинг (0–5)</label>
                <input
                  type="number"
                  min={0}
                  max={5}
                  step={0.1}
                  value={newRating}
                  onChange={(e) => setNewRating(e.target.value)}
                  placeholder="4.8"
                  className="mt-1 h-10 w-full rounded-xl border border-white/[0.1] bg-black/55 px-3 font-mono text-[13px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-[11.5px] text-neutral-400">Ссылка на карты</label>
                <input
                  type="text"
                  value={newMapUrl}
                  onChange={(e) => setNewMapUrl(e.target.value)}
                  placeholder="https://yandex.ru/maps/..."
                  className="mt-1 h-10 w-full rounded-xl border border-white/[0.1] bg-black/55 px-3 font-mono text-[12.5px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2 lg:col-span-4">
                <label className="text-[11.5px] text-neutral-400">
                  Ссылка на логотип (logo_url)
                </label>
                <input
                  type="text"
                  value={newLogoUrl}
                  onChange={(e) => setNewLogoUrl(e.target.value)}
                  placeholder="https://example.com/logo.png (необязательно — иначе подтянется фавикон или иконка ниши)"
                  className="mt-1 h-10 w-full rounded-xl border border-white/[0.1] bg-black/55 px-3 font-mono text-[12.5px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                />
              </div>
            </div>

            {companyFormError && (
              <p className="text-[12.5px] text-rose-400">{companyFormError}</p>
            )}

                <button
                  type="submit"
                  disabled={creatingCompany}
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-white px-4 text-[13px] font-semibold text-black transition-colors hover:bg-neutral-200 active:scale-[0.98] disabled:opacity-50"
                >
                  {creatingCompany ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Добавляем...
                    </>
                  ) : (
                    <>
                      <Plus className="h-4 w-4" />
                      Добавить в базу
                    </>
                  )}
                </button>
              </form>
            )}
          </div>

          {/* Companies Search, Duplicate Filter, Inline Edit & 1-Click Delete */}
          <div ref={companiesListTopRef} className="scroll-mt-20 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-[13px] font-medium text-neutral-300">
                  Компании в базе{' '}
                  <span className="font-mono text-neutral-500">({filteredCompanies.length})</span>
                </p>

                <button
                  type="button"
                  onClick={() => setOnlyDuplicates((prev) => !prev)}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-xl border px-3 text-[12px] font-medium transition-colors ${
                    onlyDuplicates
                      ? 'border-amber-400/40 bg-amber-500/15 text-amber-200'
                      : 'border-white/[0.1] bg-white/[0.03] text-neutral-400 hover:border-white/[0.2] hover:text-white'
                  }`}
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span>Только дубли</span>
                  <span className="font-mono text-[11px] tabular-nums opacity-80">
                    {duplicateCompanyIds.size}
                  </span>
                </button>
              </div>

              <div className="relative w-full sm:w-80">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-500" />
                <input
                  type="text"
                  value={companyQuery}
                  onChange={(e) => setCompanyQuery(e.target.value)}
                  placeholder="Поиск по названию, городу, телефону..."
                  className="h-9.5 w-full rounded-xl border border-white/[0.1] bg-black/55 pl-8.5 pr-3 text-[12.5px] text-white placeholder:text-neutral-500 focus:border-white/30 focus:outline-none"
                />
              </div>
            </div>

            {paginatedCompanies.length === 0 ? (
              <div className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-10 text-center text-[13px] text-neutral-400">
                {onlyDuplicates
                  ? 'Дублей среди компаний не обнаружено.'
                  : 'Компании по вашему запросу не найдены.'}
              </div>
            ) : (
              <div className="space-y-2">
                {paginatedCompanies.map((company) => {
                  const statusMeta = STATUS_META[company.status];
                  const isEditing = editingCompanyId === company.id;
                  const isSaving = savingCompanyId === company.id;
                  const isDeleting = deletingCompanyId === company.id;
                  const isDup = duplicateCompanyIds.has(company.id);

                  return (
                    <div
                      key={company.id}
                      className="vesper-glass rounded-2xl px-4 py-3.5"
                    >
                      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                        <div className="flex min-w-0 items-start gap-3">
                          <CompanyLogo
                            logoUrl={company.logoUrl}
                            websiteUrl={company.currentUrl}
                            niche={company.niche}
                            nicheLabel={company.nicheLabel}
                            monogram={company.monogram}
                            name={company.name}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="font-display text-[14.5px] font-semibold text-white">
                                {company.name}
                              </p>
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-md border border-white/[0.1] bg-white/[0.04] px-2 py-0.5 text-[11px] font-medium ${statusMeta.textClass}`}
                            >
                              <span
                                className="h-1.5 w-1.5 rounded-full"
                                style={{ backgroundColor: statusMeta.dotColor }}
                              />
                              {statusMeta.label}
                            </span>
                            {isDup && (
                              <span className="rounded-md border border-amber-400/30 bg-amber-500/10 px-1.5 py-0.5 font-mono text-[10px] font-medium text-amber-200">
                                Дубль
                              </span>
                            )}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[12px] text-neutral-400">
                            <span>{company.city}</span>
                            <span className="text-neutral-600">·</span>
                            <span>{company.nicheLabel}</span>
                            {company.rating > 0 && (
                              <>
                                <span className="text-neutral-600">·</span>
                                <span className="inline-flex items-center gap-1 font-mono text-neutral-200">
                                  <Star className="h-3 w-3 fill-amber-300 text-amber-300" />
                                  {company.rating.toFixed(1)}
                                </span>
                              </>
                            )}
                            {company.phone && (
                              <>
                                <span className="text-neutral-600">·</span>
                                <span className="font-mono text-neutral-300">
                                  {company.phone}
                                </span>
                              </>
                            )}
                            {company.telegramHandle && (
                              <>
                                <span className="text-neutral-600">·</span>
                                <span className="inline-flex items-center gap-1 font-mono text-sky-300">
                                  <Send className="h-3 w-3" />@{company.telegramHandle}
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isDeleting || isSaving}
                            onClick={() =>
                              isEditing ? setEditingCompanyId(null) : startEditCompany(company)
                            }
                            className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[12px] transition-colors disabled:opacity-50 ${
                              isEditing
                                ? 'border-white/30 bg-white/[0.14] text-white'
                                : 'border-white/[0.1] bg-white/[0.03] text-neutral-300 hover:border-white/25 hover:text-white'
                            }`}
                          >
                            {isEditing ? (
                              <>
                                <X className="h-3.5 w-3.5" />
                                <span>Закрыть</span>
                              </>
                            ) : (
                              <>
                                <Pencil className="h-3.5 w-3.5" />
                                <span>Править</span>
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            disabled={isDeleting || isSaving}
                            onClick={() => void handleDeleteCompany(company.id)}
                            aria-label={`Удалить ${company.name}`}
                            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 text-[12px] text-neutral-400 transition-colors hover:border-rose-500/40 hover:bg-rose-500/15 hover:text-rose-200 disabled:opacity-50"
                          >
                            {isDeleting ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin text-rose-300" />
                            ) : (
                              <Trash2 className="h-3.5 w-3.5" />
                            )}
                            <span>Удалить</span>
                          </button>
                        </div>
                      </div>

                      {/* Inline Quick Edit Row */}
                      {isEditing && (
                        <div className="mt-3.5 grid grid-cols-1 gap-2.5 border-t border-white/[0.07] pt-3.5 sm:grid-cols-2 lg:grid-cols-5">
                          <div>
                            <label className="text-[11px] text-neutral-500">Телефон</label>
                            <input
                              type="text"
                              value={editPhone}
                              onChange={(e) => setEditPhone(e.target.value)}
                              placeholder="+7 (999) 123-45-67"
                              className="mt-1 h-9 w-full rounded-lg border border-white/[0.12] bg-black/60 px-2.5 font-mono text-[12.5px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                            />
                          </div>

                          <div>
                            <label className="text-[11px] text-neutral-500">Telegram</label>
                            <input
                              type="text"
                              value={editTelegram}
                              onChange={(e) => setEditTelegram(e.target.value)}
                              placeholder="@username"
                              className="mt-1 h-9 w-full rounded-lg border border-white/[0.12] bg-black/60 px-2.5 font-mono text-[12.5px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                            />
                          </div>

                          <div>
                            <label className="text-[11px] text-neutral-500">Рейтинг</label>
                            <input
                              type="number"
                              min={0}
                              max={5}
                              step={0.1}
                              value={editRating}
                              onChange={(e) => setEditRating(e.target.value)}
                              placeholder="4.8"
                              className="mt-1 h-9 w-full rounded-lg border border-white/[0.12] bg-black/60 px-2.5 font-mono text-[12.5px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                            />
                          </div>

                          <div>
                            <label className="text-[11px] text-neutral-500">Статус сайта</label>
                            <select
                              value={editStatus}
                              onChange={(e) => setEditStatus(e.target.value as SiteStatus)}
                              className="mt-1 h-9 w-full rounded-lg border border-white/[0.12] bg-[#0B0B0F] px-2.5 text-[12.5px] text-white focus:border-white/30 focus:outline-none"
                            >
                              {WEBSITE_STATUS_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value} className="bg-[#0B0B0F]">
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="sm:col-span-2 lg:col-span-2">
                            <label className="text-[11px] text-neutral-500">
                              Ссылка на логотип (logo_url)
                            </label>
                            <input
                              type="text"
                              value={editLogoUrl}
                              onChange={(e) => setEditLogoUrl(e.target.value)}
                              placeholder="https://example.com/logo.png"
                              className="mt-1 h-9 w-full rounded-lg border border-white/[0.12] bg-black/60 px-2.5 font-mono text-[12.5px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                            />
                          </div>

                          <div className="sm:col-span-2 lg:col-span-2">
                            <label className="text-[11px] text-neutral-500">
                              Карточка на карте (map_url)
                            </label>
                            <input
                              type="text"
                              value={editMapUrl}
                              onChange={(e) => setEditMapUrl(e.target.value)}
                              placeholder="https://yandex.ru/maps/... или https://2gis.ru/..."
                              className="mt-1 h-9 w-full rounded-lg border border-white/[0.12] bg-black/60 px-2.5 font-mono text-[12.5px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                            />
                          </div>

                          <div className="flex items-end gap-1.5">
                            <button
                              type="button"
                              disabled={isSaving}
                              onClick={() => void handleSaveCompanyEdit(company.id)}
                              className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-white px-3 text-[12.5px] font-semibold text-black transition-colors hover:bg-neutral-200 disabled:opacity-50"
                            >
                              {isSaving ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Check className="h-3.5 w-3.5" />
                              )}
                              <span>Сохранить</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            <CatalogPagination
              currentPage={safeCompanyPage}
              totalItems={filteredCompanies.length}
              pageSize={PAGE_SIZE}
              onPageChange={handleCompanyPageChange}
            />
          </div>
        </div>
      )}

      {/* SUB-TAB 2: ДОКУМЕНТЫ И ШАБЛОНЫ */}
      {subTab === 'cases' && (
        <div className="space-y-5">
          {/* Quick-Add Material / Case Form */}
          <form onSubmit={handleCreateCase} className="vesper-glass rounded-2xl p-5 space-y-4">
            <div>
              <h3 className="font-display text-[15.5px] font-semibold text-white">
                Добавить материал в «Документы и шаблоны»
              </h3>
              <p className="mt-0.5 text-[12.5px] text-neutral-400">
                Публикация сохраняется в облаке и сразу доступна участникам платформы.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="text-[11.5px] text-neutral-400">Клиент / проект *</label>
                <input
                  type="text"
                  value={caseClient}
                  onChange={(e) => setCaseClient(e.target.value)}
                  placeholder="Клиника ДентаЛюкс"
                  className="mt-1 h-10 w-full rounded-xl border border-white/[0.1] bg-black/55 px-3 text-[13px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-[11.5px] text-neutral-400">Город</label>
                <input
                  type="text"
                  value={caseCity}
                  onChange={(e) => setCaseCity(e.target.value)}
                  placeholder="Москва"
                  className="mt-1 h-10 w-full rounded-xl border border-white/[0.1] bg-black/55 px-3 text-[13px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-[11.5px] text-neutral-400">Ниша</label>
                <input
                  type="text"
                  value={caseNiche}
                  onChange={(e) => setCaseNiche(e.target.value)}
                  placeholder="Стоматология, Барбершоп..."
                  className="mt-1 h-10 w-full rounded-xl border border-white/[0.1] bg-black/55 px-3 text-[13px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-[11.5px] text-neutral-400">Ссылка на сайт *</label>
                <input
                  type="text"
                  value={caseUrl}
                  onChange={(e) => setCaseUrl(e.target.value)}
                  placeholder="https://client-site.ru"
                  className="mt-1 h-10 w-full rounded-xl border border-white/[0.1] bg-black/55 px-3 font-mono text-[12.5px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-[11.5px] text-neutral-400">Формат работы</label>
                <input
                  type="text"
                  value={caseFormat}
                  onChange={(e) => setCaseFormat(e.target.value)}
                  placeholder="Лендинг под заявки"
                  className="mt-1 h-10 w-full rounded-xl border border-white/[0.1] bg-black/55 px-3 text-[13px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-[11.5px] text-neutral-400">Срок</label>
                <input
                  type="text"
                  value={caseDuration}
                  onChange={(e) => setCaseDuration(e.target.value)}
                  placeholder="10 дней"
                  className="mt-1 h-10 w-full rounded-xl border border-white/[0.1] bg-black/55 px-3 text-[13px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-[11.5px] text-neutral-400">Чек в ₽</label>
                <input
                  type="number"
                  min={0}
                  step={5000}
                  value={caseAmount}
                  onChange={(e) => setCaseAmount(e.target.value)}
                  placeholder="120000"
                  className="mt-1 h-10 w-full rounded-xl border border-white/[0.1] bg-black/55 px-3 font-mono text-[13px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-[11.5px] text-neutral-400">Результат</label>
                <input
                  type="text"
                  value={caseResult}
                  onChange={(e) => setCaseResult(e.target.value)}
                  placeholder="+34 заявки за первый месяц"
                  className="mt-1 h-10 w-full rounded-xl border border-white/[0.1] bg-black/55 px-3 text-[13px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                />
              </div>
            </div>

            {caseFormError && (
              <p className="text-[12.5px] text-rose-400">{caseFormError}</p>
            )}

            <button
              type="submit"
              disabled={creatingCase}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-white px-4 text-[13px] font-semibold text-black transition-colors hover:bg-neutral-200 active:scale-[0.98] disabled:opacity-50"
            >
              {creatingCase ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Публикуем...
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" />
                  Опубликовать кейс
                </>
              )}
            </button>
          </form>

          {/* Existing Cases List with Hide / Restore */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[13px] font-medium text-neutral-300">
                Материалы раздела «Документы и шаблоны»{' '}
                <span className="font-mono text-neutral-500">
                  ({cases.length - hiddenCasesCount} видимых · {hiddenCasesCount} скрыто)
                </span>
              </p>
            </div>

            {cases.length === 0 ? (
              <div className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-10 text-center text-[13px] text-neutral-400">
                Материалов пока нет.
              </div>
            ) : (
              <div className="space-y-2">
                {cases.map((item) => {
                  const isBusy = togglingCaseId === item.id;
                  const hidden = Boolean(item.isHidden);

                  return (
                    <div
                      key={item.id}
                      className={`vesper-glass flex flex-col justify-between gap-3 rounded-2xl px-4 py-3.5 sm:flex-row sm:items-center ${
                        hidden ? 'opacity-65' : ''
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-display text-[14.5px] font-semibold text-white">
                            {item.clientName}
                          </p>
                          <span
                            className={`rounded-md border px-2 py-0.5 font-mono text-[10.5px] font-medium ${
                              hidden
                                ? 'border-white/[0.1] bg-white/[0.03] text-neutral-400'
                                : 'border-emerald-400/25 bg-emerald-500/10 text-emerald-300'
                            }`}
                          >
                            {hidden ? 'Скрыт' : 'Виден'}
                          </span>
                          <span className="font-mono text-[12px] font-semibold text-white">
                            {formatRub(item.checkAmount)}
                          </span>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[12px] text-neutral-400">
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3 w-3 text-neutral-500" />
                            {item.city}
                          </span>
                          <span className="text-neutral-600">·</span>
                          <span>{item.nicheLabel}</span>
                          <span className="text-neutral-600">·</span>
                          <span>{item.format}</span>
                          {item.authorUsername && (
                            <>
                              <span className="text-neutral-600">·</span>
                              <span className="font-mono text-neutral-300">
                                @{item.authorUsername}
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        {item.liveUrl && (
                          <a
                            href={item.liveUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/[0.1] bg-white/[0.03] px-2.5 text-[12px] text-neutral-300 transition-colors hover:border-white/25 hover:text-white"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            <span>Сайт</span>
                          </a>
                        )}

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleToggleCaseVisibility(item)}
                          className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[12px] font-medium transition-colors disabled:opacity-50 ${
                            hidden
                              ? 'border-white/25 bg-white text-black hover:bg-neutral-200'
                              : 'border-white/[0.1] bg-white/[0.03] text-neutral-300 hover:border-rose-500/35 hover:bg-rose-500/10 hover:text-rose-200'
                          }`}
                        >
                          {isBusy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : hidden ? (
                            <Eye className="h-3.5 w-3.5" />
                          ) : (
                            <EyeOff className="h-3.5 w-3.5" />
                          )}
                          <span>{hidden ? 'Показать' : 'Скрыть'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUB-TAB: МОДЕРАЦИЯ РЕПОРТОВ (public.site_reports) */}
      {subTab === 'reports' && (
        <div className="space-y-3.5">
          <div className="vesper-glass flex flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-3.5">
            <div>
              <h3 className="font-display text-[15px] font-semibold text-white">
                Репорты о найденных сайтах ({siteReports.length})
              </h3>
              <p className="mt-0.5 text-[12px] text-neutral-400">
                Соцсети и справочники фильтруются автоматически. При 2 независимых репортах сайт подтверждается автоматически; здесь доступны ручное подтверждение и отклонение.
              </p>
            </div>
            <span className="rounded-lg border border-amber-500/25 bg-amber-500/10 px-2.5 py-1 font-mono text-[11.5px] font-medium text-amber-300">
              Ожидают: {pendingReportsCount}
            </span>
          </div>

          {siteReports.length === 0 ? (
            <div className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-10 text-center text-[13.5px] text-neutral-400">
              Репортов о найденных сайтах пока нет.
            </div>
          ) : (
            <div className="space-y-2">
              {siteReports.map((report) => {
                const isBusy = busyReportId === report.id;
                const cleanUrl = report.reportedUrl.startsWith('http')
                  ? report.reportedUrl
                  : `https://${report.reportedUrl}`;
                const statusBadge =
                  report.status === 'approved'
                    ? { label: 'Подтверждён', cls: 'border-emerald-400/30 bg-emerald-500/15 text-emerald-300' }
                    : report.status === 'rejected'
                      ? { label: 'Отклонён', cls: 'border-rose-400/30 bg-rose-500/15 text-rose-300' }
                      : { label: 'Ожидает', cls: 'border-amber-400/30 bg-amber-500/15 text-amber-300' };

                return (
                  <div
                    key={report.id}
                    className="vesper-glass flex flex-col justify-between gap-3 rounded-2xl px-4 py-3.5 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-display text-[14.5px] font-semibold text-white">
                          {report.companyName ?? `Компания #${report.companyId.slice(0, 8)}`}
                        </p>
                        {report.companyCity && (
                          <span className="text-[12px] text-neutral-400">
                            · {report.companyCity}
                          </span>
                        )}
                        <span
                          className={`rounded-md border px-2 py-0.5 font-mono text-[10.5px] font-medium ${statusBadge.cls}`}
                        >
                          {statusBadge.label}
                        </span>
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12px] text-neutral-400">
                        <a
                          href={cleanUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-mono text-sky-300 hover:underline"
                        >
                          <Globe className="h-3.5 w-3.5" />
                          <span>{report.reportedUrl}</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                        {report.reporterUsername && (
                          <>
                            <span className="text-neutral-600">·</span>
                            <span className="font-mono text-neutral-300">
                              от @{report.reporterUsername}
                            </span>
                          </>
                        )}
                        <span className="text-neutral-600">·</span>
                        <span>
                          {new Date(report.createdAt).toLocaleDateString('ru-RU', {
                            day: 'numeric',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                    </div>

                    {report.status === 'pending' && onModerateSiteReport && (
                      <div className="flex shrink-0 items-center gap-2">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={async () => {
                            setBusyReportId(report.id);
                            const res = await onModerateSiteReport(report.id, 'approve');
                            setBusyReportId(null);
                            if (res.error) onNotify(res.error);
                            else onNotify('Сайт подтверждён, компания скрыта из «Без сайта»');
                          }}
                          className="inline-flex h-8.5 items-center gap-1.5 rounded-lg bg-white px-3 text-[12px] font-semibold text-black transition-colors hover:bg-neutral-200 disabled:opacity-50"
                        >
                          {isBusy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Check className="h-3.5 w-3.5" />
                          )}
                          <span>Подтвердить</span>
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={async () => {
                            setBusyReportId(report.id);
                            const res = await onModerateSiteReport(report.id, 'reject');
                            setBusyReportId(null);
                            if (res.error) onNotify(res.error);
                            else onNotify('Репорт отклонён');
                          }}
                          className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-white/[0.1] bg-white/[0.03] px-3 text-[12px] font-medium text-neutral-300 transition-colors hover:border-rose-500/35 hover:bg-rose-500/10 hover:text-rose-200 disabled:opacity-50"
                        >
                          <X className="h-3.5 w-3.5" />
                          <span>Отклонить</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB: ОБРАЩЕНИЯ И БАГИ (public.support_tickets) */}
      {subTab === 'tickets' && (
        <div className="space-y-3.5">
          <div className="vesper-glass flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3.5">
            <div>
              <h3 className="font-display text-[15px] font-semibold text-white">
                Обращения и баги ({supportTickets.length})
              </h3>
              <p className="mt-0.5 text-[12px] text-neutral-400">
                Заявки из формы «Предложить идею или сообщить о баге» в таблице support_tickets.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1 rounded-xl border border-white/[0.08] bg-[#09090b] p-1">
                {(
                  [
                    { id: 'all', label: 'Все' },
                    { id: 'new', label: `Новые (${newTicketsCount})` },
                    { id: 'in_progress', label: 'В работе' },
                    { id: 'resolved', label: 'Решено' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setTicketStatusFilter(f.id)}
                    className={`rounded-lg px-2.5 py-1 text-[12px] font-medium transition-colors ${
                      ticketStatusFilter === f.id
                        ? 'bg-white text-black'
                        : 'text-neutral-400 hover:text-white'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {onRefreshSupportTickets && (
                <button
                  type="button"
                  disabled={refreshingTickets}
                  onClick={() => void handleManualRefreshTickets()}
                  className="inline-flex h-8.5 items-center gap-1.5 rounded-xl border border-white/[0.1] bg-black/55 px-3 text-[12px] font-medium text-neutral-200 transition-colors hover:border-white/25 hover:text-white disabled:opacity-50"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${refreshingTickets ? 'animate-spin' : ''}`}
                  />
                  <span>Обновить список</span>
                </button>
              )}
            </div>
          </div>

          {filteredTickets.length === 0 ? (
            <div className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-10 text-center text-[13.5px] text-neutral-400">
              {ticketStatusFilter === 'all'
                ? 'Обращений и баг-репортов пока нет.'
                : 'Заявок с выбранным статусом не найдено.'}
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredTickets.map((ticket) => {
                const statusMeta = TICKET_STATUS_META[ticket.status];
                const isBusy = busyTicketId === ticket.id;

                return (
                  <div
                    key={ticket.id}
                    className="vesper-glass flex flex-col justify-between gap-3.5 rounded-2xl p-4 sm:flex-row sm:items-start"
                  >
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md border border-white/[0.1] bg-white/[0.04] px-2 py-0.5 text-[11px] font-medium text-neutral-200">
                          {TICKET_CATEGORY_LABELS[ticket.category]}
                        </span>
                        <span
                          className={`rounded-md border px-2 py-0.5 font-mono text-[10.5px] font-medium ${statusMeta.badgeCls}`}
                        >
                          {statusMeta.label}
                        </span>
                        <h4 className="font-display text-[14.5px] font-semibold text-white">
                          {ticket.subject}
                        </h4>
                      </div>

                      {ticket.message && (
                        <p className="whitespace-pre-line text-[13px] leading-relaxed text-neutral-300">
                          {ticket.message}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11.5px] text-neutral-500">
                        <span className="text-neutral-300">{ticket.userName}</span>
                        <span>·</span>
                        <span className="font-mono text-neutral-400">
                          @{ticket.userUsername}
                        </span>
                        {ticket.userEmail && (
                          <>
                            <span>·</span>
                            <span className="font-mono">{ticket.userEmail}</span>
                          </>
                        )}
                        <span>·</span>
                        <span className="font-mono tabular-nums">
                          {new Date(ticket.createdAt).toLocaleDateString('ru-RU', {
                            day: 'numeric',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                    </div>

                    {onUpdateSupportTicketStatus && (
                      <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                        {(
                          [
                            { id: 'new', label: 'Новая' },
                            { id: 'in_progress', label: 'В работе' },
                            { id: 'resolved', label: 'Решено' },
                          ] as const
                        ).map((opt) => {
                          const isCurrent = ticket.status === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              disabled={isBusy || isCurrent}
                              onClick={async () => {
                                setBusyTicketId(ticket.id);
                                const res = await onUpdateSupportTicketStatus(
                                  ticket.id,
                                  opt.id
                                );
                                setBusyTicketId(null);
                                if (res.error) onNotify(res.error);
                                else onNotify(`Статус заявки обновлён: ${opt.label}`);
                              }}
                              className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-[12px] font-medium transition-colors disabled:opacity-60 ${
                                isCurrent
                                  ? 'border-white bg-white font-semibold text-black'
                                  : 'border-white/[0.1] bg-white/[0.03] text-neutral-300 hover:border-white/25 hover:text-white'
                              }`}
                            >
                              {isBusy && isCurrent && (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              )}
                              <span>{opt.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 3: УЧАСТНИКИ */}
      {subTab === 'members' && (
        <div className="space-y-3.5">
          {/* Search Input + Live Refresh */}
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
              <input
                type="text"
                value={userQuery}
                onChange={(e) => setUserQuery(e.target.value)}
                placeholder="Поиск участника по имени, @username или городу..."
                className="h-11 w-full rounded-2xl border border-white/[0.1] bg-black/55 pl-10 pr-4 text-[13.5px] text-white placeholder:text-neutral-500 focus:border-white/30 focus:outline-none"
              />
            </div>
            {onRefreshProfiles && (
              <button
                type="button"
                disabled={refreshingUsers}
                onClick={() => void handleManualRefreshUsers()}
                className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-2xl border border-white/[0.1] bg-black/55 px-4 text-[13px] font-medium text-neutral-200 transition-colors hover:border-white/25 hover:text-white disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${refreshingUsers ? 'animate-spin' : ''}`} />
                <span>Обновить список</span>
              </button>
            )}
          </div>

          {filteredUsers.length === 0 ? (
            <div className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-10 text-center text-[13.5px] text-neutral-400">
              Участники по вашему запросу не найдены.
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredUsers.map((user) => {
                const isUserVerified = Boolean(
                  user.isVerified ?? user.badges?.includes('verified')
                );
                const isBusy = busyUserId === user.id;
                const currentRole = user.accountRole ?? 'member';

                return (
                  <div
                    key={user.id}
                    className="vesper-glass rounded-2xl p-4 sm:p-5"
                  >
                    <div className="flex flex-col justify-between gap-4 xl:flex-row xl:items-center">
                      <div className="flex items-center gap-3.5">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/[0.12] bg-neutral-900 font-display text-[13px] font-bold text-white">
                          {user.avatarUrl ? (
                            <img
                              src={user.avatarUrl}
                              alt={user.name}
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            user.name.slice(0, 2).toUpperCase()
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="font-display text-[15px] font-semibold text-white">
                              {user.name}
                            </p>
                            {isUserVerified && (
                              <span title="Верифицирован" className="inline-flex text-sky-400">
                                <BadgeCheck className="h-4 w-4" />
                              </span>
                            )}
                            {user.isPro && <VesperProBadge size="xs" />}
                            {user.customBadge && (
                              <span className="inline-flex items-center gap-1 rounded-md border border-white/20 bg-white/[0.08] px-1.5 py-0.5 text-[10.5px] font-medium text-neutral-100">
                                {user.customBadge === 'Основатель' ? (
                                  <Crown className="h-2.5 w-2.5" />
                                ) : (
                                  <Code2 className="h-2.5 w-2.5" />
                                )}
                                {user.customBadge}
                              </span>
                            )}
                            {(currentRole === 'admin' || currentRole === 'moderator' || currentRole === 'curator') && (
                              <span className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-white/[0.05] px-1.5 py-0.5 text-[10.5px] font-medium text-zinc-300">
                                <Shield className="h-2.5 w-2.5 text-zinc-400" />
                                {currentRole === 'admin' ? 'Админ' : 'Модератор'}
                              </span>
                            )}
                            <span className="font-mono text-[12px] text-neutral-400">
                              @{user.username}
                            </span>
                            {isBusy && (
                              <Loader2 className="h-3.5 w-3.5 animate-spin text-neutral-400" />
                            )}
                          </div>
                          <p className="truncate text-[12px] text-neutral-500">
                            {user.city} · {user.role} · Ур. {user.level}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {/* Toggle Verified */}
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            void handleUpdateUser(user.id, {
                              isVerified: !isUserVerified,
                            })
                          }
                          className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-[12px] font-medium transition-all active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 ${
                            isUserVerified
                              ? 'border-sky-400/35 bg-sky-500/15 text-sky-300 hover:bg-sky-500/25'
                              : 'border-white/[0.12] bg-white/[0.04] text-neutral-300 hover:border-white/25 hover:text-white'
                          }`}
                        >
                          <BadgeCheck className="h-3.5 w-3.5" />
                          {isUserVerified ? 'Верифицирован' : 'Верифицировать'}
                        </button>

                        {/* Role Selector */}
                        <select
                          disabled={isBusy}
                          value={
                            currentRole === 'curator' ? 'moderator' : currentRole
                          }
                          onChange={(e) =>
                            void handleUpdateUser(user.id, {
                              accountRole: e.target.value as AccountRole,
                            })
                          }
                          aria-label={`Роль пользователя ${user.username}`}
                          className="h-9 cursor-pointer rounded-xl border border-white/[0.12] bg-[#0B0B0F] px-2.5 text-[12px] text-white focus:border-white/30 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {ADMIN_ROLE_OPTIONS.map((opt) => (
                            <option
                              key={opt.value}
                              value={opt.value}
                              className="bg-[#0B0B0F]"
                            >
                              Роль: {opt.label}
                            </option>
                          ))}
                        </select>

                        {/* Custom Badge Selector */}
                        <select
                          disabled={isBusy}
                          value={user.customBadge ?? ''}
                          onChange={(e) =>
                            void handleUpdateUser(user.id, {
                              customBadge: e.target.value,
                            })
                          }
                          aria-label={`Бейдж пользователя ${user.username}`}
                          className="h-9 cursor-pointer rounded-xl border border-white/[0.12] bg-[#0B0B0F] px-2.5 text-[12px] text-white focus:border-white/30 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {CUSTOM_BADGE_OPTIONS.map((opt) => (
                            <option
                              key={opt.value || 'none'}
                              value={opt.value}
                              className="bg-[#0B0B0F]"
                            >
                              Бейдж: {opt.label}
                            </option>
                          ))}
                        </select>

                        {/* Toggle Vesper Pro */}
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            void handleUpdateUser(user.id, {
                              isPro: !user.isPro,
                            })
                          }
                          className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl px-3 text-[12px] font-semibold transition-all active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 ${
                            user.isPro
                              ? 'border border-white/25 bg-white/[0.14] text-white hover:bg-white/[0.22]'
                              : 'bg-white text-black hover:bg-neutral-200'
                          }`}
                        >
                          <Crown className="h-3.5 w-3.5" />
                          {user.isPro ? 'Снять Pro' : 'Выдать Pro'}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
