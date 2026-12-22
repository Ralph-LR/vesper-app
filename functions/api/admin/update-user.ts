interface Env {
  SUPABASE_URL?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  ADMIN_EMAILS?: string;
}

interface PagesFunctionContext {
  request: Request;
  env: Env;
}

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

const PUBLIC_PROFILE_COLUMNS = PUBLIC_PROFILE_COLUMN_LIST.join(',');
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ALLOWED_ADMIN_PATCH_KEYS = new Set(['isVerified', 'isPro', 'xp']);

type SupabaseKeyKind =
  | 'missing'
  | 'sb_secret'
  | 'sb_publishable'
  | 'jwt_service_role'
  | 'jwt_anon'
  | 'jwt_other'
  | 'other';

function classifySupabaseKeyKind(key: string | undefined): SupabaseKeyKind {
  if (!key) return 'missing';
  if (key.startsWith('sb_publishable_')) return 'sb_publishable';
  if (key.startsWith('sb_secret_')) return 'sb_secret';
  const parts = key.split('.');
  if (parts.length !== 3) return 'other';
  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const payload = JSON.parse(atob(padded)) as { role?: unknown } | null;
    if (payload?.role === 'service_role') return 'jwt_service_role';
    if (payload?.role === 'anon') return 'jwt_anon';
    return 'jwt_other';
  } catch {
    return 'other';
  }
}

function normalizeHttpsSupabaseUrl(raw: string | undefined): { url: string | null; host: string } {
  const trimmed = (raw ?? '').trim().replace(/\/+$/, '');
  if (!trimmed) return { url: null, host: 'missing' };
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return { url: null, host: 'invalid_protocol' };
    return { url: `${parsed.origin}${parsed.pathname}`.replace(/\/+$/, ''), host: parsed.host };
  } catch {
    return { url: null, host: 'invalid_url' };
  }
}

function pickPublicProfileFields(row: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const col of PUBLIC_PROFILE_COLUMN_LIST) {
    if (col in row) out[col] = row[col];
  }
  return out;
}

function parseContentRangeCount(header: string | null): number | null {
  if (!header) return null;
  const slashIdx = header.lastIndexOf('/');
  if (slashIdx === -1) return null;
  const totalRaw = header.slice(slashIdx + 1).trim();
  if (!/^\d+$/.test(totalRaw)) return null;
  const parsed = Number(totalRaw);
  return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : null;
}

function createJsonResponse(
  status: number,
  body: Record<string, unknown>,
  requestId: string
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Request-Id': requestId,
    },
  });
}

