/**
 * Banco de teste: PostgreSQL real (PGlite, em memória) com todas as migrations. Não toca em
 * nenhum banco remoto nem lê variáveis de ambiente do app.
 *
 * O PGlite não é dependência do projeto. Instale-o em uma pasta temporária e aponte:
 *   PGLITE=<pasta>/node_modules/@electric-sql/pglite/dist/index.js node --test supabase/tests/
 */
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const { PGlite } = await import(
  process.env.PGLITE ? pathToFileURL(process.env.PGLITE).href : "@electric-sql/pglite"
);

const MIGRATIONS = new URL("../migrations/", import.meta.url);

/** `admin`, `ana` e `bia` usavam o app antes; `externo` e `semPerfil` nunca foram liberados. */
export const ID = Object.fromEntries(
  ["admin", "ana", "bia", "externo", "semPerfil", "nova", "github", "vazia", "dono", "gestor", "caio"].map(
    (nome, i) => [nome, `00000000-0000-4000-8000-0000000000${String(i + 1).padStart(2, "0")}`],
  ),
);
export const emailDe = (nome) => `${nome.toLowerCase()}@exemplo.test`;

export let db;

/** Executa como um papel da API (`null` = visitante), desfazendo ao final salvo `manter`. */
export async function como(nome, texto, { manter = false, params = [] } = {}) {
  await db.exec("BEGIN");
  try {
    await db.exec(`SET LOCAL ROLE ${nome === null ? "anon" : "authenticated"}`);
    await db.query("SELECT set_config('request.jwt.claim.sub', $1, true)", [nome ? ID[nome] : ""]);
    const r = await db.query(texto, params);
    await db.exec(manter ? "COMMIT" : "ROLLBACK");
    return r;
  } catch (erro) {
    await db.exec("ROLLBACK");
    throw erro;
  }
}

/** SQL administrativo, sem RLS. */
export const sql = (texto) => db.query(texto).then((r) => r.rows);

export const nega = (promessa, padrao = /violates row-level security|permission denied/) =>
  assert.rejects(promessa, padrao);

export const lancar = (dono, extra = {}) => {
  const c = { usuario_id: ID[dono], data: "2026-12-20", tipo: "CARRO", quantidade_km: 10, valor_calculado: 1, ...extra };
  const lit = (v) => (v === null ? "NULL" : typeof v === "number" ? v : `'${v}'`);
  return `INSERT INTO public.despesas (${Object.keys(c)}) VALUES (${Object.values(c).map(lit)}) RETURNING *`;
};

export const novoAuth = (nome, meta = {}, app = { provider: "email" }, email = emailDe(nome)) =>
  db.query(
    "INSERT INTO auth.users (id, email, raw_user_meta_data, raw_app_meta_data) VALUES ($1, $2, $3, $4)",
    [ID[nome], email, JSON.stringify(meta), JSON.stringify(app)],
  );

/** Chama uma função do banco como a API faria e devolve o valor. */
export async function rpc(quem, funcao, params = [], { manter = true } = {}) {
  const marcas = params.map((_, i) => `$${i + 1}`).join(", ");
  const r = await como(quem, `SELECT * FROM public.${funcao}(${marcas})`, { manter, params });
  return r.rows[0]?.[funcao] ?? r.rows;
}

/** Mesmo formato de `lib/convites.ts`. */
export function novoToken() {
  const token = randomBytes(32).toString("base64url");
  return { token, hash: createHash("sha256").update(token).digest("hex") };
}

export async function convidar(quem, org, email, role = "ANALISTA") {
  const { token, hash } = novoToken();
  const id = await rpc(quem, "criar_convite", [org, email, role, hash]);
  return { id, token, hash };
}

/**
 * Sobe o banco como estava em produção antes da Fase 2, com dados, e aplica as migrations
 * duas vezes. `nova` se cadastra entre as duas: reexecutar não pode mudar a situação dela.
 */
export async function prepararBanco() {
  db = new PGlite();
  await db.exec(`
    CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; CREATE ROLE service_role NOLOGIN BYPASSRLS;
    CREATE SCHEMA auth; CREATE SCHEMA extensions; CREATE SCHEMA vault;
    CREATE TABLE auth.users (id uuid PRIMARY KEY, email text, raw_user_meta_data jsonb,
      raw_app_meta_data jsonb, created_at timestamptz DEFAULT now(), email_confirmed_at timestamptz DEFAULT now());
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
      $$ SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$ SELECT current_user::text $$;
    GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role;
    CREATE PUBLICATION supabase_realtime;
  `);

  const [inicial, ...incrementais] = readdirSync(MIGRATIONS).filter((f) => f.endsWith(".sql")).sort();
  const ler = (f) => readFileSync(new URL(f, MIGRATIONS), "utf8");
  await db.exec(ler(inicial).replace(/^CREATE EXTENSION.*$/gm, ""));
  await db.exec("RESET ALL"); // o dump desliga row_security na sessão

  // Colaboradores Microsoft, uma conta criada pela API e uma conta autenticada sem
  // perfil. A migration inicial não traz o trigger de perfil.
  const azure = { provider: "azure", providers: ["azure"] };
  await novoAuth("admin", { full_name: "Admin" }, azure);
  await novoAuth("ana", { full_name: "Ana" }, azure);
  await novoAuth("bia", { full_name: "Bia" }, azure);
  await novoAuth("externo");
  await novoAuth("semPerfil");
  await db.exec(`
    INSERT INTO public.usuarios (id, email, nome, is_admin) VALUES
      ('${ID.admin}', 'admin@exemplo.test', 'Admin', true), ('${ID.ana}', 'ana@exemplo.test', 'Ana', NULL),
      ('${ID.bia}', 'bia@exemplo.test', 'Bia', false), ('${ID.externo}', 'externo@exemplo.test', 'Externo', false);
    INSERT INTO public.configuracoes_taxas (valor_fixo_escritorio, taxa_km_moto, taxa_km_carro) VALUES (30, 0.5, 1.25);
    INSERT INTO public.clientes (nome) VALUES ('Cliente Exemplo');
    INSERT INTO public.despesas (usuario_id, data, tipo, quantidade_km, valor_calculado, status, cliente_id, aprovador_id, decidido_em)
      SELECT '${ID.bia}', '2026-10-05', 'CARRO', 8, 7.77, 'PAGO', id, '${ID.admin}', '2026-10-06' FROM public.clientes;
    INSERT INTO public.despesas_aprovacoes (despesa_id, aprovador_id, acao)
      SELECT id, '${ID.admin}', 'APROVADA' FROM public.despesas;
    CREATE POLICY "policy antiga esquecida" ON public.clientes FOR SELECT USING (true);
  `);

  for (const f of incrementais) await db.exec(ler(f));
  await novoAuth("nova", { full_name: "  ", name: "Nova Pessoa", is_admin: true, status_acesso: "APROVADO" }, { provider: "google" });
  for (const f of incrementais) await db.exec(ler(f));
}

/** Empresa inicial, criada pela migration para os dados legados. */
export const orgInicial = async () =>
  (await sql("SELECT id FROM public.organizacoes WHERE nome = 'Empresa inicial'"))[0].id;
