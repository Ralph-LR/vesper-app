import { Business, DealRecord } from '../types';
import { STATUS_META } from '../data/businesses';

export const XP_PER_VERIFIED_SITE = 300;
export const XP_PER_CROWD_LEAD = 50;
export const XP_PER_SITE_REPORT = 10;

export const BASE_DAILY_CONTACT_LIMIT = 15;
export const BONUS_REVEALS_LEAD = 5;
export const BONUS_REVEALS_SITE_REPORT = 3;

export function getLocalDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatLeadFreshness(
  createdAt?: string,
  verifiedAt?: string,
  updatedAt?: string
): { label: string; shortLabel: string; isFresh: boolean } {
  const candidates: { date: Date; kind: 'updated' | 'added' }[] = [];
  const pushCandidate = (raw: string | undefined, kind: 'updated' | 'added') => {
    if (!raw) return;
    const d = new Date(raw);
    if (!Number.isNaN(d.getTime())) {
      candidates.push({ date: d, kind });
    }
  };

  pushCandidate(updatedAt, 'updated');
  pushCandidate(verifiedAt, 'updated');
  pushCandidate(createdAt, 'added');

  if (candidates.length === 0) {
    return { label: 'Проверен в базе', shortLabel: 'В базе', isFresh: false };
  }

  candidates.sort((a, b) => b.date.getTime() - a.date.getTime());
  const latest = candidates[0];
  const createdCandidate = candidates.find((c) => c.kind === 'added');
  const isActuallyUpdated =
    latest.kind === 'updated' &&
    (!createdCandidate ||
      latest.date.getTime() - createdCandidate.date.getTime() > 30 * 60 * 1000);
  const verb = isActuallyUpdated ? 'обновлён' : 'добавлен';
  const verbCap = isActuallyUpdated ? 'Обновлён' : 'Добавлен';

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const targetStart = new Date(
    latest.date.getFullYear(),
    latest.date.getMonth(),
    latest.date.getDate()
  ).getTime();
  const diffDays = Math.max(0, Math.round((todayStart - targetStart) / 86400000));

  if (diffDays === 0) {
    return {
      label: `Свежий лид · ${verb} сегодня`,
      shortLabel: 'Сегодня',
      isFresh: true,
    };
  }
  if (diffDays === 1) {
    return {
      label: `Свежий лид · ${verb} вчера`,
      shortLabel: 'Вчера',
      isFresh: true,
    };
  }
  if (diffDays <= 7) {
    return {
      label: `Свежий лид · ${verb} ${diffDays} дн. назад`,
      shortLabel: `${diffDays} дн.`,
      isFresh: true,
    };
  }
  const formatted = latest.date
    .toLocaleDateString('ru-RU', {
      day: 'numeric',
      month: 'short',
    })
    .replace(/\.$/, '');
  return {
    label: `${verbCap} ${formatted}`,
    shortLabel: formatted,
    isFresh: false,
  };
}

export function maskPhoneDisplay(phone?: string): string {
  const raw = (phone ?? '').trim();
  if (!raw) return '';
  const digits = raw.replace(/\D/g, '');
  if (digits.length < 6) return '•••-••-••';
  const last2 = digits.slice(-2);
  if (digits.length >= 10) {
    const code = digits.slice(-10, -7);
    return `+7 (${code}) •••-••-${last2}`;
  }
  return `${raw.slice(0, 4)} •••-••-${last2}`;
}

export const ICON_LEVEL_BASE = 20;
export const ICON_BASE_XP = 30000;
export const ICON_STEP_XP = 4000;

/**
 * 20-tier VesperX progression ladder with EN titles used across both RU and EN UI.
 * Beyond Lv. 20 (30,000 XP), levels scale infinitely (+4,000 XP per level) keeping the title «VesperX Icon».
 */
