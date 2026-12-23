import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { montarCsp } from "@/lib/csp";
import { OPCOES_COOKIE } from "@/lib/supabase/cookies";

/** Prefixos que exigem sessão válida: áreas restritas, onboarding e aceite de convite. */
const ROTAS_PROTEGIDAS = ["/admin", "/analista", "/onboarding", "/convite"];

/**
 * Atualiza/renova a sessão Supabase a cada request, protege as rotas e aplica a CSP.
 *
 * Chamado pelo `proxy.ts` (em Next 16 o antigo Middleware chama-se Proxy).
 * Segue o padrão oficial do `@supabase/ssr`: nada de código entre
 * `createServerClient` e `getUser()`, e a resposta com os cookies atualizados
 * é sempre propagada (inclusive em redirects) para não deslogar o usuário.
 */
export async function updateSession(request: NextRequest) {
  const csp = montarCsp(Buffer.from(crypto.randomUUID()).toString("base64"));
  // Muta os headers originais: uma cópia levaria o cookie antigo aos Server Components
  // quando a sessão é renovada logo abaixo.
  request.headers.set("Content-Security-Policy", csp);

  let supabaseResponse = NextResponse.next({ request });
  // Impedem que um cache compartilhado guarde a resposta que renova a sessão.
  let semCache: Record<string, string> = {};

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookieOptions: OPCOES_COOKIE,
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          );
          semCache = { ...semCache, ...headers };
        },
      },
    },
  );

  // IMPORTANTE: não inserir lógica entre createServerClient e getUser().
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  const { pathname, search } = request.nextUrl;
  const protegida = ROTAS_PROTEGIDAS.some(
    (rota) => pathname === rota || pathname.startsWith(`${rota}/`),
  );
  // Com o Supabase Auth fora do ar não se sabe se há sessão. A página decide: sem
  // usuário confirmado, a camada de dados lança erro e nada é lido.
  const indisponivel = error?.name === "AuthRetryableFetchError";

  let resposta = supabaseResponse;
  if (protegida && !user && !indisponivel) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    url.searchParams.set("redirectTo", destinoAposLogin(pathname, search));
    resposta = NextResponse.redirect(url);
    // Copia os cookies atualizados, com todos os atributos, para o redirect.
    for (const cookie of supabaseResponse.cookies.getAll()) resposta.cookies.set(cookie);
  }

  for (const [chave, valor] of Object.entries(semCache)) resposta.headers.set(chave, valor);
  resposta.headers.set("Content-Security-Policy", csp);
  return resposta;
}

/**
 * Para onde voltar depois do login, com os filtros da URL. O convite vai sem query, que o
 * tornaria irreconhecível; um export volta para a tela dele, não para um download.
 */
function destinoAposLogin(pathname: string, search: string): string {
  if (pathname.startsWith("/convite/")) return pathname;
  return pathname.replace(/\/export(\/.*)?$/, "") + search;
}
