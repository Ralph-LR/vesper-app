import { createClient } from '@supabase/supabase-js';
import {
  Article,
  ArticleTag,
  Business,
  CaseStudy,
  PlatformUser,
  RealtimeChatMessage,
  SiteStatus,
  SupportAttachment,
} from '../types';
import { RANK_LADDER } from '../utils/vesperHelpers';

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

export const GENERAL_ROOM_ID = 'general';

export function buildDmRoomId(userIdA: string, userIdB: string): string {
  const [first, second] = [userIdA, userIdB].sort();
  return `dm_${first}_${second}`;
}

export function extractPeerIdFromDmRoom(roomId: string, myUserId: string): string | null {
  if (!roomId.startsWith('dm_')) return null;
  const rest = roomId.slice(3);
  if (rest.startsWith(`${myUserId}_`)) {
    return rest.slice(myUserId.length + 1) || null;
  }
  if (rest.endsWith(`_${myUserId}`)) {
    return rest.slice(0, rest.length - myUserId.length - 1) || null;
  }
  return null;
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

export function safeMediaUrl(raw?: string | null): string | undefined {
  if (!raw || typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (
    trimmed.startsWith('data:image/') ||
    trimmed.startsWith('data:audio/') ||
    trimmed.startsWith('data:application/') ||
    trimmed.startsWith('data:text/') ||
    trimmed.startsWith('blob:')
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
  const clamped = Math.max(1, Math.min(RANK_LADDER.length, Math.round(level || 1)));
  return RANK_LADDER[clamped - 1]?.title ?? 'Специалист';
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
  for (const bucket of ['vesper-media', 'public', 'uploads']) {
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
]);

export function mapCompanyRow(row: Record<string, unknown>): Business {
  const id = String(row.id ?? `cmp-${Math.random().toString(36).slice(2)}`);
  const name = String(row.name ?? row.title ?? 'Компания без названия');
  const city = String(row.city ?? 'Россия');
  const district = row.district ? String(row.district) : undefined;
  const nicheLabel = String(
    row.niche_label ?? row.niche ?? row.category ?? 'Локальный бизнес'
  );
  const rawStatus = String(row.status ?? row.site_status ?? 'no_site') as SiteStatus;
  const status: SiteStatus = VALID_STATUSES.has(rawStatus) ? rawStatus : 'no_site';

  const phone = String(row.phone ?? '');
  const digits = phone.replace(/\D/g, '');
  const whatsappPhone = String(
    row.whatsapp_phone ??
      (digits.length === 11 && digits.startsWith('8')
        ? `7${digits.slice(1)}`
        : digits)
  );
  const telegramHandle = String(row.telegram_handle ?? row.telegram ?? '').replace(/^@/, '');
  const rawCheckNum = Number(row.estimated_check_number ?? row.estimated_check_num ?? row.check_amount ?? 45000);
  const estimatedCheckNumber = Number.isFinite(rawCheckNum) && rawCheckNum > 0 ? rawCheckNum : 45000;
  const estimatedCheck = String(
    row.estimated_check ?? `${estimatedCheckNumber.toLocaleString('ru-RU')} ₽`
  );

  const rawSources = Array.isArray(row.sources)
    ? (row.sources.filter((s) => s === 'yandex' || s === '2gis') as ('yandex' | '2gis')[])
    : (['yandex'] as ('yandex' | '2gis')[]);

  const rawKeywords = Array.isArray(row.keywords)
    ? row.keywords.map((k) => String(k))
    : [name, city, district ?? '', nicheLabel].filter(Boolean);

  const ratingNum = Number(row.rating ?? 4.7);
  const reviewCountNum = Number(row.review_count ?? row.reviews_count ?? 0);

  return {
    id,
    name,
    monogram: String(row.monogram ?? deriveMonogram(name)),
    logoGradient: 'from-neutral-800 to-neutral-900',
    niche: String(row.niche ?? nicheLabel.toLowerCase()),
    nicheLabel,
    sources: rawSources.length > 0 ? rawSources : ['yandex'],
    hasMax: Boolean(row.has_max ?? true),
    outreachCount: Number(row.outreach_count ?? 0),
    keywords: rawKeywords,
    city,
    district,
    address: String(row.address ?? city),
    rating: Number.isFinite(ratingNum) ? ratingNum : 4.7,
    reviewCount: Number.isFinite(reviewCountNum) ? reviewCountNum : 0,
    status,
    currentUrl: row.current_url
      ? String(row.current_url)
      : row.website
        ? String(row.website)
        : undefined,
    adChannel: row.ad_channel ? String(row.ad_channel) : undefined,
    taskSummary: String(
      row.task_summary ??
        row.description ??
        'Компания из базы парсера — проверьте сайт и предложите обновление.'
    ),
    growthBreakdown: String(
      row.growth_breakdown ??
        row.task_summary ??
        'Запуск современного сайта с быстрой заявкой в мессенджеры позволит собирать дополнительный спрос из поиска и Карт.'
    ),
    recommendedFormat: String(row.recommended_format ?? 'Лендинг + запись в мессенджеры'),
    estimatedCheck,
    estimatedCheckNumber,
    phone,
    whatsappPhone,
    telegramHandle,
    yandexMapsUrl:
      safeHref(String(row.yandex_maps_url ?? row.maps_url ?? '')) ??
      `https://yandex.ru/maps/?text=${encodeURIComponent(`${city} ${name}`)}`,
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
    ? row.badges.map((b) => String(b)).filter(Boolean)
    : ['early_access'];
  const rawAccountRole = String(row.account_role ?? 'member');
  const accountRole: PlatformUser['accountRole'] =
    rawAccountRole === 'admin' ||
    rawAccountRole === 'moderator' ||
    rawAccountRole === 'curator'
      ? rawAccountRole
      : username.toLowerCase() === 'slims'
        ? 'admin'
        : 'member';

  return {
    id,
    username,
    name,
    role,
    city,
    level,
    rankTitle: String(row.rank_title ?? rankTitleForLevel(level)),
    casesCount: casesCountMap?.get(id) ?? Number(row.cases_count ?? 0),
    bio: String(row.bio ?? ''),
    skills,
    avatarUrl: safeMediaUrl(row.avatar_url ? String(row.avatar_url) : undefined),
    bannerUrl: safeMediaUrl(row.banner_url ? String(row.banner_url) : undefined),
    badges: rawBadges.length > 0 ? rawBadges : ['early_access'],
    accountRole,
    isPro: Boolean(row.is_pro ?? false),
    portfolioUrl: safeHref(row.portfolio_url ? String(row.portfolio_url) : undefined),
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
}

export function encodeMessagePayload(payload: EncodedMessageMedia): string {
  if (!payload.audioUrl && (!payload.attachments || payload.attachments.length === 0)) {
    return payload.text;
  }
  return `${VESPER_MEDIA_PREFIX}${JSON.stringify(payload)}`;
}

export function decodeMessagePayload(raw: string): EncodedMessageMedia {
  if (raw.startsWith(VESPER_MEDIA_PREFIX)) {
    try {
      const parsed = JSON.parse(raw.slice(VESPER_MEDIA_PREFIX.length)) as EncodedMessageMedia;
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
): RealtimeChatMessage {
  const senderId = String(row.sender_id ?? row.user_id ?? '');
  const sender = profileMap.get(senderId);
  const rawContent = String(row.content ?? row.text ?? '');
  const decoded = decodeMessagePayload(rawContent);

  const attachments: SupportAttachment[] = [...(decoded.attachments ?? [])];

  const colImage = safeMediaUrl(row.image_url ? String(row.image_url) : undefined);
  const colFile = safeMediaUrl(
    row.file_url
      ? String(row.file_url)
      : row.attachment_url
        ? String(row.attachment_url)
        : undefined
  );
  const colFileName = String(row.file_name ?? row.attachment_name ?? 'Файл');

  if (colImage && !attachments.some((a) => a.dataUrl === colImage)) {
    attachments.push({
      id: `img-${row.id}`,
      name: colFileName || 'Изображение',
      sizeLabel: 'Фото',
      mimeType: 'image/*',
      isImage: true,
      dataUrl: colImage,
    });
  }
  if (colFile && !attachments.some((a) => a.dataUrl === colFile)) {
    const isImg =
      colFile.startsWith('data:image/') ||
      /\.(png|jpe?g|webp|gif)(\?.*)?$/i.test(colFile);
    attachments.push({
      id: `file-${row.id}`,
      name: colFileName,
      sizeLabel: isImg ? 'Фото' : 'Файл',
      mimeType: String(row.attachment_type ?? (isImg ? 'image/*' : 'application/octet-stream')),
      isImage: isImg,
      dataUrl: colFile,
    });
  }

  const audioUrl =
    safeMediaUrl(row.audio_url ? String(row.audio_url) : undefined) ?? decoded.audioUrl;
  const audioDuration =
    row.audio_duration !== undefined && row.audio_duration !== null
      ? Number(row.audio_duration)
      : decoded.audioDuration;

  return {
    id: String(row.id ?? `msg-${Math.random().toString(36).slice(2)}`),
    roomId: String(row.room_id ?? GENERAL_ROOM_ID),
    senderId,
    senderUsername: sender?.username ?? `user_${senderId.slice(0, 6)}`,
    senderName: sender?.name ?? 'Участник',
    senderRole: sender?.role ?? 'Участник Vesper',
    senderCity: sender?.city ?? 'Россия',
    senderLevel: sender?.level ?? 1,
    senderAvatarUrl: sender?.avatarUrl,
    isCurrentUser: Boolean(currentUserId && senderId === currentUserId),
    content: decoded.text,
    createdAt: row.created_at ? String(row.created_at) : new Date().toISOString(),
    attachments: attachments.length > 0 ? attachments : undefined,
    audioUrl,
    audioDuration:
      audioDuration !== undefined && Number.isFinite(audioDuration)
        ? audioDuration
        : undefined,
  };
}