export const RANK_LADDER: { level: number; title: string; minXp: number }[] = [
  { level: 1, title: 'Initiate', minXp: 0 },
  { level: 2, title: 'Rookie', minXp: 300 },
  { level: 3, title: 'Scout', minXp: 600 },
  { level: 4, title: 'Operator', minXp: 1000 },
  { level: 5, title: 'Builder', minXp: 1500 },
  { level: 6, title: 'Coder', minXp: 2100 },
  { level: 7, title: 'Maker', minXp: 2800 },
  { level: 8, title: 'Craftsman', minXp: 3600 },
  { level: 9, title: 'Specialist', minXp: 4500 },
  { level: 10, title: 'Vanguard', minXp: 5500 },
  { level: 11, title: 'Expert', minXp: 6700 },
  { level: 12, title: 'Master', minXp: 8000 },
  { level: 13, title: 'Architect', minXp: 9500 },
  { level: 14, title: 'Visionary', minXp: 11200 },
  { level: 15, title: 'Elite', minXp: 13000 },
  { level: 16, title: 'Phantom', minXp: 15500 },
  { level: 17, title: 'Apex', minXp: 18500 },
  { level: 18, title: 'Sovereign', minXp: 22000 },
  { level: 19, title: 'Legend', minXp: 26000 },
  { level: 20, title: 'VesperX Icon', minXp: 30000 },
];

export function getMinXpForLevel(level: number): number {
  const safeLevel = Math.max(1, Math.floor(level || 1));
  if (safeLevel >= ICON_LEVEL_BASE) {
    return ICON_BASE_XP + (safeLevel - ICON_LEVEL_BASE) * ICON_STEP_XP;
  }
  return RANK_LADDER[safeLevel - 1]?.minXp ?? 0;
}

export function getLevelFromXp(xp: number): number {
  const safeXp = Math.max(0, Math.floor(Number.isFinite(xp) ? xp : 0));
  if (safeXp >= ICON_BASE_XP) {
    return ICON_LEVEL_BASE + Math.floor((safeXp - ICON_BASE_XP) / ICON_STEP_XP);
  }
  let level = 1;
  for (const r of RANK_LADDER) {
    if (safeXp >= r.minXp) level = r.level;
  }
  return level;
}

export function getRankTitleForLevel(level: number): string {
  const safeLevel = Math.max(1, Math.floor(level || 1));
  if (safeLevel >= ICON_LEVEL_BASE) return 'VesperX Icon';
  return RANK_LADDER[safeLevel - 1]?.title ?? 'Initiate';
}

export function formatXp(xp: number): string {
  const safe = Math.max(0, Math.round(Number.isFinite(xp) ? xp : 0));
  return safe.toLocaleString('ru-RU');
}

export interface RankProgress {
  level: number;
  rankTitle: string;
  nextRankTitle: string | null;
  xp: number;
  currentFloorXp: number;
  nextRankXp: number;
  progressPercent: number;
  completedCount: number;
  monthlyIncome: number;
  totalIncome: number;
}

export function computeRankAndIncome(
  deals: Record<string, DealRecord>,
  bonusXp = 0,
  override?: { xp?: number; level?: number }
): RankProgress {
  const completed = Object.values(deals).filter(
    (d) => d.stage === 'completed' && Boolean(d.liveUrl)
  );
  const completedXp = completed.reduce(
    (acc, d) => acc + (d.xpAwarded ?? XP_PER_VERIFIED_SITE),
    0
  );
  const computedXp = completedXp + Math.max(0, Math.round(bonusXp || 0));

  const hasOverrideXp =
    typeof override?.xp === 'number' && Number.isFinite(override.xp) && override.xp >= 0;
  const hasOverrideLevel =
    typeof override?.level === 'number' && Number.isFinite(override.level) && override.level >= 1;

  const xp = hasOverrideXp
    ? Math.max(0, Math.round(override!.xp!))
    : hasOverrideLevel
      ? Math.max(computedXp, getMinXpForLevel(override!.level!))
      : computedXp;

  const derivedLevel = getLevelFromXp(xp);
  const level = hasOverrideLevel
    ? hasOverrideXp
      ? Math.max(1, Math.floor(override!.level!))
      : Math.max(derivedLevel, Math.floor(override!.level!))
    : derivedLevel;

  const rankTitle = getRankTitleForLevel(level);
  const nextLevel = level + 1;
  const nextRankTitle = getRankTitleForLevel(nextLevel);
  const currentFloorXp = getMinXpForLevel(level);
  const nextRankXp = getMinXpForLevel(nextLevel);
  const rawProgress = ((xp - currentFloorXp) / Math.max(1, nextRankXp - currentFloorXp)) * 100;
  const progressPercent = Math.max(0, Math.min(100, Math.round(rawProgress)));

  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();

  let monthlyIncome = 0;
  let totalIncome = 0;

  for (const deal of completed) {
    const amount = Number.isFinite(deal.amount) ? Math.max(0, deal.amount) : 0;
    totalIncome += amount;
    const completedDate = new Date(deal.completedAt ?? deal.updatedAt);
    if (
      completedDate.getFullYear() === currentYear &&
      completedDate.getMonth() === currentMonth
    ) {
      monthlyIncome += amount;
    }
  }

  return {
    level,
    rankTitle,
    nextRankTitle,
    xp,
    currentFloorXp,
    nextRankXp,
    progressPercent,
    completedCount: completed.length,
    monthlyIncome,
    totalIncome,
  };
}

