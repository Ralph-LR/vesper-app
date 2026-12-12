import { useCallback, useEffect, useMemo, useState } from 'react';
import { DealRecord, DealStage, HistoryEntry, UserProfile } from '../types';
import { computeLevelFromDeals, XP_PER_VERIFIED_SITE } from '../utils/vesperHelpers';

const STORAGE_KEY = 'vesper_b2b_state_v1';

interface PersistedState {
  profile: UserProfile;
  favorites: string[];
  deals: Record<string, DealRecord>;
  history: HistoryEntry[];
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
  },
  favorites: [
    'kuzov-detailing-danilovsky',
    'atelier-velvet-ramenki',
    'kazan-specialty-coffee',
  ],
  deals: {
    'nord-dent-presnya': {
      businessId: 'nord-dent-presnya',
      stage: 'contacted',
      updatedAt: '2026-12-11T15:30:00.000Z',
      note: 'Отправил разбор мобильной формы записи в Telegram управляющей.',
    },
    'khimki-vag-service': {
      businessId: 'khimki-vag-service',
      stage: 'in_progress',
      updatedAt: '2026-12-12T09:15:00.000Z',
      note: 'Согласовали прототип калькулятора ТО для Audi и VW, сборка в работе.',
    },
    'spb-ceramica-bistro': {
      businessId: 'spb-ceramica-bistro',
      stage: 'completed',
      updatedAt: '2026-12-08T18:20:00.000Z',
      completedAt: '2026-12-08T18:20:00.000Z',
      liveUrl: 'https://mayak-rubinshteina.ru',
      note: 'Перезапустили сайт с мобильным меню и онлайн-бронью столов.',
      xpAwarded: XP_PER_VERIFIED_SITE,
    },
  },
  history: [
    { businessId: 'kuzov-detailing-danilovsky', viewedAt: '2026-12-12T10:40:00.000Z' },
    { businessId: 'nord-dent-presnya', viewedAt: '2026-12-12T09:50:00.000Z' },
    { businessId: 'kuntsevo-padel-club', viewedAt: '2026-12-11T19:12:00.000Z' },
  ],
};

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    return {
      profile: { ...DEFAULT_STATE.profile, ...(parsed.profile ?? {}) },
      favorites: Array.isArray(parsed.favorites) ? parsed.favorites : DEFAULT_STATE.favorites,
      deals: parsed.deals && typeof parsed.deals === 'object' ? parsed.deals : DEFAULT_STATE.deals,
      history: Array.isArray(parsed.history) ? parsed.history : DEFAULT_STATE.history,
    };
  } catch {
    return DEFAULT_STATE;
  }
}

export function useVesperStore() {
  const [state, setState] = useState<PersistedState>(loadInitialState);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors silently
    }
  }, [state]);

  const levelInfo = useMemo(() => computeLevelFromDeals(state.deals), [state.deals]);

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

  const recordView = useCallback((businessId: string) => {
    setState((prev) => {
      const filtered = prev.history.filter((item) => item.businessId !== businessId);
      return {
        ...prev,
        history: [{ businessId, viewedAt: new Date().toISOString() }, ...filtered].slice(0, 24),
      };
    });
  }, []);

  const setDealStage = useCallback((businessId: string, stage: DealStage, note?: string) => {
    setState((prev) => {
      const existing = prev.deals[businessId];
      return {
        ...prev,
        deals: {
          ...prev.deals,
          [businessId]: {
            ...existing,
            businessId,
            stage,
            updatedAt: new Date().toISOString(),
            note: note !== undefined ? note : existing?.note,
          },
        },
      };
    });
  }, []);

  const updateDealNote = useCallback((businessId: string, note: string) => {
    setState((prev) => {
      const existing = prev.deals[businessId];
      if (!existing) return prev;
      return {
        ...prev,
        deals: {
          ...prev.deals,
          [businessId]: {
            ...existing,
            note,
            updatedAt: new Date().toISOString(),
          },
        },
      };
    });
  }, []);

  const completeDealWithUrl = useCallback(
    (businessId: string, liveUrl: string, note?: string) => {
      setState((prev) => {
        const existing = prev.deals[businessId];
        const now = new Date().toISOString();
        return {
          ...prev,
          deals: {
            ...prev.deals,
            [businessId]: {
              ...existing,
              businessId,
              stage: 'completed',
              liveUrl,
              completedAt: existing?.completedAt ?? now,
              updatedAt: now,
              note: note !== undefined ? note : existing?.note,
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
      const nextDeals = { ...prev.deals };
      delete nextDeals[businessId];
      return { ...prev, deals: nextDeals };
    });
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

  const clearHistory = useCallback(() => {
    setState((prev) => ({ ...prev, history: [] }));
  }, []);

  return {
    profile: state.profile,
    favorites: state.favorites,
    deals: state.deals,
    history: state.history,
    levelInfo,
    toggleFavorite,
    addFavorite,
    recordView,
    setDealStage,
    updateDealNote,
    completeDealWithUrl,
    removeDeal,
    updateProfile,
    clearHistory,
  };
}
