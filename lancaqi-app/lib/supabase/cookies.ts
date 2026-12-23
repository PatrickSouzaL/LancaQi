import type { CookieOptionsWithName } from "@supabase/ssr";

/**
 * Atributos somados aos padrões do `@supabase/ssr`, que não marca os cookies como
 * `Secure`: sem isso, a sessão viajaria em texto claro em uma visita por http.
 */
export const OPCOES_COOKIE: CookieOptionsWithName = {
  secure: process.env.NODE_ENV === "production",
};
