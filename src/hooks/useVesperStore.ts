import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import {
  AccountRole,
  Article,
  ArticleTag,
  AutoFlowLeadInput,
  Business,
  CaseStudy,
  ChatCompanyCard,
  ChatRoom,
  CommunityScript,
  ContactQuotaSummary,
  CrowdLeadInput,
  CustomScript,
  DealRecord,
  DealStage,
  PlatformUser,
  RealtimeChatMessage,
  SiteReport,
  SiteStatus,
  SubscriptionTier,
  SupportAttachment,
  SupportMessage,
  SupportTicket,
  SupportTicketCategory,
  SupportTicketStatus,
  UserProfile,
} from '../types';
import {
  BASE_DAILY_CONTACT_LIMIT,
  BONUS_REVEALS_LEAD,
  BONUS_REVEALS_SITE_REPORT,
  computeRankAndIncome,
  getLevelFromXp,
  getLocalDateKey,
  getRankTitleForLevel,
  XP_PER_CROWD_LEAD,
  XP_PER_SITE_REPORT,
  XP_PER_VERIFIED_SITE,
} from '../utils/vesperHelpers';
import {
  compareBusinessesByDefaultPriority,
  isCompanyWithoutWebsite,
} from '../data/businesses';
import {
  ADMIN_EMAIL,
  checkPasswordSecurityRules,
  encodeMessagePayload,
  isSchemaColumnError,
  isUuid,
  mapArticleRow,
  mapCaseRow,
  mapCompanyRow,
  mapMessageRow,
  mapProfileRow,
  mapSupportTicketRow,
  normalizeTelegramUrl,
  normalizeUsername,
  recordPasswordSecurityChange,
  safeHref,
  safeMediaUrl,
  supabase,
  uploadChatMediaStrict,
  uploadMediaOrFallback,
  uploadProfileMediaToAvatars,
  validateReportWebsiteDomain,
} from '../lib/supabase';

export interface TelegramAuthUser {
  id: number;
  first_name: string;
  last_name?: string;
  username?: string;
  photo_url?: string;
  auth_date: number;
  hash: string;
}

interface LocalWorkspaceState {
  favorites: string[];
  deals: Record<string, DealRecord>;
  customScripts: CustomScript[];
  readNewsIds: string[];
  supportMessages: SupportMessage[];
  pinnedRoomIds: string[];
  monthlyGoal: number;
  bonusXp: number;
  reportedWebsiteIds: string[];
  contactQuotaDate: string;
  usedContactIdsToday: string[];
  unlockedContactIds: string[];
  bonusContactReveals: number;
  inWorkTrackedIds: string[];
  rewardedReportIds: string[];
}

const DEFAULT_SUPPORT_MESSAGE: SupportMessage = {
  id: 'sup-welcome',
  role: 'support',
  text: 'Здравствуйте! Это поддержка VesperX. Задайте любой вопрос по поиску компаний, фильтру «Без сайта», CRM-канбану или чатам — поможем быстро.',
  createdAt: new Date().toISOString(),
};

const SHARED_SCRIPTS_KEY = 'vesperx_community_scripts_v1';
const SHARED_HIDDEN_CASES_KEY = 'vesperx_hidden_cases_v1';

// Legacy Production general room ID — kept solely to exclude it from client fetches and Realtime
// without deleting any rows from Production Supabase.
const LEGACY_GENERAL_ROOM_UUID = '91f1e24e-950e-4e52-a93e-75b23fdf5119';

function readJsonStorage<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJsonStorage<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

function createDefaultWorkspace(): LocalWorkspaceState {
  return {
    favorites: [],
    deals: {},
    customScripts: [],
    readNewsIds: [],
    supportMessages: [DEFAULT_SUPPORT_MESSAGE],
    pinnedRoomIds: ['support'],
    monthlyGoal: 300000,
    bonusXp: 0,
    reportedWebsiteIds: [],
    contactQuotaDate: getLocalDateKey(),
    usedContactIdsToday: [],
    unlockedContactIds: [],
    bonusContactReveals: 0,
    inWorkTrackedIds: [],
    rewardedReportIds: [],
  };
}

function loadLocalWorkspace(userId: string): LocalWorkspaceState {
  if (typeof window === 'undefined' || !userId) return createDefaultWorkspace();
  try {
    const raw = window.localStorage.getItem(`vesper_ws_${userId}`);
    if (!raw) return createDefaultWorkspace();
    const parsed = JSON.parse(raw) as Partial<LocalWorkspaceState>;
    const rawPinned = Array.isArray(parsed.pinnedRoomIds)
      ? parsed.pinnedRoomIds.filter((id) => id !== 'general' && id !== LEGACY_GENERAL_ROOM_UUID)
      : ['support'];
    const ensuredPinned = Array.from(new Set(['support', ...rawPinned]));
    const today = getLocalDateKey();
    const sameDay = parsed.contactQuotaDate === today;

    return {
      favorites: Array.isArray(parsed.favorites) ? parsed.favorites : [],
      deals: parsed.deals && typeof parsed.deals === 'object' ? parsed.deals : {},
      customScripts: Array.isArray(parsed.customScripts) ? parsed.customScripts : [],
      readNewsIds: Array.isArray(parsed.readNewsIds) ? parsed.readNewsIds : [],
      supportMessages:
        Array.isArray(parsed.supportMessages) && parsed.supportMessages.length > 0
          ? parsed.supportMessages
          : [DEFAULT_SUPPORT_MESSAGE],
      pinnedRoomIds: ensuredPinned,
      monthlyGoal:
        typeof parsed.monthlyGoal === 'number' && parsed.monthlyGoal >= 50000
          ? parsed.monthlyGoal
          : 300000,
      bonusXp:
        typeof parsed.bonusXp === 'number' && Number.isFinite(parsed.bonusXp) && parsed.bonusXp >= 0
          ? Math.round(parsed.bonusXp)
          : 0,
      reportedWebsiteIds: Array.isArray(parsed.reportedWebsiteIds)
        ? parsed.reportedWebsiteIds.map(String)
        : [],
      contactQuotaDate: today,
      usedContactIdsToday:
        sameDay && Array.isArray(parsed.usedContactIdsToday)
          ? parsed.usedContactIdsToday.map(String)
          : [],
      unlockedContactIds: Array.isArray(parsed.unlockedContactIds)
        ? parsed.unlockedContactIds.map(String)
        : [],
      bonusContactReveals:
        typeof parsed.bonusContactReveals === 'number' &&
        Number.isFinite(parsed.bonusContactReveals) &&
        parsed.bonusContactReveals >= 0
          ? Math.round(parsed.bonusContactReveals)
          : 0,
      inWorkTrackedIds: Array.isArray(parsed.inWorkTrackedIds)
        ? parsed.inWorkTrackedIds.map(String)
        : [],
      rewardedReportIds: Array.isArray(parsed.rewardedReportIds)
        ? parsed.rewardedReportIds.map(String)
        : [],
    };
  } catch {
    return createDefaultWorkspace();
  }
}

function formatJoinedLabel(iso?: string): string {
  try {
    const d = iso ? new Date(iso) : new Date();
    const label = d.toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' });
    return `В VesperX с ${label}`;
  } catch {
    return 'В VesperX';
  }
}

function buildFallbackProfileFromAuth(user: User): UserProfile {
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const rawName = String(meta.name ?? meta.full_name ?? meta.user_name ?? '').trim();
  const emailLocal = (user.email ?? 'member').split('@')[0] ?? 'member';
  const name = rawName || emailLocal;
  const rawUser =
    normalizeUsername(String(meta.username ?? meta.preferred_username ?? meta.user_name ?? '')) ||
    normalizeUsername(emailLocal) ||
    `user_${user.id.slice(0, 6)}`;
  const rawGoal = Number(meta.monthly_goal ?? 0);
  const resolvedGoal =
    Number.isFinite(rawGoal) && rawGoal >= 50000 ? Math.round(rawGoal) : 300000;
  const rawLang = String(meta.language ?? meta.locale ?? '').trim().toLowerCase();
  const language: 'ru' | 'en' | undefined =
    rawLang === 'en' ? 'en' : rawLang === 'ru' ? 'ru' : undefined;
  const defaultNiche =
    typeof meta.default_niche === 'string' && meta.default_niche.trim()
      ? meta.default_niche.trim()
      : undefined;

  return {
    id: user.id,
    email: user.email,
    name,
    username: rawUser,
    city: String(meta.city ?? 'Россия'),
    avatarUrl: String(meta.avatar_url ?? meta.picture ?? ''),
    bannerUrl: String(meta.banner_url ?? ''),
    badges: [],
    isVerified: false,
    customBadge: '',
    accountRole:
      (user.email ?? '').trim().toLowerCase() === ADMIN_EMAIL ? 'admin' : 'member',
    isAdmin: (user.email ?? '').trim().toLowerCase() === ADMIN_EMAIL,
    isPro: false,
    joinedLabel: formatJoinedLabel(user.created_at),
    senderRole: String(meta.specialization ?? meta.role ?? 'Веб-дизайнер и разработчик'),
    portfolioUrl: String(meta.portfolio_url ?? ''),
    telegramUrl: normalizeTelegramUrl(meta.telegram_url ?? meta.telegram) ?? '',
    whatsapp: String(meta.whatsapp ?? meta.whatsapp_url ?? ''),
    bio: String(meta.bio ?? ''),
    monthlyGoal: resolvedGoal,
    defaultNiche,
    language,
  };
}

function extractMissingColumnName(message?: string | null): string | null {
  if (!message) return null;
  const pgrstMatch = message.match(/Could not find the ['"]([a-z0-9_]+)['"] column/i);
  if (pgrstMatch?.[1]) return pgrstMatch[1].toLowerCase();
  const pgMatch = message.match(/column\s+["']?(?:[a-z0-9_]+\.)?([a-z0-9_]+)["']?\s+(?:of relation|does not exist)/i);
  if (pgMatch?.[1]) return pgMatch[1].toLowerCase();
  return null;
}

async function upsertProfileResilient(params: {
  id: string;
  username: string;
  name: string;
  city: string;
  specialization: string;
  avatarUrl?: string;
  bannerUrl?: string;
  badges?: string[];
  isVerified?: boolean;
  customBadge?: string;
  accountRole?: AccountRole;
  isPro?: boolean;
  portfolioUrl?: string;
  telegramUrl?: string;
  whatsapp?: string;
  bio?: string;
  monthlyGoal?: number;
  defaultNiche?: string;
  language?: 'ru' | 'en';
  level?: number;
  allowPrivilegedFields?: boolean;
}): Promise<{ error?: string }> {
  const safeGoal =
    typeof params.monthlyGoal === 'number' &&
    Number.isFinite(params.monthlyGoal) &&
    params.monthlyGoal >= 50000
      ? Math.round(params.monthlyGoal)
      : undefined;

  const basePayload: Record<string, unknown> = {
    username: params.username,
    name: params.name,
    full_name: params.name,
    city: params.city,
    specialization: params.specialization,
    role: params.specialization,
    avatar_url: params.avatarUrl ? params.avatarUrl : null,
    banner_url: params.bannerUrl ? params.bannerUrl : null,
    ...(params.allowPrivilegedFields
      ? {
          badges: params.badges ?? [],
          is_verified: Boolean(params.isVerified),
          custom_badge: params.customBadge || null,
          account_role: params.accountRole ?? 'member',
          is_pro: Boolean(params.isPro),
        }
      : {}),
    portfolio_url: params.portfolioUrl || null,
    telegram_url: params.telegramUrl || null,
    telegram: params.telegramUrl || null,
    whatsapp: params.whatsapp || null,
    bio: params.bio || null,
    ...(safeGoal !== undefined ? { monthly_goal: safeGoal } : {}),
    ...(params.defaultNiche !== undefined ? { default_niche: params.defaultNiche || null } : {}),
    ...(params.language !== undefined ? { language: params.language } : {}),
    level: params.level ?? 1,
  };

  const working: Record<string, unknown> = { ...basePayload };
  const maxRetries = Object.keys(working).length + 2;

  // Step 1: Try UPDATE directly so existing rows never trigger unique constraint edge cases
  for (let i = 0; i < maxRetries; i++) {
    if (Object.keys(working).length === 0) break;
    const { data, error } = await supabase
      .from('profiles')
      .update(working)
      .eq('id', params.id)
      .select('id');

    if (!error) {
      if (Array.isArray(data) && data.length > 0) {
        return {};
      }
      // Row didn't exist yet -> fall through to upsert with the validated working columns
      break;
    }

    if (error.code === '23505') {
      return { error: `Никнейм @${params.username} уже занят другим пользователем.` };
    }

    if (isSchemaColumnError(error)) {
      const missingCol = extractMissingColumnName(error.message);
      if (missingCol && missingCol in working) {
        delete working[missingCol];
        continue;
      }
      // Unrecognized schema error -> fall through to upsert fallback
      break;
    }

    return { error: error.message };
  }

  // Step 2: UPSERT fallback if profile row does not yet exist
  const upsertWorking: Record<string, unknown> = { id: params.id, ...working };
  let lastMessage = 'Не удалось сохранить профиль в базе данных.';
  for (let i = 0; i < maxRetries; i++) {
    const { error } = await supabase
      .from('profiles')
      .upsert(upsertWorking, { onConflict: 'id' });

    if (!error) return {};
    lastMessage = error.message;

    if (error.code === '23505') {
      return { error: `Никнейм @${params.username} уже занят другим пользователем.` };
    }

    if (isSchemaColumnError(error)) {
      const missingCol = extractMissingColumnName(error.message);
      if (missingCol && missingCol !== 'id' && missingCol in upsertWorking) {
        delete upsertWorking[missingCol];
        continue;
      }
    }
    return { error: error.message };
  }

  return { error: lastMessage };
}

// Формат: YYYY-MM-DDTHH:MM:SS[.f{1,6}](Z|±HH:MM)
const STRICT_ISO_TZ_RE =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,6}))?(Z|([+-])(\d{2}):(\d{2}))$/;

function parseValidIsoTimestamp(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  // Нормализация PostgreSQL timestamptz: "YYYY-MM-DD HH:MM:SS[.frac]+00" -> ISO
  const normalized = trimmed
    .replace(/^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2})/, '$1T$2')
    .replace(/([+-]\d{2})$/, '$1:00');

  const match = STRICT_ISO_TZ_RE.exec(normalized);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6]);
  const frac = match[7];
  const tzSign = match[9];
  const tzHourStr = match[10];
  const tzMinuteStr = match[11];

  if (year < 1 || month < 1 || month > 12 || day < 1 || day > 31) return null;
  if (hour > 23 || minute > 59 || second > 59) return null;

  let offsetMs = 0;
  if (tzSign) {
    const tzHour = Number(tzHourStr);
    const tzMinute = Number(tzMinuteStr);
    if (tzHour > 23 || tzMinute > 59) return null;
    const sign = tzSign === '+' ? 1 : -1;
    offsetMs = sign * (tzHour * 60 + tzMinute) * 60 * 1000;
  }

  const ms = frac ? Number(frac.slice(0, 3).padEnd(3, '0')) : 0;

  // setUTCFullYear не прибавляет 1900 для лет 0001..0099 (в отличие от Date.UTC)
  const dt = new Date(0);
  dt.setUTCFullYear(year, month - 1, day);
  dt.setUTCHours(hour, minute, second, ms);

  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day ||
    dt.getUTCHours() !== hour ||
    dt.getUTCMinutes() !== minute ||
    dt.getUTCSeconds() !== second ||
    dt.getUTCMilliseconds() !== ms
  ) {
    return null;
  }

  const utcMs = dt.getTime() - offsetMs;
  if (!Number.isFinite(utcMs)) return null;

  const out = new Date(utcMs);
  const outYear = out.getUTCFullYear();
  if (outYear < 1 || outYear > 9999) return null;

  return out.toISOString();
}

function pickNewerIso(a: unknown, b: unknown): string | undefined {
  const isoA = parseValidIsoTimestamp(a);
  const isoB = parseValidIsoTimestamp(b);
  if (!isoA && !isoB) return undefined;
  if (!isoA) return isoB!;
  if (!isoB) return isoA;
  return Date.parse(isoA) >= Date.parse(isoB) ? isoA : isoB;
}

function stripPrivateProfileFields(row: Record<string, unknown>): Record<string, unknown> {
  if (!('monthly_goal' in row) && !('password_changed_at' in row)) return row;
  const {
    monthly_goal: _mg,
    password_changed_at: _pca,
    ...publicOnly
  } = row;
  return publicOnly;
}

const WELCOMED_SESSION_KEY = 'vesperx_welcomed';

function isPageReloadNavigation(): boolean {
  if (typeof window === 'undefined' || typeof performance === 'undefined') return false;
  try {
    const entries = performance.getEntriesByType?.('navigation') as
      | PerformanceNavigationTiming[]
      | undefined;
    if (entries && entries.length > 0 && entries[0]?.type) {
      return entries[0].type === 'reload';
    }
    const legacyNav = (performance as unknown as { navigation?: { type?: number } }).navigation;
    return legacyNav?.type === 1;
  } catch {
    return false;
  }
}

function hasRecoveryHashInUrl(): boolean {
  if (typeof window === 'undefined') return false;
  const hash = window.location.hash.toLowerCase();
  const search = window.location.search.toLowerCase();
  const path = window.location.pathname.toLowerCase();
  if (hash.includes('type=recovery') || search.includes('type=recovery')) {
    return true;
  }
  if (path.startsWith('/reset-password')) {
    return (
      hash.includes('access_token=') ||
      search.includes('code=') ||
      search.includes('token_hash=')
    );
  }
  return false;
}

