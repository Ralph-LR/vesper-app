import type { ApiEnv } from './env';
import { isPlainObject } from './http';

export type SupabaseKeyKind =
  | 'missing'
  | 'sb_secret'
  | 'sb_publishable'
  | 'jwt_service_role'
  | 'jwt_anon'
  | 'jwt_other'
  | 'other';

export interface SupabaseAdminConfig {
  supabaseUrl: string;
  supabaseUrlHost: string;
  serviceRoleKey: string;
  serviceRoleKeyKind: SupabaseKeyKind;
  adminEmails: string[];
  adminEmailsHasQuotes: boolean;
}

export interface SupabaseConfigResult {
  ok: true;
  config: SupabaseAdminConfig;
}

export interface SupabaseConfigError {
  ok: false;
  reason:
    | 'missing_or_invalid_supabase_url'
    | 'missing_service_role_key'
    | 'missing_admin_emails'
    | 'non_privileged_key';
  supabaseUrlHost: string;
  serviceRoleKeyKind: SupabaseKeyKind;
  adminEmailsCount: number;
  adminEmailsHasQuotes: boolean;
  message: string;
}

export interface SupabaseAuthUserResult {
  ok: true;
  status: number;
  user: {
    id: string;
    email?: string;
    email_confirmed_at?: string | null;
    raw: Record<string, unknown>;
  };
}

export interface SupabaseAuthUserError {
  ok: false;
  status: number;
  errorCode: string | null;
}

export interface SupabaseRestPatchResult {
  ok: boolean;
  status: number;
  rows: Record<string, unknown>[];
  affectedRows: number;
  dbErrorCode: string | null;
}

function decodeBase64UrlUtf8(segment: string): string {
  const base64 = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function classifySupabaseKeyKind(key: string | undefined): SupabaseKeyKind {
  if (!key) return 'missing';
  if (key.startsWith('sb_publishable_')) return 'sb_publishable';
  if (key.startsWith('sb_secret_')) return 'sb_secret';
  const parts = key.split('.');
  if (parts.length !== 3) return 'other';
  try {
    const payload = JSON.parse(decodeBase64UrlUtf8(parts[1])) as { role?: unknown } | null;
    if (payload?.role === 'service_role') return 'jwt_service_role';
    if (payload?.role === 'anon') return 'jwt_anon';
    return 'jwt_other';
  } catch {
    return 'other';
  }
}

export function isNonPrivilegedSupabaseKeyKind(kind: SupabaseKeyKind): boolean {
  return kind === 'sb_publishable' || kind === 'jwt_anon';
}

export function normalizeHttpsSupabaseUrl(
  raw: string | undefined
): { url: string | null; host: string } {
  const trimmed = (raw ?? '').trim().replace(/\/+$/, '');
  if (!trimmed) return { url: null, host: 'missing' };
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return { url: null, host: 'invalid_protocol' };
    return {
      url: `${parsed.origin}${parsed.pathname}`.replace(/\/+$/, ''),
      host: parsed.host,
    };
  } catch {
    return { url: null, host: 'invalid_url' };
  }
}

export function parseAdminEmails(raw: string | undefined): {
  emails: string[];
  hasQuotes: boolean;
} {
  const emails = (raw ?? '')
    .split(',')
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
  const hasQuotes = emails.some((entry) => entry.includes('"') || entry.includes("'"));
  return { emails, hasQuotes };
}

export function parseContentRangeCount(header: string | null): number | null {
  if (!header) return null;
  const slashIdx = header.lastIndexOf('/');
  if (slashIdx === -1) return null;
  const totalRaw = header.slice(slashIdx + 1).trim();
  if (!/^\d+$/.test(totalRaw)) return null;
  const parsed = Number(totalRaw);
  return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : null;
}

export function buildServiceRestHeaders(
  serviceRoleKey: string,
  serviceRoleKeyKind: SupabaseKeyKind,
  extraHeaders?: Record<string, string>
): Record<string, string> {
  const headers: Record<string, string> = {
    apikey: serviceRoleKey,
    ...(extraHeaders ?? {}),
  };
  // New-format sb_secret_ keys belong strictly in apikey (not Bearer Authorization).
  if (serviceRoleKeyKind !== 'sb_secret') {
    headers.Authorization = `Bearer ${serviceRoleKey}`;
  }
  return headers;
}

