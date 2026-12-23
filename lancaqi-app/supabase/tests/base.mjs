/**
 * O que os testes de banco (PGlite) e os de navegador (PostgreSQL) têm em comum: a parte do
 * Supabase que as migrations esperam encontrar pronta, e a leitura das próprias migrations.
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

/** Papéis da API, schemas e `auth`. `auth.uid()` lê o usuário como no Supabase. */
export const SQL_BASE = `
  CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; CREATE ROLE service_role NOLOGIN BYPASSRLS;
  CREATE SCHEMA auth; CREATE SCHEMA extensions; CREATE SCHEMA vault;
  CREATE TABLE auth.users (id uuid PRIMARY KEY, email text, raw_user_meta_data jsonb,
    raw_app_meta_data jsonb, created_at timestamptz DEFAULT now(), email_confirmed_at timestamptz DEFAULT now());
  CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
    SELECT COALESCE(
      NULLIF(current_setting('request.jwt.claim.sub', true), ''),
      NULLIF(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub'
    )::uuid $$;
  CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$ SELECT current_user::text $$;
  GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role;
  CREATE PUBLICATION supabase_realtime;
`;

/**
 * SQL das migrations, na ordem. A inicial é um dump: perde as extensões, que não existem fora
 * do Supabase, e devolve a sessão ao normal, porque ele desliga `row_security`.
 *
 * `pasta` vem de quem chama: o Playwright carrega este módulo como CommonJS, sem `import.meta`.
 * @param {string} pasta
 */
export function lerMigrations(pasta) {
  const [inicial, ...incrementais] = readdirSync(pasta)
    .filter((f) => f.endsWith(".sql"))
    .sort()
    .map((f) => readFileSync(path.join(pasta, f), "utf8"));
  return { inicial: `${inicial.replace(/^CREATE EXTENSION.*$/gm, "")}\nRESET ALL;`, incrementais };
}
