import { createClient } from '@supabase/supabase-js';
import {
  Article,
  ArticleTag,
  Business,
  CaseStudy,
  ChatCompanyCard,
  PlatformUser,
  RealtimeChatMessage,
  SiteStatus,
  SubscriptionTier,
  SupportAttachment,
  SupportTicket,
  SupportTicketCategory,
  SupportTicketStatus,
} from '../types';
import { getLevelFromXp, getRankTitleForLevel } from '../utils/vesperHelpers';

export const SUPABASE_URL =
  (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ||
  'https://fimhgsxdwphvkhusogww.supabase.co';

export const SUPABASE_PUBLISHABLE_KEY =
  (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined)?.trim() ||
  'sb_publishable_Z6sj_Fqhad644CQ7g5bRBQ_cEyq0qU6';

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});

export const ADMIN_EMAIL = 'rsekretev@gmail.com';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_RE.test(value.trim());
}

export function normalizeUsername(raw: string): string {
  return raw
    .trim()
    .replace(/^@+/, '')
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '')
    .slice(0, 24);
}

export function isValidUsername(raw: string): boolean {
  const clean = normalizeUsername(raw);
  return /^[a-z0-9_]{3,24}$/.test(clean);
}

export function safeHref(raw?: string | null): string | undefined {
  if (!raw || typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  try {
    const url = new URL(trimmed);
    if (
      url.protocol === 'https:' ||
      url.protocol === 'http:' ||
      url.protocol === 'mailto:' ||
      url.protocol === 'tel:'
    ) {
      return url.toString();
    }
    return undefined;
  } catch {
    if (/^[a-z0-9.-]+\.[a-z]{2,}/i.test(trimmed)) {
      return `https://${trimmed}`;
    }
    return undefined;
  }
}

export function extractCleanDomain(rawUrl?: string | null): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(normalized);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '').trim();
    if (!host || !host.includes('.')) return null;
    return host;
  } catch {
    return null;
  }
}

export function normalizeTelegramUrl(raw?: unknown): string | undefined {
  if (raw === null || raw === undefined) return undefined;
  const trimmed = String(raw).trim();
  if (!trimmed) return undefined;
  if (/^https?:\/\//i.test(trimmed)) {
    return safeHref(trimmed);
  }
  if (/^(www\.)?(t\.me|telegram\.me)\//i.test(trimmed)) {
    return safeHref(`https://${trimmed}`);
  }
  const cleanHandle = trimmed.replace(/^@+/, '').replace(/[^a-zA-Z0-9_]/g, '');
  if (!cleanHandle) return undefined;
  return `https://t.me/${cleanHandle}`;
}

export function safeMediaUrl(raw?: string | null): string | undefined {
  if (!raw || typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const lower = trimmed.toLowerCase();
  if (lower.startsWith('data:text/html') || lower.startsWith('data:image/svg+xml')) {
    return undefined;
  }
  if (
    lower.startsWith('data:image/') ||
    lower.startsWith('data:audio/') ||
    lower.startsWith('data:application/') ||
    lower.startsWith('data:text/') ||
    lower.startsWith('blob:')
  ) {
    return trimmed;
  }
  return safeHref(trimmed);
}

export function deriveMonogram(name: string): string {
  const cleaned = name
    .replace(/[«»"'()]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (cleaned.length >= 2) {
    return `${cleaned[0][0] ?? ''}${cleaned[1][0] ?? ''}`.toUpperCase();
  }
  return (cleaned[0] ?? 'VS').slice(0, 2).toUpperCase();
}

export function rankTitleForLevel(level: number): string {
  return getRankTitleForLevel(level);
}

export function readFileAsDataUrl(file: File | Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('Не удалось прочитать файл'));
    reader.readAsDataURL(file);
  });
}

export async function uploadMediaOrFallback(
  file: File | Blob,
  folder: string,
  fileName: string,
  maxBytes = 3 * 1024 * 1024
): Promise<string> {
  if (file.size > maxBytes) {
    throw new Error(`Файл слишком большой (лимит ${Math.round(maxBytes / (1024 * 1024))} МБ).`);
  }

  const cleanExt = (fileName.split('.').pop() || 'bin')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 8);
  const objectPath = `${folder}/${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${cleanExt || 'bin'}`;

  // Try Supabase Storage buckets if configured; otherwise fall back cleanly to Data URL
  for (const bucket of ['avatars', 'vesper-media', 'public', 'uploads']) {
    try {
      const { error } = await supabase.storage.from(bucket).upload(objectPath, file, {
        cacheControl: '3600',
        upsert: false,
        contentType: file.type || undefined,
      });
      if (!error) {
        const { data } = supabase.storage.from(bucket).getPublicUrl(objectPath);
        if (data?.publicUrl) {
          return data.publicUrl;
        }
      }
    } catch {
      // Fall through to next bucket or Data URL fallback
    }
  }

  return readFileAsDataUrl(file);
}

/**
 * Strict upload helper for chat attachments, voice messages, and group avatars.
 * Requires a real http(s) URL from Supabase Storage and never silently falls back
 * to inline base64 Data URLs in database columns.
 */
export async function uploadChatMediaStrict(
  file: File | Blob,
  folder: string,
  fileName: string,
  maxBytes = 10 * 1024 * 1024
): Promise<string> {
  if (file.size > maxBytes) {
    throw new Error(`Файл слишком большой (лимит ${Math.round(maxBytes / (1024 * 1024))} МБ).`);
  }

  const cleanExt = (fileName.split('.').pop() || 'bin')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 8);
  const objectPath = `${folder}/${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${cleanExt || 'bin'}`;

  const bucketErrors: string[] = [];
  for (const bucket of ['vesper-media', 'avatars', 'uploads', 'public']) {
    try {
      const { error } = await supabase.storage.from(bucket).upload(objectPath, file, {
        cacheControl: '3600',
        upsert: false,
        contentType: file.type || undefined,
      });
      if (!error) {
        const { data } = supabase.storage.from(bucket).getPublicUrl(objectPath);
        if (data?.publicUrl && /^https?:\/\//i.test(data.publicUrl)) {
          return data.publicUrl;
        }
        bucketErrors.push(`${bucket}: не удалось получить публичный URL`);
      } else {
        bucketErrors.push(`${bucket}: ${error.message}`);
      }
    } catch (err) {
      bucketErrors.push(`${bucket}: ${err instanceof Error ? err.message : 'ошибка загрузки'}`);
    }
  }

  throw new Error(
    `Не удалось загрузить медиафайл в облачное хранилище (inline base64 для чатов отключён). ${bucketErrors[0] ?? ''}`.trim()
  );
}

/**
 * Compresses and resizes an image file on the client side to a compact Data URL
 * so avatars, banners, logos, and chat screenshots save reliably without hitting size limits.
 */
