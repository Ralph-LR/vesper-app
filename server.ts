import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { createClient } from '@supabase/supabase-js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

const TONE_GUIDANCE: Record<string, string> = {
  short:
    'Сверхкороткий тон (3–4 лаконичных предложения, без воды, высокий отклик в WhatsApp/Telegram/MAX, один понятный вопрос в конце).',
  expert:
    'Экспертный деловой тон: конкретика по потере заявок, мобильной конверсии или рекламе, аргумент через бизнес-выгоду и предложение короткого разбора.',
  soft:
    'Мягкий уважительный тон: тёплое наблюдение про сильный рейтинг и отзывы, деликатная идея улучшения без критики и ненавязчивый финал.',
};

function createGeminiClient(apiKey: string) {
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

interface VerifiedTelegramUser {
  id: number;
  first_name: string;
  last_name?: string;
  username?: string;
  photo_url?: string;
  auth_date: number;
}

const TELEGRAM_WIDGET_ALLOWED_FIELDS = [
  'auth_date',
  'first_name',
  'id',
  'last_name',
  'photo_url',
  'username',
] as const;

const TELEGRAM_AUTH_MAX_AGE_SECONDS = 86400; // 24 hours replay protection

function sanitizeHttpsPhotoUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 512) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return '';
    return parsed.toString();
  } catch {
    return '';
  }
}

function normalizeServerUsername(raw: string): string {
  return raw
    .trim()
    .replace(/^@+/, '')
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '')
    .slice(0, 24);
}

