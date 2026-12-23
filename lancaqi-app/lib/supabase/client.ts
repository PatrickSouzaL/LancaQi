import { createBrowserClient } from "@supabase/ssr";

import { OPCOES_COOKIE } from "@/lib/supabase/cookies";

/**
 * Cliente Supabase para Client Components (browser). Usado, por ex., no
 * OAuthButtons para iniciar o fluxo OAuth.
 */
export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookieOptions: OPCOES_COOKIE },
  );
}
