/** Dados legados, papéis e integridade de despesas dentro de uma empresa. Ver `apoio.mjs`. */
import assert from "node:assert/strict";
import { before, test } from "node:test";

import { como, db, ID, lancar, nega, novoAuth, orgInicial, prepararBanco, sql } from "./apoio.mjs";

const DOMINIO = ["clientes", "configuracoes_taxas", "despesas", "despesas_aprovacoes"];
let org;

before(async () => {
  await prepararBanco();
  org = await orgInicial();
});

test("dados legados ficam inteiros na empresa inicial", async () => {
  assert.equal((await sql("SELECT count(*)::int n FROM public.organizacoes"))[0].n, 1);
  for (const t of DOMINIO) {
    assert.deepEqual(await sql(`SELECT count(*)::int n FROM public.${t} WHERE organizacao_id = '${org}'`), [{ n: 1 }], t);
  }
  const [d] = await sql("SELECT * FROM public.despesas");
  assert.deepEqual([d.valor_calculado, d.status, d.aprovador_id], ["7.77", "PAGO", ID.admin]);
  assert.ok(d.cliente_id);
});

test("contas legadas viram membros sem ganhar acesso; conta nova não vira", async () => {
  const m = Object.fromEntries((await sql("SELECT * FROM public.membros_organizacao")).map((x) => [x.usuario_id, [x.role, x.ativo]]));
  assert.deepEqual(m, {
    [ID.admin]: ["OWNER", true],
    [ID.ana]: ["ANALISTA", true],
    [ID.bia]: ["ANALISTA", true],
    [ID.externo]: ["ANALISTA", false],
    [ID.semPerfil]: ["ANALISTA", false],
  });
});

test("perfil novo nasce básico: sem admin, sem empresa, com nome do provedor", async () => {
  await novoAuth("github", { user_name: "octo" }, { provider: "github" });
  await novoAuth("vazia", {}, { provider: "email" }, "so.prefixo@exemplo.test");
  const novos = `('${ID.nova}','${ID.github}','${ID.vazia}')`;
  const linhas = await sql(`SELECT id, nome, is_admin FROM public.usuarios WHERE id IN ${novos} ORDER BY id`);
  assert.deepEqual(linhas.map((l) => l.nome), ["Nova Pessoa", "octo", "so.prefixo"]);
  assert.ok(linhas.every((l) => l.is_admin === false));
  assert.equal((await sql(`SELECT 1 FROM public.membros_organizacao WHERE usuario_id IN ${novos}`)).length, 0);
  assert.equal((await sql("SELECT count(*)::int n FROM pg_trigger WHERE tgrelid='auth.users'::regclass AND NOT tgisinternal"))[0].n, 1);
});

test("visitante, conta sem empresa e membro desativado não leem nem gravam", async () => {
  for (const t of [...DOMINIO, "usuarios", "organizacoes", "membros_organizacao"]) {
    await nega(como(null, `SELECT * FROM public.${t}`));
  }
  for (const quem of ["nova", "externo"]) {
    for (const t of [...DOMINIO, "organizacoes"]) {
      assert.equal((await como(quem, `SELECT * FROM public.${t}`)).rows.length, 0, `${quem} leu ${t}`);
    }
    assert.equal((await como(quem, "SELECT * FROM public.usuarios")).rows.length, 1);
    await nega(como(quem, lancar(quem, { organizacao_id: org })));
  }
});

test("analista lê clientes e taxas, mas não escreve", async () => {
  assert.equal((await como("ana", "SELECT * FROM public.clientes")).rows.length, 1);
  assert.equal((await como("ana", "SELECT * FROM public.configuracoes_taxas")).rows.length, 1);
  assert.equal((await como("ana", "SELECT * FROM public.usuarios")).rows.length, 1);
  await nega(como("ana", `INSERT INTO public.clientes (nome, organizacao_id) VALUES ('x', '${org}')`));
  assert.equal((await como("ana", "UPDATE public.configuracoes_taxas SET taxa_km_carro = 99")).affectedRows, 0);
  assert.equal((await como("ana", "DELETE FROM public.clientes")).affectedRows, 0);
});

