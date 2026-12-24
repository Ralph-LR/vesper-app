export interface ApiEnv {
  SUPABASE_URL?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  ADMIN_EMAILS?: string;
}

export interface CloudflarePagesFunctionContext<Env = ApiEnv> {
  request: Request;
  env: Env;
}
