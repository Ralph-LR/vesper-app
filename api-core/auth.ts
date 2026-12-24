import type { ApiEnv } from './env';
import { createErrorResponse, type RequestLogger } from './http';
import {
  fetchSupabaseAuthUser,
  resolveSupabaseAdminConfig,
  type SupabaseAdminConfig,
} from './supabase-rest';

export interface VerifiedAuthUser {
  id: string;
  email: string;
  emailConfirmed: boolean;
  raw: Record<string, unknown>;
}

export interface AuthGuardSuccess {
  ok: true;
  user: VerifiedAuthUser;
  config: SupabaseAdminConfig;
  accessToken: string;
}

export interface AuthGuardFailure {
  ok: false;
  stage: 'env_check' | 'auth_header' | 'auth_get_user' | 'admin_email_check';
  response: Response;
}

export interface AuthGuardOptions {
  requestId: string;
  logger: RequestLogger;
  missingEnvMessage?: string;
}

export function extractBearerToken(request: Request): {
  token: string | null;
  hasAuthHeader: boolean;
} {
  const authHeader = request.headers.get('authorization');
  const match = typeof authHeader === 'string' ? authHeader.match(/^Bearer\s+(\S+)$/i) : null;
  return {
    token: match?.[1] ?? null,
    hasAuthHeader: typeof authHeader === 'string' && authHeader.length > 0,
  };
}

async function authenticateRequest(
  request: Request,
  env: ApiEnv,
  options: AuthGuardOptions,
  requireAdminEmails: boolean
): Promise<AuthGuardSuccess | AuthGuardFailure> {
  const { requestId, logger } = options;

  const configResult = resolveSupabaseAdminConfig(env, {
    requireAdminEmails,
    missingEnvMessage: options.missingEnvMessage,
  });

  if (!configResult.ok) {
    logger.info('env_check', {
      hasSupabaseUrl: configResult.reason !== 'missing_or_invalid_supabase_url',
      hasServiceRoleKey: configResult.reason !== 'missing_service_role_key',
      serviceRoleKeyKind: configResult.serviceRoleKeyKind,
      adminEmailsCount: configResult.adminEmailsCount,
      adminEmailsHasQuotes: configResult.adminEmailsHasQuotes,
      supabaseUrlHost: configResult.supabaseUrlHost,
    });
    logger.error('env_check', {
      httpStatus: 503,
      reason: configResult.reason,
      ...(configResult.reason === 'non_privileged_key'
        ? { serviceRoleKeyKind: configResult.serviceRoleKeyKind }
        : {}),
    });
    return {
      ok: false,
      stage: 'env_check',
      response: createErrorResponse(503, configResult.message, requestId, 'env_check'),
    };
  }

  const { config } = configResult;
  logger.info('env_check', {
    hasSupabaseUrl: true,
    hasServiceRoleKey: true,
    serviceRoleKeyKind: config.serviceRoleKeyKind,
    adminEmailsCount: config.adminEmails.length,
    adminEmailsHasQuotes: config.adminEmailsHasQuotes,
    supabaseUrlHost: config.supabaseUrlHost,
  });

  const { token: accessToken, hasAuthHeader } = extractBearerToken(request);
  if (!accessToken) {
    logger.error('auth_header', {
      httpStatus: 401,
      hasAuthHeader,
    });
    return {
      ok: false,
      stage: 'auth_header',
      response: createErrorResponse(401, 'Требуется авторизация.', requestId, 'auth_header'),
    };
  }

  const authResult = await fetchSupabaseAuthUser(
    config.supabaseUrl,
    config.serviceRoleKey,
    accessToken
  );
  if (!authResult.ok) {
    logger.error('auth_get_user', {
      httpStatus: 401,
      authErrorStatus: authResult.status,
      authErrorCode: authResult.errorCode,
    });
    return {
      ok: false,
      stage: 'auth_get_user',
      response: createErrorResponse(
        401,
        'Недействительная или истёкшая сессия.',
        requestId,
        'auth_get_user'
      ),
    };
  }

  const user: VerifiedAuthUser = {
    id: authResult.user.id,
    email: (authResult.user.email ?? '').trim().toLowerCase(),
    emailConfirmed: Boolean(authResult.user.email_confirmed_at),
    raw: authResult.user.raw,
  };

  return { ok: true, user, config, accessToken };
}

export async function requireAuth(
  request: Request,
  env: ApiEnv,
  options: AuthGuardOptions
): Promise<AuthGuardSuccess | AuthGuardFailure> {
  return authenticateRequest(request, env, options, false);
}

export async function requireAdmin(
  request: Request,
  env: ApiEnv,
  options: AuthGuardOptions
): Promise<AuthGuardSuccess | AuthGuardFailure> {
  const auth = await authenticateRequest(request, env, options, true);
  if (!auth.ok) return auth;

  const { requestId, logger } = options;
  const emailMatchesAdminList =
    Boolean(auth.user.email) && auth.config.adminEmails.includes(auth.user.email);

  logger.info('admin_email_check', {
    callerIdPresent: Boolean(auth.user.id),
    emailPresent: Boolean(auth.user.email),
    emailConfirmed: auth.user.emailConfirmed,
    emailMatchesAdminList,
    adminEmailsHasQuotes: auth.config.adminEmailsHasQuotes,
  });

  if (!auth.user.emailConfirmed || !auth.user.email || !emailMatchesAdminList) {
    const reason = !auth.user.email
      ? 'email_missing'
      : !auth.user.emailConfirmed
        ? 'email_not_confirmed'
        : 'email_not_in_admin_list';
    logger.error('admin_email_check', {
      httpStatus: 403,
      reason,
      adminEmailsCount: auth.config.adminEmails.length,
    });
    return {
      ok: false,
      stage: 'admin_email_check',
      response: createErrorResponse(
        403,
        'Доступ разрешён только администраторам VesperX.',
        requestId,
        'admin_email_check'
      ),
    };
  }

  return auth;
}
