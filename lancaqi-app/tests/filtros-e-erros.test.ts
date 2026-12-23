import assert from "node:assert/strict";
import { mock, test } from "node:test";

import { lerFiltrosAuditoria } from "@/lib/auditoria-filtros";
import { montarCsp } from "@/lib/csp";
import { lerTodas } from "@/lib/data/paginacao";
import { mensagemDoBanco } from "@/lib/erros-banco";
import { getCanonicalBaseURL, getURLPublica } from "@/lib/url";

const UUID = "3f2504e0-4f89-41d3-9a0c-0305e82c3301";

test("auditoria: filtro inválido cai sozinho, sem derrubar os outros", () => {
  assert.deepEqual(
    lerFiltrosAuditoria({ q: "  vale  ", cliente: "1 OR 1=1", tipo: "MOTO", de: "2026-02-31", ate: "2026-12-10" }),
    { termo: "vale", clienteId: undefined, tipo: "MOTO", dataInicio: undefined, dataFim: "2026-12-10" },
  );
  assert.equal(lerFiltrosAuditoria({ cliente: UUID }).clienteId, UUID);
  assert.equal(lerFiltrosAuditoria({ tipo: "FOGUETE" }).tipo, undefined);
  assert.equal(lerFiltrosAuditoria({ q: "x".repeat(121) }).termo, undefined);
});

test("auditoria: tela e export leem a mesma URL do mesmo jeito", () => {
  const busca = new URLSearchParams(`q=a&tipo=MOTO&tipo=CARRO&cliente=${UUID}`);
  const daPagina = { q: "a", tipo: ["MOTO", "CARRO"], cliente: UUID };
  assert.deepEqual(lerFiltrosAuditoria(busca), lerFiltrosAuditoria(daPagina));
});

test("erro do banco só chega à tela quando foi escrito para ela", () => {
  assert.equal(mensagemDoBanco({ code: "P0001", message: "Convite vencido." }, "Falhou."), "Convite vencido.");
  assert.equal(mensagemDoBanco({ code: "42501", message: "permission denied for table x" }, "Falhou."), "Falhou.");
  assert.equal(mensagemDoBanco({ message: "fetch failed" }, "Falhou."), "Falhou.");
});

test("leitura paginada traz tudo, mesmo com teto do servidor menor que a página", async () => {
  const linhas = Array.from({ length: 2350 }, (_, i) => ({ id: String(i) }));
  const servidor = (teto: number) => async (f: { de: number; ate: number; comTotal: boolean }) => ({
    data: linhas.slice(f.de, Math.min(f.ate + 1, f.de + teto)),
    error: null,
    count: f.comTotal ? linhas.length : null,
  });
  assert.equal((await lerTodas("teste", servidor(1000))).length, 2350);
  assert.equal((await lerTodas("teste", servidor(300))).length, 2350);
});

test("leitura paginada falha em vez de devolver lista incompleta", async () => {
  mock.method(console, "error", () => {});
  await assert.rejects(lerTodas("teste", async () => ({ data: null, error: { message: "fora" }, count: null })));
  // A segunda página falha: o que já veio não pode passar por completo.
  await assert.rejects(
    lerTodas("teste", async (f) =>
      f.de === 0
        ? { data: [{ id: "1" }], error: null, count: 2 }
        : { data: null, error: { message: "fora" }, count: null },
    ),
  );
  // Linha repetida por gravação concorrente: total não bate nas duas tentativas.
  await assert.rejects(
    lerTodas("teste", async (f) => ({ data: [{ id: "1" }], error: null, count: f.comTotal ? 2 : null })),
  );
  mock.restoreAll();
});

test("CSP: script só com nonce, e eval só em desenvolvimento", () => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://projeto.exemplo.test/rest";
  const csp = montarCsp("abc");
  const diretiva = (nome: string) => csp.split("; ").find((d) => d.startsWith(`${nome} `));
  assert.equal(diretiva("script-src"), "script-src 'self' 'nonce-abc' 'strict-dynamic'");
  assert.equal(diretiva("connect-src"), "connect-src 'self' https://projeto.exemplo.test");
  assert.equal(diretiva("frame-ancestors"), "frame-ancestors 'none'");
  assert.equal(diretiva("object-src"), "object-src 'none'");
});

test("URL pública: normaliza, usa reserva e nunca lança", () => {
  const antes = { ...process.env };
  try {
    process.env.NEXT_PUBLIC_SITE_URL = "app.exemplo.test///";
    assert.equal(getCanonicalBaseURL(), "https://app.exemplo.test");
    assert.equal(getURLPublica().href, "https://app.exemplo.test/");
    process.env.NEXT_PUBLIC_SITE_URL = "http://";
    process.env.VERCEL_PROJECT_PRODUCTION_URL = "reserva.exemplo.test";
    assert.equal(getURLPublica().href, "https://reserva.exemplo.test/");
    delete process.env.NEXT_PUBLIC_SITE_URL;
    delete process.env.VERCEL_PROJECT_PRODUCTION_URL;
    assert.equal(getURLPublica().href, "http://localhost:3000/");
  } finally {
    process.env = antes;
  }
});
