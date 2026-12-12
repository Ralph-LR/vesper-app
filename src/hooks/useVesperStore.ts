import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Business,
  CaseStudy,
  CustomScript,
  DealRecord,
  DealStage,
  SupportMessage,
  UserProfile,
} from '../types';
import { PLATFORM_CASES } from '../data/offers';
import { computeRankAndIncome, XP_PER_VERIFIED_SITE } from '../utils/vesperHelpers';

const STORAGE_KEY = 'vesper_v25_state';

interface PersistedState {
  profile: UserProfile;
  favorites: string[];
  deals: Record<string, DealRecord>;
  customScripts: CustomScript[];
  readNewsIds: string[];
  supportMessages: SupportMessage[];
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
      amount: 240000,
      updatedAt: '2026-12-12T08:40:00.000Z',
      note: 'Управляющая посмотрела разбор мобильной формы, обсуждаем смету.',
    },
    'khimki-vag-profi': {
      businessId: 'khimki-vag-profi',
      clientName: 'Техцентр VAG-Профи Химки',
      city: 'Химки',
      nicheLabel: 'Автосервис',
      stage: 'in_progress',
      amount: 160000,
      updatedAt: '2026-12-12T10:15:00.000Z',
      note: 'Собираем прототип калькулятора ТО и форму отправки VIN.',
    },
    'spb-mayak-bistro': {
      businessId: 'spb-mayak-bistro',
      clientName: 'Бистро «Маяк на Рубинштейна»',
      city: 'Санкт-Петербург',
      nicheLabel: 'Ресторан и винотека',
      stage: 'completed',
      amount: 145000,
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
};

function loadState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem('vesper_v2_state');
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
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
      }));

    return [...userCases, ...PLATFORM_CASES];
  }, [state.deals]);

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
    rankInfo,
    allCases,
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
    updateProfile,
  };
}
