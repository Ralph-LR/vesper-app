export type CalculatorMode = 'start' | 'experienced';

export type ProjectTierId = 'mini' | 'landing' | 'multipage' | 'shop';

export interface ProjectTierConfig {
  id: ProjectTierId;
  title: string;
  subtitle: string;
  startPrice: number;
  experiencedPrice: number;
  startDays: number;
  experiencedDays: number;
}

export interface AddonModuleConfig {
  id: string;
  label: string;
  detail: string;
  startPrice: number;
  experiencedPrice: number;
  days: number;
}

export interface SavedCalculatorState {
  mode: CalculatorMode;
  selectedTypeId: ProjectTierId;
  customBasePrices: Partial<Record<ProjectTierId, number>>;
  selectedAddons: string[];
  clientName: string;
}

export interface CardServiceTier {
  id: ProjectTierId;
  title: string;
  subtitle: string;
  price: number;
  days: number;
}

export const PROJECT_TIERS: ProjectTierConfig[] = [
  {
    id: 'mini',
    title: 'Мини-лендинг / первый кейс',
    subtitle: 'Аккуратный одноэкранник с услугами, адресом и заявкой в Telegram',
    startPrice: 5000,
    experiencedPrice: 15000,
    startDays: 2,
    experiencedDays: 3,
  },
  {
    id: 'landing',
    title: 'Лендинг',
    subtitle: 'Полноценная продающая страница под ключевую услугу или акцию',
    startPrice: 10000,
    experiencedPrice: 25000,
    startDays: 5,
    experiencedDays: 7,
  },
  {
    id: 'multipage',
    title: 'Многостраничный',
    subtitle: 'Главная, услуги, портфолио, о компании, отзывы и контакты',
    startPrice: 25000,
    experiencedPrice: 50000,
    startDays: 10,
    experiencedDays: 14,
  },
  {
    id: 'shop',
    title: 'Магазин',
    subtitle: 'Каталог с категориями, карточками товаров, корзиной и оформлением',
    startPrice: 45000,
    experiencedPrice: 85000,
    startDays: 14,
    experiencedDays: 21,
  },
];

export const CALCULATOR_ADDONS: AddonModuleConfig[] = [
  {
    id: 'quiz',
    label: 'Квиз-форма расчёта стоимости',
    detail: 'Интерактивный подбор услуги и сбор тёплых заявок',
    startPrice: 2000,
    experiencedPrice: 6000,
    days: 1,
  },
  {
    id: 'telegram_crm',
    label: 'Уведомления в Telegram и таблица заявок',
    detail: 'Мгновенная отправка лидов с сайта в Telegram-бот и Google Таблицу',
    startPrice: 2000,
    experiencedPrice: 5000,
    days: 1,
  },
  {
    id: 'seo',
    label: 'Мобильный адаптив + базовое SEO',
    detail: 'Мета-теги, фавикон, Яндекс.Метрика и оптимизация загрузки',
    startPrice: 1500,
    experiencedPrice: 4500,
    days: 1,
  },
  {
    id: 'copywriting',
    label: 'Тексты и структура под нишу',
    detail: 'Офферы, блоки доверия и ответы на частые возражения клиентов',
    startPrice: 2500,
    experiencedPrice: 7000,
    days: 2,
  },
];

function storageKey(userId?: string): string {
  return `vesperx_price_calc_v2_${userId?.trim() || 'guest'}`;
}

export function getDefaultCalculatorState(): SavedCalculatorState {
  return {
    mode: 'start',
    selectedTypeId: 'mini',
    customBasePrices: {},
    selectedAddons: ['seo'],
    clientName: '',
  };
}

export function loadSavedCalculatorState(userId?: string): SavedCalculatorState {
  const fallback = getDefaultCalculatorState();
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(storageKey(userId));
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<SavedCalculatorState>;
    const mode: CalculatorMode = parsed.mode === 'experienced' ? 'experienced' : 'start';
    const validIds: ProjectTierId[] = ['mini', 'landing', 'multipage', 'shop'];
    const selectedTypeId: ProjectTierId =
      parsed.selectedTypeId && validIds.includes(parsed.selectedTypeId)
        ? parsed.selectedTypeId
        : fallback.selectedTypeId;
    const customBasePrices: Partial<Record<ProjectTierId, number>> = {};
    if (parsed.customBasePrices && typeof parsed.customBasePrices === 'object') {
      for (const id of validIds) {
        const val = Number((parsed.customBasePrices as Record<string, unknown>)[id]);
        if (Number.isFinite(val) && val >= 0) {
          customBasePrices[id] = Math.round(val);
        }
      }
    }
    const selectedAddons = Array.isArray(parsed.selectedAddons)
      ? parsed.selectedAddons.filter((x): x is string => typeof x === 'string')
      : fallback.selectedAddons;
    const clientName = typeof parsed.clientName === 'string' ? parsed.clientName : '';
    return {
      mode,
      selectedTypeId,
      customBasePrices,
      selectedAddons,
      clientName,
    };
  } catch {
    return fallback;
  }
}

export function saveCalculatorState(userId: string | undefined, state: SavedCalculatorState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(storageKey(userId), JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function getTierBasePrice(tier: ProjectTierConfig, mode: CalculatorMode): number {
  return mode === 'experienced' ? tier.experiencedPrice : tier.startPrice;
}

export function getTierDays(tier: ProjectTierConfig, mode: CalculatorMode): number {
  return mode === 'experienced' ? tier.experiencedDays : tier.startDays;
}

export function getServicePackagesForCard(userId?: string): CardServiceTier[] {
  const saved = userId ? loadSavedCalculatorState(userId) : getDefaultCalculatorState();
  return PROJECT_TIERS.map((tier) => {
    const custom = saved.customBasePrices[tier.id];
    const price =
      typeof custom === 'number' && Number.isFinite(custom) && custom >= 0
        ? custom
        : getTierBasePrice(tier, saved.mode);
    return {
      id: tier.id,
      title: tier.title,
      subtitle: tier.subtitle,
      price,
      days: getTierDays(tier, saved.mode),
    };
  });
}
