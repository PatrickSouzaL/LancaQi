import type { NextRequest } from "next/server";

import { updateSession } from "@/lib/supabase/middleware";

/**
 * Proxy (Next 16) — antigo `middleware.ts`. Renova a sessão Supabase, protege
 * as rotas /admin/*, /analista/*, /onboarding e /convite/*, e define a CSP com nonce.
 * Roda no runtime Node, compatível com `@supabase/ssr`.
 */
export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  // Roda em tudo, exceto assets estáticos, imagens e arquivos de SEO. Também roda nos
  // prefetches: pular a renovação ali deixaria um Server Component renovar a sessão sem
  // poder gravar o cookie.
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|opengraph-image|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