export async function compressImageToDataUrl(
  file: File | Blob,
  maxWidth = 800,
  quality = 0.82
): Promise<string> {
  const mime = file.type || '';
  if (mime === 'image/gif' && file.size <= 450 * 1024) {
    return readFileAsDataUrl(file);
  }
  if (!mime.startsWith('image/')) {
    return readFileAsDataUrl(file);
  }

  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const drawScaled = (limitW: number, q: number): string => {
          let targetW = img.naturalWidth || img.width || limitW;
          let targetH = img.naturalHeight || img.height || limitW;
          if (targetW > limitW) {
            targetH = Math.max(1, Math.round((targetH * limitW) / targetW));
            targetW = limitW;
          }
          const canvas = document.createElement('canvas');
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext('2d');
          if (!ctx) return '';
          ctx.drawImage(img, 0, 0, targetW, targetH);
          const prefersWebp = mime === 'image/png' || mime === 'image/webp';
          const outMime = prefersWebp ? 'image/webp' : 'image/jpeg';
          return canvas.toDataURL(outMime, q);
        };

        let result = drawScaled(maxWidth, quality);
        if (result.length > 260_000) {
          result = drawScaled(Math.min(maxWidth, 640), Math.min(quality, 0.68));
        }
        if (result.length > 260_000) {
          result = drawScaled(Math.min(maxWidth, 420), 0.6);
        }
        URL.revokeObjectURL(objectUrl);
        if (result) {
          resolve(result);
        } else {
          void readFileAsDataUrl(file).then(resolve).catch(() => resolve(''));
        }
      } catch {
        URL.revokeObjectURL(objectUrl);
        void readFileAsDataUrl(file).then(resolve).catch(() => resolve(''));
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      void readFileAsDataUrl(file).then(resolve).catch(() => resolve(''));
    };
    img.src = objectUrl;
  });
}

/**
 * Dedicated upload for user avatars, banners & portfolio cases.
 * Tries cloud Storage bucket `avatars` first; falls back to client-side compressed Data URL
 * so uploads succeed cleanly even if bucket policies reject direct writes.
 */
export async function uploadProfileMediaToAvatars(
  file: File,
  userId: string,
  kind: 'avatar' | 'banner' | 'case',
  maxBytes = 8 * 1024 * 1024
): Promise<{ publicUrl?: string; error?: string }> {
  if (!userId) {
    return { error: 'Авторизуйтесь, чтобы загрузить изображение.' };
  }
  if (!file.type.startsWith('image/')) {
    return { error: 'Поддерживаются изображения PNG, JPG, WebP и GIF.' };
  }
  if (file.size > maxBytes) {
    return {
      error: `Файл слишком большой (максимум ${Math.round(maxBytes / (1024 * 1024))} МБ).`,
    };
  }

  const rawExt = (file.name.split('.').pop() || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const mimeExt = (file.type.split('/')[1] || 'png').toLowerCase().replace(/[^a-z0-9]/g, '');
  const ext = (rawExt || mimeExt || 'png').slice(0, 8);
  const folderPrefix = kind === 'case' ? `${userId}/cases` : userId;
  const objectPath = `${folderPrefix}/${kind}-${Date.now()}_${Math.random().toString(36).slice(2, 6)}.${ext}`;

  try {
    const { error: uploadError } = await supabase.storage
      .from('avatars')
      .upload(objectPath, file, {
        cacheControl: '3600',
        upsert: true,
        contentType: file.type || undefined,
      });

    if (!uploadError) {
      const { data } = supabase.storage.from('avatars').getPublicUrl(objectPath);
      if (data?.publicUrl) {
        return { publicUrl: data.publicUrl };
      }
    }
  } catch {
    // Fallback to compressed Data URL below
  }

  try {
    const limitW = kind === 'avatar' ? 420 : kind === 'banner' ? 1280 : 1080;
    const dataUrl = await compressImageToDataUrl(file, limitW, 0.8);
    if (dataUrl) {
      return { publicUrl: dataUrl };
    }
  } catch {
    // Fall through to error
  }

  return { error: 'Не удалось обработать изображение. Попробуйте другой файл.' };
}

const BLOCKED_REPORT_DOMAINS = [
  'vk.com',
  'vkontakte.ru',
  't.me',
  'telegram.me',
  'telegram.org',
  'wa.me',
  'whatsapp.com',
  'instagram.com',
  'ok.ru',
  'odnoklassniki.ru',
  'yandex.ru',
  'ya.ru',
  '2gis.ru',
  '2gis.com',
  'avito.ru',
  'taplink.cc',
  'taplink.ru',
  'google.com',
  'google.ru',
  'goo.gl',
  'g.page',
  'maps.app.goo.gl',
  'bit.ly',
  'clck.ru',
  'zoon.ru',
  'yell.ru',
  'flamp.ru',
  'profi.ru',
  'youdo.com',
  'uslugi.yandex.ru',
  'facebook.com',
  'fb.com',
  'youtube.com',
  'youtu.be',
  'tiktok.com',
  'dzen.ru',
  'zen.yandex.ru',
  'viber.com',
];

export function validateReportWebsiteDomain(rawUrl: string): {
  valid: boolean;
  cleanDomain?: string;
  normalizedUrl?: string;
  error?: string;
} {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: false, error: 'Укажите домен или ссылку на сайт (например, https://company.ru).' };
  }
  if (/\s/.test(trimmed)) {
    return { valid: false, error: 'Ссылка не должна содержать пробелов.' };
  }

  const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  let parsed: URL;
  try {
    parsed = new URL(withProto);
  } catch {
    return { valid: false, error: 'Некорректный формат ссылки на сайт.' };
  }

  const cleanDomain = parsed.hostname.toLowerCase().replace(/^www\./, '').replace(/\.$/, '');
  const tld = cleanDomain.split('.').pop() ?? '';
  if (
    !cleanDomain.includes('.') ||
    cleanDomain === 'localhost' ||
    cleanDomain.endsWith('.local') ||
    cleanDomain.endsWith('.example') ||
    tld.length < 2
  ) {
    return { valid: false, error: 'Укажите реальный домен сайта, например company.ru.' };
  }

  const isBlocked = BLOCKED_REPORT_DOMAINS.some(
    (blocked) => cleanDomain === blocked || cleanDomain.endsWith(`.${blocked}`)
  );
  if (isBlocked) {
    return {
      valid: false,
      error: `Домен ${cleanDomain} — это соцсеть, мессенджер или справочник карт, а не собственный сайт компании.`,
    };
  }

  return {
    valid: true,
    cleanDomain,
    normalizedUrl: `https://${cleanDomain}`,
  };
}

export function buildCompanyMapUrl(
  business: Pick<Business, 'name' | 'city' | 'address' | 'mapUrl' | 'yandexMapsUrl' | 'lat' | 'lon'>
): string {
  const explicit = safeHref(business.mapUrl ?? '');
  if (explicit && !explicit.includes('yandex.ru/search')) {
    return explicit;
  }
  const existingYandex = safeHref(business.yandexMapsUrl ?? '');
  if (existingYandex && !existingYandex.includes('yandex.ru/search')) {
    return existingYandex;
  }
  if (
    typeof business.lat === 'number' &&
    Number.isFinite(business.lat) &&
    typeof business.lon === 'number' &&
    Number.isFinite(business.lon)
  ) {
    return `https://yandex.ru/maps/?pt=${business.lon},${business.lat}&z=17&l=map`;
  }
  const queryText = [business.name, business.city, business.address]
    .map((s) => (s ?? '').trim())
    .filter(Boolean)
    .join(' ');
  return `https://yandex.ru/maps/?text=${encodeURIComponent(queryText || business.city || business.name)}`;
}

export interface CompanyMapLinks {
  primaryUrl: string;
  primarySource: 'yandex' | '2gis' | 'map';
  primaryLabel: string;
  yandexUrl: string;
  twoGisUrl: string;
  hasExplicitMapUrl: boolean;
}