export function resolveSupabaseAdminConfig(
  env: ApiEnv,
  options?: {
    requireAdminEmails?: boolean;
    missingEnvMessage?: string;
  }
): SupabaseConfigResult | SupabaseConfigError {
  const { url: supabaseUrl, host: supabaseUrlHost } = normalizeHttpsSupabaseUrl(env.SUPABASE_URL);
  const serviceRoleKey = env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const serviceRoleKeyKind = classifySupabaseKeyKind(serviceRoleKey);
  const { emails: adminEmails, hasQuotes: adminEmailsHasQuotes } = parseAdminEmails(
    env.ADMIN_EMAILS
  );
  const requireAdminEmails = Boolean(options?.requireAdminEmails);

  if (!supabaseUrl || !serviceRoleKey || (requireAdminEmails && adminEmails.length === 0)) {
    const reason = !supabaseUrl
      ? 'missing_or_invalid_supabase_url'
      : !serviceRoleKey
        ? 'missing_service_role_key'
        : 'missing_admin_emails';
    return {
      ok: false,
      reason,
      supabaseUrlHost,
      serviceRoleKeyKind,
      adminEmailsCount: adminEmails.length,
      adminEmailsHasQuotes,
      message:
        options?.missingEnvMessage ??
        'Административное API не настроено на сервере (проверьте переменные окружения).',
    };
  }

  if (isNonPrivilegedSupabaseKeyKind(serviceRoleKeyKind)) {
    return {
      ok: false,
      reason: 'non_privileged_key',
      supabaseUrlHost,
      serviceRoleKeyKind,
      adminEmailsCount: adminEmails.length,
      adminEmailsHasQuotes,
      message:
        'В SUPABASE_SERVICE_ROLE_KEY указан публичный (anon/publishable) ключ вместо серверного service_role/secret ключа.',
    };
  }

  return {
    ok: true,
    config: {
      supabaseUrl,
      supabaseUrlHost,
      serviceRoleKey,
      serviceRoleKeyKind,
      adminEmails,
      adminEmailsHasQuotes,
    },
  };
}

export async function fetchSupabaseAuthUser(
  supabaseUrl: string,
  serviceRoleKey: string,
  accessToken: string
): Promise<SupabaseAuthUserResult | SupabaseAuthUserError> {
  const authRes = await fetch(`${supabaseUrl}/auth/v1/user`, {
    method: 'GET',
    headers: {
      apikey: serviceRoleKey,
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!authRes.ok) {
    const errPayload = (await authRes.json().catch(() => null)) as {
      error_code?: unknown;
      code?: unknown;
    } | null;
    const errorCode =
      typeof errPayload?.error_code === 'string'
        ? errPayload.error_code
        : typeof errPayload?.code === 'string' || typeof errPayload?.code === 'number'
          ? String(errPayload.code)
          : null;
    return { ok: false, status: authRes.status, errorCode };
  }

  const parsed: unknown = await authRes.json().catch(() => null);
  if (!isPlainObject(parsed) || typeof parsed.id !== 'string' || !parsed.id) {
    return { ok: false, status: authRes.status, errorCode: null };
  }

  return {
    ok: true,
    status: authRes.status,
    user: {
      id: parsed.id,
      email: typeof parsed.email === 'string' ? parsed.email : undefined,
      email_confirmed_at:
        typeof parsed.email_confirmed_at === 'string' ? parsed.email_confirmed_at : null,
      raw: parsed,
    },
  };
}

export async function patchSupabaseRestRows(params: {
  config: SupabaseAdminConfig;
  table: string;
  filterQuery: string;
  selectColumns: string;
  patch: Record<string, unknown>;
}): Promise<SupabaseRestPatchResult> {
  const { config, table, filterQuery, selectColumns, patch } = params;
  const url = `${config.supabaseUrl}/rest/v1/${encodeURIComponent(table)}?${filterQuery}&select=${encodeURIComponent(selectColumns)}`;
  const headers = buildServiceRestHeaders(config.serviceRoleKey, config.serviceRoleKeyKind, {
    'Content-Type': 'application/json',
    Prefer: 'return=representation,count=exact',
  });

  const res = await fetch(url, {
    method: 'PATCH',
    headers,
    body: JSON.stringify(patch),
  });

  const rangeCount = parseContentRangeCount(res.headers.get('content-range'));
  if (!res.ok) {
    const errBody = (await res.json().catch(() => null)) as { code?: unknown } | null;
    const dbErrorCode = typeof errBody?.code === 'string' ? errBody.code : 'unknown';
    return {
      ok: false,
      status: res.status,
      rows: [],
      affectedRows: rangeCount ?? 0,
      dbErrorCode,
    };
  }

  const parsedRows: unknown = await res.json().catch(() => null);
  const rows = Array.isArray(parsedRows)
    ? parsedRows.filter((row): row is Record<string, unknown> => isPlainObject(row))
    : [];
  const affectedRows = rangeCount ?? rows.length;

  return {
    ok: true,
    status: res.status,
    rows,
    affectedRows,
    dbErrorCode: null,
  };
}
