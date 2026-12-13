import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Article,
  ArticleTag,
  Business,
  CaseStudy,
  CommunityMessage,
  CustomScript,
  DealRecord,
  DealStage,
  DirectMessage,
  SupportMessage,
  UserProfile,
} from '../types';
import { PLATFORM_CASES } from '../data/offers';
import { SEED_ARTICLES, SEED_DIRECT_THREADS } from '../data/community';
import { computeRankAndIncome, XP_PER_VERIFIED_SITE } from '../utils/vesperHelpers';

const STORAGE_KEY = 'vesper_v30_state';

interface PersistedState {
  profile: UserProfile;
  favorites: string[];
  deals: Record<string, DealRecord>;
  customScripts: CustomScript[];
  readNewsIds: string[];
  supportMessages: SupportMessage[];
  communityMessages: CommunityMessage[];
  friendUsernames: string[];
  directThreads: Record<string, DirectMessage[]>;
  userArticles: Article[];
}

const DEFAULT_STATE: PersistedState = {
  profile: {
    name: 'Алексей Морозов',
    username: 'alex_vesper',
    city: 'Москва',
    avatarUrl: '/src/assets/images/vesper_user_avatar_1797088028531.jpg',
    joinedLabel: 'В Vesper с декабря 2026',
    senderRole: 'продуктовый дизайнер и веб-разработчик',
    portfolioUrl: 'https://morozov-web.ru',
    monthlyGoal: 350000,
  },
  favorites: ['msk-kuzov-lab', 'sochi-more-coffee', 'ekb-linia-pilates'],
  deals: {
    'msk-nord-dent': {
      businessId: 'msk-nord-dent',
      clientName: 'Клиника NordDent',
      city: 'Москва',
      nicheLabel: 'Стоматология',
      stage: 'negotiation',
      amount: 65000,
      updatedAt: '2026-12-12T08:40:00.000Z',
      note: 'Управляющая посмотрела разбор мобильной формы, обсуждаем смету.',
    },
    'khimki-vag-profi': {
      businessId: 'khimki-vag-profi',
      clientName: 'Техцентр VAG-Профи Химки',
      city: 'Химки',
      nicheLabel: 'Автосервис',
      stage: 'in_progress',
      amount: 55000,
      updatedAt: '2026-12-12T10:15:00.000Z',
      note: 'Собираем прототип калькулятора ТО и форму отправки VIN.',
    },
    'spb-mayak-bistro': {
      businessId: 'spb-mayak-bistro',
      clientName: 'Бистро «Маяк на Рубинштейна»',
      city: 'Санкт-Петербург',
      nicheLabel: 'Ресторан и винотека',
      stage: 'completed',
      amount: 52000,
      updatedAt: '2026-12-09T17:30:00.000Z',
      completedAt: '2026-12-09T17:30:00.000Z',
      durationDays: 11,
      liveUrl: 'https://mayak-rubinshteina.ru',
      note: 'Перенесли сайт на быстрый стек, добавили мобильное меню и бронь столов.',
      xpAwarded: XP_PER_VERIFIED_SITE,
    },
  },
  customScripts: [
    {
      id: 'cs-1',
      title: 'Мой быстрый пинг для автосервисов',
      category: 'outreach',
      body: 'Добрый день! Посмотрел вашу карточку на Картах — сильные отзывы. Я собираю быстрые сайты для автосервисов с калькулятором ТО и записью по VIN в WhatsApp. Могу показать 2 похожих запуска и прикинуть сроки?',
      createdAt: '2026-12-10T11:00:00.000Z',
    },
  ],
  readNewsIds: ['news-3'],
  supportMessages: [
    {
      id: 'sup-welcome',
      role: 'support',
      text: 'Здравствуйте! Это поддержка Vesper. Пришлите вопрос, скриншот сайта клиента или файл КП — поможем разобрать точку роста, усилить оффер или подсказать по базе городов.',
      createdAt: '2026-12-12T08:00:00.000Z',
    },
  ],
  communityMessages: [
    {
      id: 'com-1',
      authorUsername: 'dmitry_sokolov',
      authorName: 'Дмитрий Соколов',
      authorRole: 'веб-дизайнер · Тильда и React',
      authorCity: 'Екатеринбург',
      authorLevel: 6,
      text: 'Ребята, вчера закрыл детейлинг из «Волны» на 60 000 ₽ за лендинг с калькулятором оклейки. Сработал короткий заход в MAX + прикрепил быстрый набросок первого экрана, владелец ответил через 15 минут.',
      createdAt: '2026-12-12T07:25:00.000Z',
    },
    {
      id: 'com-2',
      authorUsername: 'alina_ui',
      authorName: 'Алина Кравцова',
      authorRole: 'продуктовый дизайнер',
      authorCity: 'Санкт-Петербург',
      authorLevel: 6,
      text: 'Подтверждаю по MAX — у локальных клиник и автосервисов там почти нет спама, поэтому отвечают намного охотнее, чем в холодной почте. Главное не слать полотно текста на 4 абзаца.',
      createdAt: '2026-12-12T08:04:00.000Z',
    },
    {
      id: 'com-3',
      authorUsername: 'max_dev',
      authorName: 'Максим Орлов',
      authorRole: 'фронтенд-разработчик',
      authorCity: 'Казань',
      authorLevel: 5,
      text: 'Кто сейчас работает со стоматологиями и бьюти в регионах — на какой чек заходите за 1-страничник с записью в WhatsApp? Я ставлю 45 000 – 55 000 ₽ с запуском за 7 дней, соглашаются без торга.',
      createdAt: '2026-12-12T08:42:00.000Z',
    },
    {
      id: 'com-4',
      authorUsername: 'egor_studio',
      authorName: 'Егор Власов',
      authorRole: 'основатель бутик-студии',
      authorCity: 'Краснодар',
      authorLevel: 7,
      text: 'Если у клиента уже крутится Директ, сразу показываю 2 скриншота их мобильной формы с телефона и рядом короткую смету из калькулятора КП — конверсия в созвон держится около 40%.',
      createdAt: '2026-12-12T09:15:00.000Z',
    },
  ],
  friendUsernames: ['alina_ui', 'max_dev'],
  directThreads: SEED_DIRECT_THREADS,
  userArticles: [],
};

