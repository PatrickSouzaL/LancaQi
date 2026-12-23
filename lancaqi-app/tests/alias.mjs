/**
 * Permite rodar os módulos do app direto no Node, que já executa TypeScript sem
 * compilar. Falta só o que o Next resolve no build: o atalho `@/`, a extensão omitida
 * nos imports e o pacote `server-only`, que fora do Next lança erro.
 */
import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath } from "node:url";

const RAIZ = new URL("../", import.meta.url);
const VAZIO = "data:text/javascript,export{}";

registerHooks({
  resolve(alvo, contexto, seguinte) {
    if (alvo === "server-only") return { url: VAZIO, shortCircuit: true };
    if (alvo.startsWith("@/")) {
      const base = new URL(alvo.slice(2), RAIZ).href;
      const url = [".ts", ".tsx", "/index.ts"]
        .map((sufixo) => base + sufixo)
        .find((candidata) => existsSync(fileURLToPath(candidata)));
      if (url) return seguinte(url, contexto);
    }
    // `next/headers` e afins: o pacote não declara `exports`, e o ESM exige a extensão.
    if (/^next\/[a-z-]+$/.test(alvo)) return seguinte(`${alvo}.js`, contexto);
    return seguinte(alvo, contexto);
  },
});
