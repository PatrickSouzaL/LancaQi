/** Isolamento entre empresas, papéis, equipe e convites. Ver `apoio.mjs`. */
import assert from "node:assert/strict";
import { before, test } from "node:test";

import {
  como, convidar, emailDe, ID, lancar, nega, novoAuth, novoToken, orgInicial, prepararBanco, rpc, sql,
} from "./apoio.mjs";

let A; // empresa inicial: admin (OWNER), ana e bia
let B; // empresa de `dono`: gestor (ADMIN) e caio (ANALISTA)
let clienteA;
let clienteB;
let despesaB;

const membroId = async (org, nome) =>
  (await sql(`SELECT id FROM public.membros_organizacao WHERE organizacao_id = '${org}' AND usuario_id = '${ID[nome]}'`))[0].id;

before(async () => {
  await prepararBanco();
  A = await orgInicial();
  for (const nome of ["dono", "gestor", "caio", "github"]) await novoAuth(nome, { full_name: nome });
  B = await rpc("dono", "criar_organizacao", ["  Empresa B  "]);
  for (const [nome, papel] of [["gestor", "ADMIN"], ["caio", "ANALISTA"]]) {
    const { token } = await convidar("dono", B, emailDe(nome), papel);
    assert.equal(await rpc(nome, "aceitar_convite", [token]), papel);
  }
  clienteA = (await sql("SELECT id FROM public.clientes"))[0].id;
  clienteB = (await como("dono", `INSERT INTO public.clientes (nome, organizacao_id) VALUES ('Cliente B', '${B}') RETURNING id`, { manter: true })).rows[0].id;
  despesaB = (await como("caio", lancar("caio", { organizacao_id: B, cliente_id: clienteB }), { manter: true })).rows[0];
});

test("criar empresa vincula o OWNER e inicializa as taxas padrão", async () => {
  const [o] = await sql(`SELECT nome, criado_por FROM public.organizacoes WHERE id = '${B}'`);
  assert.deepEqual([o.nome, o.criado_por], ["Empresa B", ID.dono]);
  const [t] = (await como("dono", "SELECT * FROM public.configuracoes_taxas")).rows;
  assert.deepEqual([t.organizacao_id, t.valor_fixo_escritorio, t.taxa_km_moto, t.taxa_km_carro], [B, "30.00", "0.50", "1.00"]);
  await nega(rpc("dono", "criar_organizacao", [" x "]), /nome de empresa/);
  await nega(como(null, "SELECT public.criar_organizacao('Anônima')"));
});

test("gestor não lê nada de outra empresa", async () => {
  for (const [quem, propria] of [["admin", A], ["dono", B], ["gestor", B]]) {
    for (const t of ["clientes", "configuracoes_taxas", "despesas", "despesas_aprovacoes", "membros_organizacao"]) {
      const { rows } = await como(quem, `SELECT organizacao_id FROM public.${t}`);
      assert.ok(rows.every((r) => r.organizacao_id === propria), `${quem} leu ${t} alheio`);
      if (t !== "despesas_aprovacoes") assert.ok(rows.length > 0, `${quem} não leu ${t}`);
    }
    assert.deepEqual((await como(quem, "SELECT id FROM public.organizacoes")).rows, [{ id: propria }]);
  }
  const ids = async (quem) => (await como(quem, "SELECT id FROM public.usuarios ORDER BY id")).rows.map((r) => r.id);
  assert.deepEqual(await ids("dono"), [ID.dono, ID.gestor, ID.caio].sort());
  assert.ok(!(await ids("admin")).some((id) => [ID.dono, ID.gestor, ID.caio].includes(id)));
  // Analista enxerga o próprio vínculo, não a equipe.
  assert.deepEqual((await como("caio", "SELECT usuario_id FROM public.membros_organizacao")).rows, [{ usuario_id: ID.caio }]);
});