export function buildCompanyMapLinks(
  business: Pick<
    Business,
    'name' | 'city' | 'address' | 'mapUrl' | 'yandexMapsUrl' | 'lat' | 'lon'
  >
): CompanyMapLinks {
  const explicit = safeHref(business.mapUrl ?? '');
  const validExplicit =
    explicit && !explicit.includes('yandex.ru/search') ? explicit : '';

  const queryText = [business.name, business.city, business.address]
    .map((s) => (s ?? '').trim())
    .filter(Boolean)
    .join(' ');

  const fallbackYandex =
    (typeof business.lat === 'number' &&
    Number.isFinite(business.lat) &&
    typeof business.lon === 'number' &&
    Number.isFinite(business.lon)
      ? `https://yandex.ru/maps/?pt=${business.lon},${business.lat}&z=17&l=map`
      : `https://yandex.ru/maps/?text=${encodeURIComponent(queryText || business.city || business.name)}`);

  const existingYandex = safeHref(business.yandexMapsUrl ?? '');
  const baseYandex =
    existingYandex && !existingYandex.includes('yandex.ru/search')
      ? existingYandex
      : fallbackYandex;

  const fallback2Gis = `https://2gis.ru/search/${encodeURIComponent(
    `${business.name} ${business.city}`.trim()
  )}`;

  if (validExplicit) {
    const lower = validExplicit.toLowerCase();
    if (lower.includes('2gis.')) {
      return {
        primaryUrl: validExplicit,
        primarySource: '2gis',
        primaryLabel: 'Карточка в 2ГИС',
        yandexUrl: baseYandex,
        twoGisUrl: validExplicit,
        hasExplicitMapUrl: true,
      };
    }
    if (lower.includes('yandex.')) {
      return {
        primaryUrl: validExplicit,
        primarySource: 'yandex',
        primaryLabel: 'Яндекс Карты',
        yandexUrl: validExplicit,
        twoGisUrl: fallback2Gis,
        hasExplicitMapUrl: true,
      };
    }
    return {
      primaryUrl: validExplicit,
      primarySource: 'map',
      primaryLabel: 'Открыть на карте',
      yandexUrl: baseYandex,
      twoGisUrl: fallback2Gis,
      hasExplicitMapUrl: true,
    };
  }

  return {
    primaryUrl: baseYandex,
    primarySource: 'yandex',
    primaryLabel: 'Яндекс Карты',
    yandexUrl: baseYandex,
    twoGisUrl: fallback2Gis,
    hasExplicitMapUrl: false,
  };
}

export function isSchemaColumnError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  const code = error.code ?? '';
  const msg = (error.message ?? '').toLowerCase();
  return (
    code === 'PGRST204' ||
    code === '42703' ||
    msg.includes('could not find the') ||
    msg.includes('column')
  );
}

const VALID_STATUSES: Set<SiteStatus> = new Set([
  'no_site',
  'broken_site',
  'weak_site',
  'running_ads',
  'has_site',
]);

function normalizeWebsiteStatus(raw: unknown, hasWebsiteUrl: boolean): SiteStatus {
  if (typeof raw === 'string') {
    const clean = raw.trim().toLowerCase();
    if (VALID_STATUSES.has(clean as SiteStatus)) {
      return clean as SiteStatus;
    }
    if (
      clean === 'none' ||
      clean === 'no' ||
      clean === 'missing' ||
      clean === 'нет' ||
      clean.includes('нет сайта') ||
      clean.includes('без сайта') ||
      clean.includes('отсутств')
    ) {
      return 'no_site';
    }
    if (
      clean.includes('broken') ||
      clean.includes('error') ||
      clean.includes('не работает') ||
      clean.includes('сломан') ||
      clean.includes('ошибк')
    ) {
      return 'broken_site';
    }
    if (
      clean.includes('weak') ||
      clean.includes('old') ||
      clean.includes('poor') ||
      clean.includes('слаб') ||
      clean.includes('устарев') ||
      clean.includes('редизайн') ||
      clean.includes('плох')
    ) {
      return 'weak_site';
    }
    if (
      clean.includes('ads') ||
      clean.includes('direct') ||
      clean.includes('реклам') ||
      clean.includes('трафик') ||
      clean.includes('директ')
    ) {
      return 'running_ads';
    }
    if (
      clean === 'has' ||
      clean === 'yes' ||
      clean === 'ok' ||
      clean === 'good' ||
      clean === 'good_site' ||
      clean === 'active' ||
      clean === 'exists' ||
      clean === 'working' ||
      clean === 'normal' ||
      clean === 'есть' ||
      clean.includes('есть сайт') ||
      clean.includes('хороший сайт') ||
      clean.includes('современный сайт')
    ) {
      return 'has_site';
    }
  }
  return hasWebsiteUrl ? 'has_site' : 'no_site';
}

function normalizeSources(raw: unknown): ('yandex' | '2gis')[] {
  const tokens: string[] = [];
  if (Array.isArray(raw)) {
    raw.forEach((item) => {
      if (typeof item === 'string') tokens.push(item);
    });
  } else if (typeof raw === 'string' && raw.trim()) {
    raw.split(/[,;|]+/).forEach((part) => tokens.push(part));
  }

  const out: ('yandex' | '2gis')[] = [];
  for (const token of tokens) {
    const lower = token.trim().toLowerCase();
    if ((lower.includes('yandex') || lower.includes('яндекс')) && !out.includes('yandex')) {
      out.push('yandex');
    }
    if ((lower.includes('2gis') || lower.includes('2гис') || lower.includes('гис')) && !out.includes('2gis')) {
      out.push('2gis');
    }
  }
  return out.length > 0 ? out : ['yandex'];
}

export function formatPhoneDigitsForLink(raw: unknown): string {
  if (raw === null || raw === undefined) return '';
  const str = String(raw).trim();
  if (!str) return '';
  const digits = str.replace(/\D/g, '');
  if (digits.length < 7) return '';
  if (digits.length === 11 && digits.startsWith('8')) {
    return `7${digits.slice(1)}`;
  }
  if (digits.length === 10) {
    return `7${digits}`;
  }
  return digits;
}

function normalizeWhatsappDigits(raw: unknown): string {
  return formatPhoneDigitsForLink(raw);
}

const EMPTY_MESSENGER_VALUES = new Set(['-', '—', '–', 'нет', 'none', 'null', 'undefined', 'n/a', 'false']);

const DIRECT_TELEGRAM_USERNAME_RE = /^[a-zA-Z][a-zA-Z0-9_]{3,31}$/;

