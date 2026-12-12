import { Business, DealRecord } from '../types';
import { STATUS_META } from '../data/businesses';

export const XP_PER_VERIFIED_SITE = 300;

export interface LevelProgress {
  level: number;
  xp: number;
  currentLevelFloor: number;
  nextLevelXp: number;
  progressPercent: number;
  completedCount: number;
  rankTitle: string;
}

const LEVEL_THRESHOLDS = [0, 250, 600, 1050, 1600, 2250, 3000];
const RANK_TITLES = [
  'Новичок витрины',
  'Практик B2B',
  'Резидент Vesper',
  'Профи запуска',
  'Ведущая студия',
  'Мастер конверсии',
  'Легенда Vesper',
];

export function computeLevelFromDeals(deals: Record<string, DealRecord>): LevelProgress {
  const completedDeals = Object.values(deals).filter(
    (d) => d.stage === 'completed' && Boolean(d.liveUrl)
  );
  const xp = completedDeals.reduce((sum, d) => sum + (d.xpAwarded ?? XP_PER_VERIFIED_SITE), 0);

  let level = 1;
  for (let i = 0; i < LEVEL_THRESHOLDS.length; i++) {
    if (xp >= LEVEL_THRESHOLDS[i]) {
      level = i + 1;
    }
  }

  const currentLevelFloor = LEVEL_THRESHOLDS[Math.min(level - 1, LEVEL_THRESHOLDS.length - 1)];
  const nextLevelXp =
    level < LEVEL_THRESHOLDS.length
      ? LEVEL_THRESHOLDS[level]
      : currentLevelFloor + 900;

  const span = Math.max(1, nextLevelXp - currentLevelFloor);
  const progressPercent = Math.min(100, Math.round(((xp - currentLevelFloor) / span) * 100));

  return {
    level,
    xp,
    currentLevelFloor,
    nextLevelXp,
    progressPercent,
    completedCount: completedDeals.length,
    rankTitle: RANK_TITLES[Math.min(level - 1, RANK_TITLES.length - 1)],
  };
}

export function validateSubmittedSiteUrl(raw: string): {
  valid: boolean;
  normalized?: string;
  error?: string;
} {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: false, error: 'Укажите ссылку на готовый сайт' };
  }
  if (/\s/.test(trimmed)) {
    return { valid: false, error: 'Ссылка не должна содержать пробелов' };
  }
  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withProtocol);
    const host = parsed.hostname.toLowerCase();
    if (
      !host.includes('.') ||
      host.startsWith('.') ||
      host.endsWith('.') ||
      host === 'localhost' ||
      host.endsWith('.local')
    ) {
      return { valid: false, error: 'Нужен реальный домен, например https://studio-site.ru' };
    }
    const tld = host.split('.').pop() || '';
    if (tld.length < 2) {
      return { valid: false, error: 'Проверьте доменную зону (например, .ru, .рф, .com)' };
    }
    return { valid: true, normalized: parsed.toString().replace(/\/$/, '') };
  } catch {
    return { valid: false, error: 'Некорректный формат ссылки' };
  }
}

export function exportFavoritesToCsv(businesses: Business[]): void {
  const headers = [
    'Компания',
    'Ниша',
    'Город',
    'Район',
    'Адрес',
    'Рейтинг',
    'Отзывы',
    'Статус сайта',
    'Телефон',
    'Telegram',
    'Чем помочь бизнесу',
  ];

  const escapeCell = (value: string | number | undefined) => {
    const str = String(value ?? '').replace(/"/g, '""');
    return `"${str}"`;
  };

  const rows = businesses.map((b) =>
    [
      b.name,
      b.nicheLabel,
      b.city,
      b.district ? `${b.okrug ? `${b.okrug}, ` : ''}${b.district}` : '—',
      b.address,
      b.rating.toFixed(1),
      b.reviewCount,
      STATUS_META[b.status].label,
      b.phone,
      `@${b.telegramHandle}`,
      b.howToHelp,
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

export function formatRelativeDateRu(isoDate: string): string {
  const date = new Date(isoDate);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return 'Только что';
  if (diffMin < 60) return `${diffMin} мин назад`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours} ч назад`;
  return date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
}