test("gestor não altera, decide nem exclui nada de outra empresa", async () => {
  for (const cmd of [
    `UPDATE public.clientes SET nome = 'x' WHERE id = '${clienteB}'`,
    `DELETE FROM public.clientes WHERE id = '${clienteB}'`,
    `UPDATE public.configuracoes_taxas SET taxa_km_carro = 99 WHERE organizacao_id = '${B}'`,
    `UPDATE public.despesas SET status = 'APROVADO' WHERE id = '${despesaB.id}'`,
    `DELETE FROM public.despesas WHERE id = '${despesaB.id}'`,
  ]) assert.equal((await como("admin", cmd)).affectedRows, 0, cmd);

  await nega(como("admin", `INSERT INTO public.clientes (nome, organizacao_id) VALUES ('x', '${B}')`));
  await nega(como("admin", lancar("admin", { organizacao_id: B })));
  const trilha = (org) => `INSERT INTO public.despesas_aprovacoes (despesa_id, organizacao_id, aprovador_id, acao) VALUES ('${despesaB.id}', '${org}', '${ID.admin}', 'APROVADA')`;
  await nega(como("admin", trilha(B)));
  await nega(como("admin", trilha(A)), /despesas_aprovacoes_despesa_id_fkey/);
});

test("despesa não aponta para cliente de outra empresa e usa a taxa da própria", async () => {
  await nega(como("caio", lancar("caio", { organizacao_id: B, cliente_id: clienteA })), /despesas_cliente_id_fkey/);
  await nega(como("caio", `UPDATE public.despesas SET cliente_id = '${clienteA}' WHERE id = '${despesaB.id}'`), /despesas_cliente_id_fkey/);
  assert.equal(despesaB.valor_calculado, "10.00"); // taxa 1,00 na B
  assert.equal((await como("ana", lancar("ana", { organizacao_id: A }))).rows[0].valor_calculado, "12.50"); // 1,25 na A
});

test("gestor de duas empresas não move dados entre elas", async () => {
  const C = await rpc("dono", "criar_organizacao", ["Empresa C"]);
  await nega(como("dono", `UPDATE public.despesas SET organizacao_id = '${C}' WHERE id = '${despesaB.id}'`), /imutável|fkey/);
  await nega(como("dono", `UPDATE public.clientes SET organizacao_id = '${C}' WHERE id = '${clienteB}'`));
  await nega(como("dono", `UPDATE public.configuracoes_taxas SET organizacao_id = '${C}'`));

  // Empresa ativa: a última criada ou escolhida. Só vale escolher uma da qual se faz parte.
  const ativa = async () => (await como("dono", "SELECT public.organizacao_ativa() AS id")).rows[0].id;
  assert.equal(await ativa(), C);
  await rpc("dono", "definir_organizacao_ativa", [B]);
  assert.equal(await ativa(), B);
  await nega(rpc("dono", "definir_organizacao_ativa", [A]), /não faz parte/);
});

test("limite de empresas por conta", async () => {
  for (let i = 1; i <= 5; i++) await rpc("github", "criar_organizacao", [`Empresa ${i}`]);
  await nega(rpc("github", "criar_organizacao", ["Sexta"]), /limite/);
});

test("papel e vínculo não mudam por escrita direta", async () => {
  for (const cmd of [
    "UPDATE public.membros_organizacao SET role = 'OWNER'",
    `INSERT INTO public.membros_organizacao (organizacao_id, usuario_id, role) VALUES ('${A}', '${ID.caio}', 'OWNER')`,
    "DELETE FROM public.membros_organizacao",
    "UPDATE public.usuarios SET is_admin = true",
    "UPDATE public.convites_organizacao SET role = 'ADMIN'",
    `INSERT INTO public.organizacoes (nome) VALUES ('Direta')`,
    `INSERT INTO public.configuracoes_taxas (organizacao_id) VALUES ('${B}')`,
    "SELECT public.exigir_conta_ativa()",
  ]) for (const quem of ["caio", "dono"]) await nega(como(quem, cmd));
});

