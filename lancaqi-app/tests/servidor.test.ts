/** Módulos que dependem do Next ou do Supabase, com substitutos em memória. */
import assert from "node:assert/strict";
import * as modulos from "node:module";
import { beforeEach, mock, test } from "node:test";

type Guarda = { ok: true; organizacaoNome: string } | { ok: false; error: string; status: number };
const falso = {
  jar: new Map<string, string>(),
  guardas: [] as Guarda[],
  pedidos: [] as unknown[],
  avisos: [] as unknown[][],
};
(globalThis as unknown as { __falso: typeof falso }).__falso = falso;

const modulo = (codigo: string) => `data:text/javascript,${encodeURIComponent(codigo)}`;
const SUBSTITUTOS: Record<string, string> = {
  "next/headers": modulo(`const j = globalThis.__falso.jar;
    export const cookies = async () => ({
      get: (n) => (j.has(n) ? { name: n, value: j.get(n) } : undefined),
      has: (n) => j.has(n), delete: (n) => j.delete(n),
      getAll: () => [...j].map(([name, value]) => ({ name, value })),
      set: (n, v) => (v ? j.set(n, v) : j.delete(n)),
    });`),
  "@/lib/data/guards": modulo(`export const exigirAdmin = async (e) => {
    globalThis.__falso.pedidos.push(e); return globalThis.__falso.guardas.shift(); };`),
  "@/lib/data/dashboard": modulo(`export const getFechamento = async (r) => ({ despesas: [], recebido: r });`),
  sonner: modulo(`export const toast = { error: (...a) => globalThis.__falso.avisos.push(a) };`),
};
// `@types/node` do projeto é o da versão 20, anterior a `registerHooks`.
type Resolver = (alvo: string, contexto: unknown) => unknown;
const { registerHooks } = modulos as unknown as {
  registerHooks: (ganchos: {
    resolve: (alvo: string, contexto: unknown, seguinte: Resolver) => unknown;
  }) => void;
};
registerHooks({
  resolve: (alvo, contexto, seguinte) =>
    SUBSTITUTOS[alvo] ? { url: SUBSTITUTOS[alvo], shortCircuit: true } : seguinte(alvo, contexto),
});

const { lerAcesso } = await import("@/lib/auth/perfil");
const { recuperacaoAtiva } = await import("@/lib/auth/recuperacao");
const { retirarConvite } = await import("@/lib/auth/retorno");
const { encerrarSessaoLocal } = await import("@/lib/auth/sessao");
const { avisarErro, executarAcao } = await import("@/lib/acao-cliente");
const { lerFechamento, responderExport } = await import("@/lib/exportacao");
const { redirect } = await import("next/navigation");

beforeEach(() => {
  falso.jar.clear();
  falso.guardas = [];
  falso.pedidos = [];
  falso.avisos = [];
  mock.method(console, "error", () => {});
});

// --- lerAcesso ---------------------------------------------------------------------------
function supabaseFalso(resposta: { data?: unknown; error?: { message: string } | null }) {
  const chamadas: string[] = [];
  const consulta: Record<string, unknown> = {
    maybeSingle: async () => ({ data: null, error: null, ...resposta }),
  };
  for (const m of ["from", "select", "eq", "order"]) {
    consulta[m] = (...args: unknown[]) => (chamadas.push(`${m} ${JSON.stringify(args)}`), consulta);
  }
  return { chamadas, supabase: consulta as unknown as Parameters<typeof lerAcesso>[0] };
}
const LINHA = {
  id: "u1", nome: null, email: "lia@exemplo.test", status_acesso: "APROVADO",
  membros_organizacao: [
    { organizacao_id: "o2", role: "ADMIN", organizacoes: { nome: "Aurora" } },
    { organizacao_id: "o1", role: "ANALISTA", organizacoes: { nome: "Boreal" } },
  ],
};

test("acesso: falha, perfil ausente, suspensa, sem empresa e ok são distintos", async () => {
  const ler = async (r: Parameters<typeof supabaseFalso>[0]) => lerAcesso(supabaseFalso(r).supabase, "u1");
  assert.equal((await ler({ error: { message: "fora" } })).estado, "erro");
  assert.equal((await ler({ data: null })).estado, "sem_perfil");
  assert.equal((await ler({ data: { ...LINHA, status_acesso: "BLOQUEADO" } })).estado, "suspensa");
  assert.equal((await ler({ data: { ...LINHA, membros_organizacao: [] } })).estado, "sem_empresa");
  const ok = await ler({ data: LINHA });
  assert.ok(ok.estado === "ok");
  assert.equal(ok.conta.nome, "lia@exemplo.test");
  assert.deepEqual(ok.organizacoes[0], { id: "o2", nome: "Aurora", papel: "ADMIN" });
});

