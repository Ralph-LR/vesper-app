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
  CommunityScript,
  CrowdLeadInput,
  CustomScript,
  DealRecord,
  DealStage,
  GroupChat,
  PlatformUser,
  RealtimeChatMessage,
  SiteStatus,
  SupportAttachment,
  SupportMessage,
  UserProfile,
} from '../types';
import {
  computeRankAndIncome,
  normalizeSiteUrl,
  RANK_LADDER,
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
  encodeMessagePayload,
  isSchemaColumnError,
  mapArticleRow,
  mapCaseRow,
  mapCompanyRow,
  mapMessageRow,
  mapProfileRow,
  normalizeTelegramUrl,
  normalizeUsername,
  safeHref,
  safeMediaUrl,
  supabase,
  uploadMediaOrFallback,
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
}

interface ProfileLocalOverride {
  avatarUrl?: string;
  bannerUrl?: string;
  badges?: string[];
  isVerified?: boolean;
  customBadge?: string;
  accountRole?: AccountRole;
  isPro?: boolean;
  telegramUrl?: string;
}

const DEFAULT_SUPPORT_MESSAGE: SupportMessage = {
  id: 'sup-welcome',
  role: 'support',
  text: 'Здравствуйте! Это поддержка VesperX. Задайте любой вопрос по поиску компаний, фильтру «Без сайта», CRM-канбану или чатам — поможем быстро.',
  createdAt: new Date().toISOString(),
};

const SHARED_SCRIPTS_KEY = 'vesperx_community_scripts_v1';
const SHARED_GROUPS_KEY = 'vesperx_groups_v1';
const SHARED_PROFILE_OVERRIDES_KEY = 'vesperx_profile_overrides_v1';
const SHARED_HIDDEN_CASES_KEY = 'vesperx_hidden_cases_v1';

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
    pinnedRoomIds: ['support', 'general'],
    monthlyGoal: 300000,
    bonusXp: 0,
    reportedWebsiteIds: [],
  };
}

