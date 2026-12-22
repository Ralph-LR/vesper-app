import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  Paperclip,
  Pencil,
  Plus,
  Radio,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  Shield,
  SlidersHorizontal,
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
  SubscriptionTier,
  SupportTicket,
  SupportTicketCategory,
  SupportTicketStatus,
} from '../types';
import { NicheFilterId } from '../data/offerGenerator';
import { STATUS_META } from '../data/businesses';
import { compressImageToDataUrl } from '../lib/supabase';
import {
  formatRub,
  formatXp,
  getLevelFromXp,
  getMinXpForLevel,
  getRankTitleForLevel,
} from '../utils/vesperHelpers';
import { CompanyLogo } from './BrandIcons';
import { CatalogPagination } from './CatalogPagination';
import { VesperProBadge } from './VesperProBadge';
import { VesperLevelBadge } from './VesperLevelBadge';
import { AdminAutoFlowTab } from './AdminAutoFlowTab';
import { useLanguage } from '../contexts/LanguageContext';
import { getCityLabel, getNicheLabel } from '../utils/i18n';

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

type CompanyFilter = 'all' | 'no_site' | 'has_site' | 'duplicates';

const PAGE_SIZE = 20;

function normalizeKey(value: string): string {
  return value.toLowerCase().replace(/[^a-zа-яё0-9]+/gi, '').trim();
}

function normalizePhoneDigits(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  return digits.length >= 10 ? digits.slice(-10) : '';
}

function getSiteStatusLabel(status: SiteStatus, isEn: boolean): string {
  switch (status) {
    case 'no_site':
      return isEn ? 'No website' : 'Нет сайта';
    case 'weak_site':
      return isEn ? 'Weak website' : 'Слабый сайт';
    case 'broken_site':
      return isEn ? 'Broken website' : 'Сломанный сайт';
    case 'running_ads':
      return isEn ? 'Running ads' : 'Запускают рекламу';
    case 'has_site':
      return isEn ? 'Has website' : 'Есть сайт';
    default:
      return status;
  }
}

function getTicketStatusMeta(
  status: SupportTicketStatus,
  isEn: boolean
): { label: string; badgeCls: string } {
  switch (status) {
    case 'new':
      return {
        label: isEn ? 'New' : 'Новая',
        badgeCls: 'border-amber-400/30 bg-amber-500/15 text-amber-300',
      };
    case 'in_progress':
      return {
        label: isEn ? 'In progress' : 'В работе',
        badgeCls: 'border-sky-400/30 bg-sky-500/15 text-sky-300',
      };
    case 'resolved':
      return {
        label: isEn ? 'Resolved' : 'Решено',
        badgeCls: 'border-emerald-400/30 bg-emerald-500/15 text-emerald-300',
      };
  }
}

function getTicketCategoryLabel(category: SupportTicketCategory, isEn: boolean): string {
  switch (category) {
    case 'bug':
      return isEn ? 'Bug / issue' : 'Баг / ошибка';
    case 'idea':
      return isEn ? 'Idea' : 'Идея';
    case 'question':
      return isEn ? 'Question' : 'Вопрос';
  }
}

const WEBSITE_STATUS_VALUES: SiteStatus[] = [
  'no_site',
  'weak_site',
  'broken_site',
  'running_ads',
  'has_site',
];

function extractImageFileFromPaste(e: React.ClipboardEvent): File | null {
  const items = Array.from(e.clipboardData?.items ?? []);
  const imgItem = items.find((item) => item.kind === 'file' && item.type.startsWith('image/'));
  return imgItem ? imgItem.getAsFile() : null;
}

interface AdminCompanyRowProps {
  company: Business;
  isDup: boolean;
  isEditing: boolean;
  isSaving: boolean;
  isDeleting: boolean;
  isEn: boolean;
  onToggleEdit: (companyId: string) => void;
  onSaveEdit: (
    companyId: string,
    patch: {
      phone: string;
      telegram: string;
      rating?: number;
      logoUrl: string;
      mapUrl: string;
      websiteStatus: SiteStatus;
    }
  ) => Promise<void>;
  onDelete: (companyId: string) => Promise<void>;
  onNotify: (message: string) => void;
}

