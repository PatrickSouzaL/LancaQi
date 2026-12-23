import type { NextConfig } from "next";

import { CSP_BASE } from "./lib/csp";

/**
 * Cabeçalhos de segurança de todas as respostas. A CSP completa, com nonce, sai do proxy
 * (`lib/csp.ts`) e substitui esta nas páginas; aqui fica a base para o que não passa por
 * ele, como assets, robots e sitemap.
 */
const CABECALHOS = [
  { key: "Content-Security-Policy", value: CSP_BASE },
  // Dois anos. Sem includeSubDomains nem preload: afetariam outros hosts do domínio.
  { key: "Strict-Transport-Security", value: "max-age=63072000" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Links de confirmação trazem token na URL: nunca enviar o caminho a terceiros.
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  },
];

const nextConfig: NextConfig = {
  // Só os testes de navegador definem: o build deles não pode se misturar com o de verdade.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  poweredByHeader: false,
  // Sem isto, `next dev` reescreve blocos no AGENTS.md, que aqui é mantido à mão.
  // Avisos de versão vulnerável vêm do `npm audit` da CI.
  agentRules: false,
  experimental: { agentUpgrade: false },
  // Ficam fora do bundle do servidor: o pdfkit lê suas fontes (.afm) do disco em runtime
  // e o exceljs referencia dependências opcionais que o empacotador não resolve.
  serverExternalPackages: ["pdfkit", "exceljs"],
  async headers() {
    return [
      { source: "/:path*", headers: CABECALHOS },
      // A imagem de compartilhamento existe para ser carregada por outros sites.
      {
        source: "/opengraph-image",
        headers: [{ key: "Cross-Origin-Resource-Policy", value: "cross-origin" }],
      },
    ];
  },
};

export default nextConfig;