export async function onRequestPost(context: PagesFunctionContext): Promise<Response> {
  const { request, env } = context;
  const requestId = crypto.randomUUID().slice(0, 8);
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
  ) =>
    createJsonResponse(
      httpStatus,
      {
        error,
        requestId,
        stage,
        ...(extra?.dbErrorCode ? { dbErrorCode: extra.dbErrorCode } : {}),
        ...(typeof extra?.affectedRows === 'number'
          ? { affectedRows: extra.affectedRows }
          : {}),
      },
      requestId
    );

  try {
    stage = 'env_check';
    const { url: supabaseUrl, host: supabaseUrlHost } = normalizeHttpsSupabaseUrl(env.SUPABASE_URL);
    const serviceRoleKey = env.SUPABASE_SERVICE_ROLE_KEY?.trim();
    const serviceRoleKeyKind = classifySupabaseKeyKind(serviceRoleKey);
    const rawAdminEmails = env.ADMIN_EMAILS ?? '';
    const adminEmails = rawAdminEmails
      .split(',')
      .map((entry) => entry.trim().toLowerCase())
      .filter(Boolean);
    const adminEmailsHasQuotes = adminEmails.some(
      (entry) => entry.includes('"') || entry.includes("'")
    );

    logInfo('env_check', {
      hasSupabaseUrl: Boolean(supabaseUrl),
      hasServiceRoleKey: Boolean(serviceRoleKey),
      serviceRoleKeyKind,
      adminEmailsCount: adminEmails.length,
      adminEmailsHasQuotes,
      supabaseUrlHost,
    });

    if (!supabaseUrl || !serviceRoleKey || adminEmails.length === 0) {
      logError('env_check', {
        httpStatus: 503,
        reason: !supabaseUrl
          ? 'missing_or_invalid_supabase_url'
          : !serviceRoleKey
            ? 'missing_service_role_key'
            : 'missing_admin_emails',
      });
      return sendError(
        503,
        'Административное API не настроено на сервере (проверьте SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY и ADMIN_EMAILS в Cloudflare Secrets).'
      );
    }

    if (serviceRoleKeyKind === 'sb_publishable' || serviceRoleKeyKind === 'jwt_anon') {
      logError('env_check', {
        httpStatus: 503,
        reason: 'non_privileged_key',
        serviceRoleKeyKind,
      });
      return sendError(
        503,
        'В SUPABASE_SERVICE_ROLE_KEY указан публичный (anon/publishable) ключ вместо серверного service_role/secret ключа.'
      );
    }

    stage = 'auth_header';
    const authHeader = request.headers.get('authorization');
    const bearerMatch =
      typeof authHeader === 'string' ? authHeader.match(/^Bearer\s+(\S+)$/i) : null;
    const accessToken = bearerMatch?.[1];
    if (!accessToken) {
      logError('auth_header', {
        httpStatus: 401,
        hasAuthHeader: typeof authHeader === 'string' && authHeader.length > 0,
      });
      return sendError(401, 'Требуется авторизация.');
    }

    stage = 'auth_get_user';
    const authRes = await fetch(`${supabaseUrl}/auth/v1/user`, {
      method: 'GET',
      headers: {
        apikey: serviceRoleKey,
        Authorization: `Bearer ${accessToken}`,
      },
    });

    let caller: { id?: unknown; email?: unknown; email_confirmed_at?: unknown } | null = null;
    if (authRes.ok) {
      const parsed: unknown = await authRes.json().catch(() => null);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        caller = parsed as { id?: unknown; email?: unknown; email_confirmed_at?: unknown };
      }
    }

    if (!authRes.ok || !caller || typeof caller.id !== 'string' || !caller.id) {
      const authErrPayload = authRes.ok
        ? null
        : ((await authRes.json().catch(() => null)) as { error_code?: unknown; code?: unknown } | null);
      const authErrorCode =
        typeof authErrPayload?.error_code === 'string'
          ? authErrPayload.error_code
          : typeof authErrPayload?.code === 'string' || typeof authErrPayload?.code === 'number'
            ? String(authErrPayload.code)
            : null;
      logError('auth_get_user', {
        httpStatus: 401,
        authErrorStatus: authRes.status,
        authErrorCode,
      });
      return sendError(401, 'Недействительная или истёкшая сессия.');
    }

    stage = 'admin_email_check';
    const callerEmail = (typeof caller.email === 'string' ? caller.email : '').trim().toLowerCase();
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
      logError('admin_email_check', {
        httpStatus: 403,
        reason,
        adminEmailsCount: adminEmails.length,
      });
      return sendError(403, 'Доступ разрешён только администраторам VesperX.');
    }

    stage = 'validation';
    let body: unknown = null;
    try {
      body = await request.json();
    } catch {
      body = null;
    }

    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      logError('validation', { httpStatus: 400, reason: 'invalid_body' });
      return sendError(400, 'Некорректное тело запроса.');
    }

    const bodyRecord = body as Record<string, unknown>;
    const targetUserId =
      typeof bodyRecord.targetUserId === 'string' ? bodyRecord.targetUserId.trim() : '';
    if (!UUID_RE.test(targetUserId)) {
      logError('validation', { httpStatus: 400, reason: 'invalid_target_user_id' });
      return sendError(400, 'Некорректный идентификатор пользователя.');
    }

    const rawPatch = bodyRecord.patch;
    if (!rawPatch || typeof rawPatch !== 'object' || Array.isArray(rawPatch)) {
      logError('validation', { httpStatus: 400, reason: 'invalid_patch' });
      return sendError(400, 'Некорректный объект изменений.');
    }

    const patchRecord = rawPatch as Record<string, unknown>;
    const patchKeys = Object.keys(patchRecord);
    if (patchKeys.length === 0) {
      logError('validation', { httpStatus: 400, reason: 'empty_patch' });
      return sendError(400, 'Не переданы поля для обновления.');
    }

    for (const key of patchKeys) {
      if (!ALLOWED_ADMIN_PATCH_KEYS.has(key)) {
        logError('validation', { httpStatus: 400, reason: 'disallowed_field', field: key });
        return sendError(400, `Поле "${key}" запрещено или не поддерживается.`);
      }
    }

    const dbUpdate: Record<string, unknown> = {};
    if (Object.prototype.hasOwnProperty.call(patchRecord, 'isVerified')) {
      if (typeof patchRecord.isVerified !== 'boolean') {
        logError('validation', { httpStatus: 400, reason: 'invalid_isVerified' });
        return sendError(400, 'Поле isVerified должно быть boolean.');
      }
      dbUpdate.is_verified = patchRecord.isVerified;
    }

    if (Object.prototype.hasOwnProperty.call(patchRecord, 'isPro')) {
      if (typeof patchRecord.isPro !== 'boolean') {
        logError('validation', { httpStatus: 400, reason: 'invalid_isPro' });
        return sendError(400, 'Поле isPro должно быть boolean.');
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
        return sendError(400, 'Поле xp должно быть числом от 0 до 10000000.');
      }
      dbUpdate.xp = Math.round(rawXp);
    }

    if (Object.keys(dbUpdate).length === 0) {
      logError('validation', { httpStatus: 400, reason: 'empty_db_update' });
      return sendError(400, 'Нет допустимых полей для обновления.');
    }

    logInfo('db_update_start', {
      targetUserId,
      dbFields: Object.keys(dbUpdate),
      serviceRoleKeyKind,
    });

    stage = 'db_update';
    const postgrestHeaders: Record<string, string> = {
      apikey: serviceRoleKey,
      'Content-Type': 'application/json',
      Prefer: 'return=representation,count=exact',
    };
    // New-format sb_secret_ keys belong strictly in apikey (not Bearer Authorization).
    if (serviceRoleKeyKind !== 'sb_secret') {
      postgrestHeaders.Authorization = `Bearer ${serviceRoleKey}`;
    }

    const updateUrl = `${supabaseUrl}/rest/v1/profiles?id=eq.${encodeURIComponent(targetUserId)}&select=${encodeURIComponent(PUBLIC_PROFILE_COLUMNS)}`;
    const updateRes = await fetch(updateUrl, {
      method: 'PATCH',
      headers: postgrestHeaders,
      body: JSON.stringify(dbUpdate),
    });

    const postgrestStatus = updateRes.status;
    const rangeCount = parseContentRangeCount(updateRes.headers.get('content-range'));

    if (!updateRes.ok) {
      const errBody = (await updateRes.json().catch(() => null)) as {
        code?: unknown;
      } | null;
      const errCode = typeof errBody?.code === 'string' ? errBody.code : 'unknown';
      const affectedRows = rangeCount ?? 0;

      logError('db_update', {
        httpStatus: 500,
        postgrestStatus,
        dbErrorCode: errCode,
        affectedRows,
        targetUserId,
        serviceRoleKeyKind,
      });

      if (errCode === '42501') {
        return sendError(
          500,
          'База данных отклонила изменение (42501). Проверьте, что SUPABASE_SERVICE_ROLE_KEY — это серверный service_role/secret ключ и триггер таблицы profiles разрешает service_role.',
          { dbErrorCode: errCode, affectedRows }
        );
      }
      if (errCode === '42703' || errCode === 'PGRST204') {
        return sendError(500, `Ошибка схемы таблицы profiles при сохранении (${errCode}).`, {
          dbErrorCode: errCode,
          affectedRows,
        });
      }
      return sendError(500, `Не удалось обновить профиль пользователя (код ${errCode}).`, {
        dbErrorCode: errCode,
        affectedRows,
      });
    }

    const parsedRows: unknown = await updateRes.json().catch(() => null);
    const rows = Array.isArray(parsedRows)
      ? (parsedRows.filter((r) => r && typeof r === 'object' && !Array.isArray(r)) as Record<
          string,
          unknown
        >[])
      : [];
    const affectedRows = rangeCount ?? rows.length;

    if (rows.length > 1 || affectedRows > 1) {
      logError('db_update', {
        httpStatus: 500,
        postgrestStatus,
        dbErrorCode: 'PGRST116',
        affectedRows,
        targetUserId,
      });
      return sendError(500, 'Обновление затронуло более одной записи профиля.', {
        dbErrorCode: 'PGRST116',
        affectedRows,
      });
    }

    const updatedRow = rows[0] ?? null;
    if (!updatedRow || affectedRows === 0) {
      logError('db_update', {
        httpStatus: 404,
        postgrestStatus,
        dbErrorCode: null,
        affectedRows,
        hasRow: Boolean(updatedRow),
        targetUserId,
        serviceRoleKeyKind,
      });
      return sendError(
        404,
        'Пользователь не найден или обновление заблокировано правами доступа (проверьте SUPABASE_SERVICE_ROLE_KEY).',
        { affectedRows }
      );
    }

    stage = 'verify_persisted';
    const publicProfile = pickPublicProfileFields(updatedRow);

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
        postgrestStatus,
        affectedRows,
        targetUserId,
        mismatchFields: mismatches,
      });
      return sendError(
        500,
        `База данных не сохранила изменения (${mismatches.join(', ')}).`,
        { affectedRows }
      );
    }

    stage = 'done';
    logInfo('done', {
      httpStatus: 200,
      postgrestStatus,
      affectedRows,
      targetUserId,
      updatedFields: Object.keys(dbUpdate),
    });

    return createJsonResponse(
      200,
      { profile: publicProfile, requestId, affectedRows },
      requestId
    );
  } catch (err) {
    logError(stage, {
      httpStatus: 500,
      errorName: err instanceof Error ? err.name : typeof err,
    });
    return sendError(500, 'Внутренняя ошибка сервера.');
  }
}

export function onRequest(): Response {
  const requestId = crypto.randomUUID().slice(0, 8);
  return createJsonResponse(
    405,
    { error: 'Метод не поддерживается.', requestId, stage: 'method_check' },
    requestId
  );
}