function verifyTelegramWidgetAuth(
  body: unknown,
  botToken: string
): { user?: VerifiedTelegramUser; error?: string } {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'Некорректные данные авторизации Telegram.' };
  }

  const payload = body as Record<string, unknown>;
  const rawHash = typeof payload.hash === 'string' ? payload.hash.trim() : '';
  if (!/^[0-9a-f]{64}$/i.test(rawHash)) {
    return { error: 'Отсутствует или повреждена подпись Telegram.' };
  }

  const rawId = payload.id;
  const parsedId =
    typeof rawId === 'number'
      ? rawId
      : typeof rawId === 'string' && /^\d{1,20}$/.test(rawId.trim())
        ? Number(rawId.trim())
        : NaN;
  if (!Number.isSafeInteger(parsedId) || parsedId <= 0) {
    return { error: 'Некорректный идентификатор пользователя Telegram.' };
  }

  const rawAuthDate = payload.auth_date;
  const parsedAuthDate =
    typeof rawAuthDate === 'number'
      ? rawAuthDate
      : typeof rawAuthDate === 'string' && /^\d{9,12}$/.test(rawAuthDate.trim())
        ? Number(rawAuthDate.trim())
        : NaN;
  if (!Number.isSafeInteger(parsedAuthDate) || parsedAuthDate <= 0) {
    return { error: 'Некорректная метка времени Telegram.' };
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (Math.abs(nowSec - parsedAuthDate) > TELEGRAM_AUTH_MAX_AGE_SECONDS) {
    return { error: 'Сессия входа Telegram устарела. Нажмите кнопку входа ещё раз.' };
  }

  // Build official Telegram data_check_string strictly from allowlisted fields
  const checkPairs: string[] = [];
  for (const key of TELEGRAM_WIDGET_ALLOWED_FIELDS) {
    const val = payload[key];
    if (val !== undefined && val !== null && val !== '') {
      checkPairs.push(`${key}=${String(val)}`);
    }
  }
  const dataCheckString = checkPairs.join('\n');

  const secretKey = crypto.createHash('sha256').update(botToken).digest();
  const computedHex = crypto
    .createHmac('sha256', secretKey)
    .update(dataCheckString)
    .digest('hex');

  const expectedBuf = Buffer.from(computedHex, 'hex');
  const receivedBuf = Buffer.from(rawHash.toLowerCase(), 'hex');
  if (
    expectedBuf.length !== receivedBuf.length ||
    !crypto.timingSafeEqual(expectedBuf, receivedBuf)
  ) {
    return { error: 'Недействительная подпись Telegram. Попробуйте войти снова.' };
  }

  const firstName =
    typeof payload.first_name === 'string' ? payload.first_name.trim().slice(0, 128) : '';
  const lastName =
    typeof payload.last_name === 'string' ? payload.last_name.trim().slice(0, 128) : undefined;
  const username =
    typeof payload.username === 'string' ? payload.username.trim().slice(0, 64) : undefined;
  const photoUrl = sanitizeHttpsPhotoUrl(payload.photo_url) || undefined;

  return {
    user: {
      id: parsedId,
      first_name: firstName || 'Пользователь',
      last_name: lastName || undefined,
      username: username || undefined,
      photo_url: photoUrl,
      auth_date: parsedAuthDate,
    },
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '8mb' }));

  const supabaseUrl = (
    process.env.SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    'https://fimhgsxdwphvkhusogww.supabase.co'
  ).trim();

  const createSupabaseAdmin = (serviceRoleKey: string) =>
    createClient(supabaseUrl, serviceRoleKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

  // 0. Telegram Login Widget Auth Endpoint (HMAC-SHA256 verified + Supabase session)
  app.post('/api/auth/telegram', async (req, res) => {
    const botToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

    if (!botToken) {
      res.status(503).json({
        error:
          'Серверная проверка Telegram ещё не настроена: добавьте TELEGRAM_BOT_TOKEN в переменные окружения.',
      });
      return;
    }

    const verification = verifyTelegramWidgetAuth(req.body, botToken);
    if (!verification.user) {
      res.status(401).json({
        error: verification.error || 'Не удалось проверить подпись Telegram.',
      });
      return;
    }

    if (!serviceRoleKey) {
      res.status(503).json({
        error:
          'Для создания сессии через Telegram добавьте SUPABASE_SERVICE_ROLE_KEY в переменные окружения сервера.',
      });
      return;
    }

    const tgUser = verification.user;
    const syntheticEmail = `tg_${tgUser.id}@telegram.vesperx.ru`;
    const displayName =
      [tgUser.first_name, tgUser.last_name].filter(Boolean).join(' ').trim() ||
      (tgUser.username ? `@${tgUser.username}` : 'Участник VesperX');
    const cleanTgUsername = tgUser.username ? normalizeServerUsername(tgUser.username) : '';
    const candidateUsername =
      cleanTgUsername.length >= 3 ? cleanTgUsername : `tg_${tgUser.id}`;
    const telegramUrl = cleanTgUsername ? `https://t.me/${cleanTgUsername}` : '';

    try {
      const supabaseAdmin = createSupabaseAdmin(serviceRoleKey);

      let linkRes = await supabaseAdmin.auth.admin.generateLink({
        type: 'magiclink',
        email: syntheticEmail,
      });

      if (linkRes.error || !linkRes.data?.properties?.hashed_token) {
        const createRes = await supabaseAdmin.auth.admin.createUser({
          email: syntheticEmail,
          email_confirm: true,
          user_metadata: {
            name: displayName,
            full_name: displayName,
            username: candidateUsername,
            avatar_url: tgUser.photo_url || '',
            city: 'Россия',
            specialization: 'Специалист',
            role: 'Специалист',
            telegram_id: tgUser.id,
            telegram_username: cleanTgUsername,
            telegram_url: telegramUrl,
          },
        });

        if (
          createRes.error &&
          !createRes.error.message.toLowerCase().includes('already')
        ) {
          res.status(500).json({
            error: 'Не удалось создать профиль Telegram. Попробуйте позже.',
          });
          return;
        }

        const createdUserId = createRes.data?.user?.id;
        if (createdUserId) {
          const { data: taken } = await supabaseAdmin
            .from('profiles')
            .select('id')
            .eq('username', candidateUsername)
            .maybeSingle();

          const uniqueUsername =
            taken && taken.id !== createdUserId ? `tg_${tgUser.id}` : candidateUsername;

          await supabaseAdmin.from('profiles').upsert(
            {
              id: createdUserId,
              username: uniqueUsername,
              name: displayName,
              city: 'Россия',
              specialization: 'Специалист',
              avatar_url: tgUser.photo_url || null,
              telegram_url: telegramUrl || null,
              level: 1,
            },
            { onConflict: 'id' }
          );
        }

        linkRes = await supabaseAdmin.auth.admin.generateLink({
          type: 'magiclink',
          email: syntheticEmail,
        });
      }

      const tokenHash = linkRes.data?.properties?.hashed_token;
      if (linkRes.error || !tokenHash) {
        res.status(500).json({
          error: 'Не удалось выпустить сессию входа. Попробуйте ещё раз.',
        });
        return;
      }

      const verifyRes = await supabaseAdmin.auth.verifyOtp({
        token_hash: tokenHash,
        type: 'magiclink',
      });

      if (verifyRes.data?.session) {
        res.json({
          session: {
            access_token: verifyRes.data.session.access_token,
            refresh_token: verifyRes.data.session.refresh_token,
          },
        });
        return;
      }

      res.json({
        token_hash: tokenHash,
        type: 'magiclink',
      });
    } catch {
      res.status(500).json({
        error: 'Ошибка сервера при входе через Telegram. Попробуйте позже.',
      });
    }
  });

  const PUBLIC_PROFILE_COLUMN_LIST = [
    'id',
    'username',
    'full_name',
    'name',
    'city',
    'specialty',
    'role',
    'avatar_url',
    'banner_url',
    'xp',
    'badge',
    'is_pro',
    'is_verified',
    'created_at',
  ] as const;
  const PUBLIC_PROFILE_COLUMNS = PUBLIC_PROFILE_COLUMN_LIST.join(', ');
  const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const ALLOWED_ADMIN_PATCH_KEYS = new Set(['isVerified', 'isPro', 'xp']);

  const pickPublicProfileFields = (row: Record<string, unknown>): Record<string, unknown> => {
    const out: Record<string, unknown> = {};
    for (const col of PUBLIC_PROFILE_COLUMN_LIST) {
      if (col in row) out[col] = row[col];
    }
    return out;
  };

  type SupabaseKeyKind =
    | 'missing'
    | 'sb_secret'
    | 'sb_publishable'
    | 'jwt_service_role'
    | 'jwt_anon'
    | 'jwt_other'
    | 'other';

  const classifySupabaseKeyKind = (key: string | undefined): SupabaseKeyKind => {
    if (!key) return 'missing';
    if (key.startsWith('sb_publishable_')) return 'sb_publishable';
    if (key.startsWith('sb_secret_')) return 'sb_secret';
    const parts = key.split('.');
    if (parts.length !== 3) return 'other';
    try {
      const payloadRaw = Buffer.from(parts[1], 'base64url').toString('utf8');
      const payload = JSON.parse(payloadRaw) as { role?: unknown } | null;
      if (payload?.role === 'service_role') return 'jwt_service_role';
      if (payload?.role === 'anon') return 'jwt_anon';
      return 'jwt_other';
    } catch {
      return 'other';
    }
  };

  const getSupabaseUrlHost = (rawUrl: string): string => {
    try {
      return new URL(rawUrl).host;
    } catch {
      return 'invalid_url';
    }
  };

  // 0.1 Admin Profile Update Endpoint (Bearer JWT + confirmed email in server ADMIN_EMAILS)
  app.post('/api/admin/update-user', async (req, res) => {
    const requestId = crypto.randomUUID().slice(0, 8);
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Request-Id', requestId);

    let stage = 'init';
    const logInfo = (step: string, meta: Record<string, unknown> = {}) => {
      console.info('[admin/update-user]', { requestId, stage: step, ...meta });
    };
    const logError = (step: string, meta: Record<string, unknown> = {}) => {
      console.error('[admin/update-user]', { requestId, stage: step, ...meta });
    };
    const sendError = (
      httpStatus: number,
      error: string,
      extra?: { dbErrorCode?: string | null; affectedRows?: number | null }
    ) => {
      res.status(httpStatus).json({
        error,
        requestId,
        stage,
        ...(extra?.dbErrorCode ? { dbErrorCode: extra.dbErrorCode } : {}),
        ...(typeof extra?.affectedRows === 'number'
          ? { affectedRows: extra.affectedRows }
          : {}),
      });
    };

    try {
      stage = 'env_check';
      const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
      const serviceRoleKeyKind = classifySupabaseKeyKind(serviceRoleKey);
      const rawAdminEmails = process.env.ADMIN_EMAILS ?? '';
      const adminEmails = rawAdminEmails
        .split(',')
        .map((entry) => entry.trim().toLowerCase())
        .filter(Boolean);
      const adminEmailsHasQuotes = adminEmails.some(
        (entry) => entry.includes('"') || entry.includes("'")
      );

      logInfo('env_check', {
        hasServiceRoleKey: Boolean(serviceRoleKey),
        serviceRoleKeyKind,
        adminEmailsCount: adminEmails.length,
        adminEmailsHasQuotes,
        supabaseUrlHost: getSupabaseUrlHost(supabaseUrl),
      });

      if (!serviceRoleKey || adminEmails.length === 0) {
        logError('env_check', {
          httpStatus: 503,
          reason: !serviceRoleKey ? 'missing_service_role_key' : 'missing_admin_emails',
        });
        sendError(
          503,
          'Административное API не настроено на сервере (проверьте переменные окружения).'
        );
        return;
      }

      if (serviceRoleKeyKind === 'sb_publishable' || serviceRoleKeyKind === 'jwt_anon') {
        logError('env_check', {
          httpStatus: 503,
          reason: 'non_privileged_key',
          serviceRoleKeyKind,
        });
        sendError(
          503,
          'В SUPABASE_SERVICE_ROLE_KEY указан публичный (anon/publishable) ключ вместо серверного service_role/secret ключа.'
        );
        return;
      }

      stage = 'auth_header';
      const authHeader = req.headers.authorization;
      const bearerMatch =
        typeof authHeader === 'string' ? authHeader.match(/^Bearer\s+(\S+)$/i) : null;
      const accessToken = bearerMatch?.[1];
      if (!accessToken) {
        logError('auth_header', {
          httpStatus: 401,
          hasAuthHeader: typeof authHeader === 'string' && authHeader.length > 0,
        });
        sendError(401, 'Требуется авторизация.');
        return;
      }

      stage = 'auth_get_user';
      const supabaseAdmin = createSupabaseAdmin(serviceRoleKey);
      const { data: userData, error: authError } = await supabaseAdmin.auth.getUser(accessToken);
      const caller = userData?.user;
      if (authError || !caller) {
        logError('auth_get_user', {
          httpStatus: 401,
          authErrorStatus: authError?.status ?? null,
          authErrorCode:
            authError && 'code' in authError && typeof authError.code === 'string'
              ? authError.code
              : null,
        });
        sendError(401, 'Недействительная или истёкшая сессия.');
        return;
      }

      stage = 'admin_email_check';
      const callerEmail = (caller.email ?? '').trim().toLowerCase();
      const emailConfirmed = Boolean(caller.email_confirmed_at);
      const emailMatchesAdminList = Boolean(callerEmail) && adminEmails.includes(callerEmail);

      logInfo('admin_email_check', {
        callerIdPresent: Boolean(caller.id),
        emailPresent: Boolean(callerEmail),
        emailConfirmed,
        emailMatchesAdminList,
        adminEmailsHasQuotes,
      });

      if (!emailConfirmed || !callerEmail || !emailMatchesAdminList) {
        const reason = !callerEmail
          ? 'email_missing'
          : !emailConfirmed
            ? 'email_not_confirmed'
            : 'email_not_in_admin_list';
        logError('admin_email_check', { httpStatus: 403, reason, adminEmailsCount: adminEmails.length });
        sendError(403, 'Доступ разрешён только администраторам VesperX.');
        return;
      }

      stage = 'validation';
      const body = req.body;
      if (!body || typeof body !== 'object' || Array.isArray(body)) {
        logError('validation', { httpStatus: 400, reason: 'invalid_body' });
        sendError(400, 'Некорректное тело запроса.');
        return;
      }

      const targetUserId = typeof body.targetUserId === 'string' ? body.targetUserId.trim() : '';
      if (!UUID_RE.test(targetUserId)) {
        logError('validation', { httpStatus: 400, reason: 'invalid_target_user_id' });
        sendError(400, 'Некорректный идентификатор пользователя.');
        return;
      }

      const rawPatch = body.patch;
      if (!rawPatch || typeof rawPatch !== 'object' || Array.isArray(rawPatch)) {
        logError('validation', { httpStatus: 400, reason: 'invalid_patch' });
        sendError(400, 'Некорректный объект изменений.');
        return;
      }

      const patchRecord = rawPatch as Record<string, unknown>;
      const patchKeys = Object.keys(patchRecord);
      if (patchKeys.length === 0) {
        logError('validation', { httpStatus: 400, reason: 'empty_patch' });
        sendError(400, 'Не переданы поля для обновления.');
        return;
      }

      for (const key of patchKeys) {
        if (!ALLOWED_ADMIN_PATCH_KEYS.has(key)) {
          logError('validation', { httpStatus: 400, reason: 'disallowed_field', field: key });
          sendError(400, `Поле "${key}" запрещено или не поддерживается.`);
          return;
        }
      }

      const dbUpdate: Record<string, unknown> = {};
      if (Object.prototype.hasOwnProperty.call(patchRecord, 'isVerified')) {
        if (typeof patchRecord.isVerified !== 'boolean') {
          logError('validation', { httpStatus: 400, reason: 'invalid_isVerified' });
          sendError(400, 'Поле isVerified должно быть boolean.');
          return;
        }
        dbUpdate.is_verified = patchRecord.isVerified;
      }

      if (Object.prototype.hasOwnProperty.call(patchRecord, 'isPro')) {
        if (typeof patchRecord.isPro !== 'boolean') {
          logError('validation', { httpStatus: 400, reason: 'invalid_isPro' });
          sendError(400, 'Поле isPro должно быть boolean.');
          return;
        }
        dbUpdate.is_pro = patchRecord.isPro;
      }

      if (Object.prototype.hasOwnProperty.call(patchRecord, 'xp')) {
        const rawXp = patchRecord.xp;
        if (
          typeof rawXp !== 'number' ||
          !Number.isFinite(rawXp) ||
          rawXp < 0 ||
          rawXp > 10_000_000
        ) {
          logError('validation', { httpStatus: 400, reason: 'invalid_xp' });
          sendError(400, 'Поле xp должно быть числом от 0 до 10000000.');
          return;
        }
        dbUpdate.xp = Math.round(rawXp);
      }

      if (Object.keys(dbUpdate).length === 0) {
        logError('validation', { httpStatus: 400, reason: 'empty_db_update' });
        sendError(400, 'Нет допустимых полей для обновления.');
        return;
      }

      logInfo('db_update_start', {
        targetUserId,
        dbFields: Object.keys(dbUpdate),
        serviceRoleKeyKind,
      });

      stage = 'db_update';
      const {
        data: updatedRow,
        error: updateError,
        count,
        status: postgrestStatus,
      } = await supabaseAdmin
        .from('profiles')
        .update(dbUpdate, { count: 'exact' })
        .eq('id', targetUserId)
        .select(PUBLIC_PROFILE_COLUMNS)
        .maybeSingle();

      const affectedRows = typeof count === 'number' ? count : updatedRow ? 1 : 0;

      if (updateError) {
        const errCode = typeof updateError.code === 'string' ? updateError.code : 'unknown';
        logError('db_update', {
          httpStatus: 500,
          postgrestStatus: postgrestStatus ?? null,
          dbErrorCode: errCode,
          affectedRows,
          targetUserId,
          serviceRoleKeyKind,
        });
        if (errCode === '42501') {
          sendError(
            500,
            'База данных отклонила изменение (42501). Проверьте, что SUPABASE_SERVICE_ROLE_KEY — это серверный service_role/secret ключ и триггер таблицы profiles разрешает service_role.',
            { dbErrorCode: errCode, affectedRows }
          );
          return;
        }
        if (errCode === '42703' || errCode === 'PGRST204') {
          sendError(500, `Ошибка схемы таблицы profiles при сохранении (${errCode}).`, {
            dbErrorCode: errCode,
            affectedRows,
          });
          return;
        }
        sendError(500, `Не удалось обновить профиль пользователя (код ${errCode}).`, {
          dbErrorCode: errCode,
          affectedRows,
        });
        return;
      }

      if (!updatedRow || affectedRows === 0) {
        logError('db_update', {
          httpStatus: 404,
          postgrestStatus: postgrestStatus ?? null,
          dbErrorCode: null,
          affectedRows,
          hasRow: Boolean(updatedRow),
          targetUserId,
          serviceRoleKeyKind,
        });
        sendError(
          404,
          'Пользователь не найден или обновление заблокировано правами доступа (проверьте SUPABASE_SERVICE_ROLE_KEY).',
          { affectedRows }
        );
        return;
      }

      stage = 'verify_persisted';
      const publicProfile = pickPublicProfileFields(
        updatedRow as unknown as Record<string, unknown>
      );

      const mismatches: string[] = [];
      if (Object.prototype.hasOwnProperty.call(dbUpdate, 'is_verified')) {
        if (publicProfile.is_verified !== dbUpdate.is_verified) {
          mismatches.push('is_verified');
        }
      }
      if (Object.prototype.hasOwnProperty.call(dbUpdate, 'is_pro')) {
        if (publicProfile.is_pro !== dbUpdate.is_pro) {
          mismatches.push('is_pro');
        }
      }
      if (Object.prototype.hasOwnProperty.call(dbUpdate, 'xp')) {
        const returnedXp =
          publicProfile.xp !== undefined && publicProfile.xp !== null
            ? Number(publicProfile.xp)
            : NaN;
        if (!Number.isFinite(returnedXp) || Math.round(returnedXp) !== dbUpdate.xp) {
          mismatches.push('xp');
        }
      }

      if (mismatches.length > 0) {
        logError('verify_persisted', {
          httpStatus: 500,
          postgrestStatus: postgrestStatus ?? null,
          affectedRows,
          targetUserId,
          mismatchFields: mismatches,
        });
        sendError(
          500,
          `База данных не сохранила изменения (${mismatches.join(', ')}).`,
          { affectedRows }
        );
        return;
      }

      stage = 'done';
      logInfo('done', {
        httpStatus: 200,
        postgrestStatus: postgrestStatus ?? null,
        affectedRows,
        targetUserId,
        updatedFields: Object.keys(dbUpdate),
      });

      res.json({ profile: publicProfile, requestId, affectedRows });
    } catch (err) {
      logError(stage, {
        httpStatus: 500,
        errorName: err instanceof Error ? err.name : typeof err,
      });
      if (res.headersSent) return;
      sendError(500, 'Внутренняя ошибка сервера.');
    }
  });

  // 1. AI Deal Assistant Offer Refiner
  app.post('/api/ai/offer', async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      res.status(503).json({
        error:
          'Ключ GEMINI_API_KEY не задан в панели Settings > Secrets. Используйте встроенный быстрый генератор или добавьте ключ.',
      });
      return;
    }

    const {
      business,
      tone = 'expert',
      senderName = 'Алексей',
      senderRole = 'веб-дизайнер и разработчик',
      portfolioUrl = '',
      currentDraft = '',
    } = req.body ?? {};

    if (!business || typeof business.name !== 'string' || !business.name.trim()) {
      res.status(400).json({ error: 'Не переданы данные компании.' });
      return;
    }

    const safeTone = TONE_GUIDANCE[tone] ? tone : 'expert';

    try {
      const ai = createGeminiClient(apiKey);

      const prompt = [
        `Ты — B2B-ассистент по продажам веб-разработки и дизайна на платформе Vesper.`,
        `Проанализируй компанию и улучши персональный оффер на русском языке для WhatsApp, Telegram или MAX.`,
        ``,
        `Данные бизнеса:`,
        `- Название: ${business.name}`,
        `- Город и район: ${business.city}${business.district ? `, ${business.district}` : ''}`,
        `- Ниша: ${business.nicheLabel}`,
        `- Рейтинг и отзывы: ${business.rating} (${business.reviewCount} отзывов)`,
        `- Статус сайта: ${business.statusLabel}${business.currentUrl ? ` (${business.currentUrl})` : ''}`,
        `- Суть задачи: ${business.taskSummary}`,
        `- Ориентир чека: ${business.estimatedCheck}`,
        ``,
        `Данные отправителя:`,
        `- Имя: ${senderName}`,
        `- Роль: ${senderRole}`,
        portfolioUrl ? `- Портфолио: ${portfolioUrl}` : '',
        ``,
        `Требуемый тон: ${TONE_GUIDANCE[safeTone]}`,
        currentDraft ? `Текущий черновик для усиления:\n${currentDraft}` : '',
        ``,
        `Правила:`,
        `1. Поле growthPoint — 2–3 ёмких предложения простыми словами, почему именно этому бизнесу выгодно обновить или запустить сайт прямо сейчас и как это окупит чек.`,
        `2. Поле offerText — живое, естественное сообщение от человека человеку без канцелярита, спам-шаблонов и эмодзи. Если указано портфолио, вплети его органично только при уместности.`,
      ]
        .filter(Boolean)
        .join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.LOW,
          },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              growthPoint: {
                type: Type.STRING,
                description: 'Short, concrete growth point breakdown in Russian (2-3 sentences).',
              },
              offerText: {
                type: Type.STRING,
                description: 'Personalized outreach message in Russian.',
              },
            },
            required: ['growthPoint', 'offerText'],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      const parsed = JSON.parse(rawText) as { growthPoint?: string; offerText?: string };

      if (!parsed.growthPoint || !parsed.offerText) {
        res.status(502).json({ error: 'ИИ вернул неполный ответ. Попробуйте ещё раз.' });
        return;
      }

      res.json({
        growthPoint: parsed.growthPoint.trim(),
        offerText: parsed.offerText.trim(),
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Ошибка обращения к Gemini API';
      res.status(500).json({
        error: `Не удалось усилить оффер через ИИ: ${message}`,
      });
    }
  });

  // 2. Multimodal Support Messenger Endpoint (text + optional image screenshot / file metadata)
  app.post('/api/ai/support', async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      res.status(503).json({
        error:
          'Ключ GEMINI_API_KEY не задан в Settings > Secrets — сообщение сохранено локально в истории чата.',
      });
      return;
    }

    const { message = '', attachments = [], history = [], userName = 'Пользователь' } = req.body ?? {};
    if (!String(message).trim() && (!Array.isArray(attachments) || attachments.length === 0)) {
      res.status(400).json({ error: 'Введите сообщение или прикрепите файл.' });
      return;
    }

    try {
      const ai = createGeminiClient(apiKey);

      const historyText = Array.isArray(history)
        ? history
            .slice(-6)
            .map(
              (m: { role?: string; text?: string }) =>
                `${m.role === 'user' ? userName : 'Поддержка Vesper'}: ${m.text ?? ''}`
            )
            .join('\n')
        : '';

      const filesSummary = Array.isArray(attachments)
        ? attachments
            .map(
              (a: { name?: string; sizeLabel?: string; isImage?: boolean }) =>
                `${a.isImage ? 'Изображение' : 'Файл'}: ${a.name ?? 'вложение'} (${a.sizeLabel ?? ''})`
            )
            .join(', ')
        : '';

      const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];

      if (Array.isArray(attachments)) {
        for (const att of attachments) {
          if (
            att &&
            att.isImage &&
            typeof att.dataUrl === 'string' &&
            att.dataUrl.startsWith('data:image/')
          ) {
            const match = att.dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
            if (match) {
              parts.push({
                inlineData: {
                  mimeType: match[1],
                  data: match[2],
                },
              });
            }
          }
        }
      }

      const promptText = [
        historyText ? `Предыдущий контекст чата:\n${historyText}\n` : '',
        filesSummary ? `Пользователь прикрепил: ${filesSummary}` : '',
        `Новое сообщение от ${userName}: ${String(message).trim() || '(отправил вложение без текста)'}`,
      ]
        .filter(Boolean)
        .join('\n');

      parts.push({ text: promptText });

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: { parts },
        config: {
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.LOW,
          },
          systemInstruction:
            'Ты — заботливая, компетентная команда поддержки B2B-платформы Vesper для веб-разработчиков и дизайнеров в России. Отвечай по делу, дружелюбно, на русском языке, кратко (3–5 предложений). Помогай с вопросами по базе компаний в 12 городах РФ, отправкой офферов в WhatsApp/Telegram/MAX, разбором присланных скриншотов сайтов или переписок с клиентами, проверкой сданных проектов в Портфолио (+300 XP) и экспортом CSV. Не используй канцелярит и лишние эмодзи.',
        },
      });

      const replyText = (response.text ?? '').trim();
      if (!replyText) {
        res.status(502).json({ error: 'Поддержка не смогла сформировать ответ, попробуйте ещё раз.' });
        return;
      }

      res.json({ reply: replyText });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Ошибка Gemini API';
      res.status(500).json({ error: `Ошибка ответа поддержки: ${msg}` });
    }
  });

  // 3. AutoFlow 24/7 — Real API Status & Manual Collection (2GIS, Yandex Geosearch, OpenStreetMap Overpass)
  const AUTOFLOW_CITIES: Record<
    string,
    { label: string; bbox: [number, number, number, number]; lat: number; lon: number }
  > = {
    Москва: { label: 'Москва', bbox: [55.62, 37.45, 55.86, 37.78], lat: 55.7558, lon: 37.6173 },
    'Санкт-Петербург': {
      label: 'Санкт-Петербург',
      bbox: [59.84, 30.18, 60.05, 30.48],
      lat: 59.9343,
      lon: 30.3351,
    },
    Екатеринбург: {
      label: 'Екатеринбург',
      bbox: [56.76, 60.48, 56.91, 60.72],
      lat: 56.8389,
      lon: 60.6057,
    },
    Казань: { label: 'Казань', bbox: [55.72, 49.02, 55.86, 49.24], lat: 55.7961, lon: 49.1064 },
    Новосибирск: {
      label: 'Новосибирск',
      bbox: [54.94, 82.8, 55.1, 83.06],
      lat: 55.0084,
      lon: 82.9357,
    },
    Краснодар: {
      label: 'Краснодар',
      bbox: [44.98, 38.9, 45.12, 39.1],
      lat: 45.0355,
      lon: 38.9753,
    },
    'Нижний Новгород': {
      label: 'Нижний Новгород',
      bbox: [56.24, 43.86, 56.37, 44.1],
      lat: 56.3269,
      lon: 44.0059,
    },
    Самара: { label: 'Самара', bbox: [53.16, 50.08, 53.28, 50.28], lat: 53.1959, lon: 50.1002 },
  };

  const AUTOFLOW_NICHES: Record<
    string,
    { label: string; queryRu: string; osmFilters: string[] }
  > = {
    auto: {
      label: 'Авто и детейлинг',
      queryRu: 'автосервис детейлинг',
      osmFilters: ['["shop"="car_repair"]', '["amenity"="car_wash"]', '["shop"="tyres"]'],
    },
    repair: {
      label: 'Ремонт и стройка',
      queryRu: 'ремонт квартир строительство',
      osmFilters: [
        '["shop"="hardware"]',
        '["shop"="doityourself"]',
        '["craft"~"carpenter|plumber|electrician|painter|window_construction"]',
      ],
    },
    medical: {
      label: 'Медицина и клиники',
      queryRu: 'стоматология клиника',
      osmFilters: ['["amenity"="dentist"]', '["amenity"="clinic"]', '["amenity"="veterinary"]'],
    },
    beauty: {
      label: 'Бьюти и салоны',
      queryRu: 'салон красоты барбершоп',
      osmFilters: ['["shop"="hairdresser"]', '["shop"="beauty"]', '["shop"="massage"]'],
    },
    food: {
      label: 'Кафе и доставка',
      queryRu: 'кофейня пекарня кафе',
      osmFilters: ['["amenity"="cafe"]', '["shop"="bakery"]', '["amenity"="fast_food"]'],
    },
    b2b: {
      label: 'Услуги для бизнеса',
      queryRu: 'юридические услуги бухгалтерия типография',
      osmFilters: [
        '["office"="lawyer"]',
        '["office"="accountant"]',
        '["shop"="copyshop"]',
        '["office"="estate_agent"]',
      ],
    },
  };

  interface CollectedLeadPayload {
    name: string;
    city: string;
    niche: string;
    category: string;
    phone: string;
    telegram: string;
    whatsapp: string;
    address: string;
    mapUrl: string;
    lat?: number;
    lon?: number;
    photos?: string[];
    rating: number;
    reviewsCount: number;
    source: '2gis' | 'yandex' | 'osm';
  }

  function hasRealWebsiteValue(raw?: unknown): boolean {
    if (typeof raw !== 'string') return false;
    const trimmed = raw.trim().toLowerCase();
    if (!trimmed || trimmed === '-' || trimmed === 'none' || trimmed === 'null') return false;
    // Social-only links (vk/t.me/instagram/wa.me) are not standalone websites
    if (/(^https?:\/\/)?(www\.)?(vk\.com|t\.me|telegram\.me|wa\.me|instagram\.com|ok\.ru)/i.test(trimmed)) {
      return false;
    }
    return trimmed.includes('.');
  }

  function extractTelegramFromText(raw?: unknown): string {
    if (typeof raw !== 'string') return '';
    const m = raw.match(/(?:https?:\/\/)?(?:www\.)?(?:t\.me|telegram\.me)\/([a-zA-Z][a-zA-Z0-9_]{3,31})/i);
    if (m) return m[1];
    const clean = raw.trim().replace(/^@+/, '');
    if (/^[a-zA-Z][a-zA-Z0-9_]{3,31}$/.test(clean)) return clean;
    return '';
  }

  async function fetchJsonWithTimeout(url: string, init: RequestInit, timeoutMs: number) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(url, { ...init, signal: controller.signal });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      return await response.json();
    } finally {
      clearTimeout(timer);
    }
  }

  async function collectFrom2Gis(
    cityName: string,
    nicheId: string,
    apiKey: string
  ): Promise<{ leads: CollectedLeadPayload[]; filteredWithSite: number }> {
    const cityCfg = AUTOFLOW_CITIES[cityName];
    const nicheCfg = AUTOFLOW_NICHES[nicheId];
    if (!cityCfg || !nicheCfg) return { leads: [], filteredWithSite: 0 };

    const q = encodeURIComponent(`${nicheCfg.queryRu} ${cityCfg.label}`);
    const url = `https://catalog.api.2gis.com/3.0/items?q=${q}&fields=items.contact_groups,items.reviews,items.address_name,items.point,items.external_content&page_size=25&key=${encodeURIComponent(apiKey)}`;
    const json = (await fetchJsonWithTimeout(url, { method: 'GET' }, 12000)) as {
      result?: { items?: Array<Record<string, unknown>> };
    };
    const items = json?.result?.items ?? [];
    const leads: CollectedLeadPayload[] = [];
    let filteredWithSite = 0;

    for (const item of items) {
      const name = typeof item.name === 'string' ? item.name.trim() : '';
      if (!name) continue;

      let website = '';
      let phone = '';
      let telegram = '';
      let whatsapp = '';
      const groups = Array.isArray(item.contact_groups)
        ? (item.contact_groups as Array<{ contacts?: Array<Record<string, unknown>> }>)
        : [];
      for (const g of groups) {
        for (const c of g.contacts ?? []) {
          const type = String(c.type ?? '').toLowerCase();
          const val = String(c.value ?? c.url ?? c.text ?? '').trim();
          if (!val) continue;
          if (type === 'website' && hasRealWebsiteValue(val)) website = val;
          else if (type === 'phone' && !phone) phone = val;
          else if (type === 'telegram' && !telegram) telegram = extractTelegramFromText(val);
          else if (type === 'whatsapp' && !whatsapp) whatsapp = val;
        }
      }

      if (website) {
        filteredWithSite += 1;
        continue;
      }

      const reviewsObj = (item.reviews ?? {}) as Record<string, unknown>;
      const rating = Number(reviewsObj.general_rating ?? 0) || 0;
      const reviewsCount = Number(reviewsObj.general_review_count ?? 0) || 0;
      const address =
        typeof item.address_name === 'string' && item.address_name.trim()
          ? `${cityCfg.label}, ${item.address_name.trim()}`
          : cityCfg.label;

      const point = (item.point ?? {}) as Record<string, unknown>;
      const latNum = Number(point.lat);
      const lonNum = Number(point.lon);
      const lat = Number.isFinite(latNum) && Math.abs(latNum) > 0.001 ? latNum : undefined;
      const lon = Number.isFinite(lonNum) && Math.abs(lonNum) > 0.001 ? lonNum : undefined;

      const extContent = Array.isArray(item.external_content)
        ? (item.external_content as Array<Record<string, unknown>>)
        : [];
      const photos = extContent
        .map((c) => (typeof c.main_photo_url === 'string' ? c.main_photo_url.trim() : ''))
        .filter((u) => /^https?:\/\//i.test(u));

      const idStr = item.id ? String(item.id) : '';
      const mapUrl = idStr
        ? `https://2gis.ru/firm/${encodeURIComponent(idStr)}`
        : lat !== undefined && lon !== undefined
          ? `https://yandex.ru/maps/?pt=${lon},${lat}&z=17&l=map`
          : `https://yandex.ru/maps/?text=${encodeURIComponent(`${name} ${address}`)}`;

      leads.push({
        name,
        city: cityCfg.label,
        niche: nicheId,
        category: nicheCfg.label,
        phone,
        telegram,
        whatsapp: whatsapp || phone,
        address,
        mapUrl,
        lat,
        lon,
        photos: photos.length > 0 ? photos : undefined,
        rating,
        reviewsCount,
        source: '2gis',
      });
    }

    return { leads, filteredWithSite };
  }

  async function collectFromYandexGeosearch(
    cityName: string,
    nicheId: string,
    apiKey: string
  ): Promise<{ leads: CollectedLeadPayload[]; filteredWithSite: number }> {
    const cityCfg = AUTOFLOW_CITIES[cityName];
    const nicheCfg = AUTOFLOW_NICHES[nicheId];
    if (!cityCfg || !nicheCfg) return { leads: [], filteredWithSite: 0 };

    const text = encodeURIComponent(`${nicheCfg.queryRu} ${cityCfg.label}`);
    const url = `https://search-maps.yandex.ru/v1/?text=${text}&type=biz&lang=ru_RU&results=25&apikey=${encodeURIComponent(apiKey)}`;
    const json = (await fetchJsonWithTimeout(url, { method: 'GET' }, 12000)) as {
      features?: Array<{
        geometry?: { coordinates?: [number, number] };
        properties?: { CompanyMetaData?: Record<string, unknown> };
      }>;
    };
    const features = json?.features ?? [];
    const leads: CollectedLeadPayload[] = [];
    let filteredWithSite = 0;

    for (const feat of features) {
      const meta = feat?.properties?.CompanyMetaData;
      if (!meta) continue;
      const name = typeof meta.name === 'string' ? meta.name.trim() : '';
      if (!name) continue;
      if (hasRealWebsiteValue(meta.url)) {
        filteredWithSite += 1;
        continue;
      }

      const phones = Array.isArray(meta.Phones)
        ? (meta.Phones as Array<{ formatted?: string }>)
        : [];
      const phone = phones[0]?.formatted ? String(phones[0].formatted).trim() : '';
      const address =
        typeof meta.address === 'string' && meta.address.trim()
          ? meta.address.trim()
          : cityCfg.label;
      const categories = Array.isArray(meta.Categories)
        ? (meta.Categories as Array<{ name?: string }>)
        : [];
      const categoryLabel = categories[0]?.name ? String(categories[0].name).trim() : nicheCfg.label;

      const coords = Array.isArray(feat.geometry?.coordinates) ? feat.geometry.coordinates : undefined;
      const lon = coords && Number.isFinite(Number(coords[0])) ? Number(coords[0]) : undefined;
      const lat = coords && Number.isFinite(Number(coords[1])) ? Number(coords[1]) : undefined;

      const rawOrgId = meta.id ?? meta.oid;
      const orgId = rawOrgId ? String(rawOrgId).trim() : '';
      const mapUrl = orgId
        ? `https://yandex.ru/maps/org/${encodeURIComponent(orgId)}/`
        : lat !== undefined && lon !== undefined
          ? `https://yandex.ru/maps/?pt=${lon},${lat}&z=17&l=map`
          : `https://yandex.ru/maps/?text=${encodeURIComponent(`${name} ${address}`)}`;

      const rawPhotos = Array.isArray(meta.Photos)
        ? (meta.Photos as Array<Record<string, unknown>>)
        : [];
      const photos = rawPhotos
        .map((p) => {
          const tpl = typeof p.urlTemplate === 'string' ? p.urlTemplate : typeof p.url === 'string' ? p.url : '';
          return tpl.replace('%s', 'L');
        })
        .filter((u) => /^https?:\/\//i.test(u));

      leads.push({
        name,
        city: cityCfg.label,
        niche: nicheId,
        category: categoryLabel,
        phone,
        telegram: '',
        whatsapp: phone,
        address,
        mapUrl,
        lat,
        lon,
        photos: photos.length > 0 ? photos : undefined,
        rating: 0,
        reviewsCount: 0,
        source: 'yandex',
      });
    }

    return { leads, filteredWithSite };
  }

  async function collectFromOpenStreetMap(
    cityName: string,
    nicheId: string
  ): Promise<{ leads: CollectedLeadPayload[]; filteredWithSite: number }> {
    const cityCfg = AUTOFLOW_CITIES[cityName];
    const nicheCfg = AUTOFLOW_NICHES[nicheId];
    if (!cityCfg || !nicheCfg) return { leads: [], filteredWithSite: 0 };

    const [south, west, north, east] = cityCfg.bbox;
    const bboxStr = `${south},${west},${north},${east}`;
    const clauses = nicheCfg.osmFilters
      .map((f) => `node${f}["name"](${bboxStr});way${f}["name"](${bboxStr});`)
      .join('\n');
    const overpassQuery = `[out:json][timeout:14];(\n${clauses}\n);out center tags 60;`;

    const mirrors = [
      'https://overpass-api.de/api/interpreter',
      'https://overpass.kumi.systems/api/interpreter',
    ];

    interface OverpassResponse {
      elements?: Array<{
        id: number;
        type: string;
        lat?: number;
        lon?: number;
        center?: { lat: number; lon: number };
        tags?: Record<string, string>;
      }>;
    }

    let data: OverpassResponse | null = null;

    let lastErr: unknown = null;
    for (const mirror of mirrors) {
      try {
        data = (await fetchJsonWithTimeout(
          mirror,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
              'User-Agent': 'VesperX-AutoFlow/1.0',
            },
            body: `data=${encodeURIComponent(overpassQuery)}`,
          },
          15000
        )) as OverpassResponse;
        if (data && Array.isArray(data.elements)) break;
      } catch (err) {
        lastErr = err;
      }
    }

    if (!data || !Array.isArray(data.elements)) {
      throw lastErr instanceof Error ? lastErr : new Error('OpenStreetMap Overpass временно недоступен');
    }

    const leads: CollectedLeadPayload[] = [];
    let filteredWithSite = 0;

    for (const el of data.elements) {
      const tags = el.tags ?? {};
      const name = (tags['name:ru'] || tags.name || '').trim();
      if (!name || name.length < 2) continue;

      if (
        hasRealWebsiteValue(tags.website) ||
        hasRealWebsiteValue(tags['contact:website']) ||
        hasRealWebsiteValue(tags.url)
      ) {
        filteredWithSite += 1;
        continue;
      }

      const phone = (tags['contact:phone'] || tags.phone || '').trim();
      const telegram = extractTelegramFromText(tags['contact:telegram'] || tags.telegram || '');
      const whatsapp = (tags['contact:whatsapp'] || tags.whatsapp || phone).trim();
      const street = tags['addr:street'] || '';
      const house = tags['addr:housenumber'] || '';
      const addressParts = [cityCfg.label, street, house].filter(Boolean);
      const address = addressParts.join(', ');

      const rawLat = el.lat ?? el.center?.lat;
      const rawLon = el.lon ?? el.center?.lon;
      const lat = typeof rawLat === 'number' && Number.isFinite(rawLat) ? rawLat : undefined;
      const lon = typeof rawLon === 'number' && Number.isFinite(rawLon) ? rawLon : undefined;

      const mapUrl =
        lat !== undefined && lon !== undefined
          ? `https://yandex.ru/maps/?pt=${lon},${lat}&z=17&l=map`
          : `https://yandex.ru/maps/?text=${encodeURIComponent(`${name} ${address}`)}`;

      leads.push({
        name,
        city: cityCfg.label,
        niche: nicheId,
        category: nicheCfg.label,
        phone,
        telegram,
        whatsapp,
        address,
        mapUrl,
        lat,
        lon,
        rating: 0,
        reviewsCount: 0,
        source: 'osm',
      });
    }

    return { leads: leads.slice(0, 35), filteredWithSite };
  }

  app.get('/api/autoflow/status', (_req, res) => {
    const has2Gis = Boolean(process.env.TWOGIS_API_KEY?.trim());
    const hasYandex = Boolean(process.env.YANDEX_GEOSEARCH_API_KEY?.trim());
    res.json({
      providers: {
        twogis: {
          connected: has2Gis,
          envVar: 'TWOGIS_API_KEY',
        },
        yandex: {
          connected: hasYandex,
          envVar: 'YANDEX_GEOSEARCH_API_KEY',
        },
        osm: {
          connected: true,
          envVar: null,
        },
      },
    });
  });

  app.post('/api/autoflow/collect', async (req, res) => {
    const rawCity = typeof req.body?.city === 'string' ? req.body.city.trim() : 'Москва';
    const rawNiche = typeof req.body?.niche === 'string' ? req.body.niche.trim() : 'auto';

    const targetCities =
      rawCity === 'all' || rawCity === 'Все 8 городов'
        ? Object.keys(AUTOFLOW_CITIES)
        : AUTOFLOW_CITIES[rawCity]
          ? [rawCity]
          : ['Москва'];

    const targetNiches =
      rawNiche === 'all'
        ? Object.keys(AUTOFLOW_NICHES)
        : AUTOFLOW_NICHES[rawNiche]
          ? [rawNiche]
          : ['auto'];

    // Cap queries per manual run so response finishes swiftly without hitting Overpass rate limits
    const maxPairs = targetCities.length > 1 ? 4 : Math.min(targetNiches.length, 3);
    const pairs: Array<{ city: string; niche: string }> = [];
    for (const c of targetCities) {
      for (const n of targetNiches) {
        pairs.push({ city: c, niche: n });
        if (pairs.length >= maxPairs) break;
      }
      if (pairs.length >= maxPairs) break;
    }

    const twoGisKey = process.env.TWOGIS_API_KEY?.trim();
    const yandexKey = process.env.YANDEX_GEOSEARCH_API_KEY?.trim();

    const collected: CollectedLeadPayload[] = [];
    const sourcesUsed = new Set<string>();
    let filteredWithWebsite = 0;
    const warnings: string[] = [];

    for (const pair of pairs) {
      if (twoGisKey) {
        try {
          const r = await collectFrom2Gis(pair.city, pair.niche, twoGisKey);
          collected.push(...r.leads);
          filteredWithWebsite += r.filteredWithSite;
          sourcesUsed.add('2ГИС Places API');
        } catch (err) {
          warnings.push(`2ГИС (${pair.city}): ${err instanceof Error ? err.message : 'ошибка'}`);
        }
      }

      if (yandexKey) {
        try {
          const r = await collectFromYandexGeosearch(pair.city, pair.niche, yandexKey);
          collected.push(...r.leads);
          filteredWithWebsite += r.filteredWithSite;
          sourcesUsed.add('Яндекс Геопоиск');
        } catch (err) {
          warnings.push(`Яндекс (${pair.city}): ${err instanceof Error ? err.message : 'ошибка'}`);
        }
      }

      try {
        const r = await collectFromOpenStreetMap(pair.city, pair.niche);
        collected.push(...r.leads);
        filteredWithWebsite += r.filteredWithSite;
        sourcesUsed.add('OpenStreetMap');
      } catch (err) {
        warnings.push(`OSM (${pair.city}): ${err instanceof Error ? err.message : 'ошибка'}`);
      }
    }

    // Deduplicate within batch by normalized (name + city)
    const seen = new Set<string>();
    const uniqueItems: CollectedLeadPayload[] = [];
    let batchDuplicates = 0;

    for (const item of collected) {
      const key = `${item.name.toLowerCase().replace(/[^a-zа-яё0-9]/gi, '')}::${item.city.toLowerCase()}`;
      if (seen.has(key)) {
        batchDuplicates += 1;
        continue;
      }
      seen.add(key);
      uniqueItems.push(item);
    }

    res.json({
      items: uniqueItems,
      sourcesUsed: Array.from(sourcesUsed),
      filteredWithWebsite,
      batchDuplicates,
      warnings: warnings.length > 0 ? warnings : undefined,
    });
  });

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: { server: httpServer },
        watch: process.env.DISABLE_HMR === 'true' ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Vesper server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