test("quem convida quem", async () => {
  const { hash } = novoToken();
  const criar = (quem, org, papel, email = "x@exemplo.test") => rpc(quem, "criar_convite", [org, email, papel, hash], { manter: false });
  await nega(criar("caio", B, "ANALISTA"), /restrita/);
  await nega(criar("admin", B, "ANALISTA"), /restrita/);
  await nega(criar("gestor", B, "ADMIN"), /proprietário/);
  await nega(criar("dono", B, "OWNER"), /inválido/);
  await nega(criar("dono", B, "ANALISTA", " CAIO@exemplo.test"), /já faz parte/);
  assert.ok(await criar("gestor", B, "ANALISTA"));
  assert.ok(await criar("dono", B, "ADMIN"));
});

test("convite: só o hash fica no banco, legível apenas pela gestão e sem o hash", async () => {
  const { token, hash } = await convidar("dono", B, "Pessoa@Exemplo.test");
  const [c] = await sql(`SELECT * FROM public.convites_organizacao WHERE token_hash = '${hash}'`);
  assert.equal(c.email, "pessoa@exemplo.test");
  assert.equal(Math.round((c.expira_em - c.criado_em) / 864e5), 7);
  assert.ok(!JSON.stringify(c).includes(token));
  await nega(como("dono", "SELECT token_hash FROM public.convites_organizacao"));
  assert.ok((await como("dono", "SELECT id FROM public.convites_organizacao")).rows.length > 0);
  for (const quem of ["caio", "admin"]) {
    assert.equal((await como(quem, "SELECT id FROM public.convites_organizacao")).rows.length, 0);
  }
  // O hash gravado não serve como token.
  await nega(rpc("nova", "aceitar_convite", [hash]), /inválido/);
});

test("aceite: uso único, só para o e-mail convidado e confirmado", async () => {
  const { token } = await convidar("dono", B, emailDe("nova"));
  const ver = (quem) => rpc(quem, "consultar_convite", [token]);

  await nega(como(null, "SELECT public.aceitar_convite('x')"));
  assert.deepEqual(await ver("bia"), [{ situacao: "OUTRO_EMAIL", organizacao_nome: null, papel: null }]);
  await nega(rpc("bia", "aceitar_convite", [token]), /outro e-mail/);
  assert.deepEqual(await ver("nova"), [{ situacao: "VALIDO", organizacao_nome: "Empresa B", papel: "ANALISTA" }]);

  await sql(`UPDATE auth.users SET email_confirmed_at = NULL WHERE id = '${ID.nova}'`);
  await nega(rpc("nova", "aceitar_convite", [token]), /outro e-mail/);
  await sql(`UPDATE auth.users SET email_confirmed_at = now() WHERE id = '${ID.nova}'`);

  assert.equal(await rpc("nova", "aceitar_convite", [token]), "ANALISTA");
  assert.equal((await como("nova", "SELECT * FROM public.clientes")).rows.length, 1);
  assert.deepEqual(await ver("nova"), []);
  await nega(rpc("nova", "aceitar_convite", [token]), /já utilizado/);
});

test("convite vencido, revogado ou substituído não funciona", async () => {
  const vencido = await convidar("dono", B, emailDe("bia"));
  await sql(`UPDATE public.convites_organizacao SET expira_em = now() - interval '1 second' WHERE id = '${vencido.id}'`);
  await nega(rpc("bia", "aceitar_convite", [vencido.token]), /expirado/);

  const antigo = await convidar("dono", B, emailDe("bia"));
  const atual = await convidar("dono", B, emailDe("bia"), "ADMIN");
  await nega(rpc("bia", "aceitar_convite", [antigo.token]), /inválido/);

  // ADMIN não alcança convite de ADMIN; outra empresa e analista não alcançam nenhum.
  for (const quem of ["gestor", "admin", "caio"]) await nega(rpc(quem, "revogar_convite", [atual.id]), /fora do seu alcance/);
  await nega(convidar("gestor", B, emailDe("bia")), /proprietário/);
  await rpc("dono", "revogar_convite", [atual.id]);
  await nega(rpc("bia", "aceitar_convite", [atual.token]), /inválido/);
  await nega(rpc("dono", "revogar_convite", [atual.id]), /encerrado/);
});

