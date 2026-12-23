import type { NextConfig } from "next";

/**
 * Cabeçalhos de segurança de todas as respostas. A CSP cobre só diretivas que não
 * afetam scripts e estilos do Next; uma `script-src` com nonce exige trabalho próprio.
 */
const CABECALHOS = [
  {
    key: "Content-Security-Policy",
    value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'",
  },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Links de confirmação trazem token na URL: nunca enviar o caminho a terceiros.
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  // pdfkit lê seus arquivos de fonte (.afm) do disco em runtime; mantê-lo fora do
  // bundle do servidor evita que o empacotador quebre esses caminhos relativos.
  serverExternalPackages: ["pdfkit"],
  async headers() {
    return [{ source: "/:path*", headers: CABECALHOS }];
  },
};

export default nextConfig;
