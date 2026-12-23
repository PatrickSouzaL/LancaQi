/**
 * Sobe o build de produção (`npm run build` antes) e confere o que só aparece na resposta
 * real: rotas públicas, proteção das áreas, cabeçalhos e nonce da CSP. Não precisa de um
 * Supabase de verdade: sem cookie de sessão, o app não o consulta.
 */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";

const RAIZ = fileURLToPath(new URL("../", import.meta.url));
let servidor;
let base;

before(async () => {
  const porta = await new Promise((resolve) => {
    const s = createServer().listen(0, () => {
      const { port } = s.address();
      s.close(() => resolve(port));
    });
  });
  base = `http://localhost:${porta}`;
  servidor = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(porta)], {
    cwd: RAIZ,
    stdio: ["ignore", "ignore", "inherit"],
  });
  for (let i = 0; i < 60; i++) {
    if (await fetch(`${base}/robots.txt`).then((r) => r.ok, () => false)) return;
    if (servidor.exitCode !== null) break;
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("O servidor não respondeu. Rode `npm run build` antes.");
});
after(() => servidor?.kill());

const abrir = (caminho, init) => fetch(base + caminho, { redirect: "manual", ...init });
const destino = (r) => {
  const url = new URL(r.headers.get("location"), base);
  return url.pathname + url.search;
};

test("páginas públicas respondem 200, com nonce em todo script", async () => {
  for (const rota of ["/", "/login", "/cadastro", "/esqueci-senha"]) {
    const r = await abrir(rota);
    assert.equal(r.status, 200, rota);
    const nonce = r.headers.get("content-security-policy").match(/'nonce-([^']+)'/)?.[1];
    assert.ok(nonce, `${rota}: CSP sem nonce`);
    const scripts = (await r.text()).match(/<script\b[^>]*>/g) ?? [];
    assert.ok(scripts.length > 0, rota);
    for (const s of scripts) assert.ok(s.includes(`nonce="${nonce}"`), `${rota}: ${s}`);
  }
  const nonces = await Promise.all([1, 2].map(async () => (await abrir("/")).headers.get("content-security-policy")));
  assert.notEqual(nonces[0], nonces[1], "o nonce precisa mudar a cada resposta");
});

test("retorno do OAuth na raiz segue para o callback com os parâmetros", async () => {
  const code = await abrir("/?code=teste&next=%2Fconvite%2Fx");
  assert.equal(code.status, 307);
  assert.equal(destino(code), "/auth/callback?code=teste&next=%2Fconvite%2Fx");
  assert.match(destino(await abrir("/?error=access_denied&error_code=x")), /^\/auth\/callback\?error=access_denied/);
});

test("áreas restritas mandam o visitante para o login", async () => {
  for (const rota of ["/admin/dashboard", "/analista/dashboard", "/admin/fechamento/export", "/admin/auditoria/export", "/onboarding"]) {
    const r = await abrir(rota);
    assert.equal(r.status, 307, rota);
    assert.match(destino(r), /^\/login(\?|$)/, rota);
  }
});

test("cabeçalhos de segurança em páginas e arquivos", async () => {
  for (const rota of ["/", "/admin/dashboard", "/robots.txt", "/icon.svg"]) {
    const h = (await abrir(rota)).headers;
    assert.match(h.get("content-security-policy") ?? "", /frame-ancestors 'none'/, rota);
    assert.match(h.get("strict-transport-security") ?? "", /max-age=\d{8}/, rota);
    assert.equal(h.get("x-content-type-options"), "nosniff", rota);
    assert.equal(h.get("x-frame-options"), "DENY", rota);
    assert.equal(h.get("referrer-policy"), "strict-origin-when-cross-origin", rota);
    assert.equal(h.get("cross-origin-opener-policy"), "same-origin", rota);
    assert.equal(h.get("x-powered-by"), null, rota);
  }
});

test("SEO: robots, sitemap e imagens", async () => {
  const robots = await (await abrir("/robots.txt")).text();
  for (const area of ["/admin", "/analista", "/onboarding", "/convite", "/auth"]) {
    assert.ok(robots.includes(`Disallow: ${area}`), area);
  }
  assert.match(await (await abrir("/sitemap.xml")).text(), /<loc>[^<]+\/cadastro<\/loc>/);
  for (const [rota, tipo] of [["/opengraph-image", "image/png"], ["/favicon.ico", "image/x-icon"], ["/apple-icon.png", "image/png"]]) {
    const r = await abrir(rota);
    assert.equal(r.status, 200, rota);
    assert.equal(r.headers.get("content-type"), tipo, rota);
  }
});

test("rota inexistente responde 404", async () => {
  assert.equal((await abrir("/nao-existe")).status, 404);
});