test("is_admin não autoriza mais nada e as funções globais sumiram", async () => {
  await sql(`UPDATE public.usuarios SET is_admin = true WHERE id = '${ID.nova}'`);
  assert.equal((await como("nova", "SELECT * FROM public.despesas")).rows.length, 0);
  assert.equal((await como("nova", "SELECT * FROM public.usuarios")).rows.length, 1);
  assert.deepEqual(await sql("SELECT proname FROM pg_proc WHERE proname IN ('is_admin','tem_acesso','definir_acesso_usuario')"), []);
});

test("INSERT não aceita status, decisão, autoria nem valor forjados", async () => {
  for (const extra of [
    { status: "PAGO" }, { status: "APROVADO" }, { aprovador_id: ID.admin },
    { decidido_em: "2026-12-20" }, { usuario_id: ID.bia },
  ]) await nega(como("ana", lancar("ana", extra)));
  await nega(como("admin", lancar("admin", { status: "PAGO" })));

  // Sem organizacao_id, o DEFAULT resolve a empresa ativa (compatível com o código anterior).
  const [d] = (await como("ana", lancar("ana", { valor_calculado: 9999, valor_declarado: 9999 }))).rows;
  assert.equal(d.organizacao_id, org);
  assert.equal(d.valor_calculado, "12.50");
  assert.equal(d.valor_declarado, null);
  const valor = async (extra) => (await como("ana", lancar("ana", { valor_calculado: 9999, ...extra }))).rows[0].valor_calculado;
  assert.equal(await valor({ tipo: "MOTO" }), "5.00");
  assert.equal(await valor({ tipo: "ESCRITORIO" }), "30.00");
  assert.equal(await valor({ tipo: "PEDAGIO", quantidade_km: null, valor_declarado: 7.9 }), "7.90");
  for (const km of [null, 0, -10]) await nega(como("ana", lancar("ana", { quantidade_km: km })), /Quilometragem/);
  await nega(como("ana", lancar("ana", { tipo: "OUTROS" })), /Valor declarado/);
});

test("ciclo de vida completo e bloqueios de UPDATE", async () => {
  const [d] = (await como("ana", lancar("ana"), { manter: true })).rows;
  const upd = (set) => `UPDATE public.despesas SET ${set} WHERE id = '${d.id}' RETURNING *`;

  for (const set of ["status = 'APROVADO'", "status = 'PAGO'", "status = 'NEGADO', motivo_negacao = 'x'"]) {
    await nega(como("ana", upd(set)), /violates row-level security|inválida/);
  }
  assert.equal((await como("ana", upd("valor_calculado = 9999"))).rows[0].valor_calculado, "12.50");
  assert.equal((await como("ana", upd("quantidade_km = 20"))).rows[0].valor_calculado, "25.00");
  assert.equal((await como("ana", upd(`aprovador_id = '${ID.admin}'`))).rows[0].aprovador_id, null);
  await nega(como("ana", upd(`usuario_id = '${ID.bia}'`)), /imutável/);
  assert.equal((await como("bia", upd("descricao = 'x'"))).rows.length, 0);
  await nega(como("admin", upd("status = 'PAGO'")), /inválida/);
  // Aprovar e mudar o valor no mesmo UPDATE gravaria um valor que ninguém conferiu.
  await nega(como("admin", upd("status = 'APROVADO', quantidade_km = 900")), /decidida/);

  // Gestor aprova: autoria e horário são do banco, não do que foi enviado.
  const [ap] = (await como("admin", upd(`status = 'APROVADO', aprovador_id = '${ID.bia}', decidido_em = '2000-01-01'`), { manter: true })).rows;
  assert.equal(ap.aprovador_id, ID.admin);
  assert.ok(ap.decidido_em.getFullYear() > 2020);
  const excluir = () => como("ana", `DELETE FROM public.despesas WHERE id = '${d.id}'`);
  assert.equal((await como("ana", upd("descricao = 'x'"))).rows.length, 0);
  assert.equal((await excluir()).affectedRows, 0);
  await nega(como("admin", upd("valor_calculado = 1")), /decidida/);

  const trilha = (quem) => `INSERT INTO public.despesas_aprovacoes (despesa_id, organizacao_id, aprovador_id, acao) VALUES ('${d.id}', '${org}', '${ID[quem]}', 'APROVADA')`;
  await nega(como("ana", trilha("ana")));
  await nega(como("admin", trilha("bia")));
  await como("admin", trilha("admin"), { manter: true });
  assert.equal((await como("ana", "SELECT * FROM public.despesas_aprovacoes")).rows.length, 1);
  assert.equal((await como("bia", `SELECT * FROM public.despesas_aprovacoes WHERE despesa_id = '${d.id}'`)).rows.length, 0);
  await nega(como("admin", "DELETE FROM public.despesas_aprovacoes"));

  const [rev] = (await como("admin", upd("status = 'PENDENTE', aprovador_id = NULL, decidido_em = NULL"))).rows;
  assert.equal(rev.aprovador_id, null);
  const [pago] = (await como("admin", upd("status = 'PAGO'"), { manter: true })).rows;
  assert.equal(pago.aprovador_id, ID.admin);
  // Pago é terminal: voltar a aprovado colocaria a despesa na fila de pagamento outra vez.
  for (const s of ["PENDENTE", "APROVADO"]) await nega(como("admin", upd(`status = '${s}'`)), /inválida/);
  assert.equal((await excluir()).affectedRows, 0);
});

