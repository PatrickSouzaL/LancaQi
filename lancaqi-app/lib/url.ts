/**
 * URL pública canônica da aplicação — base dos redirects de autenticação.
 *
 * Retorna `NEXT_PUBLIC_SITE_URL` normalizada (https + sem barra final), ou
 * `null` se não estiver definida. Defina-a na Vercel com o domínio de produção
 * (ex.: https://app.exemplo.com).
 *
 * IMPORTANTE: NÃO usamos `VERCEL_URL`/`NEXT_PUBLIC_VERCEL_URL` como fallback —
 * elas apontam para o host ESPECÍFICO DO DEPLOY, diferente do domínio canônico.
 * Redirecionar para lá após o login descarta o cookie de sessão (gravado no
 * domínio canônico) e derruba o usuário de volta para o /login. Quando a URL
 * canônica não existe, quem chama deve cair no host real da requisição
 * (callback) ou no `window.location.origin` (cliente).
 */
export function getCanonicalBaseURL(): string | null {
  const url = process.env.NEXT_PUBLIC_SITE_URL;
  if (!url) return null;
  const comProtocolo = url.startsWith("http") ? url : `https://${url}`;
  return comProtocolo.replace(/\/+$/, "");
}

/**
 * Base dos redirects em Route Handlers de autenticação. Prioridade: URL canônica
 * → host real da requisição (`x-forwarded-host`, definido pela Vercel) → origem.
 * O redirect precisa ficar no host onde o cookie de sessão foi gravado; em
 * produção, `NEXT_PUBLIC_SITE_URL` deve estar definida para não depender do header.
 */
export function resolverBaseURL(request: Request): string {
  const canonica = getCanonicalBaseURL();
  if (canonica) return canonica;
  const host = request.headers.get("x-forwarded-host");
  const proto = request.headers.get("x-forwarded-proto") ?? "https";
  return host ? `${proto}://${host}` : new URL(request.url).origin;
}

/**
 * Base das URLs de metadados, robots e sitemap. Só aqui o domínio de produção da Vercel
 * serve de reserva: ele não participa de login nem de cookie. Um valor malformado não
 * pode derrubar o build.
 */
export function getURLPublica(): URL {
  const reserva = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  for (const candidata of [getCanonicalBaseURL(), reserva && `https://${reserva}`]) {
    if (candidata && URL.canParse(candidata)) return new URL(candidata);
  }
  return new URL("http://localhost:3000");
}