function loadState(): PersistedState {
  try {
    const raw =
      localStorage.getItem(STORAGE_KEY) ??
      localStorage.getItem('vesper_v25_state') ??
      localStorage.getItem('vesper_v2_state');
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    const normalizedCommunity: CommunityMessage[] =
      Array.isArray(parsed.communityMessages) && parsed.communityMessages.length > 0
        ? parsed.communityMessages.map((m) => ({
            ...m,
            authorUsername:
              m.authorUsername ||
              (m.isCurrentUser ? parsed.profile?.username || 'alex_vesper' : 'vesper_member'),
          }))
        : DEFAULT_STATE.communityMessages;

    return {
      profile: { ...DEFAULT_STATE.profile, ...(parsed.profile ?? {}) },
      favorites: Array.isArray(parsed.favorites) ? parsed.favorites : DEFAULT_STATE.favorites,
      deals: parsed.deals && typeof parsed.deals === 'object' ? parsed.deals : DEFAULT_STATE.deals,
      customScripts: Array.isArray(parsed.customScripts)
        ? parsed.customScripts
        : DEFAULT_STATE.customScripts,
      readNewsIds: Array.isArray(parsed.readNewsIds)
        ? parsed.readNewsIds
        : DEFAULT_STATE.readNewsIds,
      supportMessages:
        Array.isArray(parsed.supportMessages) && parsed.supportMessages.length > 0
          ? parsed.supportMessages
          : DEFAULT_STATE.supportMessages,
      communityMessages: normalizedCommunity,
      friendUsernames: Array.isArray(parsed.friendUsernames)
        ? parsed.friendUsernames
        : DEFAULT_STATE.friendUsernames,
      directThreads:
        parsed.directThreads && typeof parsed.directThreads === 'object'
          ? { ...DEFAULT_STATE.directThreads, ...parsed.directThreads }
          : DEFAULT_STATE.directThreads,
      userArticles: Array.isArray(parsed.userArticles) ? parsed.userArticles : [],
    };
  } catch {
    return DEFAULT_STATE;
  }
}

