import { requireAdmin } from './auth';
import type { ApiEnv } from './env';
import {
  createErrorResponse,
  createJsonResponse,
  createRequestId,
  createRequestLogger,
  isPlainObject,
  parseJsonBody,
} from './http';
import { patchSupabaseRestRows } from './supabase-rest';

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

function pickPublicProfileFields(row: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const col of PUBLIC_PROFILE_COLUMN_LIST) {
    if (col in row) out[col] = row[col];
  }
  return out;
}

export interface HandleAdminUpdateUserOptions {
  missingEnvMessage?: string;
}

export async function handleAdminUpdateUser(
  request: Request,
  env: ApiEnv,
  options?: HandleAdminUpdateUserOptions
): Promise<Response> {
  const requestId = createRequestId();
  const logger = createRequestLogger('admin/update-user', requestId);
  let stage = 'init';

  try {
    stage = 'env_check';
    const adminAuth = await requireAdmin(request, env, {
      requestId,
      logger,
      missingEnvMessage: options?.missingEnvMessage,
    });
    if (!adminAuth.ok) {
      stage = adminAuth.stage;
      return adminAuth.response;
    }

    const { config } = adminAuth;

    stage = 'validation';
    const body = await parseJsonBody(request);
    if (!isPlainObject(body)) {
      logger.error('validation', { httpStatus: 400, reason: 'invalid_body' });
      return createErrorResponse(400, 'Некорректное тело запроса.', requestId, stage);
    }

    const targetUserId =
      typeof body.targetUserId === 'string' ? body.targetUserId.trim() : '';
    if (!UUID_RE.test(targetUserId)) {
      logger.error('validation', { httpStatus: 400, reason: 'invalid_target_user_id' });
      return createErrorResponse(
        400,
        'Некорректный идентификатор пользователя.',
        requestId,
        stage
      );
    }

    const rawPatch = body.patch;
    if (!isPlainObject(rawPatch)) {
      logger.error('validation', { httpStatus: 400, reason: 'invalid_patch' });
      return createErrorResponse(400, 'Некорректный объект изменений.', requestId, stage);
    }

    const patchKeys = Object.keys(rawPatch);
    if (patchKeys.length === 0) {
      logger.error('validation', { httpStatus: 400, reason: 'empty_patch' });
      return createErrorResponse(400, 'Не переданы поля для обновления.', requestId, stage);
    }

    for (const key of patchKeys) {
      if (!ALLOWED_ADMIN_PATCH_KEYS.has(key)) {
        logger.error('validation', { httpStatus: 400, reason: 'disallowed_field', field: key });
        return createErrorResponse(
          400,
          `Поле "${key}" запрещено или не поддерживается.`,
          requestId,
          stage
        );
      }
    }

    const dbUpdate: Record<string, unknown> = {};
    if (Object.prototype.hasOwnProperty.call(rawPatch, 'isVerified')) {
      if (typeof rawPatch.isVerified !== 'boolean') {
        logger.error('validation', { httpStatus: 400, reason: 'invalid_isVerified' });
        return createErrorResponse(
          400,
          'Поле isVerified должно быть boolean.',
          requestId,
          stage
        );
      }
      dbUpdate.is_verified = rawPatch.isVerified;
    }

    if (Object.prototype.hasOwnProperty.call(rawPatch, 'isPro')) {
      if (typeof rawPatch.isPro !== 'boolean') {
        logger.error('validation', { httpStatus: 400, reason: 'invalid_isPro' });
        return createErrorResponse(400, 'Поле isPro должно быть boolean.', requestId, stage);
      }
      dbUpdate.is_pro = rawPatch.isPro;
    }

    if (Object.prototype.hasOwnProperty.call(rawPatch, 'xp')) {
      const rawXp = rawPatch.xp;
      if (
        typeof rawXp !== 'number' ||
        !Number.isFinite(rawXp) ||
        rawXp < 0 ||
        rawXp > 10_000_000
      ) {
        logger.error('validation', { httpStatus: 400, reason: 'invalid_xp' });
        return createErrorResponse(
          400,
          'Поле xp должно быть числом от 0 до 10000000.',
          requestId,
          stage
        );
      }
      dbUpdate.xp = Math.round(rawXp);
    }

    if (Object.keys(dbUpdate).length === 0) {
      logger.error('validation', { httpStatus: 400, reason: 'empty_db_update' });
      return createErrorResponse(
        400,
        'Нет допустимых полей для обновления.',
        requestId,
        stage
      );
    }

    logger.info('db_update_start', {
      targetUserId,
      dbFields: Object.keys(dbUpdate),
      serviceRoleKeyKind: config.serviceRoleKeyKind,
    });

    stage = 'db_update';
    const patchResult = await patchSupabaseRestRows({
      config,
      table: 'profiles',
      filterQuery: `id=eq.${encodeURIComponent(targetUserId)}`,
      selectColumns: PUBLIC_PROFILE_COLUMNS,
      patch: dbUpdate,
    });

    const { status: postgrestStatus, affectedRows, dbErrorCode, rows } = patchResult;

    if (!patchResult.ok) {
      const errCode = dbErrorCode ?? 'unknown';
      logger.error('db_update', {
        httpStatus: 500,
        postgrestStatus,
        dbErrorCode: errCode,
        affectedRows,
        targetUserId,
        serviceRoleKeyKind: config.serviceRoleKeyKind,
      });

      if (errCode === '42501') {
        return createErrorResponse(
          500,
          'База данных отклонила изменение (42501). Проверьте, что SUPABASE_SERVICE_ROLE_KEY — это серверный service_role/secret ключ и триггер таблицы profiles разрешает service_role.',
          requestId,
          stage,
          { dbErrorCode: errCode, affectedRows }
        );
      }
      if (errCode === '42703' || errCode === 'PGRST204') {
        return createErrorResponse(
          500,
          `Ошибка схемы таблицы profiles при сохранении (${errCode}).`,
          requestId,
          stage,
          { dbErrorCode: errCode, affectedRows }
        );
      }
      return createErrorResponse(
        500,
        `Не удалось обновить профиль пользователя (код ${errCode}).`,
        requestId,
        stage,
        { dbErrorCode: errCode, affectedRows }
      );
    }

    if (rows.length > 1 || affectedRows > 1) {
      logger.error('db_update', {
        httpStatus: 500,
        postgrestStatus,
        dbErrorCode: 'PGRST116',
        affectedRows,
        targetUserId,
      });
      return createErrorResponse(
        500,
        'Обновление затронуло более одной записи профиля.',
        requestId,
        stage,
        { dbErrorCode: 'PGRST116', affectedRows }
      );
    }

    const updatedRow = rows[0] ?? null;
    if (!updatedRow || affectedRows === 0) {
      logger.error('db_update', {
        httpStatus: 404,
        postgrestStatus,
        dbErrorCode: null,
        affectedRows,
        hasRow: Boolean(updatedRow),
        targetUserId,
        serviceRoleKeyKind: config.serviceRoleKeyKind,
      });
      return createErrorResponse(
        404,
        'Пользователь не найден или обновление заблокировано правами доступа (проверьте SUPABASE_SERVICE_ROLE_KEY).',
        requestId,
        stage,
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
      logger.error('verify_persisted', {
        httpStatus: 500,
        postgrestStatus,
        affectedRows,
        targetUserId,
        mismatchFields: mismatches,
      });
      return createErrorResponse(
        500,
        `База данных не сохранила изменения (${mismatches.join(', ')}).`,
        requestId,
        stage,
        { affectedRows }
      );
    }

    stage = 'done';
    logger.info('done', {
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
    logger.error(stage, {
      httpStatus: 500,
      errorName: err instanceof Error ? err.name : typeof err,
    });
    return createErrorResponse(500, 'Внутренняя ошибка сервера.', requestId, stage);
  }
}