test("negação exige motivo e é terminal", async () => {
  const [d] = (await como("bia", lancar("bia"), { manter: true })).rows;
  const upd = (set) => `UPDATE public.despesas SET ${set} WHERE id = '${d.id}' RETURNING *`;
  await nega(como("admin", upd("status = 'NEGADO'")), /motivo_negacao/);
  const [n] = (await como("admin", upd("status = 'NEGADO', motivo_negacao = 'Sem comprovante'"), { manter: true })).rows;
  assert.equal(n.aprovador_id, ID.admin);
  await nega(como("admin", upd("status = 'APROVADO', motivo_negacao = NULL")), /inválida/);
  await nega(como("admin", upd("status = 'PENDENTE', motivo_negacao = NULL")), /inválida/);
});

test("gestor exclui cliente vinculado a despesa já aprovada", async () => {
  const [c] = (await como("admin", `INSERT INTO public.clientes (nome, interno, organizacao_id) VALUES ('Temporário', true, '${org}') RETURNING *`, { manter: true })).rows;
  const [d] = (await como("bia", lancar("bia", { cliente_id: c.id }), { manter: true })).rows;
  await como("admin", `UPDATE public.despesas SET status = 'APROVADO' WHERE id = '${d.id}'`, { manter: true });
  assert.equal((await como("admin", `DELETE FROM public.clientes WHERE id = '${c.id}'`, { manter: true })).affectedRows, 1);
  const [depois] = await sql(`SELECT * FROM public.despesas WHERE id = '${d.id}'`);
  assert.deepEqual([depois.cliente_id, depois.organizacao_id, depois.status, depois.aprovador_id], [null, org, "APROVADO", ID.admin]);
});

test("excluir conta no Auth não apaga histórico", async () => {
  await assert.rejects(db.query(`DELETE FROM auth.users WHERE id = '${ID.ana}'`), /despesas_usuario_id_fkey/);
  assert.ok((await sql(`SELECT 1 FROM public.despesas WHERE usuario_id = '${ID.ana}'`)).length > 0);
  await db.query(`DELETE FROM auth.users WHERE id = '${ID.vazia}'`);
});

test("conta suspensa perde tudo, em qualquer papel", async () => {
  await sql(`UPDATE public.usuarios SET status_acesso = 'BLOQUEADO' WHERE id = '${ID.admin}'`);
  for (const t of [...DOMINIO, "organizacoes"]) {
    assert.equal((await como("admin", `SELECT * FROM public.${t}`)).rows.length, 0, t);
  }
  await nega(como("admin", "SELECT public.criar_organizacao('Outra')"), /sem permissão/);
});