test("aceitar convite de outra empresa não altera o papel na primeira", async () => {
  const { token } = await convidar("dono", B, emailDe("ana"), "ADMIN");
  assert.equal(await rpc("ana", "aceitar_convite", [token]), "ADMIN");
  const papel = async (org) => (await como("ana", `SELECT public.papel_na_organizacao('${org}') AS p`)).rows[0].p;
  assert.deepEqual([await papel(A), await papel(B)], ["ANALISTA", "ADMIN"]);
  assert.equal((await como("ana", `UPDATE public.clientes SET nome = 'x' WHERE id = '${clienteA}'`)).affectedRows, 0);
  assert.equal((await como("ana", `SELECT 1 FROM public.despesas WHERE organizacao_id = '${A}' AND usuario_id <> '${ID.ana}'`)).rows.length, 0);
});

test("desativar membro corta o acesso, preserva o histórico e revoga convites", async () => {
  const definir = async (quem, org, alvo, ativo) => rpc(quem, "definir_membro_ativo", [await membroId(org, alvo), ativo]);
  await nega(definir("admin", B, "caio", false), /fora da sua empresa/);
  await nega(definir("caio", B, "gestor", false), /fora da sua empresa/);
  await nega(definir("gestor", B, "dono", false), /proprietário/);
  await nega(definir("gestor", B, "gestor", false), /próprio/);
  await nega(definir("gestor", B, "ana", false), /administradores/);

  await definir("gestor", B, "caio", false);
  assert.equal((await como("caio", "SELECT * FROM public.despesas")).rows.length, 0);
  await nega(como("caio", lancar("caio", { organizacao_id: B })));
  const { rows } = await como("dono", `SELECT u.nome FROM public.despesas d JOIN public.usuarios u ON u.id = d.usuario_id WHERE d.id = '${despesaB.id}'`);
  assert.deepEqual(rows, [{ nome: "caio" }]);
  await definir("gestor", B, "caio", true);
  assert.equal((await como("caio", "SELECT * FROM public.despesas")).rows.length, 1);

  // Convite aberto enquanto estava desligado: já reativado, não serve para virar ADMIN; e
  // cai junto se a pessoa for desligada de novo.
  await definir("dono", B, "caio", false);
  const pendente = await convidar("dono", B, emailDe("caio"), "ADMIN");
  await definir("dono", B, "caio", true);
  assert.equal((await rpc("caio", "consultar_convite", [pendente.token]))[0].situacao, "JA_MEMBRO");
  await nega(rpc("caio", "aceitar_convite", [pendente.token]), /já faz parte/);
  assert.deepEqual(await sql(`SELECT role FROM public.membros_organizacao WHERE id = '${await membroId(B, "caio")}'`), [{ role: "ANALISTA" }]);
  await definir("dono", B, "caio", false);
  await nega(rpc("caio", "aceitar_convite", [pendente.token]), /inválido/);
  await definir("dono", B, "caio", true);

  // Um ADMIN desligado não volta por convite que ele mesmo deixou pronto.
  const { token } = await convidar("gestor", B, emailDe("externo"));
  await definir("dono", B, "gestor", false);
  await nega(rpc("externo", "aceitar_convite", [token]), /inválido/);

  // Convite novo reativa o vínculo, com o papel do convite.
  const volta = await convidar("dono", B, emailDe("gestor"), "ANALISTA");
  assert.equal(await rpc("gestor", "aceitar_convite", [volta.token]), "ANALISTA");
  assert.deepEqual(await sql(`SELECT role, ativo FROM public.membros_organizacao WHERE id = '${await membroId(B, "gestor")}'`), [{ role: "ANALISTA", ativo: true }]);
});

test("conta suspensa não cria empresa nem aceita convite", async () => {
  const { token } = await convidar("dono", B, emailDe("semPerfil"));
  await sql(`UPDATE public.usuarios SET status_acesso = 'BLOQUEADO' WHERE id = '${ID.semPerfil}'`);
  await nega(rpc("semPerfil", "aceitar_convite", [token]), /sem permissão/);
  await nega(rpc("semPerfil", "criar_organizacao", ["Minha"]), /sem permissão/);
});
