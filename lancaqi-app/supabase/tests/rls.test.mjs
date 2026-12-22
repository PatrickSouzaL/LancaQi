/**
 * Testes de RLS e integridade das migrations em um PostgreSQL real (PGlite, em memória).
 * Não toca em nenhum banco remoto nem lê variáveis de ambiente do app.
 *
 * O PGlite não é dependência do projeto. Instale-o em uma pasta temporária e aponte:
 *   PGLITE=<pasta>/node_modules/@electric-sql/pglite/dist/index.js node --test supabase/tests/
 */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { before, test } from "node:test";
import { pathToFileURL } from "node:url";

const { PGlite } = await import(
  process.env.PGLITE ? pathToFileURL(process.env.PGLITE).href : "@electric-sql/pglite"
);

const MIGRATIONS = new URL("../migrations/", import.meta.url);
const ID = Object.fromEntries(
  ["admin", "ana", "bia", "externo", "semPerfil", "nova", "github", "vazia"].map(
    (nome, i) => [nome, `00000000-0000-4000-8000-00000000000${i + 1}`],
  ),
);

let db;

/** Executa como um papel da API, sempre desfazendo ao final salvo `manter`. */
async function como(nome, sql, { manter = false } = {}) {
  const papel = nome === null ? "anon" : "authenticated";
  await db.exec("BEGIN");
  try {
    await db.exec(`SET LOCAL ROLE ${papel}`);
    await db.query("SELECT set_config('request.jwt.claim.sub', $1, true)", [nome ? ID[nome] : ""]);
    const r = await db.query(sql);
    await db.exec(manter ? "COMMIT" : "ROLLBACK");
    return r;
  } catch (erro) {
    await db.exec("ROLLBACK");
    throw erro;
  }
}
const sql = (texto) => db.query(texto).then((r) => r.rows);
const nega = (promessa, padrao = /violates row-level security|permission denied/) =>
  assert.rejects(promessa, padrao);
const lancar = (dono, extra = {}) => {
  const c = { usuario_id: ID[dono], data: "2026-12-20", tipo: "CARRO", quantidade_km: 10, valor_calculado: 1, ...extra };
  const lit = (v) => (v === null ? "NULL" : typeof v === "number" ? v : `'${v}'`);
  return `INSERT INTO public.despesas (${Object.keys(c)}) VALUES (${Object.values(c).map(lit)}) RETURNING *`;
};
const novoAuth = (nome, meta, app, email = `${nome}@exemplo.test`) =>
  db.query(
    "INSERT INTO auth.users (id, email, raw_user_meta_data, raw_app_meta_data) VALUES ($1, $2, $3, $4)",
    [ID[nome], email, JSON.stringify(meta), JSON.stringify(app)],
  );

before(async () => {
  db = new PGlite();
  await db.exec(`
    CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; CREATE ROLE service_role NOLOGIN BYPASSRLS;
    CREATE SCHEMA auth; CREATE SCHEMA extensions; CREATE SCHEMA vault;
    CREATE TABLE auth.users (id uuid PRIMARY KEY, email text, raw_user_meta_data jsonb,
      raw_app_meta_data jsonb, created_at timestamptz DEFAULT now());
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
      $$ SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$ SELECT current_user::text $$;
    GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role;
    CREATE PUBLICATION supabase_realtime;
  `);

  const [inicial, ...fase2] = readdirSync(MIGRATIONS).filter((f) => f.endsWith(".sql")).sort();
  const ler = (f) => readFileSync(new URL(f, MIGRATIONS), "utf8");
  await db.exec(ler(inicial).replace(/^CREATE EXTENSION.*$/gm, ""));
  await db.exec("RESET ALL"); // o dump desliga row_security na sessão

  // Estado anterior à Fase 2: colaboradores Microsoft, uma conta criada pela API e
  // uma conta autenticada sem perfil. A migration inicial não traz o trigger.
  await novoAuth("admin", { full_name: "Admin" }, { provider: "azure", providers: ["azure"] });
  await novoAuth("ana", { full_name: "Ana" }, { provider: "azure", providers: ["azure"] });
  await novoAuth("bia", { full_name: "Bia" }, { provider: "azure", providers: ["azure"] });
  await novoAuth("externo", {}, { provider: "email", providers: ["email"] });
  await novoAuth("semPerfil", {}, { provider: "email", providers: ["email"] });
  await db.exec(`
    INSERT INTO public.usuarios (id, email, nome, is_admin) VALUES
      ('${ID.admin}', 'admin@exemplo.test', 'Admin', true), ('${ID.ana}', 'ana@exemplo.test', 'Ana', NULL),
      ('${ID.bia}', 'bia@exemplo.test', 'Bia', false), ('${ID.externo}', 'externo@exemplo.test', 'Externo', false);
    INSERT INTO public.configuracoes_taxas (valor_fixo_escritorio, taxa_km_moto, taxa_km_carro) VALUES (30, 0.5, 1.25);
    INSERT INTO public.clientes (nome) VALUES ('Cliente Exemplo');
    CREATE POLICY "policy antiga esquecida" ON public.clientes FOR SELECT USING (true);
  `);

  for (const f of fase2) await db.exec(ler(f));
  await novoAuth("nova", { full_name: "  ", name: "Nova Pessoa", is_admin: true, status_acesso: "APROVADO" }, { provider: "google" });
  // Reexecutar não pode aprovar quem está pendente nem falhar.
  for (const f of fase2) await db.exec(ler(f));
});