const AdminCompanyRow = React.memo<AdminCompanyRowProps>(({
  company,
  isDup,
  isEditing,
  isSaving,
  isDeleting,
  isEn,
  onToggleEdit,
  onSaveEdit,
  onDelete,
  onNotify,
}) => {
  const statusMeta = STATUS_META[company.status];
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [editPhone, setEditPhone] = useState(company.phone || '');
  const [editTelegram, setEditTelegram] = useState(
    company.telegramHandle ? `@${company.telegramHandle}` : ''
  );
  const [editRating, setEditRating] = useState(String(company.rating || ''));
  const [editLogoUrl, setEditLogoUrl] = useState(company.logoUrl || '');
  const [editMapUrl, setEditMapUrl] = useState(company.mapUrl || '');
  const [editStatus, setEditStatus] = useState<SiteStatus>(company.status);
  const [uploadingLogo, setUploadingLogo] = useState(false);

  useEffect(() => {
    if (isEditing) {
      setEditPhone(company.phone || '');
      setEditTelegram(company.telegramHandle ? `@${company.telegramHandle}` : '');
      setEditRating(String(company.rating || ''));
      setEditLogoUrl(company.logoUrl || '');
      setEditMapUrl(company.mapUrl || '');
      setEditStatus(company.status);
    }
  }, [isEditing, company]);

  const handleLogoFile = async (file: File | null) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onNotify(isEn ? 'Please select an image file' : 'Выберите файл изображения');
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      onNotify(isEn ? 'Image is too large (max 6 MB)' : 'Файл слишком большой (макс. 6 МБ)');
      return;
    }
    setUploadingLogo(true);
    try {
      const dataUrl = await compressImageToDataUrl(file, 360, 0.85);
      setEditLogoUrl(dataUrl);
      onNotify(isEn ? 'Logo attached — click Save' : 'Логотип загружен — нажмите «Сохранить»');
    } catch {
      onNotify(isEn ? 'Failed to process image' : 'Не удалось обработать изображение');
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleLogoPaste = (e: React.ClipboardEvent) => {
    const file = extractImageFileFromPaste(e);
    if (!file) return;
    e.preventDefault();
    void handleLogoFile(file);
  };

  const handleSave = () => {
    const parsedRating = Number(editRating.replace(',', '.'));
    void onSaveEdit(company.id, {
      phone: editPhone,
      telegram: editTelegram,
      rating: Number.isFinite(parsedRating) && editRating.trim() !== '' ? parsedRating : undefined,
      logoUrl: editLogoUrl,
      mapUrl: editMapUrl,
      websiteStatus: editStatus,
    });
  };

  return (
    <div className="vesper-glass rounded-2xl px-4 py-3.5">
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
                {getSiteStatusLabel(company.status, isEn)}
              </span>
              {isDup && (
                <span className="rounded-md border border-amber-400/30 bg-amber-500/10 px-1.5 py-0.5 font-mono text-[10px] font-medium text-amber-200">
                  {isEn ? 'Duplicate' : 'Дубль'}
                </span>
              )}
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[12px] text-neutral-400">
              <span>{getCityLabel(company.city, isEn ? 'en' : 'ru')}</span>
              <span className="text-neutral-600">·</span>
              <span>
                {getNicheLabel(company.niche as NicheFilterId, isEn ? 'en' : 'ru') ||
                  company.nicheLabel}
              </span>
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
                  <span className="font-mono text-neutral-300">{company.phone}</span>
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
            onClick={() => onToggleEdit(company.id)}
            className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-[12px] transition-colors disabled:opacity-50 ${
              isEditing
                ? 'border-white/30 bg-white/[0.14] text-white'
                : 'border-white/[0.1] bg-white/[0.03] text-neutral-300 hover:border-white/25 hover:text-white'
            }`}
          >
            {isEditing ? (
              <>
                <X className="h-3.5 w-3.5" />
                <span>{isEn ? 'Close' : 'Закрыть'}</span>
              </>
            ) : (
              <>
                <Pencil className="h-3.5 w-3.5" />
                <span>{isEn ? 'Edit' : 'Править'}</span>
              </>
            )}
          </button>

          <button
            type="button"
            disabled={isDeleting || isSaving}
            onClick={() => void onDelete(company.id)}
            aria-label={isEn ? `Delete ${company.name}` : `Удалить ${company.name}`}
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 text-[12px] text-neutral-400 transition-colors hover:border-rose-500/40 hover:bg-rose-500/15 hover:text-rose-200 disabled:opacity-50"
          >
            {isDeleting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-rose-300" />
            ) : (
              <Trash2 className="h-3.5 w-3.5" />
            )}
            <span>{isEn ? 'Delete' : 'Удалить'}</span>
          </button>
        </div>
      </div>

      {/* Inline Quick Edit Form */}
      {isEditing && (
        <div
          onPaste={handleLogoPaste}
          className="mt-3.5 grid grid-cols-1 gap-2.5 border-t border-white/[0.07] pt-3.5 sm:grid-cols-2 lg:grid-cols-5"
        >
          <div>
            <label className="text-[11px] text-neutral-500">
              {isEn ? 'Phone' : 'Телефон'}
            </label>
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
            <label className="text-[11px] text-neutral-500">
              {isEn ? 'Rating' : 'Рейтинг'}
            </label>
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
            <label className="text-[11px] text-neutral-500">
              {isEn ? 'Website status' : 'Статус сайта'}
            </label>
            <select
              value={editStatus}
              onChange={(e) => setEditStatus(e.target.value as SiteStatus)}
              className="mt-1 h-9 w-full rounded-lg border border-white/[0.12] bg-[#0B0B0F] px-2.5 text-[12.5px] text-white focus:border-white/30 focus:outline-none"
            >
              {WEBSITE_STATUS_VALUES.map((val) => (
                <option key={val} value={val} className="bg-[#0B0B0F]">
                  {getSiteStatusLabel(val, isEn)}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2 lg:col-span-2">
            <label className="text-[11px] text-neutral-500">
              {isEn ? 'Logo (URL, file or Ctrl+V)' : 'Логотип (URL, файл или Ctrl+V)'}
            </label>
            <div className="mt-1 flex items-center gap-1.5">
              <input
                type="text"
                value={editLogoUrl}
                onChange={(e) => setEditLogoUrl(e.target.value)}
                placeholder="https://example.com/logo.png"
                className="h-9 min-w-0 flex-1 rounded-lg border border-white/[0.12] bg-black/60 px-2.5 font-mono text-[12.5px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
              />
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0] ?? null;
                  e.target.value = '';
                  void handleLogoFile(file);
                }}
              />
              <button
                type="button"
                disabled={uploadingLogo}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-white/[0.14] bg-white/[0.06] px-2.5 text-[11.5px] font-medium text-neutral-200 transition-colors hover:border-white/30 hover:bg-white/[0.12] disabled:opacity-50"
              >
                {uploadingLogo ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Paperclip className="h-3.5 w-3.5" />
                )}
                <span>{isEn ? 'Upload file' : 'Загрузить файл'}</span>
              </button>
              {editLogoUrl && (
                <img
                  src={editLogoUrl}
                  alt="logo"
                  referrerPolicy="no-referrer"
                  className="h-9 w-9 shrink-0 rounded-lg border border-white/[0.12] bg-black object-cover"
                />
              )}
            </div>
          </div>

          <div className="sm:col-span-2 lg:col-span-2">
            <label className="text-[11px] text-neutral-500">
              {isEn ? 'Map link (map_url)' : 'Карточка на карте (map_url)'}
            </label>
            <input
              type="text"
              value={editMapUrl}
              onChange={(e) => setEditMapUrl(e.target.value)}
              placeholder={
                isEn
                  ? 'https://yandex.ru/maps/... or https://2gis.ru/...'
                  : 'https://yandex.ru/maps/... или https://2gis.ru/...'
              }
              className="mt-1 h-9 w-full rounded-lg border border-white/[0.12] bg-black/60 px-2.5 font-mono text-[12.5px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
            />
          </div>

          <div className="flex items-end gap-1.5">
            <button
              type="button"
              disabled={isSaving || uploadingLogo}
              onClick={handleSave}
              className="inline-flex h-9 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-white px-3 text-[12.5px] font-semibold text-black transition-colors hover:bg-neutral-200 disabled:opacity-50"
            >
              {isSaving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Check className="h-3.5 w-3.5" />
              )}
              <span>{isEn ? 'Save' : 'Сохранить'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
});
AdminCompanyRow.displayName = 'AdminCompanyRow';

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
  const isEn = language === 'en';
  const dateLocale = isEn ? 'en-US' : 'ru-RU';

  type AdminSubTab = 'companies' | 'autoflow' | 'reports' | 'tickets' | 'cases' | 'members';
  const [subTab, setSubTab] = useState<AdminSubTab>(() => {
    if (typeof window === 'undefined') return 'companies';
    try {
      const saved = window.localStorage.getItem('vesperx_admin_subtab');
      if (
        saved === 'companies' ||
        saved === 'autoflow' ||
        saved === 'reports' ||
        saved === 'tickets' ||
        saved === 'cases' ||
        saved === 'members'
      ) {
        return saved;
      }
    } catch {
      // ignore storage errors
    }
    return 'companies';
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem('vesperx_admin_subtab', subTab);
    } catch {
      // ignore storage errors
    }
  }, [subTab]);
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
  const [managingUser, setManagingUser] = useState<PlatformUser | null>(null);
  const [editLevel, setEditLevel] = useState<number>(1);
  const [editXp, setEditXp] = useState<number>(0);
  const [editTier, setEditTier] = useState<SubscriptionTier>('free');
  const [savingManage, setSavingManage] = useState(false);
  const [manageError, setManageError] = useState<string | null>(null);

  useEffect(() => {
    if (!managingUser) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !savingManage) {
        setManagingUser(null);
        setManageError(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [managingUser, savingManage]);

  const openManageUserModal = (user: PlatformUser) => {
    const safeLevel = Math.max(1, Math.floor(user.level || 1));
    const safeXp =
      typeof user.xp === 'number' && Number.isFinite(user.xp) && user.xp >= 0
        ? Math.round(user.xp)
        : getMinXpForLevel(safeLevel);
    const tier: SubscriptionTier = user.isPro ? 'pro' : 'free';
    setEditLevel(safeLevel);
    setEditXp(safeXp);
    setEditTier(tier);
    setManageError(null);
    setManagingUser(user);
  };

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
      onNotify(isEn ? `Members refreshed: ${res.count}` : `Список участников обновлён: ${res.count}`);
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
      onNotify(isEn ? `Tickets refreshed: ${res.count}` : `Обращения обновлены: ${res.count}`);
    }
  };

  // Companies state
  const [companyQuery, setCompanyQuery] = useState('');
  const [companyFilter, setCompanyFilter] = useState<CompanyFilter>('all');
  const [showAddCompanyForm, setShowAddCompanyForm] = useState(false);
  const [companyPage, setCompanyPage] = useState(1);
  const companiesListTopRef = useRef<HTMLDivElement | null>(null);
  const quickLogoInputRef = useRef<HTMLInputElement | null>(null);

  // Quick-add company form state
  const [newName, setNewName] = useState('');
  const [newCity, setNewCity] = useState('');
  const [newCategory, setNewCategory] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newTelegram, setNewTelegram] = useState('');
  const [newRating, setNewRating] = useState('4.8');
  const [newMapUrl, setNewMapUrl] = useState('');
  const [newLogoUrl, setNewLogoUrl] = useState('');
  const [uploadingQuickLogo, setUploadingQuickLogo] = useState(false);
  const [newWebsiteStatus, setNewWebsiteStatus] = useState<SiteStatus>('no_site');
  const [creatingCompany, setCreatingCompany] = useState(false);
  const [companyFormError, setCompanyFormError] = useState<string | null>(null);

  // Inline company edit & 1-click delete state
  const [editingCompanyId, setEditingCompanyId] = useState<string | null>(null);
  const [savingCompanyId, setSavingCompanyId] = useState<string | null>(null);
  const [deletingCompanyId, setDeletingCompanyId] = useState<string | null>(null);

  // Documents & templates / cases management state
  const [caseClient, setCaseClient] = useState('');
  const [caseCity, setCaseCity] = useState(defaultCity);
  const [caseNiche, setCaseNiche] = useState('');
  const [caseFormat, setCaseFormat] = useState(isEn ? 'Lead-gen landing page' : 'Лендинг под заявки');
  const [caseDuration, setCaseDuration] = useState(isEn ? '10 days' : '10 дней');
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

  const hasSiteCount = useMemo(
    () => businesses.filter((b) => b.status !== 'no_site').length,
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
      if (companyFilter === 'no_site' && b.status !== 'no_site') return false;
      if (companyFilter === 'has_site' && b.status === 'no_site') return false;
      if (companyFilter === 'duplicates' && !duplicateCompanyIds.has(b.id)) return false;
      if (!q) return true;
      return (
        b.name.toLowerCase().includes(q) ||
        b.city.toLowerCase().includes(q) ||
        b.nicheLabel.toLowerCase().includes(q) ||
        b.phone.toLowerCase().includes(q) ||
        (b.telegramHandle ?? '').toLowerCase().includes(q)
      );
    });
  }, [businesses, companyQuery, companyFilter, duplicateCompanyIds]);

  const totalCompanyPages = Math.max(1, Math.ceil(filteredCompanies.length / PAGE_SIZE));
  const safeCompanyPage = Math.min(companyPage, totalCompanyPages);

  useEffect(() => {
    setCompanyPage(1);
  }, [companyQuery, companyFilter]);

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
      subscriptionTier?: SubscriptionTier;
      level?: number;
      xp?: number;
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
    onNotify(isEn ? 'Saved' : 'Сохранено');
  };

  const handleSaveManageModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!managingUser) return;
    const clampedLevel = Math.max(1, Math.min(999, Math.floor(Number(editLevel) || 1)));
    const clampedXp = Math.max(0, Math.min(10_000_000, Math.round(Number(editXp) || 0)));
    const resolvedXp =
      getLevelFromXp(clampedXp) === clampedLevel ? clampedXp : getMinXpForLevel(clampedLevel);
    const resolvedLevel = getLevelFromXp(resolvedXp);
    const isProTier = editTier === 'pro';
    setSavingManage(true);
    setManageError(null);
    setBusyUserId(managingUser.id);
    const res = await onAdminUpdateUser(managingUser.id, {
      xp: resolvedXp,
      isPro: isProTier,
    });
    setSavingManage(false);
    setBusyUserId(null);
    if (res.error) {
      setManageError(res.error);
      onNotify(res.error);
      return;
    }
    onNotify(
      isEn
        ? `Updated @${managingUser.username}: Lv. ${resolvedLevel} (${getRankTitleForLevel(resolvedLevel)}) · ${isProTier ? 'PRO' : 'FREE'}`
        : `Обновлён @${managingUser.username}: Lv. ${resolvedLevel} (${getRankTitleForLevel(resolvedLevel)}) · ${isProTier ? 'Pro' : 'Free'}`
    );
    setManageError(null);
    setManagingUser(null);
  };

  const handleQuickLogoFile = async (file: File | null) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onNotify(isEn ? 'Please select an image file' : 'Выберите файл изображения');
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      onNotify(isEn ? 'Image is too large (max 6 MB)' : 'Файл слишком большой (макс. 6 МБ)');
      return;
    }
    setUploadingQuickLogo(true);
    try {
      const dataUrl = await compressImageToDataUrl(file, 360, 0.85);
      setNewLogoUrl(dataUrl);
      onNotify(isEn ? 'Logo attached' : 'Логотип прикреплён');
    } catch {
      onNotify(isEn ? 'Failed to process image' : 'Не удалось обработать изображение');
    } finally {
      setUploadingQuickLogo(false);
    }
  };

  const handleQuickLogoPaste = (e: React.ClipboardEvent) => {
    const file = extractImageFileFromPaste(e);
    if (!file) return;
    e.preventDefault();
    void handleQuickLogoFile(file);
  };

  const handleCreateCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    setCompanyFormError(null);
    if (!newName.trim()) {
      setCompanyFormError(isEn ? 'Enter company name.' : 'Укажите название компании.');
      return;
    }
    if (!newCity.trim()) {
      setCompanyFormError(isEn ? 'Enter city.' : 'Укажите город.');
      return;
    }
    if (!newCategory.trim()) {
      setCompanyFormError(isEn ? 'Enter niche (category).' : 'Укажите нишу (категорию).');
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
    onNotify(isEn ? 'Company added to platform database' : 'Компания добавлена в базу платформы');
  };

  const handleToggleEditCompany = useCallback((companyId: string) => {
    setEditingCompanyId((prev) => (prev === companyId ? null : companyId));
  }, []);

  const handleSaveCompanyEdit = useCallback(
    async (
      companyId: string,
      patch: {
        phone: string;
        telegram: string;
        rating?: number;
        logoUrl: string;
        mapUrl: string;
        websiteStatus: SiteStatus;
      }
    ) => {
      setSavingCompanyId(companyId);
      const res = await onAdminUpdateCompany(companyId, patch);
      setSavingCompanyId(null);

      if (res.error) {
        onNotify(res.error);
        return;
      }

      setEditingCompanyId(null);
      onNotify(isEn ? 'Changes saved' : 'Изменения сохранены');
    },
    [onAdminUpdateCompany, onNotify, isEn]
  );

  const handleDeleteCompany = useCallback(
    async (companyId: string) => {
      setDeletingCompanyId(companyId);
      const res = await onAdminDeleteCompany(companyId);
      setDeletingCompanyId(null);
      setEditingCompanyId((prev) => (prev === companyId ? null : prev));
      if (res.error) {
        onNotify(res.error);
        return;
      }
      onNotify(isEn ? 'Company deleted' : 'Компания удалена');
    },
    [onAdminDeleteCompany, onNotify, isEn]
  );

  const handleCreateCase = async (e: React.FormEvent) => {
    e.preventDefault();
    setCaseFormError(null);
    if (caseClient.trim().length < 2) {
      setCaseFormError(isEn ? 'Enter client or project name.' : 'Укажите название клиента или проекта.');
      return;
    }
    if (!caseUrl.trim()) {
      setCaseFormError(isEn ? 'Enter live website URL.' : 'Укажите ссылку на готовый сайт.');
      return;
    }

    setCreatingCase(true);
    const res = await onPublishCase({
      clientName: caseClient.trim(),
      city: caseCity.trim() || defaultCity,
      nicheLabel: caseNiche.trim() || (isEn ? 'Local business' : 'Локальный бизнес'),
      format: caseFormat.trim() || (isEn ? 'Website build' : 'Разработка сайта'),
      duration: caseDuration.trim() || (isEn ? '14 days' : '14 дней'),
      checkAmount: Math.max(0, Number(caseAmount) || 0),
      resultMetric: caseResult.trim() || (isEn ? 'Launched on client domain' : 'Сайт запущен на домене клиента'),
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
    onNotify(
      isEn
        ? 'Material added to Documents & Templates'
        : 'Материал добавлен в раздел «Документы и шаблоны»'
    );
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
        ? isEn
          ? 'Material hidden from Documents & Templates'
          : 'Материал скрыт из раздела «Документы и шаблоны»'
        : isEn
          ? 'Material is visible again'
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

  const roleOptions: { value: AccountRole; label: string }[] = [
    { value: 'member', label: isEn ? 'Member' : 'Участник' },
    { value: 'moderator', label: isEn ? 'Moderator' : 'Модератор' },
    { value: 'admin', label: isEn ? 'Admin' : 'Админ' },
  ];

  const customBadgeOptions = [
    { value: '', label: isEn ? 'No badge' : 'Без бейджа' },
    { value: 'Основатель', label: isEn ? 'Founder' : 'Основатель' },
    { value: 'Разработчик', label: isEn ? 'Developer' : 'Разработчик' },
  ];

  const companyFilterTabs: { id: CompanyFilter; label: string; count: number; accent?: boolean }[] = [
    { id: 'all', label: isEn ? 'All' : 'Все', count: businesses.length },
    { id: 'no_site', label: isEn ? 'No site' : 'Без сайта', count: noSiteCount },
    { id: 'has_site', label: isEn ? 'Has site' : 'С сайтом', count: hasSiteCount },
    {
      id: 'duplicates',
      label: isEn ? 'Duplicates' : 'Дубли',
      count: duplicateCompanyIds.size,
      accent: true,
    },
  ];

  return (
    <div className="space-y-5">
      {/* Top 4 Summary KPI Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="vesper-glass flex items-center justify-between rounded-2xl px-5 py-4">
          <div>
            <p className="text-[12px] text-neutral-400">
              {isEn ? 'Companies in DB' : 'Компаний в базе'}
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
              {isEn ? 'No website leads' : 'Компаний без сайта'}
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
            <p className="text-[12px] text-neutral-400">{copy.admin.tabMembers}</p>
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
              {isEn ? 'Active deals' : 'Активных сделок'}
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
                isEn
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
          {/* Quick Toggle to Add Company Manually */}
          <div className="vesper-glass rounded-2xl p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-[15px] font-semibold text-white">
                  {isEn ? 'Manual company entry' : 'Ручное добавление компании'}
                </h3>
                <p className="mt-0.5 text-[12.5px] text-neutral-400">
                  {isEn
                    ? 'The record is saved to the cloud database and appears in Search right away.'
                    : 'Запись сразу попадёт в облачную базу и появится в разделе «Поиск».'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddCompanyForm((v) => !v)}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-white/[0.12] bg-white/[0.06] px-3.5 text-[12.5px] font-medium text-white transition-colors hover:border-white/25 hover:bg-white/[0.12]"
              >
                {showAddCompanyForm ? (
                  <>
                    <X className="h-3.5 w-3.5" />
                    <span>{isEn ? 'Collapse form' : 'Свернуть форму'}</span>
                  </>
                ) : (
                  <>
                    <Plus className="h-3.5 w-3.5" />
                    <span>{isEn ? 'Add company' : 'Добавить компанию'}</span>
                  </>
                )}
              </button>
            </div>

            {showAddCompanyForm && (
              <form
                onSubmit={handleCreateCompany}
                onPaste={handleQuickLogoPaste}
                className="mt-4 space-y-4 border-t border-white/[0.08] pt-4"
              >
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <label className="text-[11.5px] text-neutral-400">
                      {isEn ? 'Name *' : 'Название *'}
                    </label>
                    <input
                      type="text"
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      placeholder={isEn ? 'DentaPro Clinic' : 'Стоматология ДентаПро'}
                      className="mt-1 h-10 w-full rounded-xl border border-white/[0.1] bg-black/55 px-3 text-[13px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="text-[11.5px] text-neutral-400">
                      {isEn ? 'Niche *' : 'Ниша *'}
                    </label>
                    <input
                      type="text"
                      value={newCategory}
                      onChange={(e) => setNewCategory(e.target.value)}
                      placeholder={isEn ? 'Dentistry, Barbershop...' : 'Стоматология, Барбершоп...'}
                      className="mt-1 h-10 w-full rounded-xl border border-white/[0.1] bg-black/55 px-3 text-[13px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="text-[11.5px] text-neutral-400">
                      {isEn ? 'City *' : 'Город *'}
                    </label>
                    <input
                      type="text"
                      value={newCity}
                      onChange={(e) => setNewCity(e.target.value)}
                      placeholder={isEn ? 'Moscow' : 'Москва'}
                      className="mt-1 h-10 w-full rounded-xl border border-white/[0.1] bg-black/55 px-3 text-[13px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="text-[11.5px] text-neutral-400">
                      {isEn ? 'Website status' : 'Статус сайта'}
                    </label>
                    <select
                      value={newWebsiteStatus}
                      onChange={(e) => setNewWebsiteStatus(e.target.value as SiteStatus)}
                      className="mt-1 h-10 w-full rounded-xl border border-white/[0.1] bg-[#0B0B0F] px-3 text-[13px] text-white focus:border-white/30 focus:outline-none"
                    >
                      {WEBSITE_STATUS_VALUES.map((val) => (
                        <option key={val} value={val} className="bg-[#0B0B0F]">
                          {getSiteStatusLabel(val, isEn)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-[11.5px] text-neutral-400">
                      {isEn ? 'Phone' : 'Телефон'}
                    </label>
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
                    <label className="text-[11.5px] text-neutral-400">
                      {isEn ? 'Rating (0–5)' : 'Рейтинг (0–5)'}
                    </label>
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
                    <label className="text-[11.5px] text-neutral-400">
                      {isEn ? 'Map link' : 'Ссылка на карты'}
                    </label>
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
                      {isEn
                        ? 'Logo (URL, upload file or paste with Ctrl+V)'
                        : 'Логотип (URL, загрузите файл или вставьте через Ctrl+V)'}
                    </label>
                    <div className="mt-1 flex flex-wrap items-center gap-2 sm:flex-nowrap">
                      <input
                        type="text"
                        value={newLogoUrl}
                        onChange={(e) => setNewLogoUrl(e.target.value)}
                        placeholder={
                          isEn
                            ? 'https://example.com/logo.png (optional)'
                            : 'https://example.com/logo.png (необязательно — иначе подтянется иконка ниши)'
                        }
                        className="h-10 min-w-0 flex-1 rounded-xl border border-white/[0.1] bg-black/55 px-3 font-mono text-[12.5px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                      />
                      <input
                        ref={quickLogoInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0] ?? null;
                          e.target.value = '';
                          void handleQuickLogoFile(file);
                        }}
                      />
                      <button
                        type="button"
                        disabled={uploadingQuickLogo}
                        onClick={() => quickLogoInputRef.current?.click()}
                        className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-white/[0.14] bg-white/[0.06] px-3.5 text-[12.5px] font-medium text-neutral-200 transition-colors hover:border-white/30 hover:bg-white/[0.12] disabled:opacity-50"
                      >
                        {uploadingQuickLogo ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Paperclip className="h-3.5 w-3.5" />
                        )}
                        <span>{isEn ? 'Upload file' : 'Загрузить файл'}</span>
                      </button>
                      {newLogoUrl && (
                        <img
                          src={newLogoUrl}
                          alt="logo preview"
                          referrerPolicy="no-referrer"
                          className="h-10 w-10 shrink-0 rounded-xl border border-white/[0.12] bg-black object-cover"
                        />
                      )}
                    </div>
                  </div>
                </div>

                {companyFormError && (
                  <p className="text-[12.5px] text-rose-400">{companyFormError}</p>
                )}

                <button
                  type="submit"
                  disabled={creatingCompany || uploadingQuickLogo}
                  className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-white px-4 text-[13px] font-semibold text-black transition-colors hover:bg-neutral-200 active:scale-[0.98] disabled:opacity-50"
                >
                  {creatingCompany ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      {isEn ? 'Adding...' : 'Добавляем...'}
                    </>
                  ) : (
                    <>
                      <Plus className="h-4 w-4" />
                      {isEn ? 'Add to database' : 'Добавить в базу'}
                    </>
                  )}
                </button>
              </form>
            )}
          </div>

          {/* Companies 1-Row Quick Filters, Search, Clear Search & Memoized Rows */}
          <div ref={companiesListTopRef} className="scroll-mt-20 space-y-3">
            <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
              <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-white/[0.1] bg-black/55 p-1">
                {companyFilterTabs.map((tab) => {
                  const active = companyFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setCompanyFilter(tab.id)}
                      className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-[12px] font-medium transition-colors ${
                        active
                          ? tab.accent
                            ? 'bg-amber-400/90 text-black'
                            : 'bg-white text-black'
                          : 'text-neutral-400 hover:text-white'
                      }`}
                    >
                      {tab.accent && <Copy className="h-3 w-3" />}
                      <span>{tab.label}</span>
                      <span
                        className={`font-mono text-[11px] tabular-nums ${
                          active ? 'text-black/70' : 'text-neutral-500'
                        }`}
                      >
                        {tab.count}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2">
                <div className="relative flex-1 sm:w-72 sm:flex-none">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-500" />
                  <input
                    type="text"
                    value={companyQuery}
                    onChange={(e) => setCompanyQuery(e.target.value)}
                    placeholder={
                      isEn
                        ? 'Search by name, city, phone...'
                        : 'Поиск по названию, городу, телефону...'
                    }
                    className="h-9.5 w-full rounded-xl border border-white/[0.1] bg-black/55 pl-8.5 pr-3 text-[12.5px] text-white placeholder:text-neutral-500 focus:border-white/30 focus:outline-none"
                  />
                </div>
                {(companyQuery || companyFilter !== 'all') && (
                  <button
                    type="button"
                    onClick={() => {
                      setCompanyQuery('');
                      setCompanyFilter('all');
                    }}
                    className="inline-flex h-9.5 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-white/[0.12] bg-white/[0.04] px-3 text-[12px] font-medium text-neutral-300 transition-colors hover:border-white/25 hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                    <span>{isEn ? 'Clear search' : 'Очистить поиск'}</span>
                  </button>
                )}
              </div>
            </div>

            {paginatedCompanies.length === 0 ? (
              <div className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-10 text-center text-[13px] text-neutral-400">
                {companyFilter === 'duplicates'
                  ? isEn
                    ? 'No duplicate companies found.'
                    : 'Дублей среди компаний не обнаружено.'
                  : isEn
                    ? 'No companies match your search.'
                    : 'Компании по вашему запросу не найдены.'}
              </div>
            ) : (
              <div className="space-y-2">
                {paginatedCompanies.map((company) => (
                  <AdminCompanyRow
                    key={company.id}
                    company={company}
                    isDup={duplicateCompanyIds.has(company.id)}
                    isEditing={editingCompanyId === company.id}
                    isSaving={savingCompanyId === company.id}
                    isDeleting={deletingCompanyId === company.id}
                    isEn={isEn}
                    onToggleEdit={handleToggleEditCompany}
                    onSaveEdit={handleSaveCompanyEdit}
                    onDelete={handleDeleteCompany}
                    onNotify={onNotify}
                  />
                ))}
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
          <form onSubmit={handleCreateCase} className="vesper-glass space-y-4 rounded-2xl p-5">
            <div>
              <h3 className="font-display text-[15.5px] font-semibold text-white">
                {isEn
                  ? 'Add material to Documents & Templates'
                  : 'Добавить материал в «Документы и шаблоны»'}
              </h3>
              <p className="mt-0.5 text-[12.5px] text-neutral-400">
                {isEn
                  ? 'Published items are saved to the cloud and immediately visible to members.'
                  : 'Публикация сохраняется в облаке и сразу доступна участникам платформы.'}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="text-[11.5px] text-neutral-400">
                  {isEn ? 'Client / project *' : 'Клиент / проект *'}
                </label>
                <input
                  type="text"
                  value={caseClient}
                  onChange={(e) => setCaseClient(e.target.value)}
                  placeholder={isEn ? 'DentaLux Clinic' : 'Клиника ДентаЛюкс'}
                  className="mt-1 h-10 w-full rounded-xl border border-white/[0.1] bg-black/55 px-3 text-[13px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-[11.5px] text-neutral-400">
                  {isEn ? 'City' : 'Город'}
                </label>
                <input
                  type="text"
                  value={caseCity}
                  onChange={(e) => setCaseCity(e.target.value)}
                  placeholder={isEn ? 'Moscow' : 'Москва'}
                  className="mt-1 h-10 w-full rounded-xl border border-white/[0.1] bg-black/55 px-3 text-[13px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-[11.5px] text-neutral-400">
                  {isEn ? 'Niche' : 'Ниша'}
                </label>
                <input
                  type="text"
                  value={caseNiche}
                  onChange={(e) => setCaseNiche(e.target.value)}
                  placeholder={isEn ? 'Dentistry, Barbershop...' : 'Стоматология, Барбершоп...'}
                  className="mt-1 h-10 w-full rounded-xl border border-white/[0.1] bg-black/55 px-3 text-[13px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-[11.5px] text-neutral-400">
                  {isEn ? 'Website URL *' : 'Ссылка на сайт *'}
                </label>
                <input
                  type="text"
                  value={caseUrl}
                  onChange={(e) => setCaseUrl(e.target.value)}
                  placeholder="https://client-site.ru"
                  className="mt-1 h-10 w-full rounded-xl border border-white/[0.1] bg-black/55 px-3 font-mono text-[12.5px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-[11.5px] text-neutral-400">
                  {isEn ? 'Format' : 'Формат работы'}
                </label>
                <input
                  type="text"
                  value={caseFormat}
                  onChange={(e) => setCaseFormat(e.target.value)}
                  placeholder={isEn ? 'Lead-gen landing page' : 'Лендинг под заявки'}
                  className="mt-1 h-10 w-full rounded-xl border border-white/[0.1] bg-black/55 px-3 text-[13px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-[11.5px] text-neutral-400">
                  {isEn ? 'Duration' : 'Срок'}
                </label>
                <input
                  type="text"
                  value={caseDuration}
                  onChange={(e) => setCaseDuration(e.target.value)}
                  placeholder={isEn ? '10 days' : '10 дней'}
                  className="mt-1 h-10 w-full rounded-xl border border-white/[0.1] bg-black/55 px-3 text-[13px] text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-[11.5px] text-neutral-400">
                  {isEn ? 'Fee (₽)' : 'Чек в ₽'}
                </label>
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
                <label className="text-[11.5px] text-neutral-400">
                  {isEn ? 'Result' : 'Результат'}
                </label>
                <input
                  type="text"
                  value={caseResult}
                  onChange={(e) => setCaseResult(e.target.value)}
                  placeholder={isEn ? '+34 leads in first month' : '+34 заявки за первый месяц'}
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
              className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-white px-4 text-[13px] font-semibold text-black transition-colors hover:bg-neutral-200 active:scale-[0.98] disabled:opacity-50"
            >
              {creatingCase ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {isEn ? 'Publishing...' : 'Публикуем...'}
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" />
                  {isEn ? 'Publish case study' : 'Опубликовать кейс'}
                </>
              )}
            </button>
          </form>

          {/* Existing Cases List with Hide / Restore */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[13px] font-medium text-neutral-300">
                {isEn ? 'Materials in Documents & Templates ' : 'Материалы раздела «Документы и шаблоны» '}
                <span className="font-mono text-neutral-500">
                  {isEn
                    ? `(${cases.length - hiddenCasesCount} visible · ${hiddenCasesCount} hidden)`
                    : `(${cases.length - hiddenCasesCount} видимых · ${hiddenCasesCount} скрыто)`}
                </span>
              </p>
            </div>

            {cases.length === 0 ? (
              <div className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-10 text-center text-[13px] text-neutral-400">
                {isEn ? 'No materials yet.' : 'Материалов пока нет.'}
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
                            {hidden ? (isEn ? 'Hidden' : 'Скрыт') : isEn ? 'Visible' : 'Виден'}
                          </span>
                          <span className="font-mono text-[12px] font-semibold text-white">
                            {formatRub(item.checkAmount)}
                          </span>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[12px] text-neutral-400">
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3 w-3 text-neutral-500" />
                            {getCityLabel(item.city, isEn ? 'en' : 'ru')}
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
                            <span>{isEn ? 'Website' : 'Сайт'}</span>
                          </a>
                        )}

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleToggleCaseVisibility(item)}
                          className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-[12px] font-medium transition-colors disabled:opacity-50 ${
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
                          <span>{hidden ? (isEn ? 'Show' : 'Показать') : isEn ? 'Hide' : 'Скрыть'}</span>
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

      {/* SUB-TAB: МОДЕРАЦИЯ РЕПОРТОВ */}
      {subTab === 'reports' && (
        <div className="space-y-3.5">
          <div className="vesper-glass flex flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-3.5">
            <div>
              <h3 className="font-display text-[15px] font-semibold text-white">
                {isEn
                  ? `Found website reports (${siteReports.length})`
                  : `Репорты о найденных сайтах (${siteReports.length})`}
              </h3>
              <p className="mt-0.5 text-[12px] text-neutral-400">
                {isEn
                  ? 'Social links and directories are filtered automatically. Two independent reports auto-confirm a website; manual approval and rejection are available here.'
                  : 'Соцсети и справочники фильтруются автоматически. При 2 независимых репортах сайт подтверждается автоматически; здесь доступны ручное подтверждение и отклонение.'}
              </p>
            </div>
            <span className="rounded-lg border border-amber-500/25 bg-amber-500/10 px-2.5 py-1 font-mono text-[11.5px] font-medium text-amber-300">
              {isEn ? `Pending: ${pendingReportsCount}` : `Ожидают: ${pendingReportsCount}`}
            </span>
          </div>

          {siteReports.length === 0 ? (
            <div className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-10 text-center text-[13.5px] text-neutral-400">
              {isEn ? 'No website reports yet.' : 'Репортов о найденных сайтах пока нет.'}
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
                    ? {
                        label: isEn ? 'Approved' : 'Подтверждён',
                        cls: 'border-emerald-400/30 bg-emerald-500/15 text-emerald-300',
                      }
                    : report.status === 'rejected'
                      ? {
                          label: isEn ? 'Rejected' : 'Отклонён',
                          cls: 'border-rose-400/30 bg-rose-500/15 text-rose-300',
                        }
                      : {
                          label: isEn ? 'Pending' : 'Ожидает',
                          cls: 'border-amber-400/30 bg-amber-500/15 text-amber-300',
                        };

                return (
                  <div
                    key={report.id}
                    className="vesper-glass flex flex-col justify-between gap-3 rounded-2xl px-4 py-3.5 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-display text-[14.5px] font-semibold text-white">
                          {report.companyName ??
                            (isEn
                              ? `Company #${report.companyId.slice(0, 8)}`
                              : `Компания #${report.companyId.slice(0, 8)}`)}
                        </p>
                        {report.companyCity && (
                          <span className="text-[12px] text-neutral-400">
                            · {getCityLabel(report.companyCity, isEn ? 'en' : 'ru')}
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
                              {isEn ? 'by' : 'от'} @{report.reporterUsername}
                            </span>
                          </>
                        )}
                        <span className="text-neutral-600">·</span>
                        <span>
                          {new Date(report.createdAt).toLocaleDateString(dateLocale, {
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
                            else
                              onNotify(
                                isEn
                                  ? 'Website confirmed, company moved out of No website'
                                  : 'Сайт подтверждён, компания скрыта из «Без сайта»'
                              );
                          }}
                          className="inline-flex h-8.5 cursor-pointer items-center gap-1.5 rounded-lg bg-white px-3 text-[12px] font-semibold text-black transition-colors hover:bg-neutral-200 disabled:opacity-50"
                        >
                          {isBusy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Check className="h-3.5 w-3.5" />
                          )}
                          <span>{isEn ? 'Approve' : 'Подтвердить'}</span>
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={async () => {
                            setBusyReportId(report.id);
                            const res = await onModerateSiteReport(report.id, 'reject');
                            setBusyReportId(null);
                            if (res.error) onNotify(res.error);
                            else onNotify(isEn ? 'Report rejected' : 'Репорт отклонён');
                          }}
                          className="inline-flex h-8.5 cursor-pointer items-center gap-1.5 rounded-lg border border-white/[0.1] bg-white/[0.03] px-3 text-[12px] font-medium text-neutral-300 transition-colors hover:border-rose-500/35 hover:bg-rose-500/10 hover:text-rose-200 disabled:opacity-50"
                        >
                          <X className="h-3.5 w-3.5" />
                          <span>{isEn ? 'Reject' : 'Отклонить'}</span>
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

      {/* SUB-TAB: ОБРАЩЕНИЯ И БАГИ */}
      {subTab === 'tickets' && (
        <div className="space-y-3.5">
          <div className="vesper-glass flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3.5">
            <div>
              <h3 className="font-display text-[15px] font-semibold text-white">
                {isEn
                  ? `Support tickets & bugs (${supportTickets.length})`
                  : `Обращения и баги (${supportTickets.length})`}
              </h3>
              <p className="mt-0.5 text-[12px] text-neutral-400">
                {isEn
                  ? 'Submissions from the "Suggest an idea or report a bug" form.'
                  : 'Заявки из формы «Предложить идею или сообщить о баге».'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1 rounded-xl border border-white/[0.08] bg-[#09090b] p-1">
                {(
                  [
                    { id: 'all', label: isEn ? 'All' : 'Все' },
                    {
                      id: 'new',
                      label: isEn ? `New (${newTicketsCount})` : `Новые (${newTicketsCount})`,
                    },
                    { id: 'in_progress', label: isEn ? 'In progress' : 'В работе' },
                    { id: 'resolved', label: isEn ? 'Resolved' : 'Решено' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setTicketStatusFilter(f.id)}
                    className={`cursor-pointer rounded-lg px-2.5 py-1 text-[12px] font-medium transition-colors ${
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
                  className="inline-flex h-8.5 cursor-pointer items-center gap-1.5 rounded-xl border border-white/[0.1] bg-black/55 px-3 text-[12px] font-medium text-neutral-200 transition-colors hover:border-white/25 hover:text-white disabled:opacity-50"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${refreshingTickets ? 'animate-spin' : ''}`}
                  />
                  <span>{isEn ? 'Refresh' : 'Обновить список'}</span>
                </button>
              )}
            </div>
          </div>

          {filteredTickets.length === 0 ? (
            <div className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-10 text-center text-[13.5px] text-neutral-400">
              {ticketStatusFilter === 'all'
                ? isEn
                  ? 'No tickets or bug reports yet.'
                  : 'Обращений и баг-репортов пока нет.'
                : isEn
                  ? 'No tickets match the selected status.'
                  : 'Заявок с выбранным статусом не найдено.'}
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredTickets.map((ticket) => {
                const statusMeta = getTicketStatusMeta(ticket.status, isEn);
                const isBusy = busyTicketId === ticket.id;

                return (
                  <div
                    key={ticket.id}
                    className="vesper-glass flex flex-col justify-between gap-3.5 rounded-2xl p-4 sm:flex-row sm:items-start"
                  >
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md border border-white/[0.1] bg-white/[0.04] px-2 py-0.5 text-[11px] font-medium text-neutral-200">
                          {getTicketCategoryLabel(ticket.category, isEn)}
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
                          {new Date(ticket.createdAt).toLocaleDateString(dateLocale, {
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
                            { id: 'new', label: isEn ? 'New' : 'Новая' },
                            { id: 'in_progress', label: isEn ? 'In progress' : 'В работе' },
                            { id: 'resolved', label: isEn ? 'Resolved' : 'Решено' },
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
                                else
                                  onNotify(
                                    isEn
                                      ? `Ticket status updated: ${opt.label}`
                                      : `Статус заявки обновлён: ${opt.label}`
                                  );
                              }}
                              className={`inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border px-2.5 text-[12px] font-medium transition-colors disabled:opacity-60 ${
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
                placeholder={
                  isEn
                    ? 'Search member by name, @username or city...'
                    : 'Поиск участника по имени, @username или городу...'
                }
                className="h-11 w-full rounded-2xl border border-white/[0.1] bg-black/55 pl-10 pr-4 text-[13.5px] text-white placeholder:text-neutral-500 focus:border-white/30 focus:outline-none"
              />
            </div>
            {onRefreshProfiles && (
              <button
                type="button"
                disabled={refreshingUsers}
                onClick={() => void handleManualRefreshUsers()}
                className="inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-2xl border border-white/[0.1] bg-black/55 px-4 text-[13px] font-medium text-neutral-200 transition-colors hover:border-white/25 hover:text-white disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${refreshingUsers ? 'animate-spin' : ''}`} />
                <span>{isEn ? 'Refresh list' : 'Обновить список'}</span>
              </button>
            )}
          </div>

          {filteredUsers.length === 0 ? (
            <div className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-10 text-center text-[13.5px] text-neutral-400">
              {isEn ? 'No members match your search.' : 'Участники по вашему запросу не найдены.'}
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
                              <span
                                title={isEn ? 'Verified' : 'Верифицирован'}
                                className="inline-flex text-sky-400"
                              >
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
                                {user.customBadge === 'Основатель' && isEn
                                  ? 'Founder'
                                  : user.customBadge === 'Разработчик' && isEn
                                    ? 'Developer'
                                    : user.customBadge}
                              </span>
                            )}
                            {(currentRole === 'admin' ||
                              currentRole === 'moderator' ||
                              currentRole === 'curator') && (
                              <span className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-white/[0.05] px-1.5 py-0.5 text-[10.5px] font-medium text-zinc-300">
                                <Shield className="h-2.5 w-2.5 text-zinc-400" />
                                {currentRole === 'admin'
                                  ? isEn
                                    ? 'Admin'
                                    : 'Админ'
                                  : isEn
                                    ? 'Moderator'
                                    : 'Модератор'}
                              </span>
                            )}
                            <span className="font-mono text-[12px] text-neutral-400">
                              @{user.username}
                            </span>
                            {(() => {
                              const tier: SubscriptionTier =
                                user.subscriptionTier ?? (user.isPro ? 'pro' : 'free');
                              if (tier === 'team') {
                                return (
                                  <span className="inline-flex items-center gap-1 rounded-md border border-slate-200/35 bg-gradient-to-br from-slate-200/15 to-white/[0.04] px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-white">
                                    TEAM
                                  </span>
                                );
                              }
                              if (tier === 'pro') return null;
                              return (
                                <span className="inline-flex items-center rounded-md border border-white/[0.1] bg-white/[0.03] px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-neutral-400">
                                  FREE
                                </span>
                              );
                            })()}
                            {isBusy && (
                              <Loader2 className="h-3.5 w-3.5 animate-spin text-neutral-400" />
                            )}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-neutral-400">
                            <VesperLevelBadge
                              level={user.level}
                              labelPrefix="Lv."
                              suffix={getRankTitleForLevel(user.level)}
                              size="xs"
                              variant="pill"
                            />
                            <span className="font-mono text-[11.5px] tabular-nums text-neutral-300">
                              {formatXp(user.xp ?? getMinXpForLevel(user.level))} XP
                            </span>
                            <span aria-hidden="true" className="text-neutral-600">·</span>
                            <span className="truncate text-neutral-500">
                              {getCityLabel(user.city, isEn ? 'en' : 'ru')} · {user.role}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {/* Manage Level / XP / Tier Modal Button */}
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => openManageUserModal(user)}
                          className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-white/25 bg-white/[0.08] px-3 text-[12px] font-semibold text-white transition-all hover:bg-white/[0.16] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <SlidersHorizontal className="h-3.5 w-3.5" />
                          {isEn ? 'Manage' : 'Управлять'}
                        </button>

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
                          {isUserVerified
                            ? isEn
                              ? 'Verified'
                              : 'Верифицирован'
                            : isEn
                              ? 'Verify'
                              : 'Верифицировать'}
                        </button>

                        {/* Role Selector */}
                        <select
                          disabled
                          value={currentRole === 'curator' ? 'moderator' : currentRole}
                          title={
                            isEn
                              ? 'Role management is temporarily disabled'
                              : 'Управление ролями временно отключено'
                          }
                          aria-label={
                            isEn ? `Role for ${user.username}` : `Роль пользователя ${user.username}`
                          }
                          className="h-9 cursor-not-allowed rounded-xl border border-white/[0.12] bg-[#0B0B0F] px-2.5 text-[12px] text-neutral-500 opacity-50"
                        >
                          {roleOptions.map((opt) => (
                            <option
                              key={opt.value}
                              value={opt.value}
                              className="bg-[#0B0B0F]"
                            >
                              {isEn ? `Role: ${opt.label}` : `Роль: ${opt.label}`}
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
                          aria-label={
                            isEn
                              ? `Badge for ${user.username}`
                              : `Бейдж пользователя ${user.username}`
                          }
                          className="h-9 cursor-pointer rounded-xl border border-white/[0.12] bg-[#0B0B0F] px-2.5 text-[12px] text-white focus:border-white/30 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {customBadgeOptions.map((opt) => (
                            <option
                              key={opt.value || 'none'}
                              value={opt.value}
                              className="bg-[#0B0B0F]"
                            >
                              {isEn ? `Badge: ${opt.label}` : `Бейдж: ${opt.label}`}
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
                          {user.isPro
                            ? isEn
                              ? 'Remove Pro'
                              : 'Снять Pro'
                            : isEn
                              ? 'Grant Pro'
                              : 'Выдать Pro'}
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

      {/* ADMIN MEMBER LEVEL / XP / SUBSCRIPTION MODAL */}
      {managingUser && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={isEn ? `Manage @${managingUser.username}` : `Управление @${managingUser.username}`}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => {
            if (!savingManage) setManagingUser(null);
          }}
        >
          <form
            onSubmit={(e) => void handleSaveManageModal(e)}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[460px] rounded-2xl border border-[#27272a] bg-[#121212] p-5 shadow-[0_28px_80px_rgba(0,0,0,0.9)]"
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#27272a] pb-4">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/[0.12] bg-neutral-900 font-display text-[13px] font-bold text-white">
                  {managingUser.avatarUrl ? (
                    <img
                      src={managingUser.avatarUrl}
                      alt={managingUser.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    managingUser.name.slice(0, 2).toUpperCase()
                  )}
                </div>
                <div className="min-w-0">
                  <h3 className="truncate font-display text-[16px] font-bold text-white">
                    {managingUser.name}
                  </h3>
                  <p className="truncate font-mono text-[12px] text-neutral-400">
                    @{managingUser.username}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={savingManage}
                onClick={() => setManagingUser(null)}
                aria-label={isEn ? 'Close' : 'Закрыть'}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#27272a] bg-[#09090b] text-neutral-400 hover:text-white disabled:opacity-50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Live Badge & Tier Preview */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#09090b] p-3">
              <VesperLevelBadge
                level={Math.max(1, Math.floor(editLevel || 1))}
                labelPrefix="Lv."
                suffix={getRankTitleForLevel(Math.max(1, Math.floor(editLevel || 1)))}
                size="md"
                variant="pill"
              />
              <div className="flex items-center gap-2">
                <span className="font-mono text-[12px] tabular-nums text-neutral-300">
                  {formatXp(editXp)} XP
                </span>
                {editTier === 'pro' ? (
                  <VesperProBadge size="xs" />
                ) : editTier === 'team' ? (
                  <span className="rounded-md border border-slate-200/35 bg-gradient-to-br from-slate-200/15 to-white/[0.04] px-2 py-0.5 font-mono text-[10.5px] font-bold uppercase tracking-wider text-white">
                    TEAM
                  </span>
                ) : (
                  <span className="rounded-md border border-white/[0.1] bg-white/[0.04] px-2 py-0.5 font-mono text-[10.5px] uppercase tracking-wider text-neutral-400">
                    FREE
                  </span>
                )}
              </div>
            </div>

            {/* Level & XP Inputs */}
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="text-[12px] text-neutral-400">
                  {isEn ? 'Level (Lv. N)' : 'Уровень (Lv. N)'}
                </label>
                <input
                  type="number"
                  min={1}
                  max={999}
                  value={editLevel}
                  onChange={(e) => {
                    const raw = Math.max(1, Math.min(999, Math.floor(Number(e.target.value) || 1)));
                    setEditLevel(raw);
                    setEditXp(getMinXpForLevel(raw));
                  }}
                  className="mt-1 h-10 w-full rounded-xl border border-[#27272a] bg-[#09090b] px-3 font-mono text-[13.5px] text-white focus:border-white/30 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-[12px] text-neutral-400">XP</label>
                <input
                  type="number"
                  min={0}
                  max={10000000}
                  value={editXp}
                  onChange={(e) => {
                    const raw = Math.max(0, Math.min(10_000_000, Math.round(Number(e.target.value) || 0)));
                    setEditXp(raw);
                    setEditLevel(getLevelFromXp(raw));
                  }}
                  className="mt-1 h-10 w-full rounded-xl border border-[#27272a] bg-[#09090b] px-3 font-mono text-[13.5px] text-white focus:border-white/30 focus:outline-none"
                />
              </div>
            </div>

            {/* Quick XP Buttons */}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const next = Math.min(10_000_000, editXp + 100);
                  setEditXp(next);
                  setEditLevel(getLevelFromXp(next));
                }}
                className="inline-flex h-8.5 items-center rounded-lg border border-white/[0.12] bg-white/[0.05] px-3 font-mono text-[12px] font-medium text-white transition-colors hover:bg-white/[0.12]"
              >
                +100 XP
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = Math.min(10_000_000, editXp + 300);
                  setEditXp(next);
                  setEditLevel(getLevelFromXp(next));
                }}
                className="inline-flex h-8.5 items-center rounded-lg border border-white/[0.12] bg-white/[0.05] px-3 font-mono text-[12px] font-medium text-white transition-colors hover:bg-white/[0.12]"
              >
                +300 XP
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditXp(0);
                  setEditLevel(1);
                }}
                className="inline-flex h-8.5 items-center gap-1 rounded-lg border border-rose-500/25 bg-rose-500/10 px-3 text-[12px] font-medium text-rose-200 transition-colors hover:bg-rose-500/20"
              >
                <RotateCcw className="h-3 w-3" />
                {isEn ? 'Reset' : 'Сбросить'}
              </button>
            </div>

            {/* Subscription Tier Switcher */}
            <div className="mt-5">
              <p className="mb-2 text-[12px] text-neutral-400">
                {isEn ? 'Subscription Tier' : 'Тариф подписки'}
              </p>
              <div className="grid grid-cols-3 gap-2">
                {(['free', 'pro', 'team'] as SubscriptionTier[]).map((tier) => {
                  const active = editTier === tier;
                  const label = tier === 'team' ? 'Team' : tier === 'pro' ? 'Pro' : 'Free';
                  const isDisabled = tier === 'team';
                  return (
                    <button
                      key={tier}
                      type="button"
                      disabled={isDisabled}
                      onClick={() => {
                        if (!isDisabled) setEditTier(tier);
                      }}
                      title={
                        isDisabled
                          ? isEn
                            ? 'Team tier is temporarily unavailable'
                            : 'Тариф Team временно недоступен'
                          : undefined
                      }
                      className={`h-10 rounded-xl border text-[13px] font-semibold transition-all ${
                        isDisabled
                          ? 'cursor-not-allowed border-[#27272a] bg-[#09090b] text-neutral-600 opacity-50'
                          : active
                            ? 'border-white bg-white text-black'
                            : 'border-[#27272a] bg-[#09090b] text-neutral-300 hover:border-white/25 hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
              <p className="mt-2 text-[11px] text-neutral-500">
                {isEn
                  ? `Next rank: ${getRankTitleForLevel(Math.max(1, editLevel) + 1)} · ${formatXp(getMinXpForLevel(Math.max(1, editLevel) + 1))} XP`
                  : `Следующий ранг: ${getRankTitleForLevel(Math.max(1, editLevel) + 1)} · ${formatXp(getMinXpForLevel(Math.max(1, editLevel) + 1))} XP`}
              </p>
            </div>

            {manageError && (
              <div
                role="alert"
                className="mt-4 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-2.5 text-[12.5px] leading-snug text-rose-200"
              >
                {manageError}
              </div>
            )}

            <div className="mt-5 flex items-center justify-end gap-2 border-t border-[#27272a] pt-4">
              <button
                type="button"
                disabled={savingManage}
                onClick={() => {
                  setManagingUser(null);
                  setManageError(null);
                }}
                className="inline-flex h-10 items-center rounded-xl border border-[#27272a] bg-[#09090b] px-4 text-[13px] font-medium text-neutral-300 hover:text-white disabled:opacity-50"
              >
                {isEn ? 'Cancel' : 'Отмена'}
              </button>
              <button
                type="submit"
                disabled={savingManage}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-white px-4 text-[13px] font-semibold text-black transition-colors hover:bg-neutral-200 disabled:opacity-50"
              >
                {savingManage && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{isEn ? 'Save changes' : 'Сохранить'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