export function normalizeSiteUrl(raw: string): string {
  const trimmed = raw.trim();
  const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  const parsed = new URL(withProto);
  const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
  const cleanPath = parsed.pathname.replace(/\/+$/, '');
  return `https://${host}${cleanPath}`;
}

/**
 * Strict anti-fraud validation for completing a deal into Portfolio:
 * 1. Client name must be present (>= 2 chars)
 * 2. URL must explicitly start with https:// (or valid domain normalized to https://) with a real public TLD
 * 3. URL must NOT duplicate any already submitted completed project URL
 */
export function validatePortfolioSubmission(params: {
  rawUrl: string;
  clientName: string;
  existingDeals: Record<string, DealRecord>;
  currentBusinessId?: string;
}): {
  valid: boolean;
  normalizedUrl?: string;
  error?: string;
} {
  const client = params.clientName.trim();
  if (client.length < 2) {
    return { valid: false, error: 'Укажите название клиента (минимум 2 символа).' };
  }

  const trimmed = params.rawUrl.trim();
  if (!trimmed) {
    return { valid: false, error: 'Укажите ссылку на сданный сайт (https://...).' };
  }
  if (!/^https:\/\//i.test(trimmed)) {
    return { valid: false, error: 'Ссылка должна начинаться с https:// (например, https://client-site.ru).' };
  }
  if (/\s/.test(trimmed)) {
    return { valid: false, error: 'Ссылка не должна содержать пробелов.' };
  }

  let normalizedUrl: string;
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    if (
      !host.includes('.') ||
      host.startsWith('.') ||
      host.endsWith('.') ||
      host === 'localhost' ||
      host.endsWith('.local') ||
      host.endsWith('.example')
    ) {
      return { valid: false, error: 'Нужен реальный публичный домен, например https://studio-site.ru.' };
    }
    const tld = host.split('.').pop() ?? '';
    if (tld.length < 2) {
      return { valid: false, error: 'Проверьте доменную зону (.ru, .рф, .com и т.д.).' };
    }
    normalizedUrl = normalizeSiteUrl(trimmed);
  } catch {
    return { valid: false, error: 'Некорректный формат ссылки.' };
  }

  // Block duplicate liveUrl across completed projects
  const duplicate = Object.values(params.existingDeals).find((d) => {
    if (d.stage !== 'completed' || !d.liveUrl) return false;
    if (params.currentBusinessId && d.businessId === params.currentBusinessId) return false;
    try {
      return normalizeSiteUrl(d.liveUrl) === normalizedUrl;
    } catch {
      return d.liveUrl.toLowerCase() === normalizedUrl.toLowerCase();
    }
  });

  if (duplicate) {
    return {
      valid: false,
      error: `Эта ссылка уже сдана в проекте «${duplicate.clientName}». Повторное начисление XP за один сайт запрещено.`,
    };
  }

  return { valid: true, normalizedUrl };
}

export function formatRub(amount: number): string {
  return `${new Intl.NumberFormat('ru-RU').format(Math.max(0, Math.round(amount)))} ₽`;
}

export function exportFavoritesToCsv(businesses: Business[]): void {
  const headers = [
    'Компания',
    'Город',
    'Район',
    'Ниша',
    'Рейтинг',
    'Отзывы',
    'Статус сайта',
    'Ориентир чека',
    'Телефон',
    'Telegram',
    'Суть задачи',
    'Яндекс Карты',
  ];

  const escapeCell = (value: string | number | undefined) => {
    const str = String(value ?? '').replace(/"/g, '""');
    return `"${str}"`;
  };

  const rows = businesses.map((b) =>
    [
      b.name,
      b.city,
      b.district ?? '—',
      b.nicheLabel,
      b.rating.toFixed(1),
      b.reviewCount,
      STATUS_META[b.status].label,
      b.estimatedCheck,
      b.phone,
      `@${b.telegramHandle}`,
      b.taskSummary,
      b.yandexMapsUrl,
    ]
      .map(escapeCell)
      .join(';')
  );

  const csvContent = '\uFEFF' + [headers.map(escapeCell).join(';'), ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `vesper-favorites-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