function loadLocalWorkspace(userId: string): LocalWorkspaceState {
  if (typeof window === 'undefined' || !userId) return createDefaultWorkspace();
  try {
    const raw = window.localStorage.getItem(`vesper_ws_${userId}`);
    if (!raw) return createDefaultWorkspace();
    const parsed = JSON.parse(raw) as Partial<LocalWorkspaceState>;
    const rawPinned = Array.isArray(parsed.pinnedRoomIds)
      ? parsed.pinnedRoomIds
      : ['support', 'general'];
    const ensuredPinned = Array.from(new Set(['support', 'general', ...rawPinned]));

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

function buildFallbackProfileFromAuth(user: User, monthlyGoal = 300000): UserProfile {
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const rawName = String(meta.name ?? meta.full_name ?? meta.user_name ?? '').trim();
  const emailLocal = (user.email ?? 'member').split('@')[0] ?? 'member';
  const name = rawName || emailLocal;
  const rawUser =
    normalizeUsername(String(meta.username ?? meta.preferred_username ?? meta.user_name ?? '')) ||
    normalizeUsername(emailLocal) ||
    `user_${user.id.slice(0, 6)}`;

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
    bio: String(meta.bio ?? ''),
    monthlyGoal,
  };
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
  bio?: string;
  level?: number;
}): Promise<{ error?: string }> {
  const attempts: Record<string, unknown>[] = [
    {
      id: params.id,
      username: params.username,
      name: params.name,
      full_name: params.name,
      city: params.city,
      specialization: params.specialization,
      role: params.specialization,
      avatar_url: params.avatarUrl || null,
      banner_url: params.bannerUrl || null,
      badges: params.badges ?? [],
      is_verified: Boolean(params.isVerified),
      custom_badge: params.customBadge || null,
      account_role: params.accountRole ?? 'member',
      is_pro: Boolean(params.isPro),
      portfolio_url: params.portfolioUrl || null,
      telegram_url: params.telegramUrl || null,
      bio: params.bio || null,
      level: params.level ?? 1,
    },
    {
      id: params.id,
      username: params.username,
      name: params.name,
      city: params.city,
      specialization: params.specialization,
      avatar_url: params.avatarUrl || null,
      banner_url: params.bannerUrl || null,
      badges: params.badges ?? [],
      is_verified: Boolean(params.isVerified),
      custom_badge: params.customBadge || null,
      account_role: params.accountRole ?? 'member',
      is_pro: Boolean(params.isPro),
      portfolio_url: params.portfolioUrl || null,
      telegram_url: params.telegramUrl || null,
      bio: params.bio || null,
      level: params.level ?? 1,
    },
    {
      id: params.id,
      username: params.username,
      name: params.name,
      city: params.city,
      specialization: params.specialization,
      avatar_url: params.avatarUrl || null,
      banner_url: params.bannerUrl || null,
      badges: params.badges ?? [],
      account_role: params.accountRole ?? 'member',
      is_pro: Boolean(params.isPro),
      portfolio_url: params.portfolioUrl || null,
      telegram_url: params.telegramUrl || null,
      bio: params.bio || null,
      level: params.level ?? 1,
    },
    {
      id: params.id,
      username: params.username,
      name: params.name,
      city: params.city,
      specialization: params.specialization,
      avatar_url: params.avatarUrl || null,
      portfolio_url: params.portfolioUrl || null,
      telegram_url: params.telegramUrl || null,
      bio: params.bio || null,
      level: params.level ?? 1,
    },
    {
      id: params.id,
      username: params.username,
      name: params.name,
      city: params.city,
      specialization: params.specialization,
      avatar_url: params.avatarUrl || null,
      portfolio_url: params.portfolioUrl || null,
      bio: params.bio || null,
      level: params.level ?? 1,
    },
    {
      id: params.id,
      username: params.username,
      full_name: params.name,
      city: params.city,
      role: params.specialization,
      avatar_url: params.avatarUrl || null,
      portfolio_url: params.portfolioUrl || null,
      bio: params.bio || null,
      level: params.level ?? 1,
    },
    {
      id: params.id,
      username: params.username,
      name: params.name,
      city: params.city,
      role: params.specialization,
      avatar_url: params.avatarUrl || null,
      level: params.level ?? 1,
    },
    {
      id: params.id,
      username: params.username,
      full_name: params.name,
      city: params.city,
      specialization: params.specialization,
    },
    {
      id: params.id,
      username: params.username,
      name: params.name,
    },
  ];

  let lastMessage = 'Не удалось сохранить профиль в базе данных.';
  for (const payload of attempts) {
    const { error } = await supabase
      .from('profiles')
      .upsert(payload, { onConflict: 'id' });
    if (!error) return {};
    lastMessage = error.message;
    if (!isSchemaColumnError(error)) {
      if (error.code === '23505') {
        return { error: `Никнейм @${params.username} уже занят другим пользователем.` };
      }
      return { error: error.message };
    }
  }
  return { error: lastMessage };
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
  return hash.includes('type=recovery') || search.includes('type=recovery');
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

  const triggerAuthSplash = useCallback(() => {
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
  const [companiesError, setCompaniesError] = useState<string | null>(null);
  const [refreshingCompanies, setRefreshingCompanies] = useState(false);
  const [rawProfiles, setRawProfiles] = useState<Record<string, unknown>[]>([]);
  const [friendIds, setFriendIds] = useState<string[]>([]);
  const [rawCases, setRawCases] = useState<Record<string, unknown>[]>([]);
  const [rawArticles, setRawArticles] = useState<Record<string, unknown>[]>([]);
  const [rawMessages, setRawMessages] = useState<Record<string, unknown>[]>([]);

  const [communityScripts, setCommunityScripts] = useState<CommunityScript[]>(() =>
    readJsonStorage<CommunityScript[]>(SHARED_SCRIPTS_KEY, [])
  );
  const [groups, setGroups] = useState<GroupChat[]>(() =>
    readJsonStorage<GroupChat[]>(SHARED_GROUPS_KEY, [])
  );
  const [profileOverrides, setProfileOverrides] = useState<Record<string, ProfileLocalOverride>>(
    () => readJsonStorage<Record<string, ProfileLocalOverride>>(SHARED_PROFILE_OVERRIDES_KEY, {})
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

        if (hasRecoveryHashInUrl()) {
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

      if (event === 'PASSWORD_RECOVERY' || (nextSession && hasRecoveryHashInUrl())) {
        setShowLoginSplash(false);
        setPasswordRecoveryOpen(true);
        hadInitialSessionRef.current = Boolean(nextSession);
        return;
      }

      if (event === 'SIGNED_IN' && nextSession) {
        if (typeof window !== 'undefined') {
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

  // Persist shared caches (scripts, groups, profile overrides)
  useEffect(() => {
    writeJsonStorage(SHARED_SCRIPTS_KEY, communityScripts);
  }, [communityScripts]);

  useEffect(() => {
    writeJsonStorage(SHARED_GROUPS_KEY, groups);
  }, [groups]);

  useEffect(() => {
    writeJsonStorage(SHARED_PROFILE_OVERRIDES_KEY, profileOverrides);
  }, [profileOverrides]);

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
      const missingCoreFields =
        !existingRow ||
        !String(existingRow.username ?? '').trim() ||
        (!String(existingRow.full_name ?? '').trim() && !String(existingRow.name ?? '').trim());

      if (missingCoreFields) {
        const fb = buildFallbackProfileFromAuth(user);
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
        const resolvedBio = String(existingRow?.bio ?? '').trim() || fb.bio || '';
        const resolvedCity = String(existingRow?.city ?? '').trim() || fb.city;

        const upsertRes = await upsertProfileResilient({
          id: user.id,
          username: resolvedUsername,
          name: resolvedName,
          city: resolvedCity,
          specialization: resolvedRole,
          avatarUrl: resolvedAvatar,
          bio: resolvedBio,
          level: Math.max(1, Number(existingRow?.level ?? 1) || 1),
        });
        if (upsertRes.error && upsertRes.error.includes('уже занят')) {
          const uniqueUsername = `${resolvedUsername.slice(0, 18)}_${user.id.slice(0, 4)}`;
          await upsertProfileResilient({
            id: user.id,
            username: uniqueUsername,
            name: resolvedName,
            city: resolvedCity,
            specialization: resolvedRole,
            avatarUrl: resolvedAvatar,
            bio: resolvedBio,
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

      const [
        companiesRes,
        profilesRes,
        friendsRes,
        casesRes,
        articlesRes,
        messagesRes,
        scriptsRes,
        groupsRes,
        dealsRes,
      ] = await Promise.all([
        fetchCompaniesQuery(),
        supabase.from('profiles').select('*'),
        supabase
          .from('friendships')
          .select('*')
          .or(`user_id.eq.${user.id},friend_id.eq.${user.id}`),
        supabase.from('cases').select('*').order('created_at', { ascending: false }),
        supabase.from('articles').select('*').order('created_at', { ascending: false }),
        supabase
          .from('messages')
          .select('*')
          .order('created_at', { ascending: true })
          .limit(400),
        supabase.from('scripts').select('*').order('created_at', { ascending: false }),
        supabase.from('groups').select('*').order('created_at', { ascending: false }),
        supabase.from('deals').select('*').eq('user_id', user.id),
      ]);

      if (!companiesRes.error && Array.isArray(companiesRes.data)) {
        const mapped = companiesRes.data
          .map((r) => mapCompanyRow(r as Record<string, unknown>))
          .filter(isCompanyWithoutWebsite)
          .sort(compareBusinessesByDefaultPriority);
        setCompanies(mapped);
        setCompaniesError(null);
      } else {
        setCompanies([]);
        setCompaniesError(
          companiesRes.error?.message || 'Не удалось загрузить данные из таблицы companies.'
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

      if (profilesRes.data && Array.isArray(profilesRes.data)) {
        setRawProfiles(profilesRes.data as Record<string, unknown>[]);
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

      if (messagesRes.data && Array.isArray(messagesRes.data)) {
        setRawMessages(messagesRes.data as Record<string, unknown>[]);
      } else if (messagesRes.error && isSchemaColumnError(messagesRes.error)) {
        const retry = await supabase.from('messages').select('*').limit(400);
        setRawMessages((retry.data ?? []) as Record<string, unknown>[]);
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

      if (groupsRes.data && Array.isArray(groupsRes.data) && groupsRes.data.length > 0) {
        const mappedGroups: GroupChat[] = groupsRes.data.map((r: Record<string, unknown>) => ({
          id: String(r.id ?? `grp-${Math.random().toString(36).slice(2)}`),
          roomId: String(r.room_id ?? `group_${r.id}`),
          name: String(r.name ?? 'Группа'),
          avatarUrl: safeMediaUrl(r.avatar_url ? String(r.avatar_url) : undefined),
          creatorId: String(r.creator_id ?? ''),
          memberIds: Array.isArray(r.member_ids) ? r.member_ids.map(String) : [],
          createdAt: r.created_at ? String(r.created_at) : new Date().toISOString(),
        }));
        setGroups((prev) => {
          const byRoom = new Map<string, GroupChat>();
          prev.forEach((g) => byRoom.set(g.roomId, g));
          mappedGroups.forEach((g) => byRoom.set(g.roomId, g));
          return Array.from(byRoom.values());
        });
      }
    } finally {
      setDataLoading(false);
    }
  }, []);

  const refreshCompanies = useCallback(async (): Promise<{ count: number; error?: string }> => {
    setRefreshingCompanies(true);
    try {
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

      if (res.error) {
        setCompaniesError(res.error.message);
        return { count: 0, error: res.error.message };
      }

      const mapped = (res.data ?? [])
        .map((r) => mapCompanyRow(r as Record<string, unknown>))
        .filter(isCompanyWithoutWebsite)
        .sort(compareBusinessesByDefaultPriority);
      setCompanies(mapped);
      setCompaniesError(null);
      return { count: mapped.length };
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Ошибка соединения с Supabase.';
      setCompaniesError(msg);
      return { count: 0, error: msg };
    } finally {
      setRefreshingCompanies(false);
    }
  }, []);

  useEffect(() => {
    if (authLoading) return;
    void refreshCloudData(session);
  }, [authLoading, session, refreshCloudData]);

  // 3. Supabase Realtime subscription on public.messages and public.profiles
  useEffect(() => {
    if (!currentUserId) return;

    const channel = supabase
      .channel(`vesper-realtime-${currentUserId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages' },
        (payload) => {
          const nextRow = payload.new as Record<string, unknown> | undefined;
          if (!nextRow || !nextRow.id) return;
          setRawMessages((prev) => {
            if (prev.some((m) => String(m.id) === String(nextRow.id))) {
              return prev;
            }
            return [...prev, nextRow];
          });
        }
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'profiles' },
        (payload) => {
          const nextRow = payload.new as Record<string, unknown> | undefined;
          if (!nextRow || !nextRow.id) return;
          setRawProfiles((prev) => {
            if (prev.some((p) => String(p.id) === String(nextRow.id))) {
              return prev.map((p) =>
                String(p.id) === String(nextRow.id) ? nextRow : p
              );
            }
            return [...prev, nextRow];
          });
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'profiles' },
        (payload) => {
          const nextRow = payload.new as Record<string, unknown> | undefined;
          if (!nextRow || !nextRow.id) return;
          setRawProfiles((prev) =>
            prev.map((p) => (String(p.id) === String(nextRow.id) ? nextRow : p))
          );
        }
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'companies' },
        (payload) => {
          const nextRow = payload.new as Record<string, unknown> | undefined;
          if (!nextRow || !nextRow.id) return;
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
          setCompanies((prev) => prev.filter((c) => c.id !== deletedId));
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [currentUserId]);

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
    const list = rawProfiles.map((r) => {
      const base = mapProfileRow(r, casesCountByAuthor);
      const ov = profileOverrides[base.id];
      if (!ov) return base;
      const mergedBadges = ov.badges !== undefined ? ov.badges : base.badges;
      const mergedVerified =
        ov.isVerified !== undefined
          ? ov.isVerified
          : base.isVerified ?? mergedBadges?.includes('verified') ?? false;
      const mergedCustomBadge =
        ov.customBadge !== undefined ? ov.customBadge || undefined : base.customBadge;
      const mergedTelegram =
        ov.telegramUrl !== undefined
          ? normalizeTelegramUrl(ov.telegramUrl)
          : base.telegramUrl;
      return {
        ...base,
        avatarUrl: ov.avatarUrl !== undefined ? safeMediaUrl(ov.avatarUrl) : base.avatarUrl,
        bannerUrl: ov.bannerUrl !== undefined ? safeMediaUrl(ov.bannerUrl) : base.bannerUrl,
        badges: mergedBadges,
        isVerified: mergedVerified,
        customBadge: mergedCustomBadge,
        accountRole: ov.accountRole !== undefined ? ov.accountRole : base.accountRole,
        isPro: ov.isPro !== undefined ? ov.isPro : base.isPro,
        telegramUrl: mergedTelegram,
      };
    });

    if (session?.user && !list.some((u) => u.id === session.user.id)) {
      const fb = buildFallbackProfileFromAuth(session.user, workspace.monthlyGoal);
      const ov = profileOverrides[fb.id];
      const mergedBadges = ov?.badges ?? fb.badges ?? [];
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
        avatarUrl: safeMediaUrl(ov?.avatarUrl ?? fb.avatarUrl) || undefined,
        bannerUrl: safeMediaUrl(ov?.bannerUrl ?? fb.bannerUrl) || undefined,
        badges: mergedBadges,
        isVerified: ov?.isVerified ?? fb.isVerified ?? mergedBadges.includes('verified'),
        customBadge: ov?.customBadge || fb.customBadge || undefined,
        accountRole: ov?.accountRole ?? fb.accountRole ?? 'member',
        isPro: ov?.isPro ?? fb.isPro ?? false,
        portfolioUrl: fb.portfolioUrl || undefined,
        telegramUrl: normalizeTelegramUrl(ov?.telegramUrl ?? fb.telegramUrl),
        online: true,
      });
    }
    return list;
  }, [rawProfiles, casesCountByAuthor, session, workspace.monthlyGoal, profileOverrides]);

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
        monthlyGoal: workspace.monthlyGoal,
      };
    }
    const cloud = profileMap.get(session.user.id);
    const fallback = buildFallbackProfileFromAuth(session.user, workspace.monthlyGoal);
    if (!cloud) return fallback;
    const isAdminFlag = Boolean(
      cloud.isAdmin === true ||
        (session.user.email ?? '').trim().toLowerCase() === ADMIN_EMAIL
    );
    return {
      id: cloud.id,
      email: session.user.email,
      name: cloud.name || fallback.name,
      username: cloud.username || fallback.username,
      city: cloud.city || fallback.city,
      avatarUrl: cloud.avatarUrl ?? '',
      bannerUrl: cloud.bannerUrl ?? '',
      badges: cloud.badges ?? [],
      isVerified: Boolean(cloud.isVerified ?? cloud.badges?.includes('verified')),
      customBadge: cloud.customBadge ?? '',
      accountRole: cloud.accountRole ?? (isAdminFlag ? 'admin' : 'member'),
      isAdmin: isAdminFlag,
      isPro: Boolean(cloud.isPro),
      joinedLabel: fallback.joinedLabel,
      senderRole: cloud.role || fallback.senderRole,
      portfolioUrl: cloud.portfolioUrl ?? '',
      telegramUrl: cloud.telegramUrl ?? fallback.telegramUrl ?? '',
      bio: cloud.bio ?? '',
      monthlyGoal: workspace.monthlyGoal,
    };
  }, [session, profileMap, workspace.monthlyGoal]);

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

  const roomMessages = useMemo<Record<string, RealtimeChatMessage[]>>(() => {
    const grouped: Record<string, RealtimeChatMessage[]> = {};
    rawMessages.forEach((row) => {
      const msg = mapMessageRow(row, profileMap, currentUserId);
      if (!grouped[msg.roomId]) grouped[msg.roomId] = [];
      grouped[msg.roomId].push(msg);
    });
    Object.keys(grouped).forEach((roomId) => {
      grouped[roomId].sort(
        (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      );
    });
    return grouped;
  }, [rawMessages, profileMap, currentUserId]);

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
    return computeRankAndIncome(mergedDeals, workspace.bonusXp);
  }, [allCases, currentUserId, workspace.deals, workspace.bonusXp]);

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
          .from('profiles')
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
          .from('profiles')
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
    setRawProfiles([]);
    setFriendIds([]);
    setRawCases([]);
    setRawArticles([]);
    setRawMessages([]);
  }, []);

  const dismissLoginSplash = useCallback(() => setShowLoginSplash(false), []);
  const completePasswordRecovery = useCallback(() => setPasswordRecoveryOpen(false), []);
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

  const createGroupChat = useCallback(
    async (params: {
      name: string;
      avatarFile?: File | null;
      memberIds: string[];
    }): Promise<{ group?: GroupChat; error?: string }> => {
      if (!currentUserId) return { error: 'Нужна авторизация' };
      const cleanName = params.name.trim();
      if (cleanName.length < 2) {
        return { error: 'Укажите название группы (минимум 2 символа).' };
      }

      let avatarUrl: string | undefined;
      if (params.avatarFile) {
        try {
          avatarUrl = await uploadMediaOrFallback(
            params.avatarFile,
            `groups/${currentUserId}`,
            params.avatarFile.name,
            3 * 1024 * 1024
          );
        } catch (err) {
          return { error: err instanceof Error ? err.message : 'Ошибка загрузки аватара группы' };
        }
      }

      const uniqueMembers = Array.from(new Set([currentUserId, ...params.memberIds]));
      const id = `grp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const roomId = `group_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const newGroup: GroupChat = {
        id,
        roomId,
        name: cleanName,
        avatarUrl,
        creatorId: currentUserId,
        memberIds: uniqueMembers,
        createdAt: new Date().toISOString(),
      };

      // Try syncing to public.groups if table exists
      try {
        await supabase.from('groups').insert({
          room_id: roomId,
          name: cleanName,
          avatar_url: avatarUrl ?? null,
          creator_id: currentUserId,
          member_ids: uniqueMembers,
        });
      } catch {
        // Group still works immediately via public.messages roomId
      }

      setGroups((prev) => [newGroup, ...prev]);
      return { group: newGroup };
    },
    [currentUserId]
  );

  const leaveGroupChat = useCallback(
    async (roomId: string): Promise<{ error?: string }> => {
      if (!currentUserId) return { error: 'Нужна авторизация' };
      const target = groups.find((g) => g.roomId === roomId);
      if (!target) return { error: 'Группа не найдена' };

      const nextMembers = target.memberIds.filter((id) => id !== currentUserId);
      const shouldRemoveCompletely =
        nextMembers.length === 0 || target.creatorId === currentUserId;

      setGroups((prev) =>
        shouldRemoveCompletely
          ? prev.filter((g) => g.roomId !== roomId)
          : prev.map((g) =>
              g.roomId === roomId ? { ...g, memberIds: nextMembers } : g
            )
      );
      setWorkspace((prev) => ({
        ...prev,
        pinnedRoomIds: prev.pinnedRoomIds.filter((id) => id !== roomId),
      }));

      try {
        if (shouldRemoveCompletely) {
          await supabase.from('groups').delete().eq('room_id', roomId);
        } else {
          await supabase
            .from('groups')
            .update({ member_ids: nextMembers })
            .eq('room_id', roomId);
        }
      } catch {
        // Local removal still succeeds cleanly when cloud table is unavailable
      }
      return {};
    },
    [currentUserId, groups]
  );

  const deleteGroupChat = useCallback(
    async (roomId: string): Promise<{ error?: string }> => {
      if (!currentUserId) return { error: 'Нужна авторизация' };
      const target = groups.find((g) => g.roomId === roomId);
      if (!target) return { error: 'Группа не найдена' };
      if (target.creatorId && target.creatorId !== currentUserId && !isAdmin) {
        return { error: 'Удалить группу может только её создатель' };
      }

      setGroups((prev) => prev.filter((g) => g.roomId !== roomId));
      setWorkspace((prev) => ({
        ...prev,
        pinnedRoomIds: prev.pinnedRoomIds.filter((id) => id !== roomId),
      }));

      try {
        await supabase.from('groups').delete().eq('room_id', roomId);
      } catch {
        // Local deletion still succeeds cleanly
      }
      return {};
    },
    [currentUserId, groups, isAdmin]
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
    }): Promise<{ error?: string }> => {
      if (!currentUserId) return { error: 'Нужна авторизация' };

      const validUrl = safeHref(params.liveUrl);
      if (!validUrl) {
        return { error: 'Укажите корректную ссылку на сайт (https://...).' };
      }

      let previewImage: string | null = null;
      if (params.previewFile) {
        try {
          previewImage = await uploadMediaOrFallback(
            params.previewFile,
            `cases/${currentUserId}`,
            params.previewFile.name,
            3 * 1024 * 1024
          );
        } catch (err) {
          return { error: err instanceof Error ? err.message : 'Ошибка загрузки превью' };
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
      if (!currentUserId) return { error: 'Нужна авторизация' };

      let audioUrl: string | undefined;
      if (params.audioBlob) {
        try {
          audioUrl = await uploadMediaOrFallback(
            params.audioBlob,
            `voice/${currentUserId}`,
            `voice_${Date.now()}.webm`,
            3 * 1024 * 1024
          );
        } catch (err) {
          return {
            error: err instanceof Error ? err.message : 'Не удалось сохранить голосовое',
          };
        }
      }

      const attachments = params.attachments?.length ? params.attachments : undefined;
      const firstImage = attachments?.find((a) => a.isImage);
      const firstFile = attachments?.find((a) => !a.isImage);

      const encodedContent = encodeMessagePayload({
        text: params.content.trim(),
        audioUrl,
        audioDuration: params.audioDuration,
        attachments,
        companyCard: params.companyCard,
      });

      const payloads: Record<string, unknown>[] = params.companyCard
        ? [
            {
              room_id: params.roomId,
              sender_id: currentUserId,
              content: encodedContent,
            },
            {
              room_id: params.roomId,
              sender_id: currentUserId,
              text: encodedContent,
            },
          ]
        : [
            {
              room_id: params.roomId,
              sender_id: currentUserId,
              content: params.content.trim(),
              audio_url: audioUrl ?? null,
              audio_duration: params.audioDuration ?? null,
              image_url: firstImage?.dataUrl ?? null,
              file_url: firstFile?.dataUrl ?? null,
              file_name: firstFile?.name ?? firstImage?.name ?? null,
            },
            {
              room_id: params.roomId,
              sender_id: currentUserId,
              content: encodedContent,
            },
            {
              room_id: params.roomId,
              sender_id: currentUserId,
              text: encodedContent,
            },
          ];

      let lastErr = 'Не удалось отправить сообщение.';
      for (const payload of payloads) {
        const { data, error } = await supabase
          .from('messages')
          .insert(payload)
          .select('*')
          .single();

        if (!error && data) {
          const inserted = data as Record<string, unknown>;
          setRawMessages((prev) => {
            if (prev.some((m) => String(m.id) === String(inserted.id))) return prev;
            return [...prev, inserted];
          });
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

  const updateProfile = useCallback(
    async (patch: Partial<UserProfile>): Promise<{ error?: string }> => {
      if (patch.monthlyGoal !== undefined) {
        setWorkspace((prev) => ({
          ...prev,
          monthlyGoal: Math.max(50000, Math.round(patch.monthlyGoal!)),
        }));
      }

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
      const nextAvatar =
        patch.avatarUrl !== undefined ? patch.avatarUrl.trim() : profile.avatarUrl;
      const nextBanner =
        patch.bannerUrl !== undefined ? patch.bannerUrl.trim() : (profile.bannerUrl ?? '');
      const nextBadges =
        patch.badges !== undefined ? patch.badges : (profile.badges ?? []);
      const nextBio = patch.bio !== undefined ? patch.bio.trim() : profile.bio;

      // Save visual & social fields immediately in local override map too
      setProfileOverrides((prev) => ({
        ...prev,
        [currentUserId]: {
          ...prev[currentUserId],
          avatarUrl: nextAvatar,
          bannerUrl: nextBanner,
          badges: nextBadges,
          telegramUrl: nextTelegram,
        },
      }));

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
        bio: nextBio,
        level: rankInfo.level,
      });

      if (!res.error) {
        // Also persist core identity fields into Supabase Auth user_metadata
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
            bio: nextBio ?? '',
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
            bio: nextBio || null,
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

  // Admin actions strictly gated to ADMIN_EMAIL or profiles.is_admin === true
  const adminUpdateUser = useCallback(
    async (
      targetUserId: string,
      patch: {
        accountRole?: AccountRole;
        badges?: string[];
        isVerified?: boolean;
        isPro?: boolean;
        customBadge?: string;
      }
    ): Promise<{ error?: string }> => {
      if (!isAdmin) {
        return { error: 'Доступ разрешён только администраторам VesperX.' };
      }
      const target = profileMapRef.current.get(targetUserId);
      if (!target) return { error: 'Пользователь не найден.' };

      const wasPro = Boolean(target.isPro);
      const nextIsPro = patch.isPro !== undefined ? patch.isPro : wasPro;
      const nextRole = patch.accountRole ?? target.accountRole ?? 'member';
      const currentVerified = Boolean(
        target.isVerified ?? target.badges?.includes('verified')
      );
      const nextIsVerified =
        patch.isVerified !== undefined
          ? patch.isVerified
          : patch.badges !== undefined
            ? patch.badges.includes('verified')
            : currentVerified;
      const baseBadges = patch.badges ?? target.badges ?? [];
      const nextBadges = nextIsVerified
        ? Array.from(new Set([...baseBadges, 'verified']))
        : baseBadges.filter((b) => b !== 'verified');
      const nextCustomBadge =
        patch.customBadge !== undefined
          ? patch.customBadge.trim()
          : (target.customBadge ?? '');

      setProfileOverrides((prev) => ({
        ...prev,
        [targetUserId]: {
          ...prev[targetUserId],
          accountRole: nextRole,
          badges: nextBadges,
          isVerified: nextIsVerified,
          customBadge: nextCustomBadge,
          isPro: nextIsPro,
        },
      }));

      setRawProfiles((prev) =>
        prev.map((row) =>
          String(row.id) === targetUserId
            ? {
                ...row,
                account_role: nextRole,
                is_admin: nextRole === 'admin',
                is_verified: nextIsVerified,
                is_pro: nextIsPro,
                custom_badge: nextCustomBadge || null,
                badges: nextBadges,
              }
            : row
        )
      );

      if (!wasPro && nextIsPro) {
        setProCeremonyTargetName(target.username.replace(/^@+/, ''));
      }

      // Persist resiliently to public.profiles (handles optional columns gracefully)
      const payloads: Record<string, unknown>[] = [
        {
          account_role: nextRole,
          is_admin: nextRole === 'admin',
          is_verified: nextIsVerified,
          is_pro: nextIsPro,
          custom_badge: nextCustomBadge || null,
          badges: nextBadges,
        },
        {
          account_role: nextRole,
          is_verified: nextIsVerified,
          is_pro: nextIsPro,
          custom_badge: nextCustomBadge || null,
          badges: nextBadges,
        },
        {
          account_role: nextRole,
          is_verified: nextIsVerified,
          is_pro: nextIsPro,
          badges: nextBadges,
        },
        {
          account_role: nextRole,
          is_pro: nextIsPro,
          badges: nextBadges,
        },
        {
          account_role: nextRole,
          is_verified: nextIsVerified,
          is_pro: nextIsPro,
        },
        {
          is_verified: nextIsVerified,
          is_pro: nextIsPro,
        },
      ];

      for (const payload of payloads) {
        const { error } = await supabase
          .from('profiles')
          .update(payload)
          .eq('id', targetUserId);
        if (!error) return {};
        if (!isSchemaColumnError(error)) {
          return { error: error.message };
        }
      }

      return {};
    },
    [isAdmin]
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

      const payloads: Record<string, unknown>[] = [
        {
          ...(cleanPhone !== undefined ? { phone: cleanPhone || null } : {}),
          ...(cleanTelegram !== undefined ? { telegram: cleanTelegram || null } : {}),
          ...(cleanRating !== undefined ? { rating: cleanRating } : {}),
          ...(nextStatus !== undefined ? { website_status: nextStatus } : {}),
          ...(hasLogoPatch ? { logo_url: cleanLogoUrl } : {}),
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
                };
              }
              return {
                ...c,
                ...(cleanPhone !== undefined ? { phone: cleanPhone } : {}),
                ...(cleanTelegram !== undefined ? { telegramHandle: cleanTelegram } : {}),
                ...(cleanRating !== undefined ? { rating: cleanRating } : {}),
                ...(nextStatus !== undefined ? { status: nextStatus } : {}),
                ...(hasLogoPatch ? { logoUrl: cleanLogoUrl ?? undefined } : {}),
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

  // 5b. Crowd-Radar (+50 XP / +10 XP) & AutoFlow 24/7 bulk insert into public.companies
  const awardBonusXp = useCallback(
    async (deltaXp: number, markReportedCompanyId?: string) => {
      if (deltaXp <= 0) return;

      const nextBonusXp = (workspace.bonusXp || 0) + deltaXp;
      const nextTotalXp = rankInfo.xp + deltaXp;
      let nextLevel = 1;
      let nextRankTitle = RANK_LADDER[0].title;
      for (const r of RANK_LADDER) {
        if (nextTotalXp >= r.minXp) {
          nextLevel = r.level;
          nextRankTitle = r.title;
        }
      }

      setWorkspace((prev) => ({
        ...prev,
        bonusXp: (prev.bonusXp || 0) + deltaXp,
        reportedWebsiteIds: markReportedCompanyId
          ? Array.from(new Set([...(prev.reportedWebsiteIds || []), markReportedCompanyId]))
          : prev.reportedWebsiteIds || [],
      }));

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
      void nextBonusXp;
    },
    [currentUserId, rankInfo.xp, workspace.bonusXp]
  );

  const submitCrowdLead = useCallback(
    async (
      params: CrowdLeadInput
    ): Promise<{ company?: Business; xpAwarded?: number; error?: string }> => {
      if (!currentUserId) {
        return { error: 'Войдите в аккаунт, чтобы добавлять компании и получать XP.' };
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

      // Prevent duplicate leads by normalized (name + city) or 10-digit phone
      const normNameCity = `${name.toLowerCase().replace(/[^a-zа-яё0-9]+/gi, '')}::${city.toLowerCase().replace(/[^a-zа-яё0-9]+/gi, '')}`;
      const normPhone = phone.replace(/\D/g, '').slice(-10);
      const duplicate = companies.find((c) => {
        const cKey = `${c.name.toLowerCase().replace(/[^a-zа-яё0-9]+/gi, '')}::${c.city.toLowerCase().replace(/[^a-zа-яё0-9]+/gi, '')}`;
        if (cKey === normNameCity) return true;
        if (normPhone.length === 10) {
          const cPhone = c.phone.replace(/\D/g, '').slice(-10);
          if (cPhone === normPhone) return true;
        }
        return false;
      });
      if (duplicate) {
        return {
          error: `Компания «${duplicate.name}» (${duplicate.city}) уже есть в базе VesperX.`,
        };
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

      let lastErr = 'Не удалось сохранить компанию в Supabase.';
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
          await awardBonusXp(XP_PER_CROWD_LEAD);
          return { company: normalized, xpAwarded: XP_PER_CROWD_LEAD };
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

  const reportCompanyWebsite = useCallback(
    async (
      companyId: string,
      rawWebsiteUrl: string
    ): Promise<{ xpAwarded?: number; normalizedUrl?: string; error?: string }> => {
      if (!currentUserId) {
        return { error: 'Войдите в аккаунт, чтобы отмечать сайты и получать XP.' };
      }

      const trimmed = rawWebsiteUrl.trim();
      if (!trimmed) {
        return { error: 'Укажите ссылку на найденный сайт компании.' };
      }
      if (/\s/.test(trimmed)) {
        return { error: 'Ссылка не должна содержать пробелов.' };
      }

      let normalizedUrl: string;
      try {
        normalizedUrl = normalizeSiteUrl(trimmed);
        const parsed = new URL(normalizedUrl);
        const host = parsed.hostname.toLowerCase();
        const tld = host.split('.').pop() ?? '';
        if (
          !host.includes('.') ||
          host === 'localhost' ||
          host.endsWith('.local') ||
          tld.length < 2
        ) {
          return { error: 'Укажите реальный адрес сайта, например https://company.ru.' };
        }
      } catch {
        return { error: 'Некорректный формат ссылки на сайт.' };
      }

      const payloads: Record<string, unknown>[] = [
        { has_website: true, website_url: normalizedUrl, website_status: 'has_site' },
        { has_website: true, website: normalizedUrl, website_status: 'has_site' },
        { has_website: true, website_url: normalizedUrl },
        { has_website: true },
        { website_status: 'has_site', website_url: normalizedUrl },
        { status: 'has_site' },
      ];

      let updatedInDb = false;
      let lastErr = 'Не удалось обновить статус сайта в Supabase.';

      for (const payload of payloads) {
        const { error } = await supabase
          .from('companies')
          .update(payload)
          .eq('id', companyId);

        if (!error) {
          updatedInDb = true;
          break;
        }
        lastErr = error.message;
        if (!isSchemaColumnError(error)) {
          return { error: error.message };
        }
      }

      if (!updatedInDb) {
        return { error: lastErr };
      }

      // Immediately mark hasWebsite = true in local state so it hides from «Только без сайта»
      setCompanies((prev) =>
        prev.map((c) =>
          c.id === companyId
            ? { ...c, hasWebsite: true, status: 'has_site', currentUrl: normalizedUrl }
            : c
        )
      );

      const alreadyRewarded = (workspace.reportedWebsiteIds || []).includes(companyId);
      const xpAwarded = alreadyRewarded ? 0 : XP_PER_SITE_REPORT;
      if (xpAwarded > 0) {
        await awardBonusXp(xpAwarded, companyId);
      }

      return { xpAwarded, normalizedUrl };
    },
    [awardBonusXp, currentUserId, workspace.reportedWebsiteIds]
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

      const buildRows = (mode: 'full' | 'standard' | 'minimal') =>
        cleanBatch.map((item) => {
          const phone = (item.phone ?? '').trim() || null;
          const telegram = (item.telegram ?? '')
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

      const modes: Array<'full' | 'standard' | 'minimal'> = ['full', 'standard', 'minimal'];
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
    [companies, isAdmin]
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
    []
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
    }) => {
      const now = new Date().toISOString();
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
    companiesError,
    refreshingCompanies,
    platformUsers,
    friendIds,
    friendUsernames,
    allCases,
    allArticles,
    communityScripts,
    groups,
    roomMessages,
    pinnedRoomIds: workspace.pinnedRoomIds,
    favorites: workspace.favorites,
    deals: workspace.deals,
    customScripts: workspace.customScripts,
    readNewsIds: workspace.readNewsIds,
    supportMessages: workspace.supportMessages,
    rankInfo,
    signInWithEmail,
    signUpWithEmail,
    signInWithTelegram,
    signInWithOAuth,
    signOut,
    refreshCloudData: () => refreshCloudData(session),
    refreshCompanies,
    toggleFriend,
    createGroupChat,
    leaveGroupChat,
    deleteGroupChat,
    publishCommunityScript,
    publishArticle,
    publishCase,
    sendRoomMessage,
    updateProfile,
    adminUpdateUser,
    adminCreateCompany,
    adminUpdateCompany,
    adminDeleteCompany,
    adminToggleCaseHidden,
    submitCrowdLead,
    reportCompanyWebsite,
    bulkInsertCompanies,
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