export function isDirectTelegramUsername(raw?: string | null): boolean {
  if (!raw) return false;
  const cleaned = raw
    .trim()
    .replace(/^https?:\/\/(www\.)?(t\.me|telegram\.me)\//i, '')
    .replace(/^@+/, '')
    .split(/[/?#]/)[0]
    .trim();
  return DIRECT_TELEGRAM_USERNAME_RE.test(cleaned);
}

export interface CompanyTelegramTarget {
  kind: 'username' | 'phone' | 'none';
  username?: string;
  phoneDigits?: string;
  formattedPhone?: string;
  url?: string;
}

export function resolveCompanyTelegramTarget(
  business: Pick<Business, 'telegramHandle' | 'phone' | 'whatsappPhone'>
): CompanyTelegramTarget {
  const rawHandle = (business.telegramHandle ?? '').trim();
  if (rawHandle) {
    const cleaned = rawHandle
      .replace(/^https?:\/\/(www\.)?(t\.me|telegram\.me)\//i, '')
      .replace(/^@+/, '')
      .split(/[/?#]/)[0]
      .trim();
    if (DIRECT_TELEGRAM_USERNAME_RE.test(cleaned)) {
      return {
        kind: 'username',
        username: cleaned,
        url: `https://t.me/${cleaned}`,
      };
    }
    const handleDigits = formatPhoneDigitsForLink(rawHandle);
    if (handleDigits) {
      return {
        kind: 'phone',
        phoneDigits: handleDigits,
        formattedPhone: `+${handleDigits}`,
        url: `https://t.me/+${handleDigits}`,
      };
    }
  }

  const phoneDigits =
    formatPhoneDigitsForLink(business.phone) ||
    formatPhoneDigitsForLink(business.whatsappPhone);
  if (phoneDigits) {
    return {
      kind: 'phone',
      phoneDigits,
      formattedPhone: `+${phoneDigits}`,
      url: `https://t.me/+${phoneDigits}`,
    };
  }

  return { kind: 'none' };
}

function normalizeTelegramHandle(raw: unknown): string {
  if (raw === null || raw === undefined) return '';
  const str = String(raw).trim();
  if (!str || EMPTY_MESSENGER_VALUES.has(str.toLowerCase())) return '';
  const cleaned = str
    .replace(/^https?:\/\/(www\.)?(t\.me|telegram\.me)\//i, '')
    .replace(/^@+/, '')
    .split(/[/?#]/)[0]
    .trim();
  if (!cleaned || EMPTY_MESSENGER_VALUES.has(cleaned.toLowerCase())) return '';
  return cleaned;
}

function parseEstimatedCheck(
  rawCheck: unknown,
  rawCheckNumber: unknown
): { label: string; amount: number } {
  if (typeof rawCheck === 'number' && Number.isFinite(rawCheck) && rawCheck > 0) {
    const rounded = Math.round(rawCheck);
    return {
      label: `${rounded.toLocaleString('ru-RU')} ₽`,
      amount: rounded,
    };
  }

  if (typeof rawCheck === 'string' && rawCheck.trim()) {
    const trimmed = rawCheck.trim();
    const numericOnly = trimmed.replace(/\s+/g, '');
    if (/^\d+$/.test(numericOnly)) {
      const parsed = Number(numericOnly);
      if (Number.isFinite(parsed) && parsed > 0) {
        return {
          label: `${parsed.toLocaleString('ru-RU')} ₽`,
          amount: parsed,
        };
      }
    }
    const firstNumberMatch = trimmed.replace(/\s+/g, '').match(/\d{4,7}/);
    const extracted = firstNumberMatch ? Number(firstNumberMatch[0]) : 65000;
    return {
      label: trimmed,
      amount: Number.isFinite(extracted) && extracted > 0 ? extracted : 65000,
    };
  }

  const fallbackNum = Number(rawCheckNumber ?? 65000);
  const amount = Number.isFinite(fallbackNum) && fallbackNum > 0 ? Math.round(fallbackNum) : 65000;
  return {
    label: `${amount.toLocaleString('ru-RU')} ₽`,
    amount,
  };
}

function extractCompanyPhotos(row: Record<string, unknown>): string[] {
  const candidates: string[] = [];

  const pushRaw = (val: unknown) => {
    if (!val) return;
    if (Array.isArray(val)) {
      for (const item of val) {
        if (typeof item === 'string') {
          candidates.push(item);
        } else if (item && typeof item === 'object') {
          const obj = item as Record<string, unknown>;
          const nested = obj.url ?? obj.src ?? obj.photo_url ?? obj.image_url;
          if (typeof nested === 'string') candidates.push(nested);
        }
      }
      return;
    }
    if (typeof val === 'string') {
      const trimmed = val.trim();
      if (!trimmed) return;
      if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
        try {
          const parsed = JSON.parse(trimmed);
          if (Array.isArray(parsed)) {
            pushRaw(parsed);
            return;
          }
        } catch {
          // Fall through to plain string parsing
        }
      }
      if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
        const inner = trimmed.slice(1, -1);
        inner.split(',').forEach((part) => {
          const unquoted = part.trim().replace(/^"(.*)"$/, '$1');
          if (unquoted) candidates.push(unquoted);
        });
        return;
      }
      if (trimmed.includes('\n')) {
        trimmed.split('\n').forEach((line) => {
          if (line.trim()) candidates.push(line.trim());
        });
        return;
      }
      candidates.push(trimmed);
    }
  };

  pushRaw(row.photo_url);
  pushRaw(row.photos);
  pushRaw(row.image_url);
  pushRaw(row.cover_url);

  const unique: string[] = [];
  for (const rawUrl of candidates) {
    const safe = safeMediaUrl(rawUrl);
    if (safe && !unique.includes(safe)) {
      unique.push(safe);
    }
  }
  return unique;
}

export function mapCompanyRow(row: Record<string, unknown>): Business {
  const id = String(row.id ?? `cmp-${Math.random().toString(36).slice(2)}`);
  const name = String(row.name ?? row.title ?? 'Компания без названия').trim();
  const city = String(row.city ?? 'Россия').trim();
  const district =
    typeof row.district === 'string' && row.district.trim()
      ? row.district.trim()
      : undefined;
  const nicheLabel = String(
    row.category ?? row.niche_label ?? row.niche ?? 'Локальный бизнес'
  ).trim();

  const currentUrl = safeHref(
    row.website_url
      ? String(row.website_url)
      : row.current_url
        ? String(row.current_url)
        : row.website
          ? String(row.website)
          : undefined
  );

  const explicitHasWebsite: boolean | undefined =
    typeof row.has_website === 'boolean'
      ? row.has_website
      : typeof row.has_website === 'string'
        ? row.has_website.trim().toLowerCase() === 'true'
          ? true
          : row.has_website.trim().toLowerCase() === 'false'
            ? false
            : undefined
        : undefined;

  const rawNormalizedStatus = normalizeWebsiteStatus(
    row.website_status ?? row.status ?? row.site_status,
    explicitHasWebsite ?? Boolean(currentUrl)
  );
  const status: SiteStatus =
    explicitHasWebsite === false && rawNormalizedStatus !== 'broken_site'
      ? 'no_site'
      : rawNormalizedStatus;
  const hasWebsite =
    explicitHasWebsite !== undefined
      ? explicitHasWebsite
      : status !== 'no_site' && Boolean(currentUrl);

  const phone = String(row.phone ?? '').trim();
  const hasExplicitWhatsapp =
    'whatsapp' in row || 'whatsapp_phone' in row || 'whatsapp_url' in row;
  const whatsappPhone = hasExplicitWhatsapp
    ? normalizeWhatsappDigits(row.whatsapp ?? row.whatsapp_phone ?? row.whatsapp_url)
    : normalizeWhatsappDigits(phone);

  const telegramHandle = normalizeTelegramHandle(
    row.telegram ?? row.telegram_handle ?? row.telegram_url
  );

  const { label: estimatedCheck, amount: estimatedCheckNumber } = parseEstimatedCheck(
    row.estimated_check,
    row.estimated_check_number ?? row.estimated_check_num ?? row.check_amount
  );

  const sources = normalizeSources(row.sources);

  const growthPoint = String(
    row.growth_point ??
      row.task_summary ??
      row.description ??
      'Компания из базы парсера — проверьте карточку и предложите современный сайт.'
  ).trim();

  const solutionPitch = String(
    row.solution_pitch ??
      row.growth_breakdown ??
      row.task_summary ??
      'Запуск современного сайта с быстрой заявкой в мессенджеры позволит собирать дополнительный спрос из поиска и Карт.'
  ).trim();

  const rawKeywords = Array.isArray(row.keywords)
    ? row.keywords.map((k) => String(k))
    : [name, city, district ?? '', nicheLabel, growthPoint].filter(Boolean);

  const ratingNum = Number(row.rating ?? 0);
  const reviewCountNum = Number(row.reviews_count ?? row.review_count ?? row.reviews ?? 0);
  const photos = extractCompanyPhotos(row);
  const photoUrl = photos[0];
  const logoUrl = safeMediaUrl(
    row.logo_url
      ? String(row.logo_url)
      : row.avatar_url
        ? String(row.avatar_url)
        : undefined
  );

  const rawVerifiedAt =
    row.verified_at ?? row.parsed_at ?? row.updated_at ?? row.created_at;
  const verifiedAt =
    typeof rawVerifiedAt === 'string' && rawVerifiedAt.trim()
      ? rawVerifiedAt.trim()
      : undefined;
  const rawCreatedAt = row.created_at ?? row.parsed_at ?? row.verified_at;
  const createdAt =
    typeof rawCreatedAt === 'string' && rawCreatedAt.trim()
      ? rawCreatedAt.trim()
      : undefined;
  const rawUpdatedAt = row.updated_at ?? row.last_updated_at ?? row.verified_at;
  const updatedAt =
    typeof rawUpdatedAt === 'string' && rawUpdatedAt.trim()
      ? rawUpdatedAt.trim()
      : undefined;

  const latRaw = Number(row.lat ?? row.latitude);
  const lonRaw = Number(row.lon ?? row.lng ?? row.longitude);
  const lat = Number.isFinite(latRaw) && Math.abs(latRaw) > 0.001 ? latRaw : undefined;
  const lon = Number.isFinite(lonRaw) && Math.abs(lonRaw) > 0.001 ? lonRaw : undefined;

  const rawMapUrl = safeHref(
    String(row.map_url ?? row.yandex_maps_url ?? row.maps_url ?? '')
  );
  const addressStr = String(row.address ?? (district ? `${city}, ${district}` : city));
  const computedMapUrl =
    (rawMapUrl && !rawMapUrl.includes('yandex.ru/search') ? rawMapUrl : undefined) ??
    (lat !== undefined && lon !== undefined
      ? `https://yandex.ru/maps/?pt=${lon},${lat}&z=17&l=map`
      : `https://yandex.ru/maps/?text=${encodeURIComponent(`${name} ${city} ${addressStr}`.trim())}`);

  const inWorkNum = Number(row.in_work_count ?? row.outreach_count ?? 0);
  const inWorkCount = Number.isFinite(inWorkNum) && inWorkNum > 0 ? Math.round(inWorkNum) : 0;

  return {
    id,
    name,
    monogram: String(row.monogram ?? deriveMonogram(name)),
    logoUrl,
    photoUrl,
    photos,
    logoGradient: 'from-neutral-800 to-neutral-900',
    niche: String(row.niche ?? nicheLabel.toLowerCase()),
    nicheLabel,
    sources,
    hasMax: Boolean(row.has_max ?? false),
    outreachCount: inWorkCount,
    inWorkCount,
    keywords: rawKeywords,
    city,
    district,
    address: addressStr,
    rating: Number.isFinite(ratingNum) && ratingNum > 0 ? ratingNum : 0,
    reviewCount: Number.isFinite(reviewCountNum) && reviewCountNum >= 0 ? reviewCountNum : 0,
    hasWebsite,
    status,
    currentUrl,
    adChannel: row.ad_channel ? String(row.ad_channel) : undefined,
    taskSummary: growthPoint,
    growthBreakdown: solutionPitch,
    recommendedFormat: String(
      row.recommended_format ??
        (status === 'no_site' ? 'Сайт с нуля + заявки' : 'Редизайн и рост заявок')
    ),
    estimatedCheck,
    estimatedCheckNumber,
    phone,
    whatsappPhone,
    telegramHandle,
    mapUrl: rawMapUrl && !rawMapUrl.includes('yandex.ru/search') ? rawMapUrl : undefined,
    lat,
    lon,
    yandexMapsUrl: computedMapUrl,
    createdAt,
    updatedAt,
    verifiedAt,
    auroraColors: ['#FFFFFF', '#A3A3A3'],
  };
}

export function mapProfileRow(
  row: Record<string, unknown>,
  casesCountMap?: Map<string, number>
): PlatformUser {
  const id = String(row.id ?? '');
  const username = normalizeUsername(String(row.username ?? '')) || `user_${id.slice(0, 6)}`;
  const name = String(row.name ?? row.full_name ?? username);
  const role = String(
    row.specialization ?? row.role ?? row.sender_role ?? 'Веб-дизайнер и разработчик'
  );
  const city = String(row.city ?? 'Россия');
  const level = Math.max(1, Number(row.level ?? 1) || 1);
  const skills = Array.isArray(row.skills)
    ? row.skills.map((s) => String(s)).filter(Boolean)
    : role
        .split(/[,·/]+/)
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 4);

  const rawBadges = Array.isArray(row.badges)
    ? row.badges.map((b) => String(b)).filter((b) => b === 'verified')
    : [];
  const isVerified =
    typeof row.is_verified === 'boolean'
      ? row.is_verified
      : rawBadges.includes('verified');
  const normalizedBadges = isVerified
    ? Array.from(new Set([...rawBadges, 'verified']))
    : rawBadges.filter((b) => b !== 'verified');
  const rawCustomBadge =
    typeof row.custom_badge === 'string' && row.custom_badge.trim()
      ? row.custom_badge.trim()
      : undefined;
  const rawAccountRole = String(row.account_role ?? 'member');
  const isAdminFlag = Boolean(row.is_admin === true || rawAccountRole === 'admin');
  const accountRole: PlatformUser['accountRole'] =
    rawAccountRole === 'admin' ||
    rawAccountRole === 'moderator' ||
    rawAccountRole === 'curator'
      ? rawAccountRole
      : isAdminFlag
        ? 'admin'
        : 'member';

  const rawMonthlyGoal = Number(row.monthly_goal ?? 0);
  const monthlyGoal =
    Number.isFinite(rawMonthlyGoal) && rawMonthlyGoal >= 50000
      ? Math.round(rawMonthlyGoal)
      : undefined;
  const rawLang = String(row.language ?? row.locale ?? '').trim().toLowerCase();
  const language: 'ru' | 'en' | undefined =
    rawLang === 'en' ? 'en' : rawLang === 'ru' ? 'ru' : undefined;
  const rawDefaultNiche =
    typeof row.default_niche === 'string' && row.default_niche.trim()
      ? row.default_niche.trim()
      : undefined;
  const rawPasswordChangedAt =
    row.password_changed_at ? String(row.password_changed_at) : undefined;
  const rawXpVal = row.xp !== undefined && row.xp !== null ? Number(row.xp) : NaN;
  const parsedXp =
    Number.isFinite(rawXpVal) && rawXpVal >= 0 ? Math.round(rawXpVal) : undefined;
  const resolvedLevel =
    Number.isFinite(Number(row.level)) && Number(row.level) >= 1
      ? Math.max(1, Math.floor(Number(row.level)))
      : parsedXp !== undefined
        ? getLevelFromXp(parsedXp)
        : Math.max(1, level);
  const rawTier = String(row.subscription_tier ?? '').trim().toLowerCase();
  const isProBool = Boolean(row.is_pro ?? false) || rawTier === 'pro' || rawTier === 'team';
  const subscriptionTier: SubscriptionTier =
    rawTier === 'team' ? 'team' : rawTier === 'pro' || isProBool ? 'pro' : 'free';

  return {
    id,
    username,
    name,
    role,
    city,
    level: resolvedLevel,
    xp: parsedXp,
    rankTitle: getRankTitleForLevel(resolvedLevel),
    casesCount: casesCountMap?.get(id) ?? Number(row.cases_count ?? 0),
    bio: String(row.bio ?? ''),
    skills,
    avatarUrl: safeMediaUrl(row.avatar_url ? String(row.avatar_url) : undefined),
    bannerUrl: safeMediaUrl(row.banner_url ? String(row.banner_url) : undefined),
    badges: normalizedBadges,
    isVerified,
    customBadge: rawCustomBadge,
    accountRole,
    isAdmin: isAdminFlag,
    isPro: isProBool,
    subscriptionTier,
    portfolioUrl: safeHref(row.portfolio_url ? String(row.portfolio_url) : undefined),
    telegramUrl: normalizeTelegramUrl(row.telegram_url ?? row.telegram),
    whatsapp:
      row.whatsapp && String(row.whatsapp).trim()
        ? String(row.whatsapp).trim()
        : row.whatsapp_url && String(row.whatsapp_url).trim()
          ? String(row.whatsapp_url).trim()
          : undefined,
    defaultNiche: rawDefaultNiche,
    language,
    monthlyGoal,
    passwordChangedAt: rawPasswordChangedAt,
    online: Boolean(row.online ?? false),
  };
}

export function mapCaseRow(
  row: Record<string, unknown>,
  profileMap: Map<string, PlatformUser>,
  currentUserId?: string
): CaseStudy {
  const authorId = row.author_id ? String(row.author_id) : undefined;
  const author = authorId ? profileMap.get(authorId) : undefined;
  const joined =
    row.profiles && typeof row.profiles === 'object'
      ? (row.profiles as Record<string, unknown>)
      : null;

  const authorUsername =
    author?.username ||
    normalizeUsername(String(joined?.username ?? row.author_username ?? '')) ||
    'member';
  const authorName =
    author?.name ||
    String(joined?.name ?? joined?.full_name ?? row.author_name ?? authorUsername);

  const checkNum = Number(row.check_amount ?? row.amount ?? 0);

  return {
    id: String(row.id ?? `case-${Math.random().toString(36).slice(2)}`),
    authorId,
    clientName: String(row.client_name ?? row.title ?? 'Проект'),
    city: String(row.city ?? 'Россия'),
    nicheLabel: String(row.niche_label ?? row.niche ?? 'Веб-разработка'),
    format: String(row.format ?? 'Разработка сайта'),
    duration: String(row.duration ?? '14 дней'),
    checkAmount: Number.isFinite(checkNum) ? checkNum : 0,
    resultMetric: String(row.result_metric ?? 'Сайт запущен и работает на домене клиента'),
    liveUrl: safeHref(String(row.live_url ?? row.url ?? '')) ?? 'https://example.com',
    previewImage: safeMediaUrl(
      row.preview_image
        ? String(row.preview_image)
        : row.image_url
          ? String(row.image_url)
          : undefined
    ),
    isUserProject: Boolean(currentUserId && authorId && authorId === currentUserId),
    completedAt: row.created_at ? String(row.created_at) : undefined,
    authorUsername,
    authorName,
    isHidden: Boolean(row.is_hidden ?? false),
  };
}

const VALID_ARTICLE_TAGS: Set<ArticleTag> = new Set([
  'Продажи',
  'Дизайн',
  'Разработка',
  'Офферы',
  'Кейсы',
]);

export function mapArticleRow(
  row: Record<string, unknown>,
  profileMap: Map<string, PlatformUser>,
  currentUserId?: string
): Article {
  const authorId = row.author_id ? String(row.author_id) : undefined;
  const author = authorId ? profileMap.get(authorId) : undefined;
  const joined =
    row.profiles && typeof row.profiles === 'object'
      ? (row.profiles as Record<string, unknown>)
      : null;

  const authorUsername =
    author?.username ||
    normalizeUsername(String(joined?.username ?? row.author_username ?? '')) ||
    'member';
  const authorName =
    author?.name ||
    String(joined?.name ?? joined?.full_name ?? row.author_name ?? authorUsername);
  const authorRole =
    author
      ? `${author.role} · ${author.city}`
      : String(joined?.specialization ?? joined?.role ?? row.author_role ?? 'Участник Vesper');

  const rawTag = String(row.tag ?? 'Продажи') as ArticleTag;
  const tag: ArticleTag = VALID_ARTICLE_TAGS.has(rawTag) ? rawTag : 'Продажи';
  const body = String(row.body ?? row.content ?? '');
  const words = body.trim().split(/\s+/).filter(Boolean).length;
  const readMinutes = Math.max(1, Number(row.read_minutes ?? Math.round(words / 160)) || 1);

  return {
    id: String(row.id ?? `art-${Math.random().toString(36).slice(2)}`),
    authorId,
    title: String(row.title ?? 'Без названия'),
    tag,
    body,
    imageUrl: safeMediaUrl(row.image_url ? String(row.image_url) : undefined),
    fileUrl: safeMediaUrl(row.file_url ? String(row.file_url) : undefined),
    fileName: row.file_name ? String(row.file_name) : undefined,
    authorUsername,
    authorName,
    authorRole,
    createdAt: row.created_at ? String(row.created_at) : new Date().toISOString(),
    readMinutes,
    isUserArticle: Boolean(currentUserId && authorId && authorId === currentUserId),
  };
}

export const VESPER_MEDIA_PREFIX = '__VESPER_MEDIA__:';

export interface EncodedMessageMedia {
  text: string;
  audioUrl?: string;
  audioDuration?: number;
  attachments?: SupportAttachment[];
  companyCard?: ChatCompanyCard;
}

export function encodeMessagePayload(payload: EncodedMessageMedia): string {
  if (
    !payload.audioUrl &&
    !payload.companyCard &&
    (!payload.attachments || payload.attachments.length === 0)
  ) {
    return payload.text;
  }
  return `${VESPER_MEDIA_PREFIX}${JSON.stringify(payload)}`;
}

export function decodeMessagePayload(raw: string): EncodedMessageMedia {
  if (raw.startsWith(VESPER_MEDIA_PREFIX)) {
    try {
      const parsed = JSON.parse(raw.slice(VESPER_MEDIA_PREFIX.length)) as EncodedMessageMedia;
      const rawCard = parsed.companyCard;
      const validCard: ChatCompanyCard | undefined =
        rawCard && typeof rawCard === 'object' && typeof rawCard.id === 'string' && typeof rawCard.name === 'string'
          ? {
              id: rawCard.id,
              name: rawCard.name,
              city: typeof rawCard.city === 'string' ? rawCard.city : 'Россия',
              nicheLabel: typeof rawCard.nicheLabel === 'string' ? rawCard.nicheLabel : 'Локальный бизнес',
              rating: Number.isFinite(Number(rawCard.rating)) ? Number(rawCard.rating) : 0,
              reviewCount: Number.isFinite(Number(rawCard.reviewCount)) ? Number(rawCard.reviewCount) : 0,
              status: VALID_STATUSES.has(rawCard.status) ? rawCard.status : 'no_site',
            }
          : undefined;

      return {
        text: typeof parsed.text === 'string' ? parsed.text : '',
        audioUrl: safeMediaUrl(parsed.audioUrl),
        audioDuration:
          typeof parsed.audioDuration === 'number' ? parsed.audioDuration : undefined,
        attachments: Array.isArray(parsed.attachments)
          ? parsed.attachments.map((att) => ({
              ...att,
              dataUrl: safeMediaUrl(att.dataUrl),
            }))
          : undefined,
        companyCard: validCard,
      };
    } catch {
      return { text: raw };
    }
  }
  return { text: raw };
}

export function mapMessageRow(
  row: Record<string, unknown>,
  profileMap: Map<string, PlatformUser>,
  currentUserId?: string
): RealtimeChatMessage | null {
  const rawId = typeof row.id === 'string' ? row.id.trim() : '';
  const rawRoomId = typeof row.room_id === 'string' ? row.room_id.trim() : '';
  const senderId = typeof row.sender_id === 'string' ? row.sender_id.trim() : '';

  if (!isUuid(rawId) || !isUuid(rawRoomId) || !isUuid(senderId)) {
    return null;
  }

  const sender = profileMap.get(senderId);
  const rawContent = typeof row.content === 'string' ? row.content : '';
  const decoded = decodeMessagePayload(rawContent);

  const attachments: SupportAttachment[] = [...(decoded.attachments ?? [])];

  const colAttachment = safeMediaUrl(
    typeof row.attachment_url === 'string' ? row.attachment_url : undefined
  );
  const colAttachmentName =
    typeof row.attachment_name === 'string' && row.attachment_name.trim()
      ? row.attachment_name.trim()
      : 'Файл';

  if (colAttachment && !attachments.some((a) => a.dataUrl === colAttachment)) {
    const isImg =
      colAttachment.startsWith('data:image/') ||
      /\.(png|jpe?g|webp|gif)(\?.*)?$/i.test(colAttachment);
    attachments.push({
      id: `att-${rawId}`,
      name: colAttachmentName,
      sizeLabel: isImg ? 'Фото' : 'Файл',
      mimeType: isImg ? 'image/*' : 'application/octet-stream',
      isImage: isImg,
      dataUrl: colAttachment,
    });
  }

  const audioUrl =
    safeMediaUrl(typeof row.audio_url === 'string' ? row.audio_url : undefined) ??
    decoded.audioUrl;
  const audioDuration =
    row.audio_duration !== undefined && row.audio_duration !== null
      ? Number(row.audio_duration)
      : decoded.audioDuration;

  return {
    id: rawId,
    roomId: rawRoomId,
    senderId,
    senderUsername: sender?.username ?? `user_${senderId.slice(0, 6)}`,
    senderName: sender?.name ?? 'Участник',
    senderRole: sender?.role ?? 'Участник VesperX',
    senderCity: sender?.city ?? 'Россия',
    senderLevel: sender?.level ?? 1,
    senderAvatarUrl: sender?.avatarUrl,
    isCurrentUser: Boolean(currentUserId && senderId === currentUserId),
    content: decoded.text,
    createdAt: typeof row.created_at === 'string' && row.created_at ? row.created_at : new Date().toISOString(),
    attachments: attachments.length > 0 ? attachments : undefined,
    companyCard: decoded.companyCard,
    audioUrl,
    audioDuration:
      audioDuration !== undefined && Number.isFinite(audioDuration)
        ? audioDuration
        : undefined,
  };
}

function sanitizePostgrestPattern(raw: string): string {
  return raw
    .trim()
    .replace(/^@+/, '')
    .replace(/[%_(),*]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function searchProfilesInSupabase(
  query: string,
  excludeUserId?: string,
  limit = 20
): Promise<PlatformUser[]> {
  const clean = sanitizePostgrestPattern(query);
  if (!clean) return [];

  const pattern = `%${clean}%`;
  const filterAttempts = [
    `full_name.ilike.${pattern},username.ilike.${pattern},role.ilike.${pattern},city.ilike.${pattern}`,
    `name.ilike.${pattern},username.ilike.${pattern},specialization.ilike.${pattern},city.ilike.${pattern}`,
    `name.ilike.${pattern},username.ilike.${pattern},role.ilike.${pattern},city.ilike.${pattern}`,
    `full_name.ilike.${pattern},username.ilike.${pattern},city.ilike.${pattern}`,
    `name.ilike.${pattern},username.ilike.${pattern}`,
    `username.ilike.${pattern}`,
  ];

  for (const orFilter of filterAttempts) {
    try {
      let builder = supabase.from('public_profiles').select('*').or(orFilter).limit(limit);
      if (excludeUserId) {
        builder = builder.neq('id', excludeUserId);
      }
      const { data, error } = await builder;
      if (!error && Array.isArray(data)) {
        return data.map((row) => mapProfileRow(row as Record<string, unknown>));
      }
      if (error && !isSchemaColumnError(error)) {
        return [];
      }
    } catch {
      return [];
    }
  }

  return [];
}

export async function searchCompaniesInSupabase(
  query: string,
  limit = 16
): Promise<Business[]> {
  const clean = sanitizePostgrestPattern(query);
  if (!clean) return [];

  const pattern = `%${clean}%`;
  const filterAttempts = [
    `name.ilike.${pattern},city.ilike.${pattern},category.ilike.${pattern}`,
    `name.ilike.${pattern},city.ilike.${pattern},niche_label.ilike.${pattern}`,
    `name.ilike.${pattern},city.ilike.${pattern},niche.ilike.${pattern}`,
    `name.ilike.${pattern},city.ilike.${pattern}`,
    `name.ilike.${pattern}`,
  ];

  for (const orFilter of filterAttempts) {
    try {
      let res = await supabase
        .from('companies')
        .select('*')
        .eq('has_website', false)
        .or(orFilter)
        .order('rating', { ascending: false, nullsFirst: false })
        .order('reviews_count', { ascending: false, nullsFirst: false })
        .limit(limit);

      if (res.error && isSchemaColumnError(res.error)) {
        res = await supabase
          .from('companies')
          .select('*')
          .or(orFilter)
          .limit(limit);
      }

      if (!res.error && Array.isArray(res.data)) {
        return res.data
          .map((row) => mapCompanyRow(row as Record<string, unknown>))
          .filter((b) => b.hasWebsite !== true)
          .sort(
            (a, b) =>
              (b.rating || 0) - (a.rating || 0) ||
              (b.reviewCount || 0) - (a.reviewCount || 0)
          );
      }
      if (res.error && !isSchemaColumnError(res.error)) {
        return [];
      }
    } catch {
      return [];
    }
  }

  return [];
}

export function mapSupportTicketRow(
  row: Record<string, unknown>,
  profileMap?: Map<string, PlatformUser>
): SupportTicket {
  const userId = String(row.user_id ?? '');
  const author = userId && profileMap ? profileMap.get(userId) : undefined;
  const rawCategory = String(row.category ?? 'bug').toLowerCase();
  const category: SupportTicketCategory =
    rawCategory === 'idea'
      ? 'idea'
      : rawCategory === 'question'
        ? 'question'
        : 'bug';
  const rawStatus = String(row.status ?? 'new').toLowerCase();
  const status: SupportTicketStatus =
    rawStatus === 'resolved'
      ? 'resolved'
      : rawStatus === 'in_progress'
        ? 'in_progress'
        : 'new';

  return {
    id: String(row.id ?? `tkt-${Math.random().toString(36).slice(2)}`),
    userId,
    userName: author?.name || 'Участник',
    userUsername: author?.username || 'member',
    category,
    subject: String(row.subject ?? 'Обращение в поддержку').trim(),
    message: String(row.message ?? '').trim(),
    status,
    createdAt: row.created_at ? String(row.created_at) : new Date().toISOString(),
  };
}

export interface PasswordValidationResult {
  valid: boolean;
  hasMinLength: boolean;
  hasLetter: boolean;
  hasDigit: boolean;
  error?: string;
}

export function validateStrongPassword(
  password: string,
  lang: 'ru' | 'en' = 'ru'
): PasswordValidationResult {
  const hasMinLength = password.length >= 8;
  const hasLetter = /[a-zA-Zа-яА-ЯёЁ]/.test(password);
  const hasDigit = /\d/.test(password);
  const valid = hasMinLength && hasLetter && hasDigit;
  if (!valid) {
    return {
      valid: false,
      hasMinLength,
      hasLetter,
      hasDigit,
      error:
        lang === 'en'
          ? 'Password must be at least 8 characters and include at least 1 letter and 1 digit.'
          : 'Пароль должен быть от 8 символов и содержать минимум 1 букву и 1 цифру.',
    };
  }
  return { valid: true, hasMinLength, hasLetter, hasDigit };
}

export async function hashPasswordSha256(password: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(password);
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Graceful fallback if SubtleCrypto is unavailable in an insecure context
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < password.length; i += 1) {
    const ch = password.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

const PASSWORD_COOLDOWN_MS = 24 * 60 * 60 * 1000;

function readLocalPasswordHistory(userId: string): string[] {
  if (typeof window === 'undefined' || !userId) return [];
  try {
    const raw = window.localStorage.getItem(`vesperx_pwd_hist_${userId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String).slice(0, 5) : [];
  } catch {
    return [];
  }
}

function writeLocalPasswordHistory(userId: string, hashes: string[]): void {
  if (typeof window === 'undefined' || !userId) return;
  try {
    window.localStorage.setItem(
      `vesperx_pwd_hist_${userId}`,
      JSON.stringify(hashes.slice(0, 5))
    );
  } catch {
    // ignore storage errors
  }
}

export async function checkPasswordSecurityRules(params: {
  userId: string;
  newPassword: string;
  enforceCooldown?: boolean;
  fallbackChangedAt?: string;
  lang?: 'ru' | 'en';
}): Promise<{ error?: string; newHash?: string; nextChangeAllowedAt?: string }> {
  const { userId, newPassword, enforceCooldown = true, fallbackChangedAt, lang = 'ru' } = params;
  const complexity = validateStrongPassword(newPassword, lang);
  if (!complexity.valid) {
    return { error: complexity.error };
  }

  // 1. Check 24-hour cooldown via profiles.password_changed_at (+ local fallback timestamp)
  if (enforceCooldown && userId) {
    let changedAtIso = fallbackChangedAt;
    try {
      const { data } = await supabase
        .from('profiles')
        .select('password_changed_at')
        .eq('id', userId)
        .maybeSingle();
      const dbVal = (data as Record<string, unknown> | null)?.password_changed_at;
      if (typeof dbVal === 'string' && dbVal.trim()) {
        changedAtIso = dbVal.trim();
      }
    } catch {
      // ignore column error
    }

    if (!changedAtIso && typeof window !== 'undefined') {
      try {
        changedAtIso = window.localStorage.getItem(`vesperx_pwd_changed_${userId}`) ?? undefined;
      } catch {
        // ignore storage error
      }
    }

    if (changedAtIso) {
      const changedTs = new Date(changedAtIso).getTime();
      if (Number.isFinite(changedTs)) {
        const diff = Date.now() - changedTs;
        if (diff >= 0 && diff < PASSWORD_COOLDOWN_MS) {
          const nextIso = new Date(changedTs + PASSWORD_COOLDOWN_MS).toISOString();
          const remainingHours = Math.max(1, Math.ceil((PASSWORD_COOLDOWN_MS - diff) / (60 * 60 * 1000)));
          return {
            error:
              lang === 'en'
                ? `Password can only be changed once every 24 hours. Please try again in ~${remainingHours}h.`
                : `Пароль можно менять не чаще 1 раза в 24 часа. Повторите попытку примерно через ${remainingHours} ч.`,
            nextChangeAllowedAt: nextIso,
          };
        }
      }
    }
  }

  // 2. Check last 5 SHA-256 hashes in public.password_history (+ local fallback)
  const newHash = await hashPasswordSha256(newPassword);
  const recentHashes = new Set<string>(readLocalPasswordHistory(userId));

  if (userId) {
    try {
      const { data, error } = await supabase
        .from('password_history')
        .select('password_hash, hash, created_at')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(5);

      if (!error && Array.isArray(data)) {
        data.forEach((row) => {
          const r = row as Record<string, unknown>;
          const h = String(r.password_hash ?? r.hash ?? '').trim();
          if (h) recentHashes.add(h);
        });
      }
    } catch {
      // fall back to local cache if table unavailable
    }
  }

  if (recentHashes.has(newHash)) {
    return {
      error:
        lang === 'en'
          ? 'You cannot reuse any of your last 5 passwords.'
          : 'Нельзя повторно использовать один из 5 последних паролей.',
    };
  }

  return { newHash };
}

export async function recordPasswordSecurityChange(params: {
  userId: string;
  passwordHash: string;
}): Promise<{ changedAt: string }> {
  const nowIso = new Date().toISOString();
  const { userId, passwordHash } = params;

  const existingLocal = readLocalPasswordHistory(userId).filter((h) => h !== passwordHash);
  writeLocalPasswordHistory(userId, [passwordHash, ...existingLocal].slice(0, 5));

  if (typeof window !== 'undefined' && userId) {
    try {
      window.localStorage.setItem(`vesperx_pwd_changed_${userId}`, nowIso);
    } catch {
      // ignore storage errors
    }
  }

  if (userId) {
    try {
      const { error } = await supabase.from('password_history').insert({
        user_id: userId,
        password_hash: passwordHash,
      });
      if (error && isSchemaColumnError(error)) {
        await supabase.from('password_history').insert({
          user_id: userId,
          hash: passwordHash,
        });
      }
    } catch {
      // non-fatal if table/RLS absent
    }

    try {
      await supabase
        .from('profiles')
        .update({ password_changed_at: nowIso })
        .eq('id', userId);
    } catch {
      // non-fatal if column absent
    }
  }

  return { changedAt: nowIso };
}

