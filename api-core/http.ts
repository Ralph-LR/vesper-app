export interface ErrorResponseExtra {
  dbErrorCode?: string | null;
  affectedRows?: number | null;
}

export interface RequestLogger {
  info: (stage: string, meta?: Record<string, unknown>) => void;
  error: (stage: string, meta?: Record<string, unknown>) => void;
}

export function createRequestId(): string {
  return crypto.randomUUID().slice(0, 8);
}

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function createJsonResponse(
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

export function createErrorResponse(
  status: number,
  error: string,
  requestId: string,
  stage: string,
  extra?: ErrorResponseExtra
): Response {
  return createJsonResponse(
    status,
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
}

export function createMethodNotAllowedResponse(
  requestId: string = createRequestId(),
  message = 'Метод не поддерживается.'
): Response {
  return createErrorResponse(405, message, requestId, 'method_check');
}

export async function parseJsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

export function createRequestLogger(scope: string, requestId: string): RequestLogger {
  const tag = `[${scope}]`;
  return {
    info: (stage, meta = {}) => {
      console.info(tag, { requestId, stage, ...meta });
    },
    error: (stage, meta = {}) => {
      console.error(tag, { requestId, stage, ...meta });
    },
  };
}