export function useVesperStore() {
  const [state, setState] = useState<PersistedState>(loadState);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  const rankInfo = useMemo(() => computeRankAndIncome(state.deals), [state.deals]);

  const allCases = useMemo<CaseStudy[]>(() => {
    const userCases: CaseStudy[] = Object.values(state.deals)
      .filter((d) => d.stage === 'completed' && Boolean(d.liveUrl))
      .sort(
        (a, b) =>
          new Date(b.completedAt ?? b.updatedAt).getTime() -
          new Date(a.completedAt ?? a.updatedAt).getTime()
      )
      .map((d) => ({
        id: `user-case-${d.businessId}`,
        clientName: d.clientName,
        city: d.city,
        nicheLabel: d.nicheLabel,
        format: d.note?.trim() || 'Разработка и запуск сайта',
        duration: `${d.durationDays ?? 14} дн.`,
        checkAmount: d.amount,
        resultMetric: 'Подтверждённый проект из портфолио',
        liveUrl: d.liveUrl!,
        isUserProject: true,
        completedAt: d.completedAt ?? d.updatedAt,
        authorUsername: state.profile.username,
        authorName: state.profile.name,
      }));

    return [...userCases, ...PLATFORM_CASES];
  }, [state.deals, state.profile.name, state.profile.username]);

  const allArticles = useMemo<Article[]>(
    () => [...state.userArticles, ...SEED_ARTICLES],
    [state.userArticles]
  );

  const toggleFavorite = useCallback((businessId: string) => {
    setState((prev) => {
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
    setState((prev) => {
      if (prev.favorites.includes(businessId)) return prev;
      return {
        ...prev,
        favorites: [businessId, ...prev.favorites],
      };
    });
  }, []);

  const upsertDealFromBusiness = useCallback(
    (business: Business, stage: DealStage, note?: string) => {
      setState((prev) => {
        const existing = prev.deals[business.id];
        return {
          ...prev,
          deals: {
            ...prev.deals,
            [business.id]: {
              ...existing,
              businessId: business.id,
              clientName: existing?.clientName || business.name,
              city: existing?.city || business.city,
              nicheLabel: existing?.nicheLabel || business.nicheLabel,
              stage,
              amount: existing?.amount ?? business.estimatedCheckNumber,
              updatedAt: new Date().toISOString(),
              note: note !== undefined ? note : existing?.note,
            },
          },
        };
      });
    },
    []
  );

  const updateDealStage = useCallback((businessId: string, stage: DealStage) => {
    setState((prev) => {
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
    setState((prev) => {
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
      setState((prev) => {
        const existing = prev.deals[params.businessId];
        const now = new Date().toISOString();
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
    },
    []
  );

  const removeDeal = useCallback((businessId: string) => {
    setState((prev) => {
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
      setState((prev) => ({
        ...prev,
        customScripts: [item, ...prev.customScripts],
      }));
    },
    []
  );

  const deleteCustomScript = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      customScripts: prev.customScripts.filter((s) => s.id !== id),
    }));
  }, []);

  const markAllNewsRead = useCallback((ids: string[]) => {
    setState((prev) => ({
      ...prev,
      readNewsIds: Array.from(new Set([...prev.readNewsIds, ...ids])),
    }));
  }, []);

  const appendSupportMessage = useCallback((msg: SupportMessage) => {
    setState((prev) => ({
      ...prev,
      supportMessages: [...prev.supportMessages, msg].slice(-40),
    }));
  }, []);

  const clearSupportMessages = useCallback(() => {
    setState((prev) => ({
      ...prev,
      supportMessages: DEFAULT_STATE.supportMessages,
    }));
  }, []);

  const appendCommunityMessage = useCallback((msg: CommunityMessage) => {
    setState((prev) => ({
      ...prev,
      communityMessages: [...prev.communityMessages, msg].slice(-60),
    }));
  }, []);

  const toggleFriend = useCallback((username: string) => {
    setState((prev) => {
      const exists = prev.friendUsernames.includes(username);
      return {
        ...prev,
        friendUsernames: exists
          ? prev.friendUsernames.filter((u) => u !== username)
          : [username, ...prev.friendUsernames],
      };
    });
  }, []);

  const appendDirectMessage = useCallback((peerUsername: string, msg: DirectMessage) => {
    setState((prev) => {
      const existing = prev.directThreads[peerUsername] ?? [];
      return {
        ...prev,
        directThreads: {
          ...prev.directThreads,
          [peerUsername]: [...existing, msg].slice(-60),
        },
      };
    });
  }, []);

  const addUserArticle = useCallback(
    (params: { title: string; tag: ArticleTag; body: string }) => {
      setState((prev) => {
        const words = params.body.trim().split(/\s+/).filter(Boolean).length;
        const readMinutes = Math.max(1, Math.round(words / 160));
        const newArticle: Article = {
          id: `art-u-${Date.now()}`,
          title: params.title.trim(),
          tag: params.tag,
          body: params.body.trim(),
          authorUsername: prev.profile.username,
          authorName: prev.profile.name,
          authorRole: `${prev.profile.senderRole} · ${prev.profile.city}`,
          createdAt: new Date().toISOString(),
          readMinutes,
          isUserArticle: true,
        };
        return {
          ...prev,
          userArticles: [newArticle, ...prev.userArticles],
        };
      });
    },
    []
  );

  const updateProfile = useCallback((patch: Partial<UserProfile>) => {
    setState((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        ...patch,
      },
    }));
  }, []);

  return {
    profile: state.profile,
    favorites: state.favorites,
    deals: state.deals,
    customScripts: state.customScripts,
    readNewsIds: state.readNewsIds,
    supportMessages: state.supportMessages,
    communityMessages: state.communityMessages,
    friendUsernames: state.friendUsernames,
    directThreads: state.directThreads,
    rankInfo,
    allCases,
    allArticles,
    toggleFavorite,
    addFavorite,
    upsertDealFromBusiness,
    updateDealStage,
    updateDealAmount,
    completeDealVerified,
    removeDeal,
    addCustomScript,
    deleteCustomScript,
    markAllNewsRead,
    appendSupportMessage,
    clearSupportMessages,
    appendCommunityMessage,
    toggleFriend,
    appendDirectMessage,
    addUserArticle,
    updateProfile,
  };
}
