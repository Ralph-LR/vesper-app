import { handleAdminUpdateUser } from '../../../api-core/admin-update-user';
import type { ApiEnv, CloudflarePagesFunctionContext } from '../../../api-core/env';
import { createMethodNotAllowedResponse } from '../../../api-core/http';

export async function onRequestPost(
  context: CloudflarePagesFunctionContext<ApiEnv>
): Promise<Response> {
  return handleAdminUpdateUser(context.request, context.env, {
    missingEnvMessage:
      'Административное API не настроено на сервере (проверьте SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY и ADMIN_EMAILS в Cloudflare Secrets).',
  });
}

export function onRequest(): Response {
  return createMethodNotAllowedResponse();
}