export function useVesperStore() {
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [dataLoading, setDataLoading] = useState(true);

  const [passwordRecoveryOpen, setPasswordRecoveryOpen] = useState<boolean>(() =>
    hasRecoveryHashInUrl()
  );

  const [showLoginSplash, setShowLoginSplash] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    if (hasRecoveryHashInUrl()) return false;
    if (isPageReloadNavigation()) return false;
    try {
      const alreadyWelcomed = window.sessionStorage.getItem(WELCOMED_SESSION_KEY) === 'true';
      if (!alreadyWelcomed) {
        window.sessionStorage.setItem(WELCOMED_SESSION_KEY, 'true');
        return true;
      }
    } catch {
      // ignore storage errors
    }
    return false;
  });

  const [proCeremonyTargetName, setProCeremonyTargetName] = useState<string | null>(null);

  const hadInitialSessionRef = useRef<boolean | null>(null);
  const suppressSplashRef = useRef<boolean>(false);

  const triggerAuthSplash = useCallback(() => {
    if (suppressSplashRef.current) return;
    if (typeof window !== 'undefined') {
      if (hasRecoveryHashInUrl()) return;
      try {
        window.sessionStorage.setItem(WELCOMED_SESSION_KEY, 'true');
      } catch {
        // ignore storage errors
      }
    }
    setShowLoginSplash(true);
  }, []);

  const [companies, setCompanies] = useState<Business[]>([]);
  const [companiesTotalCount, setCompaniesTotalCount] = useState<number>(0);
  const [companiesError, setCompaniesError] = useState<string | null>(null);
  const [refreshingCompanies, setRefreshingCompanies] = useState(false);
  const [rawProfiles, setRawProfiles] = useState<Record<string, unknown>[]>([]);
  const [friendIds, setFriendIds] = useState<string[]>([]);
  const [rawCases, setRawCases] = useState<Record<string, unknown>[]>([]);
  const [rawArticles, setRawArticles] = useState<Record<string, unknown>[]>([]);
  const [rawMessages, setRawMessages] = useState<Record<string, unknown>[]>([]);
  const [rawChatRooms, setRawChatRooms] = useState<Record<string, unknown>[]>([]);
  const [rawChatRoomMembers, setRawChatRoomMembers] = useState<Record<string, unknown>[]>([]);
  const [chatError, setChatError] = useState<string | null>(null);
  const [roomChatErrors, setRoomChatErrors] = useState<Record<string, string>>({});
  const refreshChatsSeqRef = useRef<number>(0);
  const loadRoomSeqRef = useRef<Record<string, number>>({});
  const removedRoomIdsRef = useRef<Set<string>>(new Set());
  const rawChatRoomsRef = useRef<Record<string, unknown>[]>(rawChatRooms);
  rawChatRoomsRef.current = rawChatRooms;
  const [rawSiteReports, setRawSiteReports] = useState<Record<string, unknown>[]>([]);
  const [rawSupportTickets, setRawSupportTickets] = useState<Record<string, unknown>[]>([]);

  const [communityScripts, setCommunityScripts] = useState<CommunityScript[]>(() =>
    readJsonStorage<CommunityScript[]>(SHARED_SCRIPTS_KEY, [])
  );
  const [hiddenCaseIds, setHiddenCaseIds] = useState<string[]>(() =>
    readJsonStorage<string[]>(SHARED_HIDDEN_CASES_KEY, [])
  );

  const [workspace, setWorkspace] = useState<LocalWorkspaceState>(createDefaultWorkspace);

  const currentUserId = session?.user?.id ?? '';

  // 1. Bootstrap & listen to Supabase Auth session + PASSWORD_RECOVERY
  useEffect(() => {
    let active = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        const activeSession = data.session ?? null;
        hadInitialSessionRef.current = Boolean(activeSession);
        setSession(activeSession);
        setAuthLoading(false);

        const isResetPathWithSession =
          typeof window !== 'undefined' &&
          window.location.pathname.toLowerCase().startsWith('/reset-password') &&
          Boolean(activeSession);

        if (hasRecoveryHashInUrl() || isResetPathWithSession) {
          setShowLoginSplash(false);
          setPasswordRecoveryOpen(true);
          return;
        }

        if (activeSession && typeof window !== 'undefined') {
          const pendingOAuth = window.sessionStorage.getItem('vesperx_oauth_pending');
          if (pendingOAuth) {
            window.sessionStorage.removeItem('vesperx_oauth_pending');
            triggerAuthSplash();
          }
        }
      })
      .catch(() => {
        if (active) setAuthLoading(false);
      });

    const { data: authSub } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return;
      setSession(nextSession ?? null);
      setAuthLoading(false);

      const isResetPathWithSession =
        typeof window !== 'undefined' &&
        window.location.pathname.toLowerCase().startsWith('/reset-password') &&
        Boolean(nextSession);

      if (event === 'PASSWORD_RECOVERY' || (nextSession && (hasRecoveryHashInUrl() || isResetPathWithSession))) {
        setShowLoginSplash(false);
        setPasswordRecoveryOpen(true);
        hadInitialSessionRef.current = Boolean(nextSession);
        return;
      }

      if (event === 'SIGNED_IN' && nextSession) {
        if (!suppressSplashRef.current && typeof window !== 'undefined') {
          const pendingOAuth = window.sessionStorage.getItem('vesperx_oauth_pending');
          if (pendingOAuth) {
            window.sessionStorage.removeItem('vesperx_oauth_pending');
            triggerAuthSplash();
          } else if (hadInitialSessionRef.current === false) {
            // Genuine transition from logged-out to logged-in (Email / Google / Telegram)
            triggerAuthSplash();
          }
        }
        hadInitialSessionRef.current = true;
      } else if (event === 'SIGNED_OUT') {
        hadInitialSessionRef.current = false;
        setPasswordRecoveryOpen(false);
      }
    });

    return () => {
      active = false;
      authSub.subscription.unsubscribe();
    };
  }, [triggerAuthSplash]);

  // Load user-scoped local workspace whenever authenticated user changes
  useEffect(() => {
    if (!currentUserId) {
      setWorkspace(createDefaultWorkspace());
      return;
    }
    setWorkspace(loadLocalWorkspace(currentUserId));
  }, [currentUserId]);

  // Persist user-scoped local workspace
  useEffect(() => {
    if (!currentUserId || typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(`vesper_ws_${currentUserId}`, JSON.stringify(workspace));
    } catch {
      // ignore storage quota
    }
  }, [currentUserId, workspace]);

  // Persist shared caches (scripts, hidden cases)
  useEffect(() => {
    writeJsonStorage(SHARED_SCRIPTS_KEY, communityScripts);
  }, [communityScripts]);

  useEffect(() => {
    writeJsonStorage(SHARED_HIDDEN_CASES_KEY, hiddenCaseIds);
  }, [hiddenCaseIds]);

  // 2. Fetch all cloud tables from Supabase when authenticated
  const refreshCloudData = useCallback(async (activeSession: Session | null) => {
    const user = activeSession?.user;
    if (!user) {
      setCompanies([]);
      setRawProfiles([]);
      setFriendIds([]);
      setRawCases([]);
      setRawArticles([]);
      setRawMessages([]);
      setRawChatRooms([]);
      setRawChatRoomMembers([]);
      setChatError(null);
      setRoomChatErrors({});
      refreshChatsSeqRef.current += 1;
      loadRoomSeqRef.current = {};
      removedRoomIdsRef.current.clear();
      setDataLoading(false);
      return;
    }

    setDataLoading(true);
    try {
      const { data: existingProfile } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .maybeSingle();

      const existingRow = existingProfile as Record<string, unknown> | null;
      const fb = buildFallbackProfileFromAuth(user);
      const missingCoreFields =
        !existingRow ||
        !String(existingRow.username ?? '').trim() ||
        (!String(existingRow.full_name ?? '').trim() && !String(existingRow.name ?? '').trim());

      const existingUsername = existingRow
        ? normalizeUsername(String(existingRow.username ?? ''))
        : '';
      const resolvedUsername = existingUsername || fb.username;
      const resolvedName =
        String(existingRow?.full_name ?? existingRow?.name ?? '').trim() || fb.name;
      const resolvedRole =
        String(existingRow?.role ?? existingRow?.specialization ?? '').trim() || fb.senderRole;
      const resolvedAvatar =
        String(existingRow?.avatar_url ?? '').trim() || fb.avatarUrl;
      const resolvedBanner =
        String(existingRow?.banner_url ?? '').trim() || fb.bannerUrl;
      const resolvedPortfolio =
        String(existingRow?.portfolio_url ?? '').trim() || fb.portfolioUrl;
      const resolvedTelegram =
        String(existingRow?.telegram_url ?? existingRow?.telegram ?? '').trim() ||
        fb.telegramUrl;
      const resolvedBio = String(existingRow?.bio ?? '').trim() || fb.bio || '';
      const resolvedCity = String(existingRow?.city ?? '').trim() || fb.city;
      const resolvedGoal =
        Number(existingRow?.monthly_goal ?? 0) >= 50000
          ? Math.round(Number(existingRow?.monthly_goal))
          : fb.monthlyGoal;

      let finalUsername = resolvedUsername;

      if (missingCoreFields) {
        const upsertRes = await upsertProfileResilient({
          id: user.id,
          username: resolvedUsername,
          name: resolvedName,
          city: resolvedCity,
          specialization: resolvedRole,
          avatarUrl: resolvedAvatar,
          bannerUrl: resolvedBanner,
          portfolioUrl: resolvedPortfolio,
          telegramUrl: resolvedTelegram,
          bio: resolvedBio,
          monthlyGoal: resolvedGoal,
          accountRole:
            (user.email ?? '').trim().toLowerCase() === ADMIN_EMAIL ? 'admin' : 'member',
          level: Math.max(1, Number(existingRow?.level ?? 1) || 1),
        });
        if (upsertRes.error && upsertRes.error.includes('уже занят')) {
          const uniqueUsername = `${resolvedUsername.slice(0, 18)}_${user.id.slice(0, 4)}`;
          finalUsername = uniqueUsername;
          await upsertProfileResilient({
            id: user.id,
            username: uniqueUsername,
            name: resolvedName,
            city: resolvedCity,
            specialization: resolvedRole,
            avatarUrl: resolvedAvatar,
            bannerUrl: resolvedBanner,
            portfolioUrl: resolvedPortfolio,
            telegramUrl: resolvedTelegram,
            bio: resolvedBio,
            monthlyGoal: resolvedGoal,
            accountRole:
              (user.email ?? '').trim().toLowerCase() === ADMIN_EMAIL ? 'admin' : 'member',
            level: Math.max(1, Number(existingRow?.level ?? 1) || 1),
          });
        }
      }

      const fetchCompaniesQuery = async () => {
        let res = await supabase
          .from('companies')
          .select('*')
          .eq('has_website', false)
          .order('rating', { ascending: false, nullsFirst: false })
          .order('reviews_count', { ascending: false, nullsFirst: false });

        if (res.error && isSchemaColumnError(res.error)) {
          const retryWithoutReviews = await supabase
            .from('companies')
            .select('*')
            .eq('has_website', false)
            .order('rating', { ascending: false, nullsFirst: false });

          if (!retryWithoutReviews.error) {
            res = retryWithoutReviews;
          } else if (isSchemaColumnError(retryWithoutReviews.error)) {
            const retryByRating = await supabase
              .from('companies')
              .select('*')
              .order('rating', { ascending: false, nullsFirst: false });
            res =
              !retryByRating.error || !isSchemaColumnError(retryByRating.error)
                ? retryByRating
                : await supabase.from('companies').select('*');
          } else {
            res = retryWithoutReviews;
          }
        }

        return res;
      };

      const fetchProfilesQuery = async () => {
        const ordered = await supabase
          .from('public_profiles')
          .select('*')
          .order('created_at', { ascending: false });
        if (!ordered.error) return ordered;
        if (isSchemaColumnError(ordered.error)) {
          return supabase.from('public_profiles').select('*');
        }
        return ordered;
      };

      const fetchSupportTicketsQuery = async () => {
        return supabase
          .from('support_tickets')
          .select('id, user_id, category, subject, message, status, created_at')
          .order('created_at', { ascending: false });
      };

      const chatsSeq = ++refreshChatsSeqRef.current;

      const [
        companiesRes,
        companiesCountRes,
        profilesRes,
        friendsRes,
        casesRes,
        articlesRes,
        messagesRes,
        scriptsRes,
        chatRoomsRes,
        chatRoomMembersRes,
        dealsRes,
        siteReportsRes,
        supportTicketsRes,
      ] = await Promise.all([
        fetchCompaniesQuery(),
        supabase.from('companies').select('*', { count: 'exact', head: true }),
        fetchProfilesQuery(),
        supabase
          .from('friendships')
          .select('*')
          .or(`user_id.eq.${user.id},friend_id.eq.${user.id}`),
        supabase.from('cases').select('*').order('created_at', { ascending: false }),
        supabase.from('articles').select('*').order('created_at', { ascending: false }),
        supabase
          .from('messages')
          .select('id, room_id, sender_id, content, attachment_url, attachment_name, audio_url, audio_duration, created_at')
          .neq('room_id', LEGACY_GENERAL_ROOM_UUID)
          .order('created_at', { ascending: false })
          .limit(500),
        supabase.from('scripts').select('*').order('created_at', { ascending: false }),
        supabase
          .from('chat_rooms')
          .select('id, type, name, description, avatar_url, dm_key, support_user_id, created_by, created_at')
          .neq('type', 'general')
          .order('created_at', { ascending: false }),
        supabase.from('chat_room_members').select('room_id, user_id'),
        supabase.from('deals').select('*').eq('user_id', user.id),
        supabase.from('site_reports').select('*').order('created_at', { ascending: false }),
        fetchSupportTicketsQuery(),
      ]);

      if (!companiesRes.error && Array.isArray(companiesRes.data)) {
        const mapped = companiesRes.data
          .map((r) => mapCompanyRow(r as Record<string, unknown>))
          .filter(isCompanyWithoutWebsite)
          .sort(compareBusinessesByDefaultPriority);
        setCompanies(mapped);
        setCompaniesError(null);
        if (typeof companiesCountRes.count === 'number' && !companiesCountRes.error) {
          setCompaniesTotalCount(companiesCountRes.count);
        } else {
          setCompaniesTotalCount(mapped.length);
        }
      } else {
        setCompanies([]);
        setCompaniesTotalCount(
          typeof companiesCountRes.count === 'number' && !companiesCountRes.error
            ? companiesCountRes.count
            : 0
        );
        setCompaniesError(
          companiesRes.error?.message || 'Не удалось загрузить данные из каталога компаний.'
        );
      }

      if (!dealsRes.error && Array.isArray(dealsRes.data) && dealsRes.data.length > 0) {
        const validStages = new Set<DealStage>([
          'new',
          'contacted',
          'negotiation',
          'in_progress',
          'completed',
        ]);
        const cloudDeals: Record<string, DealRecord> = {};
        dealsRes.data.forEach((rawRow) => {
          const r = rawRow as Record<string, unknown>;
          const key = String(r.business_id ?? r.id ?? '').trim();
          if (!key) return;
          const rawStage = String(r.stage ?? 'new') as DealStage;
          cloudDeals[key] = {
            businessId: key,
            clientName: String(r.client_name ?? r.title ?? 'Клиент').trim(),
            city: String(r.city ?? 'Россия').trim(),
            nicheLabel: String(r.niche_label ?? r.category ?? 'Проект').trim(),
            stage: validStages.has(rawStage) ? rawStage : 'new',
            amount: Math.max(0, Number(r.amount ?? r.budget ?? 0) || 0),
            contact: r.contact ? String(r.contact).trim() : undefined,
            updatedAt: String(r.updated_at ?? r.created_at ?? new Date().toISOString()),
            reminderDate: r.reminder_date ? String(r.reminder_date) : undefined,
            note: r.note ? String(r.note) : undefined,
            liveUrl: r.live_url ? String(r.live_url) : undefined,
          };
        });
        setWorkspace((prev) => ({
          ...prev,
          deals: { ...cloudDeals, ...prev.deals },
        }));
      }

      const dbOwnGoal =
        existingRow?.monthly_goal !== undefined && existingRow?.monthly_goal !== null
          ? existingRow.monthly_goal
          : resolvedGoal;
      const dbOwnPasswordChangedAt =
        parseValidIsoTimestamp(existingRow?.password_changed_at) ?? undefined;

      const fallbackOwnRow: Record<string, unknown> | null = existingRow
        ? { ...existingRow }
        : missingCoreFields
          ? {
              id: user.id,
              username: finalUsername,
              name: resolvedName,
              full_name: resolvedName,
              city: resolvedCity,
              role: resolvedRole,
              avatar_url: resolvedAvatar || null,
              banner_url: resolvedBanner || null,
              monthly_goal: resolvedGoal,
              xp: 0,
              is_pro: false,
              is_verified: false,
              created_at: new Date().toISOString(),
            }
          : null;

      const buildOwnPrivateFields = (
        prevOwn?: Record<string, unknown>
      ): Record<string, unknown> => {
        const nextGoal =
          prevOwn?.monthly_goal !== undefined && prevOwn?.monthly_goal !== null
            ? prevOwn.monthly_goal
            : dbOwnGoal;
        const nextPwdChangedAt = pickNewerIso(
          prevOwn?.password_changed_at,
          dbOwnPasswordChangedAt
        );
        return {
          ...(nextGoal !== undefined ? { monthly_goal: nextGoal } : {}),
          ...(nextPwdChangedAt !== undefined
            ? { password_changed_at: nextPwdChangedAt }
            : {}),
        };
      };

      if (!profilesRes.error && Array.isArray(profilesRes.data)) {
        const sanitizedRows = (profilesRes.data as Record<string, unknown>[]).map(
          stripPrivateProfileFields
        );
        setRawProfiles((prev) => {
          const prevOwn = prev.find((row) => String(row.id ?? '') === user.id);
          const ownPrivateFields = buildOwnPrivateFields(prevOwn);
          const hasOwnRow = sanitizedRows.some((row) => String(row.id ?? '') === user.id);
          const mergedRows = sanitizedRows.map((row) =>
            String(row.id ?? '') === user.id
              ? { ...row, ...ownPrivateFields }
              : row
          );
          if (!hasOwnRow) {
            const ownFallback = prevOwn ?? fallbackOwnRow;
            if (ownFallback) {
              mergedRows.unshift({
                ...stripPrivateProfileFields(ownFallback),
                ...ownPrivateFields,
              });
            }
          }
          return mergedRows;
        });
      } else if (fallbackOwnRow) {
        setRawProfiles((prev) =>
          prev.length > 0
            ? prev
            : [{ ...stripPrivateProfileFields(fallbackOwnRow), ...buildOwnPrivateFields() }]
        );
      }

      if (friendsRes.data && Array.isArray(friendsRes.data)) {
        const ids = new Set<string>();
        friendsRes.data.forEach((row: Record<string, unknown>) => {
          const uid = String(row.user_id ?? '');
          const fid = String(row.friend_id ?? '');
          if (uid === user.id && fid) ids.add(fid);
          else if (fid === user.id && uid) ids.add(uid);
        });
        setFriendIds(Array.from(ids));
      } else {
        setFriendIds([]);
      }

      if (casesRes.data && Array.isArray(casesRes.data)) {
        setRawCases(casesRes.data as Record<string, unknown>[]);
      } else if (casesRes.error && isSchemaColumnError(casesRes.error)) {
        const retry = await supabase.from('cases').select('*');
        setRawCases((retry.data ?? []) as Record<string, unknown>[]);
      }

      if (articlesRes.data && Array.isArray(articlesRes.data)) {
        setRawArticles(articlesRes.data as Record<string, unknown>[]);
      } else if (articlesRes.error && isSchemaColumnError(articlesRes.error)) {
        const retry = await supabase.from('articles').select('*');
        setRawArticles((retry.data ?? []) as Record<string, unknown>[]);
      }

      const isLatestChatsResponse = chatsSeq === refreshChatsSeqRef.current;
      const chatLoadErrors: string[] = [];

      if (isLatestChatsResponse) {
        if (!messagesRes.error && Array.isArray(messagesRes.data)) {
          const orderedMessages = [...(messagesRes.data as Record<string, unknown>[])]
            .filter(
              (m) =>
                String(m.room_id).trim() !== LEGACY_GENERAL_ROOM_UUID &&
                !removedRoomIdsRef.current.has(String(m.room_id))
            )
            .reverse();
          setRawMessages(orderedMessages);
        } else if (messagesRes.error) {
          if (messagesRes.error.code === '42501') setRawMessages([]);
          chatLoadErrors.push(`messages: ${messagesRes.error.message}`);
        }
      }

      if (scriptsRes.data && Array.isArray(scriptsRes.data) && scriptsRes.data.length > 0) {
        const mapped: CommunityScript[] = scriptsRes.data.map((r: Record<string, unknown>) => ({
          id: String(r.id ?? `cs-${Math.random().toString(36).slice(2)}`),
          authorId: r.author_id ? String(r.author_id) : undefined,
          authorUsername: normalizeUsername(String(r.author_username ?? '')) || 'member',
          authorName: String(r.author_name ?? 'Участник'),
          category: r.category === 'objection' ? 'objection' : 'outreach',
          title: String(r.title ?? 'Скрипт'),
          trigger: String(r.trigger ?? 'Практика сообщества'),
          body: String(r.body ?? ''),
          screenshotUrl: safeMediaUrl(r.screenshot_url ? String(r.screenshot_url) : undefined),
          createdAt: r.created_at ? String(r.created_at) : new Date().toISOString(),
        }));
        setCommunityScripts((prev) => {
          const byId = new Map<string, CommunityScript>();
          prev.forEach((s) => byId.set(s.id, s));
          mapped.forEach((s) => byId.set(s.id, s));
          return Array.from(byId.values()).sort(
            (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          );
        });
      }

      if (isLatestChatsResponse) {
        if (!chatRoomsRes.error && Array.isArray(chatRoomsRes.data)) {
          setRawChatRooms(
            (chatRoomsRes.data as Record<string, unknown>[]).filter(
              (r) =>
                String(r.id).trim() !== LEGACY_GENERAL_ROOM_UUID &&
                String(r.type ?? '').trim().toLowerCase() !== 'general' &&
                !removedRoomIdsRef.current.has(String(r.id))
            )
          );
        } else if (chatRoomsRes.error) {
          if (chatRoomsRes.error.code === '42501') setRawChatRooms([]);
          chatLoadErrors.push(`chat_rooms: ${chatRoomsRes.error.message}`);
        }

        if (!chatRoomMembersRes.error && Array.isArray(chatRoomMembersRes.data)) {
          setRawChatRoomMembers(
            (chatRoomMembersRes.data as Record<string, unknown>[]).filter(
              (m) =>
                String(m.room_id).trim() !== LEGACY_GENERAL_ROOM_UUID &&
                !removedRoomIdsRef.current.has(String(m.room_id))
            )
          );
        } else if (chatRoomMembersRes.error) {
          if (chatRoomMembersRes.error.code === '42501') setRawChatRoomMembers([]);
          chatLoadErrors.push(`chat_room_members: ${chatRoomMembersRes.error.message}`);
        }

        setChatError(chatLoadErrors.length > 0 ? chatLoadErrors.join(' · ') : null);
      }

      if (!siteReportsRes.error && Array.isArray(siteReportsRes.data)) {
        setRawSiteReports(siteReportsRes.data as Record<string, unknown>[]);
      }

      if (!supportTicketsRes.error && Array.isArray(supportTicketsRes.data)) {
        setRawSupportTickets(supportTicketsRes.data as Record<string, unknown>[]);
      }
    } finally {
      setDataLoading(false);
    }
  }, []);

  const refreshCompanies = useCallback(async (): Promise<{ count: number; error?: string }> => {
    setRefreshingCompanies(true);
    try {
      const [resResult, countResult] = await Promise.all([
        (async () => {
          let res = await supabase
            .from('companies')
            .select('*')
            .eq('has_website', false)
            .order('rating', { ascending: false, nullsFirst: false })
            .order('reviews_count', { ascending: false, nullsFirst: false });

          if (res.error && isSchemaColumnError(res.error)) {
            const retryWithoutReviews = await supabase
              .from('companies')
              .select('*')
              .eq('has_website', false)
              .order('rating', { ascending: false, nullsFirst: false });

            if (!retryWithoutReviews.error) {
              res = retryWithoutReviews;
            } else if (isSchemaColumnError(retryWithoutReviews.error)) {
              const retryByRating = await supabase
                .from('companies')
                .select('*')
                .order('rating', { ascending: false, nullsFirst: false });
              res =
                !retryByRating.error || !isSchemaColumnError(retryByRating.error)
                  ? retryByRating
                  : await supabase.from('companies').select('*');
            } else {
              res = retryWithoutReviews;
            }
          }
          return res;
        })(),
        supabase.from('companies').select('*', { count: 'exact', head: true }),
      ]);

      const res = resResult;
      if (res.error) {
        setCompaniesError(res.error.message);
        return { count: 0, error: res.error.message };
      }

      const mapped = (res.data ?? [])
        .map((r) => mapCompanyRow(r as Record<string, unknown>))
        .filter(isCompanyWithoutWebsite)
        .sort(compareBusinessesByDefaultPriority);
      setCompanies(mapped);
      if (typeof countResult.count === 'number' && !countResult.error) {
        setCompaniesTotalCount(countResult.count);
      } else {
        setCompaniesTotalCount(mapped.length);
      }
      setCompaniesError(null);
      return { count: mapped.length };
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Ошибка соединения с облачной базой.';
      setCompaniesError(msg);
      return { count: 0, error: msg };
    } finally {
      setRefreshingCompanies(false);
    }
  }, []);

  const refreshProfiles = useCallback(async (): Promise<{ count: number; error?: string }> => {
    try {
      let res = await supabase
        .from('public_profiles')
        .select('*')
        .order('created_at', { ascending: false });
      if (res.error && isSchemaColumnError(res.error)) {
        res = await supabase.from('public_profiles').select('*');
      }
      if (res.error) {
        return { count: 0, error: res.error.message };
      }
      const rawRows = (res.data ?? []) as Record<string, unknown>[];
      const sanitizedRows = rawRows.map(stripPrivateProfileFields);

      setRawProfiles((prev) => {
        if (!currentUserId) return sanitizedRows;

        const prevOwnRow = prev.find((p) => String(p.id ?? '') === currentUserId);
        if (!prevOwnRow) return sanitizedRows;

        const ownPwd = parseValidIsoTimestamp(prevOwnRow.password_changed_at);
        const ownPrivateFields: Record<string, unknown> = {
          ...(prevOwnRow.monthly_goal !== undefined && prevOwnRow.monthly_goal !== null
            ? { monthly_goal: prevOwnRow.monthly_goal }
            : {}),
          ...(ownPwd ? { password_changed_at: ownPwd } : {}),
        };

        const hasOwnRow = sanitizedRows.some((row) => String(row.id ?? '') === currentUserId);
        const merged = sanitizedRows.map((row) =>
          String(row.id ?? '') === currentUserId
            ? { ...row, ...ownPrivateFields }
            : row
        );
        if (!hasOwnRow) {
          merged.unshift({
            ...stripPrivateProfileFields(prevOwnRow),
            ...ownPrivateFields,
          });
        }
        return merged;
      });

      return { count: sanitizedRows.length };
    } catch (err) {
      return {
        count: 0,
        error: err instanceof Error ? err.message : 'Не удалось обновить список участников.',
      };
    }
  }, [currentUserId]);

  const refreshChats = useCallback(async (): Promise<{ error?: string }> => {
    if (!currentUserId) return {};
    const seq = ++refreshChatsSeqRef.current;
    try {
      const [chatRoomsRes, chatRoomMembersRes, messagesRes] = await Promise.all([
        supabase
          .from('chat_rooms')
          .select('id, type, name, description, avatar_url, dm_key, support_user_id, created_by, created_at')
          .neq('type', 'general')
          .order('created_at', { ascending: false }),
        supabase.from('chat_room_members').select('room_id, user_id'),
        supabase
          .from('messages')
          .select('id, room_id, sender_id, content, attachment_url, attachment_name, audio_url, audio_duration, created_at')
          .neq('room_id', LEGACY_GENERAL_ROOM_UUID)
          .order('created_at', { ascending: false })
          .limit(500),
      ]);

      // Ignore superseded response so older snapshots never overwrite newer state
      if (seq !== refreshChatsSeqRef.current) {
        return {};
      }

      const errs: string[] = [];
      if (!chatRoomsRes.error && Array.isArray(chatRoomsRes.data)) {
        setRawChatRooms(
          (chatRoomsRes.data as Record<string, unknown>[]).filter(
            (r) =>
              String(r.id).trim() !== LEGACY_GENERAL_ROOM_UUID &&
              String(r.type ?? '').trim().toLowerCase() !== 'general' &&
              !removedRoomIdsRef.current.has(String(r.id))
          )
        );
      } else if (chatRoomsRes.error) {
        if (chatRoomsRes.error.code === '42501') setRawChatRooms([]);
        errs.push(`chat_rooms: ${chatRoomsRes.error.message}`);
      }

      if (!chatRoomMembersRes.error && Array.isArray(chatRoomMembersRes.data)) {
        setRawChatRoomMembers(
          (chatRoomMembersRes.data as Record<string, unknown>[]).filter(
            (m) =>
              String(m.room_id).trim() !== LEGACY_GENERAL_ROOM_UUID &&
              !removedRoomIdsRef.current.has(String(m.room_id))
          )
        );
      } else if (chatRoomMembersRes.error) {
        if (chatRoomMembersRes.error.code === '42501') setRawChatRoomMembers([]);
        errs.push(`chat_room_members: ${chatRoomMembersRes.error.message}`);
      }

      if (!messagesRes.error && Array.isArray(messagesRes.data)) {
        const orderedMessages = [...(messagesRes.data as Record<string, unknown>[])]
          .filter(
            (m) =>
              String(m.room_id).trim() !== LEGACY_GENERAL_ROOM_UUID &&
              !removedRoomIdsRef.current.has(String(m.room_id))
          )
          .reverse();
        setRawMessages(orderedMessages);
      } else if (messagesRes.error) {
        if (messagesRes.error.code === '42501') setRawMessages([]);
        errs.push(`messages: ${messagesRes.error.message}`);
      }

      const combinedError = errs.length > 0 ? errs.join(' · ') : null;
      setChatError(combinedError);
      return combinedError ? { error: combinedError } : {};
    } catch (err) {
      if (seq !== refreshChatsSeqRef.current) {
        return {};
      }
      const msg =
        err instanceof Error ? err.message : 'Не удалось загрузить данные чатов.';
      setChatError(msg);
      return { error: msg };
    }
  }, [currentUserId]);

  const loadRoomMessages = useCallback(
    async (roomId: string): Promise<{ error?: string }> => {
      if (!currentUserId || !isUuid(roomId) || roomId === LEGACY_GENERAL_ROOM_UUID) return {};
      if (removedRoomIdsRef.current.has(roomId)) return {};
      const seq = (loadRoomSeqRef.current[roomId] ?? 0) + 1;
      loadRoomSeqRef.current[roomId] = seq;

      try {
        const { data, error } = await supabase
          .from('messages')
          .select('id, room_id, sender_id, content, attachment_url, attachment_name, audio_url, audio_duration, created_at')
          .eq('room_id', roomId)
          .order('created_at', { ascending: false })
          .limit(200);

        // Drop stale response or messages for a room the user left/deleted mid-flight
        if (seq !== loadRoomSeqRef.current[roomId] || removedRoomIdsRef.current.has(roomId)) {
          return {};
        }

        if (error) {
          if (error.code === '42501') {
            setRawMessages((prev) => prev.filter((row) => String(row.room_id) !== roomId));
          }
          const msg = `messages: ${error.message}`;
          setRoomChatErrors((prev) => ({ ...prev, [roomId]: msg }));
          return { error: msg };
        }
        if (!Array.isArray(data)) return {};

        const validRoomRows = [...(data as Record<string, unknown>[])]
          .reverse()
          .filter((row) => isUuid(row.id) && String(row.room_id) === roomId);

        setRawMessages((prev) => {
          const otherRoomRows = prev.filter(
            (row) => isUuid(row.id) && String(row.room_id) !== roomId
          );
          return [...otherRoomRows, ...validRoomRows];
        });
        setRoomChatErrors((prev) => {
          if (!prev[roomId]) return prev;
          const next = { ...prev };
          delete next[roomId];
          return next;
        });
        return {};
      } catch (err) {
        if (seq !== loadRoomSeqRef.current[roomId] || removedRoomIdsRef.current.has(roomId)) {
          return {};
        }
        const msg =
          err instanceof Error ? err.message : 'Не удалось загрузить историю сообщений.';
        setRoomChatErrors((prev) => ({ ...prev, [roomId]: msg }));
        return { error: msg };
      }
    },
    [currentUserId]
  );

  useEffect(() => {
    if (authLoading) return;
    void refreshCloudData(session);
  }, [authLoading, session, refreshCloudData]);

  // 3. Supabase Realtime subscription on public.messages and public.profiles
  useEffect(() => {
    if (!currentUserId) return;
    let lastUnknownSenderRefreshAt = 0;
    let lastUnknownRoomRefreshAt = 0;

    const parseValidMonthlyGoal = (value: unknown): number | undefined => {
      if (typeof value === 'number') {
        return Number.isFinite(value) && value >= 50000 ? Math.round(value) : undefined;
      }
      if (typeof value === 'string') {
        const trimmed = value.trim();
        if (!trimmed) return undefined;
        const parsed = Number(trimmed);
        return Number.isFinite(parsed) && parsed >= 50000 ? Math.round(parsed) : undefined;
      }
      return undefined;
    };

    const mergeOwnProfileRow = (
      prevRow: Record<string, unknown> | undefined,
      nextRow: Record<string, unknown>
    ): Record<string, unknown> => {
      const publicNext = stripPrivateProfileFields(nextRow);
      const mergedMonthlyGoal =
        parseValidMonthlyGoal(nextRow.monthly_goal) ??
        parseValidMonthlyGoal(prevRow?.monthly_goal);
      const mergedPasswordChangedAt = pickNewerIso(
        prevRow?.password_changed_at,
        nextRow.password_changed_at
      );

      return {
        ...publicNext,
        ...(mergedMonthlyGoal !== undefined ? { monthly_goal: mergedMonthlyGoal } : {}),
        ...(mergedPasswordChangedAt !== undefined
          ? { password_changed_at: mergedPasswordChangedAt }
          : {}),
      };
    };

    let needsResyncAfterDisconnect = false;

    const channel = supabase
      .channel(`vesper-realtime-${currentUserId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'messages' },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const nextRow = payload.new as Record<string, unknown> | undefined;
            if (!nextRow || !isUuid(nextRow.id) || !isUuid(nextRow.room_id)) return;
            const roomId = String(nextRow.room_id).trim();
            // Secondary client guard only; real isolation is enforced by PostgreSQL RLS
            if (roomId === LEGACY_GENERAL_ROOM_UUID || removedRoomIdsRef.current.has(roomId)) return;
            const isKnownRoom = rawChatRoomsRef.current.some(
              (r) => String(r.id).trim() === roomId
            );
            if (!isKnownRoom) {
              const now = Date.now();
              if (now - lastUnknownRoomRefreshAt > 15_000) {
                lastUnknownRoomRefreshAt = now;
                void refreshChats();
              }
              return;
            }
            setRawMessages((prev) => {
              if (prev.some((m) => String(m.id) === String(nextRow.id))) {
                return prev;
              }
              return [...prev, nextRow];
            });
            const senderId = typeof nextRow.sender_id === 'string' ? nextRow.sender_id : '';
            if (senderId && !profileMapRef.current.has(senderId)) {
              const now = Date.now();
              if (now - lastUnknownSenderRefreshAt > 15_000) {
                lastUnknownSenderRefreshAt = now;
                void refreshProfiles();
              }
            }
          } else if (payload.eventType === 'UPDATE') {
            const nextRow = payload.new as Record<string, unknown> | undefined;
            if (!nextRow || !isUuid(nextRow.id) || !isUuid(nextRow.room_id)) return;
            const roomId = String(nextRow.room_id).trim();
            if (roomId === LEGACY_GENERAL_ROOM_UUID || removedRoomIdsRef.current.has(roomId)) return;
            const isKnownRoom = rawChatRoomsRef.current.some(
              (r) => String(r.id).trim() === roomId
            );
            if (!isKnownRoom) return;
            setRawMessages((prev) => {
              const idx = prev.findIndex((m) => String(m.id) === String(nextRow.id));
              if (idx === -1) return prev;
              const updated = [...prev];
              updated[idx] = nextRow;
              return updated;
            });
          } else if (payload.eventType === 'DELETE') {
            const oldRow = payload.old as Record<string, unknown> | undefined;
            if (!oldRow || !isUuid(oldRow.id)) return;
            setRawMessages((prev) => prev.filter((m) => String(m.id) !== String(oldRow.id)));
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'profiles',
          filter: `id=eq.${currentUserId}`,
        },
        (payload) => {
          const nextRow = payload.new as Record<string, unknown> | undefined;
          if (!nextRow || String(nextRow.id ?? '') !== currentUserId) return;
          setRawProfiles((prev) => {
            const existing = prev.find((p) => String(p.id) === currentUserId);
            const merged = mergeOwnProfileRow(existing, nextRow);
            if (existing) {
              return prev.map((p) =>
                String(p.id) === currentUserId ? merged : p
              );
            }
            return [...prev, merged];
          });
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'profiles',
          filter: `id=eq.${currentUserId}`,
        },
        (payload) => {
          const nextRow = payload.new as Record<string, unknown> | undefined;
          if (!nextRow || String(nextRow.id ?? '') !== currentUserId) return;
          setRawProfiles((prev) => {
            const existing = prev.find((p) => String(p.id) === currentUserId);
            const merged = mergeOwnProfileRow(existing, nextRow);
            if (existing) {
              return prev.map((p) =>
                String(p.id) === currentUserId ? merged : p
              );
            }
            return [...prev, merged];
          });
        }
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'companies' },
        (payload) => {
          const nextRow = payload.new as Record<string, unknown> | undefined;
          if (!nextRow || !nextRow.id) return;
          setCompaniesTotalCount((prev) => prev + 1);
          const mapped = mapCompanyRow(nextRow);
          if (!isCompanyWithoutWebsite(mapped)) return;
          setCompanies((prev) =>
            prev.some((c) => c.id === mapped.id)
              ? prev
              : [...prev, mapped].sort(compareBusinessesByDefaultPriority)
          );
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'companies' },
        (payload) => {
          const nextRow = payload.new as Record<string, unknown> | undefined;
          if (!nextRow || !nextRow.id) return;
          const mapped = mapCompanyRow(nextRow);
          setCompanies((prev) => {
            if (!isCompanyWithoutWebsite(mapped)) {
              return prev.filter((c) => c.id !== mapped.id);
            }
            const exists = prev.some((c) => c.id === mapped.id);
            const next = exists
              ? prev.map((c) => (c.id === mapped.id ? mapped : c))
              : [...prev, mapped];
            return next.sort(compareBusinessesByDefaultPriority);
          });
        }
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'companies' },
        (payload) => {
          const oldRow = payload.old as Record<string, unknown> | undefined;
          if (!oldRow || !oldRow.id) return;
          const deletedId = String(oldRow.id);
          setCompaniesTotalCount((prev) => Math.max(0, prev - 1));
          setCompanies((prev) => prev.filter((c) => c.id !== deletedId));
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'chat_rooms' },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const row = payload.new as Record<string, unknown> | undefined;
            if (!row || !isUuid(row.id)) return;
            if (
              String(row.id).trim() === LEGACY_GENERAL_ROOM_UUID ||
              String(row.type ?? '').trim().toLowerCase() === 'general'
            ) {
              return;
            }
            setRawChatRooms((prev) =>
              prev.some((r) => String(r.id) === String(row.id)) ? prev : [row, ...prev]
            );
          } else if (payload.eventType === 'UPDATE') {
            const row = payload.new as Record<string, unknown> | undefined;
            if (!row || !isUuid(row.id)) return;
            if (
              String(row.id).trim() === LEGACY_GENERAL_ROOM_UUID ||
              String(row.type ?? '').trim().toLowerCase() === 'general'
            ) {
              return;
            }
            setRawChatRooms((prev) =>
              prev.map((r) => (String(r.id) === String(row.id) ? row : r))
            );
          } else if (payload.eventType === 'DELETE') {
            const row = payload.old as Record<string, unknown> | undefined;
            if (!row || !isUuid(row.id)) return;
            const deletedId = String(row.id);
            removedRoomIdsRef.current.add(deletedId);
            refreshChatsSeqRef.current += 1;
            loadRoomSeqRef.current[deletedId] = (loadRoomSeqRef.current[deletedId] ?? 0) + 1;
            setRawChatRooms((prev) => prev.filter((r) => String(r.id) !== deletedId));
            setRawChatRoomMembers((prev) => prev.filter((m) => String(m.room_id) !== deletedId));
            setRawMessages((prev) => prev.filter((m) => String(m.room_id) !== deletedId));
            setRoomChatErrors((prev) => {
              if (!prev[deletedId]) return prev;
              const next = { ...prev };
              delete next[deletedId];
              return next;
            });
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'chat_room_members' },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const row = payload.new as Record<string, unknown> | undefined;
            if (!row || !isUuid(row.room_id) || !isUuid(row.user_id)) return;
            const rid = String(row.room_id);
            if (rid.trim() === LEGACY_GENERAL_ROOM_UUID) return;
            const uid = String(row.user_id);
            setRawChatRoomMembers((prev) => {
              if (prev.some((m) => String(m.room_id) === rid && String(m.user_id) === uid)) {
                return prev;
              }
              return [row, ...prev];
            });
            if (uid === currentUserId) {
              removedRoomIdsRef.current.delete(rid);
              void refreshChats();
            }
          } else if (payload.eventType === 'DELETE') {
            const row = payload.old as Record<string, unknown> | undefined;
            if (!row || !isUuid(row.room_id) || !isUuid(row.user_id)) return;
            const rid = String(row.room_id);
            const uid = String(row.user_id);
            setRawChatRoomMembers((prev) =>
              prev.filter((r) => !(String(r.room_id) === rid && String(r.user_id) === uid))
            );
            if (uid === currentUserId) {
              removedRoomIdsRef.current.add(rid);
              refreshChatsSeqRef.current += 1;
              loadRoomSeqRef.current[rid] = (loadRoomSeqRef.current[rid] ?? 0) + 1;
              setRawChatRooms((prev) => prev.filter((r) => String(r.id) !== rid));
              setRawMessages((prev) => prev.filter((m) => String(m.room_id) !== rid));
              setRoomChatErrors((prev) => {
                if (!prev[rid]) return prev;
                const next = { ...prev };
                delete next[rid];
                return next;
              });
            }
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'site_reports' },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const nextRow = payload.new as Record<string, unknown> | undefined;
            if (!nextRow || !nextRow.id) return;
            setRawSiteReports((prev) =>
              prev.some((r) => String(r.id) === String(nextRow.id))
                ? prev
                : [nextRow, ...prev]
            );
          } else if (payload.eventType === 'UPDATE') {
            const nextRow = payload.new as Record<string, unknown> | undefined;
            if (!nextRow || !nextRow.id) return;
            setRawSiteReports((prev) =>
              prev.map((r) => (String(r.id) === String(nextRow.id) ? nextRow : r))
            );
          } else if (payload.eventType === 'DELETE') {
            const oldRow = payload.old as Record<string, unknown> | undefined;
            if (!oldRow || !oldRow.id) return;
            setRawSiteReports((prev) =>
              prev.filter((r) => String(r.id) !== String(oldRow.id))
            );
          }
        }
      )
      .subscribe((status) => {
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          needsResyncAfterDisconnect = true;
        } else if (status === 'SUBSCRIBED' && needsResyncAfterDisconnect) {
          needsResyncAfterDisconnect = false;
          void refreshChats();
        }
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [currentUserId, refreshProfiles, refreshChats]);

  // Refresh public profiles periodically & on tab focus (reads public_profiles only)
  useEffect(() => {
    if (!currentUserId) return;
    let lastRefreshAt = Date.now();

    const maybeRefresh = (minGapMs: number) => {
      if (document.visibilityState !== 'visible') return;
      const now = Date.now();
      if (now - lastRefreshAt < minGapMs) return;
      lastRefreshAt = now;
      void refreshProfiles();
    };

    const intervalId = window.setInterval(() => maybeRefresh(60_000), 120_000);
    const onVisibility = () => maybeRefresh(30_000);
    const onFocus = () => maybeRefresh(30_000);

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', onFocus);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', onFocus);
    };
  }, [currentUserId, refreshProfiles]);

  // Derived maps & normalized domain lists
  const casesCountByAuthor = useMemo(() => {
    const map = new Map<string, number>();
    rawCases.forEach((c) => {
      const aid = c.author_id ? String(c.author_id) : '';
      if (aid) map.set(aid, (map.get(aid) ?? 0) + 1);
    });
    return map;
  }, [rawCases]);

  const platformUsers = useMemo<PlatformUser[]>(() => {
    const list = rawProfiles.map((r) => mapProfileRow(r, casesCountByAuthor));

    if (session?.user && !list.some((u) => u.id === session.user.id)) {
      const fb = buildFallbackProfileFromAuth(session.user);
      list.unshift({
        id: fb.id,
        username: fb.username,
        name: fb.name,
        role: fb.senderRole,
        city: fb.city,
        level: 1,
        rankTitle: 'Стажёр',
        casesCount: casesCountByAuthor.get(fb.id) ?? 0,
        bio: fb.bio ?? '',
        skills: fb.senderRole ? [fb.senderRole] : [],
        avatarUrl: safeMediaUrl(fb.avatarUrl) || undefined,
        bannerUrl: safeMediaUrl(fb.bannerUrl) || undefined,
        badges: fb.badges ?? [],
        isVerified: Boolean(fb.isVerified),
        customBadge: fb.customBadge || undefined,
        accountRole: fb.accountRole ?? 'member',
        isPro: Boolean(fb.isPro),
        portfolioUrl: fb.portfolioUrl || undefined,
        telegramUrl: normalizeTelegramUrl(fb.telegramUrl),
        whatsapp: fb.whatsapp || undefined,
        monthlyGoal: fb.monthlyGoal ?? 300000,
        defaultNiche: fb.defaultNiche,
        language: fb.language,
        online: true,
      });
    }
    return list;
  }, [rawProfiles, casesCountByAuthor, session]);

  const profileMap = useMemo(() => {
    const map = new Map<string, PlatformUser>();
    platformUsers.forEach((u) => map.set(u.id, u));
    return map;
  }, [platformUsers]);

  const profileMapRef = useRef(profileMap);
  profileMapRef.current = profileMap;

  const profile = useMemo<UserProfile>(() => {
    if (!session?.user) {
      return {
        id: '',
        name: '',
        username: '',
        city: '',
        avatarUrl: '',
        bannerUrl: '',
        badges: [],
        isVerified: false,
        customBadge: '',
        accountRole: 'member',
        isAdmin: false,
        isPro: false,
        joinedLabel: '',
        senderRole: '',
        portfolioUrl: '',
        telegramUrl: '',
        monthlyGoal: 300000,
        defaultNiche: 'all',
        language: 'ru',
      };
    }
    const cloud = profileMap.get(session.user.id);
    const fallback = buildFallbackProfileFromAuth(session.user);
    if (!cloud) return fallback;
    const isAdminFlag = Boolean(
      cloud.isAdmin === true ||
        cloud.accountRole === 'admin' ||
        (session.user.email ?? '').trim().toLowerCase() === ADMIN_EMAIL
    );
    return {
      id: cloud.id,
      email: session.user.email,
      name: cloud.name || fallback.name,
      username: cloud.username || fallback.username,
      city: cloud.city || fallback.city,
      avatarUrl: cloud.avatarUrl ?? fallback.avatarUrl ?? '',
      bannerUrl: cloud.bannerUrl ?? fallback.bannerUrl ?? '',
      badges: cloud.badges ?? [],
      isVerified: Boolean(cloud.isVerified ?? cloud.badges?.includes('verified')),
      customBadge: cloud.customBadge ?? '',
      accountRole: cloud.accountRole ?? (isAdminFlag ? 'admin' : 'member'),
      isAdmin: isAdminFlag,
      isPro: Boolean(cloud.isPro),
      subscriptionTier: cloud.subscriptionTier ?? (cloud.isPro ? 'pro' : 'free'),
      level: cloud.level,
      xp: cloud.xp,
      joinedLabel: fallback.joinedLabel,
      senderRole: cloud.role || fallback.senderRole,
      portfolioUrl: cloud.portfolioUrl ?? fallback.portfolioUrl ?? '',
      telegramUrl: cloud.telegramUrl ?? fallback.telegramUrl ?? '',
      whatsapp: cloud.whatsapp ?? fallback.whatsapp ?? '',
      bio: cloud.bio ?? fallback.bio ?? '',
      monthlyGoal: cloud.monthlyGoal ?? fallback.monthlyGoal ?? 300000,
      defaultNiche: cloud.defaultNiche ?? fallback.defaultNiche ?? 'all',
      language: cloud.language ?? fallback.language ?? 'ru',
      passwordChangedAt: cloud.passwordChangedAt,
    };
  }, [session, profileMap]);

  // UI-only admin hint; real authorization is always enforced by PostgreSQL RLS / private.is_admin() and server routes.
  const isAdmin = useMemo(() => {
    const authEmail = (session?.user?.email ?? '').trim().toLowerCase();
    return authEmail === ADMIN_EMAIL || Boolean(profile.isAdmin);
  }, [session?.user?.email, profile.isAdmin]);

  const allCases = useMemo<CaseStudy[]>(
    () =>
      rawCases.map((row) => {
        const mapped = mapCaseRow(row, profileMap, currentUserId);
        return {
          ...mapped,
          isHidden: Boolean(mapped.isHidden || hiddenCaseIds.includes(mapped.id)),
        };
      }),
    [rawCases, profileMap, currentUserId, hiddenCaseIds]
  );

  const allArticles = useMemo<Article[]>(
    () => rawArticles.map((row) => mapArticleRow(row, profileMap, currentUserId)),
    [rawArticles, profileMap, currentUserId]
  );

  const membersByRoom = useMemo(() => {
    const map = new Map<string, Set<string>>();
    rawChatRoomMembers.forEach((row) => {
      const rId = typeof row.room_id === 'string' ? row.room_id.trim() : '';
      const uId = typeof row.user_id === 'string' ? row.user_id.trim() : '';
      if (!isUuid(rId) || !isUuid(uId)) return;
      if (!map.has(rId)) map.set(rId, new Set<string>());
      map.get(rId)!.add(uId);
    });
    return map;
  }, [rawChatRoomMembers]);

  // Secondary client-side visibility set matching RLS rules; real isolation is enforced by PostgreSQL RLS.
  const accessibleRoomIds = useMemo(() => {
    const ids = new Set<string>();
    rawChatRooms.forEach((row) => {
      const roomId = typeof row.id === 'string' ? row.id.trim() : '';
      if (!isUuid(roomId) || removedRoomIdsRef.current.has(roomId)) return;
      const rawType = typeof row.type === 'string' ? row.type.trim().toLowerCase() : '';
      const memberSet = membersByRoom.get(roomId) ?? new Set<string>();

      if (rawType === 'general' || roomId === LEGACY_GENERAL_ROOM_UUID) {
        return;
      }
      if (rawType === 'support') {
        const supportUserId = isUuid(row.support_user_id) ? row.support_user_id : undefined;
        if (!supportUserId) return;
        if (isAdmin || supportUserId === currentUserId || memberSet.has(currentUserId)) {
          ids.add(roomId);
        }
        return;
      }
      if (rawType === 'dm' || rawType === 'group') {
        if (currentUserId && memberSet.has(currentUserId)) {
          ids.add(roomId);
        }
      }
    });
    return ids;
  }, [rawChatRooms, membersByRoom, currentUserId, isAdmin]);

  const roomMessages = useMemo<Record<string, RealtimeChatMessage[]>>(() => {
    const grouped: Record<string, RealtimeChatMessage[]> = {};
    rawMessages.forEach((row) => {
      const msg = mapMessageRow(row, profileMap, currentUserId);
      if (!msg || !accessibleRoomIds.has(msg.roomId)) return;
      if (!grouped[msg.roomId]) grouped[msg.roomId] = [];
      grouped[msg.roomId].push(msg);
    });
    Object.keys(grouped).forEach((roomId) => {
      grouped[roomId].sort(
        (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      );
    });
    return grouped;
  }, [rawMessages, profileMap, currentUserId, accessibleRoomIds]);

  const chatRooms = useMemo<ChatRoom[]>(() => {
    const roomMap = new Map<string, ChatRoom>();

    rawChatRooms.forEach((row) => {
      const roomId = typeof row.id === 'string' ? row.id.trim() : '';
      if (!isUuid(roomId) || !accessibleRoomIds.has(roomId)) return;

      const rawType = typeof row.type === 'string' ? row.type.trim().toLowerCase() : '';
      if (
        rawType !== 'dm' &&
        rawType !== 'group' &&
        rawType !== 'support'
      ) {
        return;
      }

      const createdAt =
        typeof row.created_at === 'string' && row.created_at
          ? row.created_at
          : new Date().toISOString();
      const memberSet = membersByRoom.get(roomId) ?? new Set<string>();
      const memberIds = Array.from(memberSet);

      if (rawType === 'support') {
        const supportUserId = isUuid(row.support_user_id) ? row.support_user_id : undefined;
        if (!supportUserId) return;
        const ownerUser = profileMap.get(supportUserId);
        const isOwnSupport = supportUserId === currentUserId;
        roomMap.set(roomId, {
          id: roomId,
          type: 'support',
          name:
            isAdmin && !isOwnSupport
              ? ownerUser?.name ?? `Пользователь ${supportUserId.slice(0, 6)}`
              : 'Поддержка',
          description:
            isAdmin && !isOwnSupport
              ? ownerUser?.username
                ? `@${ownerUser.username}`
                : undefined
              : 'Прямой канал связи с командой VesperX',
          supportUserId,
          peerUser: isAdmin && !isOwnSupport ? ownerUser : undefined,
          avatarUrl: isAdmin && !isOwnSupport ? ownerUser?.avatarUrl : undefined,
          memberIds: memberIds.length > 0 ? memberIds : [supportUserId],
          createdBy: isUuid(row.created_by) ? row.created_by : supportUserId,
          createdAt,
        });
        return;
      }

      if (rawType === 'dm') {
        if (!currentUserId || !memberSet.has(currentUserId)) return;
        const peerId = memberIds.find((id) => id !== currentUserId);
        const peerUser = peerId ? profileMap.get(peerId) : undefined;
        roomMap.set(roomId, {
          id: roomId,
          type: 'dm',
          name:
            peerUser?.name ??
            (typeof row.name === 'string' && row.name.trim() ? row.name.trim() : 'Личный чат'),
          dmKey: typeof row.dm_key === 'string' ? row.dm_key : undefined,
          peerUser,
          memberIds,
          avatarUrl: peerUser?.avatarUrl,
          createdBy: isUuid(row.created_by) ? row.created_by : undefined,
          createdAt,
        });
        return;
      }

      // group: require explicit membership
      if (!currentUserId || !memberSet.has(currentUserId)) return;
      roomMap.set(roomId, {
        id: roomId,
        type: 'group',
        name:
          typeof row.name === 'string' && row.name.trim()
            ? row.name.trim()
            : 'Групповой чат',
        description: typeof row.description === 'string' ? row.description : undefined,
        avatarUrl: safeMediaUrl(typeof row.avatar_url === 'string' ? row.avatar_url : undefined),
        memberIds,
        createdBy: isUuid(row.created_by) ? row.created_by : undefined,
        createdAt,
      });
    });

    const enriched = Array.from(roomMap.values()).map((room) => {
      const msgs = roomMessages[room.id] ?? [];
      const lastMsg = msgs[msgs.length - 1];
      return {
        ...room,
        lastMessageText: lastMsg
          ? lastMsg.content || (lastMsg.attachments?.length ? 'Вложение' : '')
          : undefined,
        lastMessageAt: lastMsg?.createdAt ?? room.createdAt,
      };
    });

    return enriched.sort((a, b) => {
      if (a.type === 'support' && b.type !== 'support') return -1;
      if (b.type === 'support' && a.type !== 'support') return 1;
      const aTs = new Date(a.lastMessageAt ?? a.createdAt).getTime();
      const bTs = new Date(b.lastMessageAt ?? b.createdAt).getTime();
      return bTs - aTs;
    });
  }, [rawChatRooms, membersByRoom, accessibleRoomIds, roomMessages, profileMap, currentUserId, isAdmin]);

  const friendUsernames = useMemo(
    () =>
      friendIds
        .map((id) => profileMap.get(id)?.username)
        .filter((u): u is string => Boolean(u)),
    [friendIds, profileMap]
  );

  const rankInfo = useMemo(() => {
    const mergedDeals: Record<string, DealRecord> = { ...workspace.deals };
    allCases
      .filter((c) => c.authorId === currentUserId)
      .forEach((c) => {
        const key = `cloud-case-${c.id}`;
        const alreadyTracked = Object.values(mergedDeals).some(
          (d) => d.liveUrl && d.liveUrl === c.liveUrl
        );
        if (!alreadyTracked) {
          mergedDeals[key] = {
            businessId: key,
            clientName: c.clientName,
            city: c.city,
            nicheLabel: c.nicheLabel,
            stage: 'completed',
            amount: c.checkAmount,
            updatedAt: c.completedAt ?? new Date().toISOString(),
            completedAt: c.completedAt ?? new Date().toISOString(),
            liveUrl: c.liveUrl,
            xpAwarded: XP_PER_VERIFIED_SITE,
          };
        }
      });
    const hasCloudXp = typeof profile.xp === 'number' && Number.isFinite(profile.xp) && profile.xp >= 0;
    const hasCloudLevel = typeof profile.level === 'number' && Number.isFinite(profile.level) && profile.level >= 1;
    const override =
      hasCloudXp || (hasCloudLevel && profile.level! > 1)
        ? {
            xp: hasCloudXp ? profile.xp : undefined,
            level: hasCloudLevel ? profile.level : undefined,
          }
        : undefined;
    return computeRankAndIncome(mergedDeals, workspace.bonusXp, override);
  }, [allCases, currentUserId, workspace.deals, workspace.bonusXp, profile.xp, profile.level]);

  const companyByIdMap = useMemo(() => {
    const map = new Map<string, Business>();
    companies.forEach((b) => map.set(b.id, b));
    return map;
  }, [companies]);

  const siteReports = useMemo<SiteReport[]>(() => {
    return rawSiteReports.map((r) => {
      const companyId = String(r.company_id ?? '');
      const userId = String(r.user_id ?? '');
      const company = companyByIdMap.get(companyId);
      const reporter = profileMap.get(userId);
      const rawStatus = String(r.status ?? 'pending').toLowerCase();
      const status: SiteReport['status'] =
        rawStatus === 'approved'
          ? 'approved'
          : rawStatus === 'rejected'
            ? 'rejected'
            : 'pending';
      return {
        id: String(r.id ?? `sr-${companyId}-${userId}`),
        companyId,
        companyName: company?.name ?? (r.company_name ? String(r.company_name) : undefined),
        companyCity: company?.city ?? (r.company_city ? String(r.company_city) : undefined),
        userId,
        reporterUsername: reporter?.username,
        reportedUrl: String(r.reported_url ?? ''),
        status,
        createdAt: String(r.created_at ?? new Date().toISOString()),
      };
    });
  }, [rawSiteReports, companyByIdMap, profileMap]);

  const supportTickets = useMemo<SupportTicket[]>(() => {
    return rawSupportTickets
      .map((r) => mapSupportTicketRow(r, profileMap))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [rawSupportTickets, profileMap]);

  // Credit +3 bonus contact reveals once whenever user's submitted site report becomes approved
  useEffect(() => {
    if (!currentUserId || siteReports.length === 0) return;
    const newlyApproved = siteReports.filter(
      (rep) =>
        rep.userId === currentUserId &&
        rep.status === 'approved' &&
        !workspace.rewardedReportIds.includes(rep.id)
    );
    if (newlyApproved.length === 0) return;

    const newIds = newlyApproved.map((r) => r.id);
    const totalBonus = newlyApproved.length * BONUS_REVEALS_SITE_REPORT;
    setWorkspace((prev) => ({
      ...prev,
      bonusContactReveals: (prev.bonusContactReveals || 0) + totalBonus,
      rewardedReportIds: Array.from(new Set([...(prev.rewardedReportIds || []), ...newIds])),
    }));
  }, [currentUserId, siteReports, workspace.rewardedReportIds]);

  const contactQuota = useMemo<ContactQuotaSummary>(() => {
    const today = getLocalDateKey();
    const usedToday =
      workspace.contactQuotaDate === today ? workspace.usedContactIdsToday.length : 0;
    const bonusAvailable = Math.max(0, workspace.bonusContactReveals || 0);
    const isUnlimited = Boolean(profile.isPro || isAdmin);
    const baseRemaining = Math.max(0, BASE_DAILY_CONTACT_LIMIT - usedToday);
    return {
      baseLimit: BASE_DAILY_CONTACT_LIMIT,
      usedToday,
      bonusAvailable,
      remainingToday: isUnlimited ? 999 : baseRemaining + bonusAvailable,
      isUnlimited,
      unlockedIds: workspace.unlockedContactIds,
    };
  }, [
    workspace.contactQuotaDate,
    workspace.usedContactIdsToday,
    workspace.bonusContactReveals,
    workspace.unlockedContactIds,
    profile.isPro,
    isAdmin,
  ]);

  // 4. Auth actions
  const signInWithEmail = useCallback(async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      if (error.message.toLowerCase().includes('invalid login')) {
        return { error: 'Неверный email или пароль.' };
      }
      if (error.message.toLowerCase().includes('email not confirmed')) {
        return { error: 'Подтвердите email по ссылке из письма, затем войдите.' };
      }
      return { error: error.message };
    }
    if (data.session) {
      triggerAuthSplash();
    }
    return {};
  }, [triggerAuthSplash]);

  const signUpWithEmail = useCallback(
    async (params: {
      email: string;
      password: string;
      name: string;
      username?: string;
      city?: string;
      specialization?: string;
    }) => {
      const explicitUsername = params.username ? normalizeUsername(params.username) : '';
      let cleanUsername = explicitUsername;

      if (explicitUsername) {
        const { data: taken } = await supabase
          .from('public_profiles')
          .select('id')
          .eq('username', explicitUsername)
          .maybeSingle();

        if (taken) {
          return { error: `Никнейм @${explicitUsername} уже занят — выберите другой.` };
        }
      } else {
        const emailPrefix = normalizeUsername(params.email.split('@')[0] ?? '');
        const baseCandidate =
          emailPrefix.length >= 3 ? emailPrefix.slice(0, 18) : `${emailPrefix || 'user'}_vx`;

        const { data: taken } = await supabase
          .from('public_profiles')
          .select('id')
          .eq('username', baseCandidate)
          .maybeSingle();

        cleanUsername = taken
          ? `${baseCandidate.slice(0, 18)}_${Math.random().toString(36).slice(2, 6)}`
          : baseCandidate;
      }

      const resolvedCity = params.city?.trim() || 'Россия';
      const resolvedSpecialization = params.specialization?.trim() || 'Специалист';

      const { data, error } = await supabase.auth.signUp({
        email: params.email,
        password: params.password,
        options: {
          emailRedirectTo: window.location.origin,
          data: {
            name: params.name,
            full_name: params.name,
            username: cleanUsername,
            city: resolvedCity,
            specialization: resolvedSpecialization,
            role: resolvedSpecialization,
            monthly_goal: 300000,
          },
        },
      });

      if (error) {
        if (error.message.toLowerCase().includes('already registered')) {
          return { error: 'Пользователь с этим Email уже зарегистрирован.' };
        }
        return { error: error.message };
      }

      if (data.user) {
        let profileRes = await upsertProfileResilient({
          id: data.user.id,
          username: cleanUsername,
          name: params.name,
          city: resolvedCity,
          specialization: resolvedSpecialization,
          badges: [],
          monthlyGoal: 300000,
          accountRole:
            params.email.trim().toLowerCase() === ADMIN_EMAIL ? 'admin' : 'member',
          level: 1,
        });

        if (
          !explicitUsername &&
          profileRes.error &&
          profileRes.error.includes('уже занят')
        ) {
          const fallbackUnique = `${cleanUsername.slice(0, 18)}_${data.user.id.slice(0, 4)}`;
          profileRes = await upsertProfileResilient({
            id: data.user.id,
            username: fallbackUnique,
            name: params.name,
            city: resolvedCity,
            specialization: resolvedSpecialization,
            badges: [],
            monthlyGoal: 300000,
            accountRole:
              params.email.trim().toLowerCase() === ADMIN_EMAIL ? 'admin' : 'member',
            level: 1,
          });
        }

        if (profileRes.error && data.session) {
          return { error: profileRes.error };
        }
      }

      if (!data.session) {
        return { needsEmailConfirmation: true };
      }
      triggerAuthSplash();
      return {};
    },
    [triggerAuthSplash]
  );

  const signInWithTelegram = useCallback(
    async (user: TelegramAuthUser): Promise<{ error?: string }> => {
      try {
        const response = await fetch('/api/auth/telegram', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(user),
        });

        const payload = (await response.json().catch(() => ({}))) as {
          error?: string;
          session?: { access_token?: string; refresh_token?: string };
          token_hash?: string;
        };

        if (!response.ok) {
          return {
            error:
              payload.error ||
              'Не удалось выполнить вход через Telegram. Попробуйте ещё раз.',
          };
        }

        if (payload.session?.access_token && payload.session?.refresh_token) {
          const { error: sessionErr } = await supabase.auth.setSession({
            access_token: payload.session.access_token,
            refresh_token: payload.session.refresh_token,
          });
          if (sessionErr) {
            return {
              error: 'Не удалось сохранить сессию входа. Попробуйте ещё раз.',
            };
          }
          triggerAuthSplash();
          return {};
        }

        if (payload.token_hash) {
          const { error: otpErr } = await supabase.auth.verifyOtp({
            token_hash: payload.token_hash,
            type: 'magiclink',
          });
          if (otpErr) {
            return {
              error: 'Не удалось подтвердить сессию Telegram. Попробуйте ещё раз.',
            };
          }
          triggerAuthSplash();
          return {};
        }

        return {
          error: 'Сервер не вернул данные сессии. Попробуйте ещё раз.',
        };
      } catch {
        return {
          error: 'Не удалось связаться с сервером авторизации. Проверьте подключение и попробуйте снова.',
        };
      }
    },
    [triggerAuthSplash]
  );

  const signInWithOAuth = useCallback(
    async (provider: 'google' | 'github' | 'discord') => {
      if (typeof window !== 'undefined') {
        window.sessionStorage.setItem('vesperx_oauth_pending', '1');
      }
      try {
        const { error } = await supabase.auth.signInWithOAuth({
          provider,
          options: {
            redirectTo: window.location.origin,
          },
        });
        if (error) {
          if (typeof window !== 'undefined') {
            window.sessionStorage.removeItem('vesperx_oauth_pending');
          }
          return { error: error.message };
        }
        return {};
      } catch (err) {
        if (typeof window !== 'undefined') {
          window.sessionStorage.removeItem('vesperx_oauth_pending');
        }
        return {
          error:
            err instanceof Error
              ? err.message
              : 'Ошибка запуска авторизации через внешний сервис.',
        };
      }
    },
    []
  );

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    setSession(null);
    setShowLoginSplash(false);
    setCompanies([]);
    setCompaniesTotalCount(0);
    setRawProfiles([]);
    setFriendIds([]);
    setRawCases([]);
    setRawArticles([]);
    setRawMessages([]);
    setRawChatRooms([]);
    setRawChatRoomMembers([]);
    setChatError(null);
    setRoomChatErrors({});
    refreshChatsSeqRef.current += 1;
    loadRoomSeqRef.current = {};
    removedRoomIdsRef.current.clear();
  }, []);

  const dismissLoginSplash = useCallback(() => setShowLoginSplash(false), []);
  const completePasswordRecovery = useCallback(() => {
    setPasswordRecoveryOpen(false);
    if (typeof window !== 'undefined') {
      const path = window.location.pathname.toLowerCase();
      if (path.startsWith('/reset-password') || window.location.hash.includes('recovery')) {
        window.history.replaceState(null, '', '/');
      }
    }
  }, []);
  const dismissProCeremony = useCallback(() => setProCeremonyTargetName(null), []);

  // 5. Cloud & Community mutations
  const toggleFriend = useCallback(
    async (usernameOrId: string): Promise<{ isNowFriend: boolean; error?: string }> => {
      if (!currentUserId) return { isNowFriend: false, error: 'Нужна авторизация' };

      const targetUser =
        profileMapRef.current.get(usernameOrId) ??
        Array.from(profileMapRef.current.values()).find(
          (u) => u.username.toLowerCase() === usernameOrId.replace(/^@/, '').toLowerCase()
        );

      if (!targetUser || targetUser.id === currentUserId) {
        return { isNowFriend: false, error: 'Пользователь не найден' };
      }

      const targetId = targetUser.id;
      const currentlyFriend = friendIds.includes(targetId);

      setFriendIds((prev) =>
        currentlyFriend ? prev.filter((id) => id !== targetId) : [targetId, ...prev]
      );

      if (currentlyFriend) {
        const { error } = await supabase
          .from('friendships')
          .delete()
          .or(
            `and(user_id.eq.${currentUserId},friend_id.eq.${targetId}),and(user_id.eq.${targetId},friend_id.eq.${currentUserId})`
          );

        if (error) {
          setFriendIds((prev) => [targetId, ...prev]);
          return { isNowFriend: true, error: error.message };
        }
        return { isNowFriend: false };
      }

      let insertErr = (
        await supabase.from('friendships').insert({
          user_id: currentUserId,
          friend_id: targetId,
          status: 'accepted',
        })
      ).error;

      if (insertErr && isSchemaColumnError(insertErr)) {
        insertErr = (
          await supabase.from('friendships').insert({
            user_id: currentUserId,
            friend_id: targetId,
          })
        ).error;
      }

      if (insertErr) {
        setFriendIds((prev) => prev.filter((id) => id !== targetId));
        return { isNowFriend: false, error: insertErr.message };
      }

      return { isNowFriend: true };
    },
    [currentUserId, friendIds]
  );

  const openOrCreateDmRoom = useCallback(
    async (targetUser: PlatformUser): Promise<{ roomId?: string; error?: string }> => {
      if (!currentUserId) return { error: 'Нужна авторизация' };
      if (!isUuid(targetUser?.id)) return { error: 'Некорректный идентификатор пользователя.' };
      if (targetUser.id === currentUserId) {
        return { error: 'Нельзя создать диалог с самим собой.' };
      }

      const { data, error } = await supabase.rpc('get_or_create_dm_room', {
        p_peer_id: targetUser.id,
      });

      if (error) {
        return { error: error.message || 'Не удалось открыть личный чат.' };
      }
      if (!isUuid(data)) {
        return { error: 'Сервер вернул некорректный идентификатор комнаты.' };
      }

      const roomId = data.trim();
      removedRoomIdsRef.current.delete(roomId);
      const refreshRes = await refreshChats();
      if (refreshRes.error) {
        return {
          roomId,
          error: `Чат открыт, но не удалось обновить список чатов: ${refreshRes.error}`,
        };
      }
      return { roomId };
    },
    [currentUserId, refreshChats]
  );

  const openOrCreateSupportRoom = useCallback(
    async (): Promise<{ roomId?: string; error?: string }> => {
      if (!currentUserId) return { error: 'Нужна авторизация' };

      const { data, error } = await supabase.rpc('get_or_create_support_room');
      if (error) {
        return { error: error.message || 'Не удалось открыть чат поддержки.' };
      }
      if (!isUuid(data)) {
        return { error: 'Сервер вернул некорректный идентификатор комнаты поддержки.' };
      }

      const roomId = data.trim();
      removedRoomIdsRef.current.delete(roomId);
      const refreshRes = await refreshChats();
      if (refreshRes.error) {
        return {
          roomId,
          error: `Чат поддержки открыт, но не удалось обновить список чатов: ${refreshRes.error}`,
        };
      }
      return { roomId };
    },
    [currentUserId, refreshChats]
  );

  const createGroupRoom = useCallback(
    async (params: {
      name: string;
      memberIds: string[];
      description?: string;
      avatarUrl?: string;
      avatarFile?: File | null;
    }): Promise<{ roomId?: string; error?: string }> => {
      if (!currentUserId) return { error: 'Нужна авторизация' };
      const cleanName = params.name.trim();
      if (cleanName.length < 2 || cleanName.length > 100) {
        return { error: 'Укажите название группы (от 2 до 100 символов).' };
      }

      let avatarUrl: string | undefined;
      if (params.avatarFile) {
        try {
          avatarUrl = await uploadChatMediaStrict(
            params.avatarFile,
            `groups/${currentUserId}`,
            params.avatarFile.name,
            3 * 1024 * 1024
          );
        } catch (err) {
          return { error: err instanceof Error ? err.message : 'Ошибка загрузки аватара группы' };
        }
      } else if (params.avatarUrl) {
        const trimmedUrl = params.avatarUrl.trim();
        if (/^data:/i.test(trimmedUrl)) {
          return {
            error:
              'Inline base64 Data URL не поддерживается для аватара группы. Загрузите файл в облачное хранилище.',
          };
        }
        avatarUrl = safeMediaUrl(trimmedUrl);
      }

      const cleanMembers = Array.from(
        new Set(params.memberIds.filter((id) => isUuid(id) && id !== currentUserId))
      );

      const { data, error } = await supabase.rpc('create_group_room', {
        p_name: cleanName,
        p_member_ids: cleanMembers,
        p_description: params.description?.trim() || null,
        p_avatar_url: avatarUrl ?? null,
      });

      if (error) {
        return { error: error.message || 'Не удалось создать групповой чат.' };
      }
      if (!isUuid(data)) {
        return { error: 'Сервер вернул некорректный идентификатор группы.' };
      }

      const roomId = data.trim();
      removedRoomIdsRef.current.delete(roomId);
      const refreshRes = await refreshChats();
      if (refreshRes.error) {
        return {
          roomId,
          error: `Группа создана, но не удалось обновить список чатов: ${refreshRes.error}`,
        };
      }
      return { roomId };
    },
    [currentUserId, refreshChats]
  );

  const updateGroupRoom = useCallback(
    async (params: {
      roomId: string;
      name?: string;
      description?: string;
      avatarUrl?: string;
      avatarFile?: File | null;
      addMemberId?: string;
    }): Promise<{ error?: string }> => {
      if (!currentUserId) return { error: 'Нужна авторизация' };
      if (!isUuid(params.roomId)) return { error: 'Некорректный идентификатор группы.' };

      const hasMetadataChange =
        params.name !== undefined ||
        params.description !== undefined ||
        params.avatarUrl !== undefined ||
        Boolean(params.avatarFile);

      if (hasMetadataChange) {
        const cleanName = params.name?.trim();
        if (params.name !== undefined && (!cleanName || cleanName.length < 2 || cleanName.length > 100)) {
          return { error: 'Название группы должно быть от 2 до 100 символов.' };
        }

        let resolvedAvatarUrl: string | null = null;
        if (params.avatarFile) {
          try {
            resolvedAvatarUrl = await uploadChatMediaStrict(
              params.avatarFile,
              `groups/${currentUserId}`,
              params.avatarFile.name,
              3 * 1024 * 1024
            );
          } catch (err) {
            return {
              error: err instanceof Error ? err.message : 'Ошибка загрузки аватара группы',
            };
          }
        } else if (params.avatarUrl !== undefined) {
          const trimmedUrl = params.avatarUrl.trim();
          if (trimmedUrl === '') {
            // Preserve explicit empty string so SQL can distinguish clearing avatar from NULL (unchanged)
            resolvedAvatarUrl = '';
          } else if (/^data:/i.test(trimmedUrl)) {
            return {
              error:
                'Inline base64 Data URL не поддерживается для аватара группы. Загрузите файл в облачное хранилище.',
            };
          } else {
            const safeUrl = safeMediaUrl(trimmedUrl);
            if (!safeUrl || !/^https?:\/\//i.test(safeUrl)) {
              return {
                error: 'Укажите корректный http(s) URL для аватара группы.',
              };
            }
            resolvedAvatarUrl = safeUrl;
          }
        }

        const { error } = await supabase.rpc('update_group_room', {
          p_room_id: params.roomId,
          p_name: params.name !== undefined ? cleanName : null,
          p_description:
            params.description !== undefined ? params.description.trim() : null,
          p_avatar_url: resolvedAvatarUrl,
        });

        if (error) {
          return { error: error.message || 'Не удалось обновить настройки группы.' };
        }
      }

      if (params.addMemberId !== undefined) {
        if (!isUuid(params.addMemberId)) {
          return { error: 'Некорректный идентификатор участника.' };
        }

        const { error } = await supabase.rpc('add_group_member', {
          p_room_id: params.roomId,
          p_user_id: params.addMemberId,
        });

        if (error) {
          return { error: error.message || 'Не удалось добавить участника в группу.' };
        }
      }

      const refreshRes = await refreshChats();
      if (refreshRes.error) {
        return {
          error: `Изменения сохранены, но не удалось обновить список чатов: ${refreshRes.error}`,
        };
      }
      return {};
    },
    [currentUserId, refreshChats]
  );

  const leaveGroupRoom = useCallback(
    async (roomId: string): Promise<{ error?: string }> => {
      if (!currentUserId) return { error: 'Нужна авторизация' };
      if (!isUuid(roomId)) return { error: 'Некорректный идентификатор группы.' };

      const { error } = await supabase.rpc('leave_group_room', {
        p_room_id: roomId,
      });

      if (error) {
        return { error: error.message || 'Не удалось выйти из группы.' };
      }

      removedRoomIdsRef.current.add(roomId);
      refreshChatsSeqRef.current += 1;
      loadRoomSeqRef.current[roomId] = (loadRoomSeqRef.current[roomId] ?? 0) + 1;
      setRawChatRooms((prev) => prev.filter((r) => String(r.id) !== roomId));
      setRawChatRoomMembers((prev) => prev.filter((m) => String(m.room_id) !== roomId));
      setRawMessages((prev) => prev.filter((m) => String(m.room_id) !== roomId));
      setRoomChatErrors((prev) => {
        if (!prev[roomId]) return prev;
        const next = { ...prev };
        delete next[roomId];
        return next;
      });
      setWorkspace((prev) => ({
        ...prev,
        pinnedRoomIds: prev.pinnedRoomIds.filter((id) => id !== roomId),
      }));
      const refreshRes = await refreshChats();
      if (refreshRes.error) {
        return {
          error: `Вы вышли из группы, но не удалось обновить список чатов: ${refreshRes.error}`,
        };
      }
      return {};
    },
    [currentUserId, refreshChats]
  );

  const deleteGroupRoom = useCallback(
    async (roomId: string): Promise<{ error?: string }> => {
      if (!currentUserId) return { error: 'Нужна авторизация' };
      if (!isUuid(roomId)) return { error: 'Некорректный идентификатор группы.' };

      const { error } = await supabase.rpc('delete_group_room', {
        p_room_id: roomId,
      });

      if (error) {
        return { error: error.message || 'Не удалось удалить группу.' };
      }

      removedRoomIdsRef.current.add(roomId);
      refreshChatsSeqRef.current += 1;
      loadRoomSeqRef.current[roomId] = (loadRoomSeqRef.current[roomId] ?? 0) + 1;
      setRawChatRooms((prev) => prev.filter((r) => String(r.id) !== roomId));
      setRawChatRoomMembers((prev) => prev.filter((m) => String(m.room_id) !== roomId));
      setRawMessages((prev) => prev.filter((m) => String(m.room_id) !== roomId));
      setRoomChatErrors((prev) => {
        if (!prev[roomId]) return prev;
        const next = { ...prev };
        delete next[roomId];
        return next;
      });
      setWorkspace((prev) => ({
        ...prev,
        pinnedRoomIds: prev.pinnedRoomIds.filter((id) => id !== roomId),
      }));
      const refreshRes = await refreshChats();
      if (refreshRes.error) {
        return {
          error: `Группа удалена, но не удалось обновить список чатов: ${refreshRes.error}`,
        };
      }
      return {};
    },
    [currentUserId, refreshChats]
  );

  const publishCommunityScript = useCallback(
    async (params: {
      title: string;
      category: 'outreach' | 'objection';
      trigger: string;
      body: string;
      screenshotFile?: File | null;
    }): Promise<{ error?: string }> => {
      if (!currentUserId) return { error: 'Нужна авторизация' };
      if (!params.title.trim() || !params.body.trim()) {
        return { error: 'Заполните название и текст скрипта.' };
      }

      let screenshotUrl: string | undefined;
      if (params.screenshotFile) {
        try {
          screenshotUrl = await uploadMediaOrFallback(
            params.screenshotFile,
            `scripts/${currentUserId}`,
            params.screenshotFile.name,
            3 * 1024 * 1024
          );
        } catch (err) {
          return { error: err instanceof Error ? err.message : 'Ошибка загрузки скриншота' };
        }
      }

      const script: CommunityScript = {
        id: `cscript-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        authorId: currentUserId,
        authorUsername: profile.username || 'member',
        authorName: profile.name || 'Участник',
        category: params.category,
        title: params.title.trim(),
        trigger: params.trigger.trim() || 'Практика участника VesperX',
        body: params.body.trim(),
        screenshotUrl,
        createdAt: new Date().toISOString(),
      };

      try {
        await supabase.from('scripts').insert({
          author_id: currentUserId,
          author_username: script.authorUsername,
          author_name: script.authorName,
          category: script.category,
          title: script.title,
          trigger: script.trigger,
          body: script.body,
          screenshot_url: screenshotUrl ?? null,
        });
      } catch {
        // Persisted locally as fallback when scripts table is absent
      }

      setCommunityScripts((prev) => [script, ...prev]);
      return {};
    },
    [currentUserId, profile.name, profile.username]
  );

  const publishArticle = useCallback(
    async (params: {
      title: string;
      tag: ArticleTag;
      body: string;
      imageFile?: File | null;
      attachmentFile?: File | null;
    }): Promise<{ error?: string }> => {
      if (!currentUserId) return { error: 'Нужна авторизация' };

      let imageUrl: string | null = null;
      let fileUrl: string | null = null;
      let fileName: string | null = null;

      try {
        if (params.imageFile) {
          imageUrl = await uploadMediaOrFallback(
            params.imageFile,
            `articles/${currentUserId}`,
            params.imageFile.name,
            3 * 1024 * 1024
          );
        }
        if (params.attachmentFile) {
          fileUrl = await uploadMediaOrFallback(
            params.attachmentFile,
            `articles/${currentUserId}`,
            params.attachmentFile.name,
            3 * 1024 * 1024
          );
          fileName = params.attachmentFile.name;
        }
      } catch (err) {
        return { error: err instanceof Error ? err.message : 'Ошибка загрузки вложения' };
      }

      const words = params.body.trim().split(/\s+/).filter(Boolean).length;
      const readMinutes = Math.max(1, Math.round(words / 160));

      const payloads: Record<string, unknown>[] = [
        {
          author_id: currentUserId,
          title: params.title.trim(),
          tag: params.tag,
          body: params.body.trim(),
          image_url: imageUrl,
          file_url: fileUrl,
          file_name: fileName,
          read_minutes: readMinutes,
        },
        {
          author_id: currentUserId,
          title: params.title.trim(),
          tag: params.tag,
          content: params.body.trim(),
          image_url: imageUrl,
          file_url: fileUrl,
          file_name: fileName,
          read_minutes: readMinutes,
        },
        {
          author_id: currentUserId,
          title: params.title.trim(),
          tag: params.tag,
          body: params.body.trim(),
          image_url: imageUrl,
          file_url: fileUrl,
          file_name: fileName,
        },
        {
          author_id: currentUserId,
          title: params.title.trim(),
          tag: params.tag,
          content: params.body.trim(),
          image_url: imageUrl,
          file_url: fileUrl,
          file_name: fileName,
        },
      ];

      let lastErr = 'Не удалось опубликовать статью.';
      for (const payload of payloads) {
        const { data, error } = await supabase
          .from('articles')
          .insert(payload)
          .select('*')
          .single();

        if (!error && data) {
          setRawArticles((prev) => [data as Record<string, unknown>, ...prev]);
          return {};
        }
        if (error) {
          lastErr = error.message;
          if (!isSchemaColumnError(error)) {
            return { error: error.message };
          }
        }
      }
      return { error: lastErr };
    },
    [currentUserId]
  );

  const publishCase = useCallback(
    async (params: {
      clientName: string;
      city: string;
      nicheLabel: string;
      format: string;
      duration: string;
      checkAmount: number;
      resultMetric: string;
      liveUrl: string;
      previewFile?: File | null;
      previewImageUrl?: string;
    }): Promise<{ error?: string; previewImageUrl?: string }> => {
      if (!currentUserId) return { error: 'Нужна авторизация' };

      const validUrl = safeHref(params.liveUrl);
      if (!validUrl) {
        return { error: 'Укажите корректную ссылку на сайт (https://...).' };
      }

      let previewImage: string | null = safeMediaUrl(params.previewImageUrl ?? '') || null;
      if (!previewImage && params.previewFile) {
        const avatarBucketRes = await uploadProfileMediaToAvatars(
          params.previewFile,
          currentUserId,
          'case',
          4 * 1024 * 1024
        );
        if (avatarBucketRes.publicUrl) {
          previewImage = avatarBucketRes.publicUrl;
        } else {
          try {
            previewImage = await uploadMediaOrFallback(
              params.previewFile,
              `cases/${currentUserId}`,
              params.previewFile.name,
              4 * 1024 * 1024
            );
          } catch (err) {
            return { error: err instanceof Error ? err.message : 'Ошибка загрузки превью' };
          }
        }
      }

      const payloads: Record<string, unknown>[] = [
        {
          author_id: currentUserId,
          client_name: params.clientName.trim(),
          city: params.city.trim() || profile.city || 'Россия',
          niche_label: params.nicheLabel.trim() || 'Веб-разработка',
          format: params.format.trim() || 'Разработка сайта',
          duration: params.duration.trim() || '14 дней',
          check_amount: Math.max(0, Math.round(params.checkAmount)),
          result_metric: params.resultMetric.trim() || 'Сайт запущен на домене клиента',
          live_url: validUrl,
          preview_image: previewImage,
        },
        {
          author_id: currentUserId,
          client_name: params.clientName.trim(),
          city: params.city.trim() || profile.city || 'Россия',
          niche: params.nicheLabel.trim() || 'Веб-разработка',
          format: params.format.trim() || 'Разработка сайта',
          duration: params.duration.trim() || '14 дней',
          check_amount: Math.max(0, Math.round(params.checkAmount)),
          result_metric: params.resultMetric.trim() || 'Сайт запущен на домене клиента',
          live_url: validUrl,
          image_url: previewImage,
        },
      ];

      let lastErr = 'Не удалось опубликовать кейс.';
      for (const payload of payloads) {
        const { data, error } = await supabase
          .from('cases')
          .insert(payload)
          .select('*')
          .single();

        if (!error && data) {
          setRawCases((prev) => [data as Record<string, unknown>, ...prev]);
          return { previewImageUrl: previewImage ?? undefined };
        }
        if (error) {
          lastErr = error.message;
          if (!isSchemaColumnError(error)) {
            return { error: error.message };
          }
        }
      }

      return { error: lastErr };
    },
    [currentUserId, profile.city]
  );

  const sendRoomMessage = useCallback(
    async (params: {
      roomId: string;
      content: string;
      attachments?: SupportAttachment[];
      companyCard?: ChatCompanyCard;
      audioBlob?: Blob | null;
      audioDuration?: number;
    }): Promise<{ error?: string }> => {
      const lang = profile.language === 'en' ? 'en' : 'ru';
      if (!currentUserId) {
        return { error: lang === 'en' ? 'Sign in required.' : 'Нужна авторизация.' };
      }
      if (!isUuid(params.roomId)) {
        return {
          error:
            lang === 'en'
              ? 'Invalid chat room identifier.'
              : 'Некорректный идентификатор комнаты чата.',
        };
      }

      let audioUrl: string | undefined;
      if (params.audioBlob) {
        try {
          audioUrl = await uploadChatMediaStrict(
            params.audioBlob,
            `voice/${currentUserId}`,
            `voice_${Date.now()}.webm`,
            3 * 1024 * 1024
          );
        } catch (err) {
          return {
            error:
              err instanceof Error
                ? err.message
                : lang === 'en'
                  ? 'Failed to upload voice message.'
                  : 'Не удалось сохранить голосовое.',
          };
        }
      }

      const attachments = params.attachments?.length ? params.attachments : undefined;
      if (attachments?.some((a) => typeof a.dataUrl === 'string' && /^data:/i.test(a.dataUrl.trim()))) {
        return {
          error:
            lang === 'en'
              ? 'Inline base64 attachments are disabled for chats. Upload files to cloud storage.'
              : 'Отправка вложений в формате base64 отключена. Загрузите файл в облачное хранилище.',
        };
      }
      const firstImage = attachments?.find((a) => a.isImage);
      const firstFile = attachments?.find((a) => !a.isImage);

      const encodedContent = encodeMessagePayload({
        text: params.content.trim(),
        audioUrl,
        audioDuration: params.audioDuration,
        attachments,
        companyCard: params.companyCard,
      });

      const normalizedDuration =
        typeof params.audioDuration === 'number' && Number.isFinite(params.audioDuration)
          ? Math.max(0, Math.min(3600, Math.round(params.audioDuration)))
          : null;

      try {
        const { data, error } = await supabase
          .from('messages')
          .insert({
            room_id: params.roomId.trim(),
            sender_id: currentUserId,
            content: encodedContent,
            attachment_url: firstFile?.dataUrl ?? firstImage?.dataUrl ?? null,
            attachment_name: firstFile?.name ?? firstImage?.name ?? null,
            audio_url: audioUrl ?? null,
            audio_duration: normalizedDuration,
          })
          .select('id, room_id, sender_id, content, attachment_url, attachment_name, audio_url, audio_duration, created_at')
          .single();

        if (error) {
          if (error.code === '42501') {
            return {
              error:
                lang === 'en'
                  ? `Permission denied while sending message (${error.message}).`
                  : `Недостаточно прав для отправки сообщения (${error.message}).`,
            };
          }
          if (error.code === '22P02') {
            return {
              error:
                lang === 'en'
                  ? `Invalid chat room identifier (${error.message}).`
                  : `Некорректный идентификатор комнаты чата (${error.message}).`,
            };
          }
          if (error.code === '42P17') {
            return {
              error:
                lang === 'en'
                  ? `Chat security policy error (${error.message}).`
                  : `Ошибка политики доступа чата (${error.message}).`,
            };
          }
          return {
            error:
              error.message ||
              (lang === 'en' ? 'Failed to send message.' : 'Не удалось отправить сообщение.'),
          };
        }

        if (data) {
          const inserted = data as Record<string, unknown>;
          if (!isUuid(inserted.id) || !isUuid(inserted.room_id)) {
            return {
              error:
                lang === 'en'
                  ? 'Server returned an invalid message identifier.'
                  : 'Сервер вернул некорректный идентификатор сообщения.',
            };
          }
          setRawMessages((prev) => {
            if (prev.some((m) => String(m.id) === String(inserted.id))) return prev;
            return [...prev, inserted];
          });
        }
        return {};
      } catch (err) {
        return {
          error:
            err instanceof Error
              ? err.message
              : lang === 'en'
                ? 'Network error while sending message.'
                : 'Ошибка сети при отправке сообщения.',
        };
      }
    },
    [currentUserId, profile.language]
  );

  const updateProfile = useCallback(
    async (patch: Partial<UserProfile>): Promise<{ error?: string }> => {
      if (!currentUserId) return {};

      const nextName = (patch.name ?? profile.name).trim();
      const nextUsername = normalizeUsername(patch.username ?? profile.username) || profile.username;
      const nextCity = (patch.city ?? profile.city).trim();
      const nextRole = (patch.senderRole ?? profile.senderRole).trim();
      const nextPortfolio =
        patch.portfolioUrl !== undefined ? patch.portfolioUrl.trim() : profile.portfolioUrl;
      const rawTelegram =
        patch.telegramUrl !== undefined ? patch.telegramUrl.trim() : (profile.telegramUrl ?? '');
      const nextTelegram = rawTelegram ? (normalizeTelegramUrl(rawTelegram) ?? rawTelegram) : '';
      const nextWhatsapp =
        patch.whatsapp !== undefined ? patch.whatsapp.trim() : (profile.whatsapp ?? '');
      const nextAvatar =
        patch.avatarUrl !== undefined ? patch.avatarUrl.trim() : profile.avatarUrl;
      const nextBanner =
        patch.bannerUrl !== undefined ? patch.bannerUrl.trim() : (profile.bannerUrl ?? '');
      const nextBadges =
        patch.badges !== undefined ? patch.badges : (profile.badges ?? []);
      const nextBio = patch.bio !== undefined ? patch.bio.trim() : profile.bio;
      const nextMonthlyGoal =
        patch.monthlyGoal !== undefined
          ? Math.max(50000, Math.round(patch.monthlyGoal))
          : (profile.monthlyGoal ?? 300000);
      const nextDefaultNiche =
        patch.defaultNiche !== undefined
          ? patch.defaultNiche.trim() || 'all'
          : (profile.defaultNiche ?? 'all');
      const nextLanguage: 'ru' | 'en' =
        patch.language !== undefined
          ? patch.language
          : (profile.language ?? 'ru');

      const res = await upsertProfileResilient({
        id: currentUserId,
        username: nextUsername,
        name: nextName,
        city: nextCity,
        specialization: nextRole,
        avatarUrl: nextAvatar,
        bannerUrl: nextBanner,
        badges: nextBadges,
        isVerified: profile.isVerified,
        customBadge: profile.customBadge,
        accountRole: profile.accountRole,
        isPro: profile.isPro,
        portfolioUrl: nextPortfolio,
        telegramUrl: nextTelegram,
        whatsapp: nextWhatsapp,
        bio: nextBio,
        monthlyGoal: nextMonthlyGoal,
        defaultNiche: nextDefaultNiche,
        language: nextLanguage,
        level: rankInfo.level,
      });

      if (!res.error) {
        // Also persist core identity & public cloud media URLs into auth user metadata
        void supabase.auth.updateUser({
          data: {
            name: nextName,
            full_name: nextName,
            username: nextUsername,
            city: nextCity,
            specialization: nextRole,
            role: nextRole,
            portfolio_url: nextPortfolio,
            telegram_url: nextTelegram,
            whatsapp: nextWhatsapp,
            bio: nextBio ?? '',
            monthly_goal: nextMonthlyGoal,
            default_niche: nextDefaultNiche,
            language: nextLanguage,
            ...(nextAvatar.startsWith('http') ? { avatar_url: nextAvatar } : nextAvatar === '' ? { avatar_url: '' } : {}),
            ...(nextBanner.startsWith('http') ? { banner_url: nextBanner } : nextBanner === '' ? { banner_url: '' } : {}),
          },
        });

        setRawProfiles((prev) => {
          const updatedRow: Record<string, unknown> = {
            ...(prev.find((p) => String(p.id) === currentUserId) ?? {}),
            id: currentUserId,
            username: nextUsername,
            name: nextName,
            full_name: nextName,
            city: nextCity,
            specialization: nextRole,
            role: nextRole,
            avatar_url: nextAvatar || null,
            banner_url: nextBanner || null,
            badges: nextBadges,
            portfolio_url: nextPortfolio || null,
            telegram_url: nextTelegram || null,
            telegram: nextTelegram || null,
            whatsapp: nextWhatsapp || null,
            bio: nextBio || null,
            monthly_goal: nextMonthlyGoal,
            default_niche: nextDefaultNiche,
            language: nextLanguage,
            level: rankInfo.level,
          };
          if (prev.some((p) => String(p.id) === currentUserId)) {
            return prev.map((p) => (String(p.id) === currentUserId ? updatedRow : p));
          }
          return [updatedRow, ...prev];
        });
      }

      return res;
    },
    [currentUserId, profile, rankInfo.level]
  );

  const changePassword = useCallback(
    async (params: {
      currentPassword: string;
      newPassword: string;
    }): Promise<{ error?: string }> => {
      const lang = profile.language === 'en' ? 'en' : 'ru';
      const currentPwd = params.currentPassword;
      const newPwd = params.newPassword;

      if (!currentUserId || !session?.user) {
        return { error: lang === 'en' ? 'Authentication required.' : 'Требуется авторизация.' };
      }

      if (session.user.email && !currentPwd) {
        return {
          error:
            lang === 'en'
              ? 'Please enter your current password.'
              : 'Введите текущий пароль для подтверждения.',
        };
      }

      if (currentPwd && currentPwd === newPwd) {
        return {
          error:
            lang === 'en'
              ? 'New password must be different from your current password.'
              : 'Новый пароль должен отличаться от текущего.',
        };
      }

      // 1. Validate password complexity, 24h cooldown, and last 5 SHA-256 hashes
      const secCheck = await checkPasswordSecurityRules({
        userId: currentUserId,
        newPassword: newPwd,
        enforceCooldown: true,
        fallbackChangedAt: profile.passwordChangedAt,
        lang,
      });
      if (secCheck.error || !secCheck.newHash) {
        return { error: secCheck.error };
      }

      // 2. Verify current password via signInWithPassword while suppressing auth splash
      if (session.user.email && currentPwd) {
        suppressSplashRef.current = true;
        try {
          const { error: verifyErr } = await supabase.auth.signInWithPassword({
            email: session.user.email,
            password: currentPwd,
          });
          if (verifyErr) {
            return {
              error:
                lang === 'en'
                  ? 'Current password is incorrect.'
                  : 'Неверный текущий пароль.',
            };
          }
        } finally {
          suppressSplashRef.current = false;
        }
      }

      // 3. Apply new password via Supabase Auth
      const { error: updateErr } = await supabase.auth.updateUser({ password: newPwd });
      if (updateErr) {
        return { error: updateErr.message };
      }

      // 4. Record SHA-256 hash into password_history and update profiles.password_changed_at
      const { changedAt } = await recordPasswordSecurityChange({
        userId: currentUserId,
        passwordHash: secCheck.newHash,
      });

      setRawProfiles((prev) =>
        prev.map((p) =>
          String(p.id) === currentUserId ? { ...p, password_changed_at: changedAt } : p
        )
      );

      return {};
    },
    [currentUserId, session?.user, profile.language, profile.passwordChangedAt]
  );

  // Admin profile updates go strictly through server-side POST /api/admin/update-user
  const adminUpdateUser = useCallback(
    async (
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
    ): Promise<{ error?: string }> => {
      if (!isAdmin) {
        return { error: 'Доступ разрешён только администраторам VesperX.' };
      }
      const target = profileMapRef.current.get(targetUserId);
      if (!target) return { error: 'Пользователь не найден.' };

      const wasPro = Boolean(target.isPro);

      const requestPatch: { isVerified?: boolean; isPro?: boolean; xp?: number } = {};
      if (typeof patch.isVerified === 'boolean') {
        requestPatch.isVerified = patch.isVerified;
      }
      if (typeof patch.isPro === 'boolean') {
        requestPatch.isPro = patch.isPro;
      }
      if (typeof patch.xp === 'number' && Number.isFinite(patch.xp)) {
        requestPatch.xp = Math.max(0, Math.min(10_000_000, Math.round(patch.xp)));
      }

      if (Object.keys(requestPatch).length === 0) {
        return { error: 'Изменение выбранных полей временно недоступно.' };
      }

      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      const accessToken = sessionData.session?.access_token;
      if (sessionError || !accessToken) {
        return { error: 'Сессия истекла. Войдите в аккаунт снова.' };
      }

      let response: Response;
      try {
        response = await fetch('/api/admin/update-user', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({ targetUserId, patch: requestPatch }),
        });
      } catch {
        return { error: 'Не удалось связаться с сервером. Повторите попытку.' };
      }

      let body: {
        profile?: unknown;
        error?: unknown;
        requestId?: unknown;
        stage?: unknown;
        dbErrorCode?: unknown;
      } | null = null;
      try {
        const parsed: unknown = await response.json();
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          body = parsed as {
            profile?: unknown;
            error?: unknown;
            requestId?: unknown;
            stage?: unknown;
            dbErrorCode?: unknown;
          };
        }
      } catch {
        body = null;
      }

      const requestId =
        (typeof body?.requestId === 'string' && body.requestId.trim()) ||
        response.headers.get('x-request-id') ||
        null;

      if (!response.ok) {
        const stage = typeof body?.stage === 'string' ? body.stage : null;
        const dbErrorCode =
          typeof body?.dbErrorCode === 'string' ? body.dbErrorCode : null;
        console.warn('[admin/update-user] request failed', {
          httpStatus: response.status,
          requestId,
          stage,
          dbErrorCode,
          targetUserId,
        });
        const baseError =
          typeof body?.error === 'string' && body.error.trim()
            ? body.error.trim()
            : `Ошибка сервера (${response.status}).`;
        const diagParts = [
          requestId ? `id: ${requestId}` : '',
          stage ? `stage: ${stage}` : '',
          dbErrorCode ? `code: ${dbErrorCode}` : '',
        ].filter(Boolean);
        return {
          error:
            diagParts.length > 0 ? `${baseError} [${diagParts.join(', ')}]` : baseError,
        };
      }

      const rawProfile = body?.profile;
      if (!rawProfile || typeof rawProfile !== 'object' || Array.isArray(rawProfile)) {
        return { error: 'Сервер вернул некорректный ответ при обновлении профиля.' };
      }

      const cleanRow = stripPrivateProfileFields(rawProfile as Record<string, unknown>);
      if (String(cleanRow.id ?? '') !== targetUserId) {
        return { error: 'Сервер вернул несовпадающий профиль пользователя.' };
      }

      setRawProfiles((prev) => {
        const prevOwn =
          currentUserId && targetUserId === currentUserId
            ? prev.find((row) => String(row.id) === currentUserId)
            : undefined;
        const prevGoalNum = Number(prevOwn?.monthly_goal);
        const preservedGoal =
          prevOwn?.monthly_goal !== null &&
          prevOwn?.monthly_goal !== undefined &&
          prevOwn?.monthly_goal !== '' &&
          Number.isFinite(prevGoalNum) &&
          prevGoalNum >= 50000
            ? Math.round(prevGoalNum)
            : undefined;
        const preservedPwdChangedAt = parseValidIsoTimestamp(prevOwn?.password_changed_at);

        const nextRow: Record<string, unknown> = {
          ...cleanRow,
          ...(preservedGoal !== undefined ? { monthly_goal: preservedGoal } : {}),
          ...(preservedPwdChangedAt ? { password_changed_at: preservedPwdChangedAt } : {}),
        };

        return prev.some((row) => String(row.id) === targetUserId)
          ? prev.map((row) => (String(row.id) === targetUserId ? nextRow : row))
          : [nextRow, ...prev];
      });

      const mismatches: string[] = [];
      if (
        typeof requestPatch.isVerified === 'boolean' &&
        cleanRow.is_verified !== requestPatch.isVerified
      ) {
        mismatches.push('isVerified');
      }
      if (
        typeof requestPatch.isPro === 'boolean' &&
        cleanRow.is_pro !== requestPatch.isPro
      ) {
        mismatches.push('isPro');
      }
      if (typeof requestPatch.xp === 'number') {
        const returnedXp =
          cleanRow.xp !== undefined && cleanRow.xp !== null
            ? Number(cleanRow.xp)
            : NaN;
        if (!Number.isFinite(returnedXp) || Math.round(returnedXp) !== requestPatch.xp) {
          mismatches.push('xp');
        }
      }

      if (mismatches.length > 0) {
        return {
          error: `Сервер не подтвердил сохранение полей: ${mismatches.join(', ')}.`,
        };
      }

      if (!wasPro && Boolean(cleanRow.is_pro)) {
        setProCeremonyTargetName(target.username.replace(/^@+/, ''));
      }

      return {};
    },
    [isAdmin, currentUserId]
  );

  const adminCreateCompany = useCallback(
    async (params: {
      name: string;
      city: string;
      category: string;
      phone: string;
      telegram: string;
      websiteStatus: SiteStatus;
      rating?: number;
      mapUrl?: string;
      logoUrl?: string;
    }): Promise<{ company?: Business; error?: string }> => {
      if (!isAdmin) {
        return { error: 'Доступ разрешён только администраторам VesperX.' };
      }

      const name = params.name.trim();
      const city = params.city.trim() || 'Москва';
      const category = params.category.trim() || 'Локальный бизнес';
      const phone = params.phone.trim();
      const telegram = params.telegram.trim().replace(/^@+/, '');
      const status = params.websiteStatus;
      const ratingNum =
        typeof params.rating === 'number' && Number.isFinite(params.rating)
          ? Math.max(0, Math.min(5, Math.round(params.rating * 10) / 10))
          : 4.8;
      const mapUrl = safeHref(params.mapUrl ?? '') ?? null;
      const logoUrl = safeMediaUrl(params.logoUrl ?? '') ?? null;

      if (!name) {
        return { error: 'Укажите название компании.' };
      }

      const growthPoint =
        status === 'no_site'
          ? 'У компании нет собственного сайта — заявки идут только с карт и звонков.'
          : status === 'broken_site'
            ? 'Текущий сайт работает с ошибками или не открывается с мобильных.'
            : status === 'running_ads'
              ? 'Компания уже вкладывается в рекламу, но посадочная требует усиления конверсии.'
              : status === 'has_site'
                ? 'У компании уже есть рабочий сайт — можно предложить аудит конверсии и доработку отдельных экранов.'
                : 'Сайт устарел и нуждается в современном редизайне под мобильный трафик.';

      const solutionPitch =
        status === 'no_site'
          ? 'Запуск быстрого лендинга или мини-сайта с формой записи в Telegram и WhatsApp.'
          : 'Редизайн ключевых экранов, ускорение загрузки и квиз-форма захвата заявок.';

      const payloads: Record<string, unknown>[] = [
        {
          name,
          city,
          category,
          phone: phone || null,
          telegram: telegram || null,
          rating: ratingNum,
          map_url: mapUrl,
          logo_url: logoUrl,
          website_status: status,
          sources: ['yandex'],
          growth_point: growthPoint,
          solution_pitch: solutionPitch,
          estimated_check: '65 000 ₽',
        },
        {
          name,
          city,
          category,
          phone: phone || null,
          telegram: telegram || null,
          rating: ratingNum,
          map_url: mapUrl,
          image_url: logoUrl,
          website_status: status,
          sources: ['yandex'],
        },
        {
          name,
          city,
          category,
          phone: phone || null,
          telegram: telegram || null,
          rating: ratingNum,
          website_status: status,
          sources: ['yandex'],
        },
        {
          name,
          city,
          niche_label: category,
          phone: phone || null,
          telegram_handle: telegram || null,
          rating: ratingNum,
          status,
        },
        {
          name,
          city,
          category,
          phone: phone || null,
        },
      ];

      let lastErr = 'Не удалось добавить компанию в базу.';
      for (const payload of payloads) {
        const { data, error } = await supabase
          .from('companies')
          .insert(payload)
          .select('*')
          .single();

        if (!error && data) {
          const mapped = mapCompanyRow(data as Record<string, unknown>);
          const enriched: Business = {
            ...mapped,
            logoUrl: mapped.logoUrl ?? logoUrl ?? undefined,
          };
          setCompanies((prev) =>
            prev.some((c) => c.id === enriched.id) ? prev : [enriched, ...prev]
          );
          return { company: enriched };
        }

        if (error) {
          lastErr = error.message;
          if (!isSchemaColumnError(error)) {
            return { error: error.message };
          }
        }
      }

      return { error: lastErr };
    },
    [isAdmin]
  );

  const adminUpdateCompany = useCallback(
    async (
      companyId: string,
      patch: {
        phone?: string;
        telegram?: string;
        rating?: number;
        websiteStatus?: SiteStatus;
        logoUrl?: string;
        mapUrl?: string;
      }
    ): Promise<{ error?: string }> => {
      if (!isAdmin) {
        return { error: 'Доступ разрешён только администраторам VesperX.' };
      }

      const cleanPhone = patch.phone !== undefined ? patch.phone.trim() : undefined;
      const cleanTelegram =
        patch.telegram !== undefined
          ? patch.telegram
              .trim()
              .replace(/^https?:\/\/(www\.)?(t\.me|telegram\.me)\//i, '')
              .replace(/^@+/, '')
              .split(/[/?#]/)[0]
              .trim()
          : undefined;
      const cleanRating =
        patch.rating !== undefined && Number.isFinite(patch.rating)
          ? Math.max(0, Math.min(5, Math.round(patch.rating * 10) / 10))
          : undefined;
      const nextStatus = patch.websiteStatus;
      const hasLogoPatch = patch.logoUrl !== undefined;
      const cleanLogoUrl = hasLogoPatch
        ? (safeMediaUrl(patch.logoUrl ?? '') ?? null)
        : undefined;
      const hasMapPatch = patch.mapUrl !== undefined;
      const cleanMapUrl = hasMapPatch ? (safeHref(patch.mapUrl ?? '') ?? null) : undefined;

      const payloads: Record<string, unknown>[] = [
        {
          ...(cleanPhone !== undefined ? { phone: cleanPhone || null } : {}),
          ...(cleanTelegram !== undefined ? { telegram: cleanTelegram || null } : {}),
          ...(cleanRating !== undefined ? { rating: cleanRating } : {}),
          ...(nextStatus !== undefined ? { website_status: nextStatus } : {}),
          ...(hasLogoPatch ? { logo_url: cleanLogoUrl } : {}),
          ...(hasMapPatch ? { map_url: cleanMapUrl } : {}),
        },
        {
          ...(cleanPhone !== undefined ? { phone: cleanPhone || null } : {}),
          ...(cleanTelegram !== undefined ? { telegram: cleanTelegram || null } : {}),
          ...(cleanRating !== undefined ? { rating: cleanRating } : {}),
          ...(nextStatus !== undefined ? { website_status: nextStatus } : {}),
          ...(hasLogoPatch ? { image_url: cleanLogoUrl } : {}),
        },
        {
          ...(cleanPhone !== undefined ? { phone: cleanPhone || null } : {}),
          ...(cleanTelegram !== undefined ? { telegram: cleanTelegram || null } : {}),
          ...(cleanRating !== undefined ? { rating: cleanRating } : {}),
          ...(nextStatus !== undefined ? { website_status: nextStatus } : {}),
        },
        {
          ...(cleanPhone !== undefined ? { phone: cleanPhone || null } : {}),
          ...(cleanTelegram !== undefined ? { telegram_handle: cleanTelegram || null } : {}),
          ...(cleanRating !== undefined ? { rating: cleanRating } : {}),
          ...(nextStatus !== undefined ? { status: nextStatus } : {}),
        },
      ];

      let lastErr = 'Не удалось обновить компанию.';
      for (const payload of payloads) {
        const { data, error } = await supabase
          .from('companies')
          .update(payload)
          .eq('id', companyId)
          .select('*')
          .maybeSingle();

        if (!error) {
          setCompanies((prev) =>
            prev.map((c) => {
              if (c.id !== companyId) return c;
              if (data) {
                const mapped = mapCompanyRow(data as Record<string, unknown>);
                return {
                  ...mapped,
                  ...(hasLogoPatch ? { logoUrl: mapped.logoUrl ?? cleanLogoUrl ?? undefined } : {}),
                  ...(hasMapPatch ? { mapUrl: mapped.mapUrl ?? cleanMapUrl ?? undefined } : {}),
                };
              }
              return {
                ...c,
                ...(cleanPhone !== undefined ? { phone: cleanPhone } : {}),
                ...(cleanTelegram !== undefined ? { telegramHandle: cleanTelegram } : {}),
                ...(cleanRating !== undefined ? { rating: cleanRating } : {}),
                ...(nextStatus !== undefined ? { status: nextStatus } : {}),
                ...(hasLogoPatch ? { logoUrl: cleanLogoUrl ?? undefined } : {}),
                ...(hasMapPatch ? { mapUrl: cleanMapUrl ?? undefined } : {}),
              };
            })
          );
          return {};
        }

        lastErr = error.message;
        if (!isSchemaColumnError(error)) {
          return { error: error.message };
        }
      }

      return { error: lastErr };
    },
    [isAdmin]
  );

  const adminDeleteCompany = useCallback(
    async (companyId: string): Promise<{ error?: string }> => {
      if (!isAdmin) {
        return { error: 'Доступ разрешён только администраторам VesperX.' };
      }

      const { error } = await supabase
        .from('companies')
        .delete()
        .eq('id', companyId);

      if (error) {
        return { error: error.message };
      }

      setCompanies((prev) => prev.filter((c) => c.id !== companyId));
      return {};
    },
    [isAdmin]
  );

  const adminToggleCaseHidden = useCallback(
    async (caseId: string, hidden: boolean): Promise<{ error?: string }> => {
      if (!isAdmin) {
        return { error: 'Доступ разрешён только администраторам VesperX.' };
      }

      setHiddenCaseIds((prev) =>
        hidden
          ? Array.from(new Set([...prev, caseId]))
          : prev.filter((id) => id !== caseId)
      );

      setRawCases((prev) =>
        prev.map((row) =>
          String(row.id) === caseId ? { ...row, is_hidden: hidden } : row
        )
      );

      const { error } = await supabase
        .from('cases')
        .update({ is_hidden: hidden })
        .eq('id', caseId);

      if (error && !isSchemaColumnError(error)) {
        return { error: error.message };
      }
      return {};
    },
    [isAdmin]
  );

  const refreshSupportTickets = useCallback(async (): Promise<{
    count: number;
    error?: string;
  }> => {
    const res = await supabase
      .from('support_tickets')
      .select('id, user_id, category, subject, message, status, created_at')
      .order('created_at', { ascending: false });

    if (res.error) {
      return { count: 0, error: res.error.message };
    }

    const rows = Array.isArray(res.data) ? (res.data as Record<string, unknown>[]) : [];
    setRawSupportTickets(rows);
    return { count: rows.length };
  }, []);

  const submitSupportTicket = useCallback(
    async (params: {
      category: SupportTicketCategory;
      subject: string;
      message: string;
    }): Promise<{ error?: string }> => {
      if (!currentUserId) {
        return { error: 'Войдите в аккаунт, чтобы отправить обращение.' };
      }
      const subject = params.subject.trim();
      const message = params.message.trim();
      if (subject.length < 3) {
        return { error: 'Укажите короткую тему обращения (от 3 символов).' };
      }
      if (subject.length > 200) {
        return { error: 'Тема обращения слишком длинная (максимум 200 символов).' };
      }
      if (message.length < 5) {
        return { error: 'Опишите проблему или идею подробнее.' };
      }
      if (message.length > 5000) {
        return { error: 'Текст обращения слишком длинный (максимум 5000 символов).' };
      }

      const { data, error } = await supabase
        .from('support_tickets')
        .insert({
          user_id: currentUserId,
          category: params.category,
          subject,
          message,
          status: 'new',
        })
        .select('id, user_id, category, subject, message, status, created_at')
        .single();

      if (error || !data) {
        return {
          error: error?.message ?? 'Обращение не было сохранено. Попробуйте ещё раз.',
        };
      }

      setRawSupportTickets((prev) => [data as Record<string, unknown>, ...prev]);
      return {};
    },
    [currentUserId]
  );

  const adminUpdateSupportTicketStatus = useCallback(
    async (ticketId: string, status: SupportTicketStatus): Promise<{ error?: string }> => {
      if (!isAdmin) {
        return { error: 'Доступ разрешён только администраторам VesperX.' };
      }

      const { data, error } = await supabase
        .from('support_tickets')
        .update({ status })
        .eq('id', ticketId)
        .select('id, status')
        .maybeSingle();

      if (error) {
        return { error: error.message };
      }
      if (!data) {
        return { error: 'Не удалось обновить статус: обращение не найдено или нет прав доступа.' };
      }

      setRawSupportTickets((prev) =>
        prev.map((row) => (String(row.id) === ticketId ? { ...row, status: data.status } : row))
      );
      return {};
    },
    [isAdmin]
  );

  // 5b. Crowd-Radar (+50 XP / +10 XP) & AutoFlow 24/7 bulk insert into public.companies
  const awardBonusXp = useCallback(
    async (deltaXp: number, markReportedCompanyId?: string) => {
      if (deltaXp <= 0) return;

      const nextTotalXp = rankInfo.xp + deltaXp;
      const nextLevel = getLevelFromXp(nextTotalXp);
      const nextRankTitle = getRankTitleForLevel(nextLevel);

      setWorkspace((prev) => ({
        ...prev,
        bonusXp: (prev.bonusXp || 0) + deltaXp,
        reportedWebsiteIds: markReportedCompanyId
          ? Array.from(new Set([...(prev.reportedWebsiteIds || []), markReportedCompanyId]))
          : prev.reportedWebsiteIds || [],
      }));

      if (currentUserId) {
        setRawProfiles((prev) =>
          prev.map((row) =>
            String(row.id) === currentUserId
              ? { ...row, xp: nextTotalXp, level: nextLevel, rank_title: nextRankTitle }
              : row
          )
        );
      }

      if (!currentUserId) return;

      // Best-effort sync level/xp to Supabase profiles without breaking if xp column doesn't exist
      const patchAttempts: Record<string, unknown>[] = [
        { xp: nextTotalXp, level: nextLevel, rank_title: nextRankTitle },
        { level: nextLevel, rank_title: nextRankTitle },
        { level: nextLevel },
      ];
      for (const patch of patchAttempts) {
        const { error } = await supabase
          .from('profiles')
          .update(patch)
          .eq('id', currentUserId);
        if (!error) break;
        if (!isSchemaColumnError(error)) break;
      }
    },
    [currentUserId, rankInfo.xp]
  );

  const incrementCompanyInWork = useCallback(
    async (companyId: string) => {
      if (!companyId) return;
      if (workspace.inWorkTrackedIds.includes(companyId)) return;

      const target = companyByIdMap.get(companyId);
      const nextCount = Math.max(1, (target?.inWorkCount ?? target?.outreachCount ?? 0) + 1);

      setWorkspace((prev) => {
        if (prev.inWorkTrackedIds.includes(companyId)) return prev;
        return {
          ...prev,
          inWorkTrackedIds: [...prev.inWorkTrackedIds, companyId],
        };
      });

      setCompanies((prev) =>
        prev.map((c) =>
          c.id === companyId
            ? { ...c, inWorkCount: nextCount, outreachCount: nextCount }
            : c
        )
      );

      // Persist incremented counter in public.companies (try in_work_count then outreach_count)
      const attempts: Record<string, unknown>[] = [
        { in_work_count: nextCount },
        { outreach_count: nextCount },
      ];
      for (const patch of attempts) {
        const { error } = await supabase
          .from('companies')
          .update(patch)
          .eq('id', companyId);
        if (!error) break;
        if (!isSchemaColumnError(error)) break;
      }
    },
    [companyByIdMap, workspace.inWorkTrackedIds]
  );

  const consumeContactReveal = useCallback(
    (companyId: string): { allowed: boolean; error?: string } => {
      if (!companyId) return { allowed: false, error: 'Компания не выбрана.' };

      const today = getLocalDateKey();
      const alreadyUnlocked =
        workspace.unlockedContactIds.includes(companyId) ||
        (workspace.contactQuotaDate === today &&
          workspace.usedContactIdsToday.includes(companyId));

      if (alreadyUnlocked) {
        void incrementCompanyInWork(companyId);
        return { allowed: true };
      }

      if (profile.isPro || isAdmin) {
        setWorkspace((prev) => ({
          ...prev,
          contactQuotaDate: today,
          unlockedContactIds: Array.from(new Set([...prev.unlockedContactIds, companyId])),
        }));
        void incrementCompanyInWork(companyId);
        return { allowed: true };
      }

      const usedToday =
        workspace.contactQuotaDate === today ? workspace.usedContactIdsToday.length : 0;

      if (usedToday < BASE_DAILY_CONTACT_LIMIT) {
        setWorkspace((prev) => {
          const sameDay = prev.contactQuotaDate === today;
          const prevUsed = sameDay ? prev.usedContactIdsToday : [];
          return {
            ...prev,
            contactQuotaDate: today,
            usedContactIdsToday: Array.from(new Set([...prevUsed, companyId])),
            unlockedContactIds: Array.from(new Set([...prev.unlockedContactIds, companyId])),
          };
        });
        void incrementCompanyInWork(companyId);
        return { allowed: true };
      }

      if ((workspace.bonusContactReveals || 0) > 0) {
        setWorkspace((prev) => ({
          ...prev,
          contactQuotaDate: today,
          bonusContactReveals: Math.max(0, (prev.bonusContactReveals || 0) - 1),
          unlockedContactIds: Array.from(new Set([...prev.unlockedContactIds, companyId])),
        }));
        void incrementCompanyInWork(companyId);
        return { allowed: true };
      }

      return {
        allowed: false,
        error: `Дневной лимит (${BASE_DAILY_CONTACT_LIMIT} открытий) исчерпан. Добавьте компанию (+${BONUS_REVEALS_LEAD} откр.) или сообщите о сайте (+${BONUS_REVEALS_SITE_REPORT} откр.).`,
      };
    },
    [
      incrementCompanyInWork,
      isAdmin,
      profile.isPro,
      workspace.bonusContactReveals,
      workspace.contactQuotaDate,
      workspace.unlockedContactIds,
      workspace.usedContactIdsToday,
    ]
  );

  const submitCrowdLead = useCallback(
    async (
      params: CrowdLeadInput
    ): Promise<{ company?: Business; bonusReveals?: number; xpAwarded?: number; error?: string }> => {
      if (!currentUserId) {
        return { error: 'Войдите в аккаунт, чтобы добавлять компании.' };
      }

      const name = params.name.trim();
      const city = params.city.trim() || 'Москва';
      const niche = params.niche.trim() || 'auto';
      const sphere = params.sphere.trim() || niche;
      const phone = (params.phone ?? '').trim();
      const telegram = (params.telegram ?? '')
        .trim()
        .replace(/^https?:\/\/(www\.)?(t\.me|telegram\.me)\//i, '')
        .replace(/^@+/, '')
        .split(/[/?#]/)[0]
        .trim();
      const whatsapp = (params.whatsapp ?? '').trim();
      const mapUrl = safeHref(params.mapUrl ?? '') ?? null;

      if (name.length < 2) {
        return { error: 'Укажите название компании (минимум 2 символа).' };
      }

      // Prevent duplicate leads by normalized (name + city) or 10-digit phone (local + live Supabase)
      const normName = name.toLowerCase().replace(/[^a-zа-яё0-9]+/gi, '');
      const normCity = city.toLowerCase().replace(/[^a-zа-яё0-9]+/gi, '');
      const normNameCity = `${normName}::${normCity}`;
      const normPhone = phone.replace(/\D/g, '').slice(-10);

      const localDup = companies.find((c) => {
        const cKey = `${c.name.toLowerCase().replace(/[^a-zа-яё0-9]+/gi, '')}::${c.city.toLowerCase().replace(/[^a-zа-яё0-9]+/gi, '')}`;
        if (cKey === normNameCity) return true;
        if (normPhone.length === 10) {
          const cPhone = c.phone.replace(/\D/g, '').slice(-10);
          if (cPhone === normPhone) return true;
        }
        return false;
      });
      if (localDup) {
        return {
          error: `Компания «${localDup.name}» (${localDup.city}) уже есть в базе VesperX.`,
        };
      }

      try {
        const { data: cityRows } = await supabase
          .from('companies')
          .select('id, name, city, phone')
          .ilike('city', city)
          .limit(400);
        if (Array.isArray(cityRows)) {
          const dbDup = cityRows.find((r: Record<string, unknown>) => {
            const rName = String(r.name ?? '').toLowerCase().replace(/[^a-zа-яё0-9]+/gi, '');
            const rCity = String(r.city ?? '').toLowerCase().replace(/[^a-zа-яё0-9]+/gi, '');
            if (`${rName}::${rCity}` === normNameCity) return true;
            if (normPhone.length === 10) {
              const rPhone = String(r.phone ?? '').replace(/\D/g, '').slice(-10);
              if (rPhone === normPhone) return true;
            }
            return false;
          });
          if (dbDup) {
            return {
              error: `Компания «${String(dbDup.name)}» (${String(dbDup.city)}) уже есть в базе платформы.`,
            };
          }
        }
      } catch {
        // Proceed with insert if read query fails cleanly
      }

      const payloads: Record<string, unknown>[] = [
        {
          name,
          city,
          niche,
          category: sphere,
          phone: phone || null,
          telegram: telegram || null,
          whatsapp: whatsapp || phone || null,
          map_url: mapUrl,
          has_website: false,
          website_status: 'no_site',
          sources: ['yandex'],
          rating: 0,
          reviews_count: 0,
          in_work_count: 0,
          growth_point:
            'Компания добавлена участником через Крауд-радар VesperX — у бизнеса нет собственного сайта.',
        },
        {
          name,
          city,
          category: sphere,
          phone: phone || null,
          telegram: telegram || null,
          whatsapp: whatsapp || phone || null,
          map_url: mapUrl,
          has_website: false,
          website_status: 'no_site',
          sources: ['yandex'],
        },
        {
          name,
          city,
          category: sphere,
          phone: phone || null,
          telegram: telegram || null,
          has_website: false,
        },
        {
          name,
          city,
          category: sphere,
          phone: phone || null,
          website_status: 'no_site',
        },
        {
          name,
          city,
          category: sphere,
          phone: phone || null,
        },
      ];

      let lastErr = 'Не удалось сохранить компанию в базе платформы.';
      for (const payload of payloads) {
        const { data, error } = await supabase
          .from('companies')
          .insert(payload)
          .select('*')
          .single();

        if (!error && data) {
          const mapped = mapCompanyRow(data as Record<string, unknown>);
          const normalized: Business = {
            ...mapped,
            hasWebsite: false,
            status: 'no_site',
          };
          setCompanies((prev) =>
            prev.some((c) => c.id === normalized.id)
              ? prev
              : [...prev, normalized].sort(compareBusinessesByDefaultPriority)
          );
          setWorkspace((prev) => ({
            ...prev,
            bonusContactReveals: (prev.bonusContactReveals || 0) + BONUS_REVEALS_LEAD,
          }));
          await awardBonusXp(XP_PER_CROWD_LEAD);
          return {
            company: normalized,
            bonusReveals: BONUS_REVEALS_LEAD,
            xpAwarded: XP_PER_CROWD_LEAD,
          };
        }

        if (error) {
          lastErr = error.message;
          if (!isSchemaColumnError(error)) {
            return { error: error.message };
          }
        }
      }

      return { error: lastErr };
    },
    [awardBonusXp, companies, currentUserId]
  );

  const markCompanyHasWebsiteInDb = useCallback(
    async (companyId: string, normalizedUrl: string): Promise<{ error?: string }> => {
      const payloads: Record<string, unknown>[] = [
        { has_website: true, website_url: normalizedUrl, website_status: 'has_site' },
        { has_website: true, website: normalizedUrl, website_status: 'has_site' },
        { has_website: true, website_url: normalizedUrl },
        { has_website: true },
        { website_status: 'has_site', website_url: normalizedUrl },
        { status: 'has_site' },
      ];

      let lastErr = 'Не удалось обновить статус сайта в базе платформы.';
      for (const payload of payloads) {
        const { error } = await supabase
          .from('companies')
          .update(payload)
          .eq('id', companyId);

        if (!error) {
          setCompanies((prev) =>
            prev.map((c) =>
              c.id === companyId
                ? { ...c, hasWebsite: true, status: 'has_site', currentUrl: normalizedUrl }
                : c
            )
          );
          return {};
        }
        lastErr = error.message;
        if (!isSchemaColumnError(error)) {
          return { error: error.message };
        }
      }
      return { error: lastErr };
    },
    []
  );

  const reportCompanyWebsite = useCallback(
    async (
      companyId: string,
      rawWebsiteUrl: string
    ): Promise<{
      autoApproved?: boolean;
      pendingApproval?: boolean;
      bonusReveals?: number;
      xpAwarded?: number;
      normalizedUrl?: string;
      cleanDomain?: string;
      error?: string;
    }> => {
      if (!currentUserId) {
        return { error: 'Войдите в аккаунт, чтобы отправлять репорты о сайтах.' };
      }

      const check = validateReportWebsiteDomain(rawWebsiteUrl);
      if (!check.valid || !check.cleanDomain || !check.normalizedUrl) {
        return { error: check.error ?? 'Некорректная ссылка на сайт.' };
      }

      const { cleanDomain, normalizedUrl } = check;

      // Prevent duplicate pending/approved submission from same user for this company
      const alreadySubmittedByMe = siteReports.some(
        (r) =>
          r.companyId === companyId &&
          r.userId === currentUserId &&
          r.status !== 'rejected'
      );
      if (alreadySubmittedByMe) {
        return {
          error: 'Вы уже отправили сайт для этой компании — репорт ожидает подтверждения.',
        };
      }

      const { data: insertedReport, error: insertErr } = await supabase
        .from('site_reports')
        .insert({
          company_id: companyId,
          user_id: currentUserId,
          reported_url: cleanDomain,
          status: 'pending',
        })
        .select('*')
        .single();

      if (insertErr) {
        return {
          error: `Не удалось сохранить репорт в site_reports: ${insertErr.message}`,
        };
      }

      if (insertedReport) {
        setRawSiteReports((prev) => [insertedReport as Record<string, unknown>, ...prev]);
      }

      // Check 2-user consensus for the same cleanDomain on this company
      const { data: matchingReports } = await supabase
        .from('site_reports')
        .select('*')
        .eq('company_id', companyId)
        .eq('reported_url', cleanDomain)
        .neq('status', 'rejected');

      const distinctReporters = new Set<string>(
        (Array.isArray(matchingReports) ? matchingReports : []).map((r: Record<string, unknown>) =>
          String(r.user_id ?? '')
        )
      );
      distinctReporters.add(currentUserId);

      if (distinctReporters.size >= 2) {
        const updateDb = await markCompanyHasWebsiteInDb(companyId, normalizedUrl);
        if (updateDb.error) {
          return { error: updateDb.error };
        }

        await supabase
          .from('site_reports')
          .update({ status: 'approved' })
          .eq('company_id', companyId)
          .eq('reported_url', cleanDomain)
          .neq('status', 'rejected');

        setRawSiteReports((prev) =>
          prev.map((r) =>
            String(r.company_id) === companyId &&
            String(r.reported_url) === cleanDomain &&
            String(r.status) !== 'rejected'
              ? { ...r, status: 'approved' }
              : r
          )
        );

        const insertedId = insertedReport ? String((insertedReport as Record<string, unknown>).id ?? '') : '';
        setWorkspace((prev) => ({
          ...prev,
          bonusContactReveals: (prev.bonusContactReveals || 0) + BONUS_REVEALS_SITE_REPORT,
          reportedWebsiteIds: Array.from(new Set([...(prev.reportedWebsiteIds || []), companyId])),
          rewardedReportIds: insertedId
            ? Array.from(new Set([...(prev.rewardedReportIds || []), insertedId]))
            : prev.rewardedReportIds,
        }));
        await awardBonusXp(XP_PER_SITE_REPORT, companyId);

        return {
          autoApproved: true,
          bonusReveals: BONUS_REVEALS_SITE_REPORT,
          xpAwarded: XP_PER_SITE_REPORT,
          normalizedUrl,
          cleanDomain,
        };
      }

      return {
        pendingApproval: true,
        normalizedUrl,
        cleanDomain,
      };
    },
    [awardBonusXp, currentUserId, markCompanyHasWebsiteInDb, siteReports]
  );

  const adminModerateSiteReport = useCallback(
    async (
      reportId: string,
      action: 'approve' | 'reject'
    ): Promise<{ error?: string }> => {
      if (!isAdmin) {
        return { error: 'Доступ разрешён только администраторам VesperX.' };
      }

      const target = siteReports.find((r) => r.id === reportId);
      if (!target) return { error: 'Репорт не найден.' };

      if (action === 'approve') {
        const check = validateReportWebsiteDomain(target.reportedUrl);
        const normalizedUrl = check.normalizedUrl ?? `https://${target.reportedUrl}`;
        const dbRes = await markCompanyHasWebsiteInDb(target.companyId, normalizedUrl);
        if (dbRes.error) return { error: dbRes.error };

        const { error: repErr } = await supabase
          .from('site_reports')
          .update({ status: 'approved' })
          .eq('company_id', target.companyId)
          .eq('reported_url', target.reportedUrl)
          .neq('status', 'rejected');

        if (repErr) return { error: repErr.message };

        setRawSiteReports((prev) =>
          prev.map((r) =>
            String(r.company_id) === target.companyId &&
            String(r.reported_url) === target.reportedUrl &&
            String(r.status) !== 'rejected'
              ? { ...r, status: 'approved' }
              : r
          )
        );
        return {};
      }

      const { error: rejectErr } = await supabase
        .from('site_reports')
        .update({ status: 'rejected' })
        .eq('id', reportId);

      if (rejectErr) return { error: rejectErr.message };

      setRawSiteReports((prev) =>
        prev.map((r) => (String(r.id) === reportId ? { ...r, status: 'rejected' } : r))
      );
      return {};
    },
    [isAdmin, markCompanyHasWebsiteInDb, siteReports]
  );

  const insertCompaniesBatch = useCallback(
    async (
      items: AutoFlowLeadInput[]
    ): Promise<{ insertedCount: number; duplicateCount: number; error?: string }> => {
      if (!Array.isArray(items) || items.length === 0) {
        return { insertedCount: 0, duplicateCount: 0 };
      }

      // Build existing deduplication index from current Supabase companies
      const existingNameCity = new Set<string>();
      const existingPhones = new Set<string>();

      for (const c of companies) {
        const nc = `${c.name.toLowerCase().replace(/[^a-zа-яё0-9]+/gi, '')}::${c.city.toLowerCase().replace(/[^a-zа-яё0-9]+/gi, '')}`;
        if (nc !== '::') existingNameCity.add(nc);
        const ph = c.phone.replace(/\D/g, '').slice(-10);
        if (ph.length === 10) existingPhones.add(ph);
      }

      const cleanBatch: AutoFlowLeadInput[] = [];
      let duplicateCount = 0;

      for (const item of items) {
        const name = (item.name ?? '').trim();
        const city = (item.city ?? '').trim() || 'Москва';
        if (name.length < 2) continue;

        const nc = `${name.toLowerCase().replace(/[^a-zа-яё0-9]+/gi, '')}::${city.toLowerCase().replace(/[^a-zа-яё0-9]+/gi, '')}`;
        const ph = (item.phone ?? '').replace(/\D/g, '').slice(-10);

        if (existingNameCity.has(nc) || (ph.length === 10 && existingPhones.has(ph))) {
          duplicateCount += 1;
          continue;
        }

        existingNameCity.add(nc);
        if (ph.length === 10) existingPhones.add(ph);
        cleanBatch.push({ ...item, name, city });
      }

      if (cleanBatch.length === 0) {
        return { insertedCount: 0, duplicateCount };
      }

      const buildRows = (mode: 'rich' | 'full' | 'standard' | 'minimal') =>
        cleanBatch.map((item) => {
          const phone = (item.phone ?? '').trim() || null;
          const telegram =
            (item.telegram ?? '')
              .trim()
              .replace(/^https?:\/\/(www\.)?(t\.me|telegram\.me)\//i, '')
              .replace(/^@+/, '')
              .split(/[/?#]/)[0]
              .trim() || null;
          const whatsapp = (item.whatsapp ?? '').trim() || phone;
          const mapUrl = safeHref(item.mapUrl ?? '') ?? null;
          const rating =
            typeof item.rating === 'number' && Number.isFinite(item.rating)
              ? Math.max(0, Math.min(5, Math.round(item.rating * 10) / 10))
              : 0;
          const reviewsCount =
            typeof item.reviewsCount === 'number' && Number.isFinite(item.reviewsCount)
              ? Math.max(0, Math.round(item.reviewsCount))
              : 0;
          const sources = item.source === '2gis' ? ['2gis'] : ['yandex'];
          const lat = typeof item.lat === 'number' && Number.isFinite(item.lat) ? item.lat : null;
          const lon = typeof item.lon === 'number' && Number.isFinite(item.lon) ? item.lon : null;
          const photos =
            Array.isArray(item.photos) && item.photos.length > 0 ? item.photos : null;

          if (mode === 'rich') {
            return {
              name: item.name,
              city: item.city,
              niche: item.niche || item.category.toLowerCase(),
              category: item.category || 'Локальный бизнес',
              phone,
              telegram,
              whatsapp,
              address: item.address?.trim() || item.city,
              map_url: mapUrl,
              lat,
              lon,
              ...(photos ? { photos, photo_url: photos[0] } : {}),
              rating,
              reviews_count: reviewsCount,
              in_work_count: 0,
              has_website: false,
              website_status: 'no_site',
              sources,
            };
          }
          if (mode === 'full') {
            return {
              name: item.name,
              city: item.city,
              niche: item.niche || item.category.toLowerCase(),
              category: item.category || 'Локальный бизнес',
              phone,
              telegram,
              whatsapp,
              address: item.address?.trim() || item.city,
              map_url: mapUrl,
              rating,
              reviews_count: reviewsCount,
              has_website: false,
              website_status: 'no_site',
              sources,
            };
          }
          if (mode === 'standard') {
            return {
              name: item.name,
              city: item.city,
              category: item.category || 'Локальный бизнес',
              phone,
              telegram,
              map_url: mapUrl,
              rating,
              reviews_count: reviewsCount,
              has_website: false,
            };
          }
          return {
            name: item.name,
            city: item.city,
            category: item.category || 'Локальный бизнес',
            phone,
            has_website: false,
          };
        });

      const modes: Array<'rich' | 'full' | 'standard' | 'minimal'> = [
        'rich',
        'full',
        'standard',
        'minimal',
      ];
      let insertedRows: Record<string, unknown>[] = [];
      let lastErr: string | undefined;

      for (const mode of modes) {
        const rows = buildRows(mode);
        let schemaFailed = false;
        let fatalError: string | undefined;
        const collected: Record<string, unknown>[] = [];

        // Insert in chunks of 40 so PostgREST stays fast and reliable
        for (let i = 0; i < rows.length; i += 40) {
          const chunk = rows.slice(i, i + 40);
          const { data, error } = await supabase
            .from('companies')
            .insert(chunk)
            .select('*');

          if (error) {
            if (isSchemaColumnError(error)) {
              schemaFailed = true;
              lastErr = error.message;
              break;
            }
            fatalError = error.message;
            break;
          }

          if (Array.isArray(data)) {
            collected.push(...(data as Record<string, unknown>[]));
          }
        }

        if (fatalError) {
          return {
            insertedCount: collected.length,
            duplicateCount,
            error: fatalError,
          };
        }

        if (!schemaFailed) {
          insertedRows = collected;
          lastErr = undefined;
          break;
        }
      }

      if (insertedRows.length === 0 && lastErr) {
        return { insertedCount: 0, duplicateCount, error: lastErr };
      }

      const mappedNew = insertedRows.map((r) => ({
        ...mapCompanyRow(r),
        hasWebsite: false,
        status: 'no_site' as SiteStatus,
      }));

      if (mappedNew.length > 0) {
        setCompanies((prev) => {
          const byId = new Map(prev.map((c) => [c.id, c]));
          mappedNew.forEach((c) => byId.set(c.id, c));
          return Array.from(byId.values()).sort(compareBusinessesByDefaultPriority);
        });
      }

      return { insertedCount: mappedNew.length, duplicateCount };
    },
    [companies]
  );

  const bulkInsertCompanies = useCallback(
    async (
      items: AutoFlowLeadInput[]
    ): Promise<{ insertedCount: number; duplicateCount: number; error?: string }> => {
      if (!isAdmin) {
        return {
          insertedCount: 0,
          duplicateCount: 0,
          error: 'Доступ разрешён только администраторам VesperX.',
        };
      }
      return insertCompaniesBatch(items);
    },
    [insertCompaniesBatch, isAdmin]
  );

  const autoCollectForFilter = useCallback(
    async (city: string, niche: string): Promise<{ addedCount: number }> => {
      if (!currentUserId || !city || city === 'Все города' || !niche || niche === 'all') {
        return { addedCount: 0 };
      }
      try {
        const res = await fetch('/api/autoflow/collect', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ city, niche }),
        });
        if (!res.ok) return { addedCount: 0 };
        const json = (await res.json()) as { items?: AutoFlowLeadInput[] };
        const items = Array.isArray(json.items) ? json.items : [];
        if (items.length === 0) return { addedCount: 0 };
        const saved = await insertCompaniesBatch(items);
        return { addedCount: saved.insertedCount };
      } catch {
        return { addedCount: 0 };
      }
    },
    [currentUserId, insertCompaniesBatch]
  );

  // 6. Local workspace actions (favorites, CRM deals, custom scripts, AI support, pins)
  const toggleFavorite = useCallback((businessId: string) => {
    setWorkspace((prev) => {
      const exists = prev.favorites.includes(businessId);
      return {
        ...prev,
        favorites: exists
          ? prev.favorites.filter((id) => id !== businessId)
          : [businessId, ...prev.favorites],
      };
    });
  }, []);

  const addFavorite = useCallback((businessId: string) => {
    setWorkspace((prev) => {
      if (prev.favorites.includes(businessId)) return prev;
      return { ...prev, favorites: [businessId, ...prev.favorites] };
    });
  }, []);

  const upsertDealFromBusiness = useCallback(
    (business: Business, stage: DealStage = 'new', note?: string) => {
      void incrementCompanyInWork(business.id);
      setWorkspace((prev) => {
        const existing = prev.deals[business.id];
        return {
          ...prev,
          deals: {
            ...prev.deals,
            [business.id]: {
              businessId: business.id,
              clientName: existing?.clientName ?? business.name,
              city: existing?.city ?? business.city,
              nicheLabel: existing?.nicheLabel ?? business.nicheLabel,
              stage: existing ? existing.stage : stage,
              amount: existing?.amount ?? business.estimatedCheckNumber,
              contact:
                existing?.contact ??
                (business.telegramHandle ? `@${business.telegramHandle}` : business.phone || undefined),
              updatedAt: new Date().toISOString(),
              reminderDate: existing?.reminderDate,
              note: note ?? existing?.note ?? business.recommendedFormat,
              liveUrl: existing?.liveUrl,
              completedAt: existing?.completedAt,
              durationDays: existing?.durationDays,
              xpAwarded: existing?.xpAwarded,
            },
          },
        };
      });
    },
    [incrementCompanyInWork]
  );

  const createManualDeal = useCallback(
    async (params: {
      clientName: string;
      amount: number;
      contact?: string;
      stage: DealStage;
      city?: string;
      nicheLabel?: string;
    }): Promise<{ deal?: DealRecord; error?: string }> => {
      const cleanName = params.clientName.trim();
      if (cleanName.length < 2) {
        return { error: 'Укажите название клиента или проекта.' };
      }

      const id = `manual-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const now = new Date().toISOString();
      const safeAmount = Math.max(0, Math.round(Number(params.amount) || 0));
      const cleanContact = params.contact?.trim() || undefined;
      const cleanCity = params.city?.trim() || profile.city || 'Россия';
      const cleanNiche = params.nicheLabel?.trim() || 'Ручная сделка';

      const deal: DealRecord = {
        businessId: id,
        clientName: cleanName,
        city: cleanCity,
        nicheLabel: cleanNiche,
        stage: params.stage,
        amount: safeAmount,
        contact: cleanContact,
        updatedAt: now,
        note: cleanContact ? `Контакт: ${cleanContact}` : 'Создана вручную',
      };

      setWorkspace((prev) => ({
        ...prev,
        deals: {
          [id]: deal,
          ...prev.deals,
        },
      }));

      // Best-effort resilient persist to Supabase public.deals
      if (currentUserId) {
        const payloads: Record<string, unknown>[] = [
          {
            user_id: currentUserId,
            business_id: id,
            client_name: cleanName,
            amount: safeAmount,
            contact: cleanContact ?? null,
            stage: params.stage,
            city: cleanCity,
            niche_label: cleanNiche,
            note: deal.note,
          },
          {
            user_id: currentUserId,
            client_name: cleanName,
            budget: safeAmount,
            contact: cleanContact ?? null,
            stage: params.stage,
          },
          {
            user_id: currentUserId,
            title: cleanName,
            amount: safeAmount,
            contact: cleanContact ?? null,
            stage: params.stage,
          },
          {
            user_id: currentUserId,
            client_name: cleanName,
            amount: safeAmount,
            stage: params.stage,
          },
        ];

        for (const payload of payloads) {
          const { error } = await supabase.from('deals').insert(payload);
          if (!error) break;
          if (!isSchemaColumnError(error)) break;
        }
      }

      return { deal };
    },
    [currentUserId, profile.city]
  );

  const updateDealStage = useCallback((businessId: string, stage: DealStage) => {
    setWorkspace((prev) => {
      const existing = prev.deals[businessId];
      if (!existing) return prev;
      return {
        ...prev,
        deals: {
          ...prev.deals,
          [businessId]: {
            ...existing,
            stage,
            updatedAt: new Date().toISOString(),
          },
        },
      };
    });
  }, []);

  const updateDealAmount = useCallback((businessId: string, amount: number) => {
    setWorkspace((prev) => {
      const existing = prev.deals[businessId];
      if (!existing) return prev;
      return {
        ...prev,
        deals: {
          ...prev.deals,
          [businessId]: {
            ...existing,
            amount: Math.max(0, Math.round(amount)),
            updatedAt: new Date().toISOString(),
          },
        },
      };
    });
  }, []);

  const updateDealReminder = useCallback((businessId: string, reminderDate: string) => {
    setWorkspace((prev) => {
      const existing = prev.deals[businessId];
      if (!existing) return prev;
      return {
        ...prev,
        deals: {
          ...prev.deals,
          [businessId]: {
            ...existing,
            reminderDate: reminderDate || undefined,
            updatedAt: new Date().toISOString(),
          },
        },
      };
    });
  }, []);

  const completeDealVerified = useCallback(
    (params: {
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
    }) => {
      const now = new Date().toISOString();
      const safePreview = safeMediaUrl(params.previewImageUrl ?? '') || undefined;
      setWorkspace((prev) => {
        const existing = prev.deals[params.businessId];
        return {
          ...prev,
          deals: {
            ...prev.deals,
            [params.businessId]: {
              ...existing,
              businessId: params.businessId,
              clientName: params.clientName.trim(),
              city: params.city.trim() || existing?.city || 'Россия',
              nicheLabel: params.nicheLabel.trim() || existing?.nicheLabel || 'Веб-разработка',
              stage: 'completed',
              amount: Math.max(0, Math.round(params.amount)),
              liveUrl: params.liveUrl,
              previewImage: safePreview ?? existing?.previewImage,
              durationDays: params.durationDays ?? existing?.durationDays ?? 14,
              completedAt: existing?.completedAt ?? now,
              updatedAt: now,
              note: params.note !== undefined ? params.note : existing?.note,
              xpAwarded: existing?.xpAwarded ?? XP_PER_VERIFIED_SITE,
            },
          },
        };
      });

      void publishCase({
        clientName: params.clientName,
        city: params.city,
        nicheLabel: params.nicheLabel,
        format: params.note || 'Разработка и запуск сайта',
        duration: `${params.durationDays ?? 14} дней`,
        checkAmount: params.amount,
        resultMetric: 'Подтверждённый запуск на домене клиента',
        liveUrl: params.liveUrl,
        previewFile: params.previewFile,
        previewImageUrl: safePreview,
      }).then((res) => {
        if (res.previewImageUrl) {
          setWorkspace((prev) => {
            const target = prev.deals[params.businessId];
            if (!target) return prev;
            return {
              ...prev,
              deals: {
                ...prev.deals,
                [params.businessId]: {
                  ...target,
                  previewImage: res.previewImageUrl,
                },
              },
            };
          });
        }
      });
    },
    [publishCase]
  );

  const removeDeal = useCallback((businessId: string) => {
    setWorkspace((prev) => {
      const next = { ...prev.deals };
      delete next[businessId];
      return { ...prev, deals: next };
    });
  }, []);

  const addCustomScript = useCallback(
    (title: string, category: 'outreach' | 'objection', body: string) => {
      const item: CustomScript = {
        id: `cs-${Date.now()}`,
        title: title.trim(),
        category,
        body: body.trim(),
        createdAt: new Date().toISOString(),
      };
      setWorkspace((prev) => ({
        ...prev,
        customScripts: [item, ...prev.customScripts],
      }));
    },
    []
  );

  const deleteCustomScript = useCallback((id: string) => {
    setWorkspace((prev) => ({
      ...prev,
      customScripts: prev.customScripts.filter((s) => s.id !== id),
    }));
  }, []);

  const markAllNewsRead = useCallback((ids: string[]) => {
    setWorkspace((prev) => ({
      ...prev,
      readNewsIds: Array.from(new Set([...prev.readNewsIds, ...ids])),
    }));
  }, []);

  const appendSupportMessage = useCallback((msg: SupportMessage) => {
    setWorkspace((prev) => ({
      ...prev,
      supportMessages: [...prev.supportMessages, msg].slice(-40),
    }));
  }, []);

  const clearSupportMessages = useCallback(() => {
    setWorkspace((prev) => ({
      ...prev,
      supportMessages: [DEFAULT_SUPPORT_MESSAGE],
    }));
  }, []);

  const togglePinRoom = useCallback((roomId: string) => {
    setWorkspace((prev) => {
      const exists = prev.pinnedRoomIds.includes(roomId);
      return {
        ...prev,
        pinnedRoomIds: exists
          ? prev.pinnedRoomIds.filter((id) => id !== roomId)
          : [roomId, ...prev.pinnedRoomIds],
      };
    });
  }, []);

  return {
    session,
    authLoading,
    dataLoading,
    showLoginSplash,
    dismissLoginSplash,
    passwordRecoveryOpen,
    completePasswordRecovery,
    proCeremonyTargetName,
    dismissProCeremony,
    profile,
    isAdmin,
    companies,
    companiesTotalCount,
    companiesError,
    refreshingCompanies,
    platformUsers,
    friendIds,
    friendUsernames,
    allCases,
    allArticles,
    communityScripts,
    chatRooms,
    roomMessages,
    chatError,
    roomChatErrors,
    pinnedRoomIds: workspace.pinnedRoomIds,
    favorites: workspace.favorites,
    deals: workspace.deals,
    customScripts: workspace.customScripts,
    readNewsIds: workspace.readNewsIds,
    supportMessages: workspace.supportMessages,
    rankInfo,
    contactQuota,
    siteReports,
    supportTickets,
    signInWithEmail,
    signUpWithEmail,
    signInWithTelegram,
    signInWithOAuth,
    signOut,
    refreshCloudData: () => refreshCloudData(session),
    refreshCompanies,
    refreshProfiles,
    refreshChats,
    loadRoomMessages,
    refreshSupportTickets,
    submitSupportTicket,
    toggleFriend,
    createGroupRoom,
    updateGroupRoom,
    openOrCreateDmRoom,
    openOrCreateSupportRoom,
    leaveGroupRoom,
    deleteGroupRoom,
    publishCommunityScript,
    publishArticle,
    publishCase,
    sendRoomMessage,
    updateProfile,
    changePassword,
    adminUpdateUser,
    adminCreateCompany,
    adminUpdateCompany,
    adminDeleteCompany,
    adminToggleCaseHidden,
    adminModerateSiteReport,
    adminUpdateSupportTicketStatus,
    submitCrowdLead,
    reportCompanyWebsite,
    bulkInsertCompanies,
    autoCollectForFilter,
    consumeContactReveal,
    incrementCompanyInWork,
    toggleFavorite,
    addFavorite,
    upsertDealFromBusiness,
    createManualDeal,
    updateDealStage,
    updateDealAmount,
    updateDealReminder,
    completeDealVerified,
    removeDeal,
    addCustomScript,
    deleteCustomScript,
    markAllNewsRead,
    appendSupportMessage,
    clearSupportMessages,
    togglePinRoom,
  };
}
