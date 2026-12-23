/**
 * Content Security Policy das páginas, com um nonce por requisição. O Next lê o nonce do
 * header da requisição e o coloca em cada `<script>` que gera; por isso toda página
 * precisa ser dinâmica (ver `connection()` em `app/layout.tsx`).
 *
 * `style-src` aceita `'unsafe-inline'` de propósito: Radix, Sonner e os gráficos criam
 * `<style>` em runtime, sem suporte a nonce. Com `script-src`, `img-src` e `connect-src`
 * restritos, um estilo injetado não tem para onde enviar dados.
 */
export function montarCsp(nonce: string): string {
  const supabase = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!).origin;
  // O React em desenvolvimento usa eval para reconstruir pilhas de erro.
  const desenvolvimento = process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : "";
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${desenvolvimento}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self'",
    `connect-src 'self' ${supabase}`,
    "worker-src 'none'",
    "frame-src 'none'",
    CSP_BASE,
  ].join("; ");
}

/** Diretivas que valem para qualquer resposta, inclusive as que não passam pelo proxy. */
export const CSP_BASE =
  "object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'";