test("acesso: só vínculo ativo, e a empresa ativa sai na ordem de organizacao_ativa()", async () => {
  const { chamadas, supabase } = supabaseFalso({ data: LINHA });
  await lerAcesso(supabase, "u1");
  assert.ok(chamadas.includes('eq ["id","u1"]'));
  assert.ok(chamadas.includes('eq ["membros_organizacao.ativo",true]'));
  assert.deepEqual(chamadas.filter((c) => c.startsWith("order")), [
    'order ["selecionada_em",{"referencedTable":"membros_organizacao","ascending":false}]',
    'order ["organizacao_id",{"referencedTable":"membros_organizacao"}]',
  ]);
});

// --- cookies de autenticação ---------------------------------------------------------------
test("marca de recuperação só vale para a conta que abriu o link", async () => {
  falso.jar.set("lq_recuperacao", "u1");
  assert.equal(await recuperacaoAtiva("u1"), true);
  assert.equal(await recuperacaoAtiva("u2"), false);
});

test("convite guardado em cookie é revalidado e usado uma vez", async () => {
  falso.jar.set("lq_convite", "//mal.test");
  assert.equal(await retirarConvite(), null);
  const convite = `/convite/${"a".repeat(43)}`;
  falso.jar.set("lq_convite", convite);
  assert.equal(await retirarConvite(), convite);
  assert.equal(await retirarConvite(), null);
});

test("sair apaga os cookies da sessão, fatiados ou não, quando o Supabase falha", async () => {
  const sair = (error: { name: string } | null) =>
    encerrarSessaoLocal({ auth: { signOut: async () => ({ error }) } } as never, "local");
  const nomes = ["sb-projeto-auth-token.0", "sb-projeto-auth-token.1", "sb-projeto-auth-token", "tema"];
  for (const n of nomes) falso.jar.set(n, "x");
  await sair({ name: "AuthRetryableFetchError" });
  assert.deepEqual([...falso.jar.keys()], ["tema"]);
});

// --- chamadas do navegador -------------------------------------------------------------------
test("ação: queda de rede vira erro comum, redirect() segue adiante", async () => {
  assert.equal((await executarAcao(async () => { throw new TypeError("fetch failed"); })).ok, false);
  assert.deepEqual(await executarAcao(async () => ({ ok: true, id: 1 })), { ok: true, id: 1 });
  await assert.rejects(executarAcao(async () => redirect("/login")), /NEXT_REDIRECT/);
});

test("só a troca de empresa oferece recarregar", () => {
  avisarErro("Valor inválido.");
  avisarErro("A empresa ativa mudou em outra aba. Recarregue a página antes de continuar.");
  assert.equal(falso.avisos[0][1], undefined);
  assert.equal((falso.avisos[1][1] as { action: { label: string } }).action.label, "Recarregar");
});

// --- export ------------------------------------------------------------------------------------
const OK: Guarda = { ok: true, organizacaoNome: "Aurora" };
const PEDIDO = new Request("https://app.exemplo.test/x?empresa=o1");
const gerar = mock.fn(async () => ({ base: "r", recorte: "2026", extensao: "csv", tipo: "text/csv", corpo: "conteudo" }) as const);

test("export: recusa antes de gerar, e de novo se a empresa mudou durante a geração", async () => {
  const mudou: Guarda = { ok: false, error: "mudou", status: 409 };
  falso.guardas = [mudou];
  assert.equal((await responderExport(PEDIDO, gerar)).status, 409);
  assert.equal(gerar.mock.callCount(), 0);

  falso.guardas = [OK, mudou];
  const r = await responderExport(PEDIDO, gerar);
  assert.deepEqual([r.status, await r.text()], [409, "mudou"]);
  assert.deepEqual(falso.pedidos, ["o1", "o1", "o1"]);
});

test("export: anexo sem cache; falha vira 503; redirect() segue adiante", async () => {
  falso.guardas = [OK, OK];
  const r = await responderExport(PEDIDO, gerar);
  assert.deepEqual([r.status, await r.text()], [200, "conteudo"]);
  assert.equal(r.headers.get("cache-control"), "no-store");
  assert.equal(r.headers.get("content-disposition"), 'attachment; filename="r-aurora-2026.csv"');

  falso.guardas = [OK];
  assert.equal((await responderExport(PEDIDO, async () => { throw new Error("banco"); })).status, 503);
  falso.guardas = [OK];
  await assert.rejects(responderExport(PEDIDO, async () => redirect("/login")), /NEXT_REDIRECT/);
});

test("export: o recorte vem da URL inteira, com a quinzena que estava na tela", async () => {
  const { recorte } = await lerFechamento(new URLSearchParams("periodo=atual&ref=2026-03-01"));
  assert.deepEqual([recorte.periodo.inicio, recorte.periodo.fim], ["2026-03-01", "2026-03-15"]);
});