test("classifica as contas existentes", async () => {
  const s = Object.fromEntries((await sql("SELECT id, status_acesso, is_admin FROM public.usuarios")).map((u) => [u.id, u]));
  assert.equal(s[ID.admin].status_acesso, "APROVADO");
  assert.equal(s[ID.ana].status_acesso, "APROVADO");
  assert.equal(s[ID.ana].is_admin, false);
  assert.equal(s[ID.externo].status_acesso, "PENDENTE");
  assert.equal(s[ID.semPerfil].status_acesso, "PENDENTE");
});

test("perfil novo nasce pendente e sem admin, com nome do provedor", async () => {
  await novoAuth("github", { user_name: "octo" }, { provider: "github" });
  await novoAuth("vazia", {}, { provider: "email" }, "so.prefixo@exemplo.test");
  const linhas = await sql(`SELECT id, nome, is_admin, status_acesso FROM public.usuarios WHERE id IN ('${ID.nova}','${ID.github}','${ID.vazia}') ORDER BY id`);
  assert.deepEqual(linhas.map((l) => l.nome), ["Nova Pessoa", "octo", "so.prefixo"]);
  assert.ok(linhas.every((l) => l.is_admin === false && l.status_acesso === "PENDENTE"));
  assert.equal((await sql("SELECT count(*)::int n FROM pg_trigger WHERE tgrelid='auth.users'::regclass AND NOT tgisinternal"))[0].n, 1);
});

test("visitante e conta pendente não leem dados internos", async () => {
  for (const quem of [null, "nova", "externo"]) {
    for (const t of ["clientes", "configuracoes_taxas", "despesas", "despesas_aprovacoes"]) {
      const r = await como(quem, `SELECT * FROM public.${t}`).catch((e) => {
        assert.match(e.message, /permission denied/);
        return { rows: [] };
      });
      assert.equal(r.rows.length, 0, `${quem} leu ${t}`);
    }
  }
  assert.equal((await como("nova", "SELECT * FROM public.usuarios")).rows.length, 1);
  await nega(como("nova", lancar("nova")));
});

test("analista liberado lê clientes e taxas, mas não escreve", async () => {
  assert.equal((await como("ana", "SELECT * FROM public.clientes")).rows.length, 1);
  assert.equal((await como("ana", "SELECT * FROM public.configuracoes_taxas")).rows.length, 1);
  await nega(como("ana", "INSERT INTO public.clientes (nome) VALUES ('x')"));
  assert.equal((await como("ana", "UPDATE public.configuracoes_taxas SET taxa_km_carro = 99")).affectedRows, 0);
});

test("ninguém se promove nem se libera", async () => {
  for (const quem of ["nova", "ana", "admin"]) {
    assert.equal((await como(quem, "UPDATE public.usuarios SET is_admin = true, status_acesso = 'APROVADO'")).affectedRows, 0);
  }
  await nega(como("nova", `SELECT public.definir_acesso_usuario('${ID.nova}', 'APROVADO')`), /restrita/);
  await nega(como(null, `SELECT public.definir_acesso_usuario('${ID.nova}', 'APROVADO')`));
  await nega(como("admin", `SELECT public.definir_acesso_usuario('${ID.admin}', 'BLOQUEADO')`), /administrador/);
  await nega(como("admin", `SELECT public.definir_acesso_usuario('${ID.nova}', 'QUALQUER')`), /inválido/);
});

