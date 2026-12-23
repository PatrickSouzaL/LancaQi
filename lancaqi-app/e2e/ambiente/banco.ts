import { execFile } from "node:child_process";
import { randomBytes } from "node:crypto";
import path from "node:path";
import { promisify } from "node:util";

import { Client } from "pg";

import { lerMigrations, SQL_BASE } from "../../supabase/tests/base.mjs";
import { MAX_LINHAS } from "./constantes";

/** Fixadas por digest: a mesma versão na CI e em toda máquina. */
const IMAGEM_POSTGRES =
  "public.ecr.aws/docker/library/postgres:17-bookworm@sha256:b05ed042e6779f57c6a9b67eb475035c254a7ac8b6dfb1280491aa5bd83da3b8";
const IMAGEM_POSTGREST =
  "public.ecr.aws/supabase/postgrest:v16.4@sha256:d155c6718ed9a9f990d159a2ab7c0a3f16944dbb6d0a0344557421042acfe0df";

const ROTULO = "lancaqi-e2e";
const REDE = ROTULO;

const executar = promisify(execFile);

async function docker(...args: string[]): Promise<string> {
  try {
    return (await executar("docker", args)).stdout.trim();
  } catch (erro) {
    const { code, stderr } = erro as { code?: string | number; stderr?: string };
    if (code === "ENOENT" || /cannot connect|failed to connect|error during connect/i.test(stderr ?? "")) {
      throw new Error("Os testes de navegador precisam do Docker em execução.");
    }
    // Sem `args`: levam a senha do banco descartável para o log.
    throw new Error(`docker ${args[0]} falhou: ${stderr?.trim()}`);
  }
}

/** Remove só o que tem o rótulo destes testes, inclusive sobras de uma rodada interrompida. */
export async function derrubarBanco(): Promise<void> {
  const ids = await docker("ps", "-aq", "--filter", `label=${ROTULO}`);
  if (ids) await docker("rm", "-f", "-v", ...ids.split(/\s+/));
  const redes = await docker("network", "ls", "-q", "--filter", `label=${ROTULO}`);
  if (redes) await docker("network", "rm", ...redes.split(/\s+/));
}

/** Porta que o Docker escolheu na máquina, só em 127.0.0.1. */
async function portaDe(container: string, interna: number): Promise<number> {
  return Number((await docker("port", container, `${interna}/tcp`)).split(":").pop());
}

export async function esperar<T>(oQue: string, tentar: () => Promise<T>, segundos = 60): Promise<T> {
  const limite = Date.now() + segundos * 1000;
  for (;;) {
    try {
      return await tentar();
    } catch (erro) {
      if (Date.now() > limite) throw new Error(`${oQue} não respondeu.`, { cause: erro });
      await new Promise((r) => setTimeout(r, 200));
    }
  }
}

/** Situação do Auth que só o simulado usa: senha em texto (toda fictícia) e caixa de saída. */
const SQL_AUTH_SIMULADO = `
  ALTER TABLE auth.users ALTER COLUMN id SET DEFAULT gen_random_uuid(), ADD COLUMN senha text;
  CREATE UNIQUE INDEX ON auth.users (email);
  CREATE TABLE auth.emails (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    email text NOT NULL, tipo text NOT NULL, token_hash text NOT NULL UNIQUE, usado boolean NOT NULL DEFAULT false
  );
`;

export interface Banco {
  /** Lida também pelos testes, em outros processos. */
  conexao: { host: string; port: number; user: string; password: string; database: string };
  urlPostgrest: string;
}

/**
 * PostgreSQL com todas as migrations e, na frente dele, o PostgREST: a mesma dupla que atende o
 * app no Supabase. Dados em memória, descartados no fim.
 */
export async function subirBanco(segredoJwt: string): Promise<Banco> {
  await derrubarBanco();
  const senha = randomBytes(18).toString("hex");
  const comum = ["run", "-d", "--rm", "--label", ROTULO, "--network", REDE];
  await docker("network", "create", "--label", ROTULO, REDE);
  await docker(
    ...comum, "--name", `${ROTULO}-banco`, "-p", "127.0.0.1::5432", "--tmpfs", "/var/lib/postgresql/data",
    "-e", `POSTGRES_PASSWORD=${senha}`, IMAGEM_POSTGRES,
    // Banco descartável: sem esperar o disco.
    "-c", "fsync=off", "-c", "synchronous_commit=off", "-c", "full_page_writes=off",
  );
  const conexao = {
    host: "127.0.0.1",
    port: await portaDe(`${ROTULO}-banco`, 5432),
    user: "postgres",
    password: senha,
    database: "postgres",
  };

  const cliente = await esperar("O PostgreSQL", async () => {
    const c = new Client(conexao);
    await c.connect();
    return c;
  });
  try {
    const { inicial, incrementais } = lerMigrations(path.resolve(__dirname, "../../supabase/migrations"));
    await cliente.query(SQL_BASE);
    await cliente.query(inicial);
    for (const migration of incrementais) await cliente.query(migration);
    await cliente.query(SQL_AUTH_SIMULADO);
    await cliente.query(`
      CREATE ROLE authenticator LOGIN NOINHERIT PASSWORD '${senha}';
      GRANT anon, authenticated TO authenticator;
    `);
  } finally {
    await cliente.end();
  }

  // Só depois das migrations: o PostgREST lê o schema ao iniciar.
  await docker(
    ...comum, "--name", `${ROTULO}-api`, "-p", "127.0.0.1::3000",
    "-e", `PGRST_DB_URI=host=${ROTULO}-banco user=authenticator password=${senha} dbname=postgres`,
    "-e", "PGRST_DB_SCHEMAS=public",
    "-e", "PGRST_DB_ANON_ROLE=anon",
    "-e", `PGRST_DB_MAX_ROWS=${MAX_LINHAS}`,
    "-e", `PGRST_JWT_SECRET=${segredoJwt}`,
    IMAGEM_POSTGREST,
  );
  const urlPostgrest = `http://127.0.0.1:${await portaDe(`${ROTULO}-api`, 3000)}`;
  await esperar("O PostgREST", async () => {
    // 503 enquanto carrega o schema.
    const r = await fetch(urlPostgrest);
    if (r.status >= 500) throw new Error(String(r.status));
  });
  return { conexao, urlPostgrest };
}