test("INSERT não aceita status, decisão, autoria nem valor forjados", async () => {
  for (const extra of [
    { status: "PAGO" }, { status: "APROVADO" }, { aprovador_id: ID.admin },
    { decidido_em: "2026-12-20" }, { usuario_id: ID.bia },
  ]) await nega(como("ana", lancar("ana", extra)));
  await nega(como("admin", lancar("admin", { status: "PAGO" })));

  const [d] = (await como("ana", lancar("ana", { valor_calculado: 9999, valor_declarado: 9999 }))).rows;
  assert.equal(d.valor_calculado, "12.50");
  assert.equal(d.valor_declarado, null);
  const valor = async (extra) => (await como("ana", lancar("ana", { valor_calculado: 9999, ...extra }))).rows[0].valor_calculado;
  assert.equal(await valor({ tipo: "MOTO" }), "5.00");
  assert.equal(await valor({ tipo: "ESCRITORIO" }), "30.00");
  assert.equal(await valor({ tipo: "PEDAGIO", quantidade_km: null, valor_declarado: 7.9 }), "7.90");
  await nega(como("ana", lancar("ana", { quantidade_km: null })), /Quilometragem/);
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

  // Admin aprova: autoria e horário são do banco, não do que foi enviado.
  const [ap] = (await como("admin", upd(`status = 'APROVADO', aprovador_id = '${ID.bia}', decidido_em = '2000-01-01'`), { manter: true })).rows;
  assert.equal(ap.aprovador_id, ID.admin);
  assert.ok(ap.decidido_em.getFullYear() > 2020);
  assert.equal((await como("ana", upd("descricao = 'x'"))).rows.length, 0);
  await nega(como("admin", upd("valor_calculado = 1")), /decidida/);

  const trilha = (quem) => `INSERT INTO public.despesas_aprovacoes (despesa_id, aprovador_id, acao) VALUES ('${d.id}', '${ID[quem]}', 'APROVADA')`;
  await nega(como("ana", trilha("ana")));
  await nega(como("admin", trilha("bia")));
  await como("admin", trilha("admin"), { manter: true });
  assert.equal((await como("ana", "SELECT * FROM public.despesas_aprovacoes")).rows.length, 1);
  assert.equal((await como("bia", "SELECT * FROM public.despesas_aprovacoes")).rows.length, 0);

  const [rev] = (await como("admin", upd("status = 'PENDENTE', aprovador_id = NULL, decidido_em = NULL"))).rows;
  assert.equal(rev.aprovador_id, null);
  const [neg] = (await como("admin", `UPDATE public.despesas SET status = 'PAGO' WHERE id = '${d.id}' RETURNING *`, { manter: true })).rows;
  assert.equal(neg.aprovador_id, ID.admin);
  await nega(como("admin", upd("status = 'PENDENTE'")), /inválida/);
});

test("negação exige motivo e é terminal", async () => {
  const [d] = (await como("bia", lancar("bia"), { manter: true })).rows;
  const upd = (set) => `UPDATE public.despesas SET ${set} WHERE id = '${d.id}' RETURNING *`;
  await nega(como("admin", upd("status = 'NEGADO'")), /motivo_negacao/);
  const [n] = (await como("admin", upd("status = 'NEGADO', motivo_negacao = 'Sem comprovante'"), { manter: true })).rows;
  assert.equal(n.aprovador_id, ID.admin);
  await nega(como("admin", upd("status = 'APROVADO', motivo_negacao = NULL")), /inválida/);
});

test("admin exclui cliente vinculado a despesa já aprovada", async () => {
  const [c] = (await como("admin", "INSERT INTO public.clientes (nome, interno) VALUES ('Temporário', true) RETURNING *", { manter: true })).rows;
  const [d] = (await como("bia", lancar("bia", { cliente_id: c.id }), { manter: true })).rows;
  await como("admin", `UPDATE public.despesas SET status = 'APROVADO' WHERE id = '${d.id}'`, { manter: true });
  assert.equal((await como("admin", `DELETE FROM public.clientes WHERE id = '${c.id}'`, { manter: true })).affectedRows, 1);
  const [depois] = await sql(`SELECT * FROM public.despesas WHERE id = '${d.id}'`);
  assert.equal(depois.cliente_id, null);
  assert.equal(depois.status, "APROVADO");
  assert.equal(depois.aprovador_id, ID.admin);
});

test("excluir conta no Auth não apaga histórico", async () => {
  await assert.rejects(db.query(`DELETE FROM auth.users WHERE id = '${ID.ana}'`), /despesas_usuario_id_fkey/);
  assert.ok((await sql(`SELECT 1 FROM public.despesas WHERE usuario_id = '${ID.ana}'`)).length > 0);
  await db.query(`DELETE FROM auth.users WHERE id = '${ID.vazia}'`);
});

test("admin libera e bloqueia; bloqueio corta o acesso", async () => {
  const definir = (quem, s) => como("admin", `SELECT public.definir_acesso_usuario('${ID[quem]}', '${s}')`, { manter: true });
  await definir("nova", "APROVADO");
  assert.equal((await como("nova", "SELECT * FROM public.clientes")).rows.length, 1);
  assert.equal((await como("nova", lancar("nova"))).rows.length, 1);

  await definir("ana", "BLOQUEADO");
  assert.equal((await como("ana", "SELECT * FROM public.despesas")).rows.length, 0);
  await nega(como("ana", lancar("ana")));

  await sql(`UPDATE public.usuarios SET status_acesso = 'BLOQUEADO' WHERE id = '${ID.admin}'`);
  assert.equal((await como("admin", "SELECT * FROM public.despesas")).rows.length, 0);
});
