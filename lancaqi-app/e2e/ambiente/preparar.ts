import { spawn, type ChildProcess } from "node:child_process";
import { randomBytes } from "node:crypto";
import { closeSync, existsSync, openSync } from "node:fs";
import type { Server } from "node:http";
import { connect } from "node:net";
import path from "node:path";

import { derrubarBanco, esperar, subirBanco } from "./banco";
import {
  CHAVE_ANONIMA,
  PASTA_BUILD,
  PORTA_APP,
  PORTA_SUPABASE,
  URL_APP,
  URL_SUPABASE,
} from "./constantes";
import { subirSupabase } from "./supabase";

const RAIZ = path.resolve(__dirname, "../..");
const NEXT = path.join(RAIZ, "node_modules/next/dist/bin/next");

/**
 * Variáveis do app em teste. As do processo valem mais que qualquer `.env*`: mesmo com um
 * `.env.local` de produção na pasta, o build e o servidor só conhecem o ambiente fictício.
 */
const AMBIENTE: NodeJS.ProcessEnv = {
  ...process.env,
  NODE_ENV: "production",
  NEXT_TELEMETRY_DISABLED: "1",
  NEXT_DIST_DIR: PASTA_BUILD,
  NEXT_PUBLIC_SUPABASE_URL: URL_SUPABASE,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: CHAVE_ANONIMA,
  NEXT_PUBLIC_SITE_URL: URL_APP,
  NEXT_PUBLIC_AUTH_AZURE_ENABLED: "true",
};

const portaEmUso = (porta: number) =>
  new Promise<boolean>((resolve) => {
    const s = connect(porta, "localhost");
    s.once("connect", () => {
      s.destroy();
      resolve(true);
    }).once("error", () => resolve(false));
  });

async function compilar(): Promise<void> {
  if (process.env.E2E_REUSAR_BUILD === "1" && existsSync(path.join(RAIZ, PASTA_BUILD, "BUILD_ID"))) {
    return;
  }
  const processo = spawn(process.execPath, [NEXT, "build"], { cwd: RAIZ, env: AMBIENTE });
  let saida = "";
  processo.stdout.on("data", (d) => (saida += d));
  processo.stderr.on("data", (d) => (saida += d));
  const codigo = await new Promise((resolve) => processo.on("close", resolve));
  if (codigo !== 0) throw new Error(`O build falhou.\n${saida}`);
}

/** Os erros que o app registra vão para um arquivo: vários são esperados pelos testes. */
async function subirApp(): Promise<ChildProcess> {
  const log = path.join(RAIZ, PASTA_BUILD, "servidor.log");
  const arquivo = openSync(log, "w");
  const app = spawn(process.execPath, [NEXT, "start", "-H", "localhost", "-p", String(PORTA_APP)], {
    cwd: RAIZ,
    env: AMBIENTE,
    stdio: ["ignore", arquivo, arquivo],
  });
  closeSync(arquivo);
  await esperar(`O app (${log})`, async () => {
    if (!(await fetch(`${URL_APP}/robots.txt`)).ok) throw new Error("app fora do ar");
  });
  return app;
}

/** Sobe tudo antes dos testes e devolve o que desfaz tudo depois deles. */
export default async function preparar(): Promise<() => Promise<void>> {
  for (const porta of [PORTA_SUPABASE, PORTA_APP]) {
    if (await portaEmUso(porta)) {
      throw new Error(`A porta ${porta} está em uso. Há outra rodada dos testes de navegador aberta?`);
    }
  }

  let supabase: Server | undefined;
  let app: ChildProcess | undefined;
  const desfazer = async () => {
    app?.kill();
    supabase?.closeAllConnections();
    await new Promise<void>((ok) => (supabase ? supabase.close(() => ok()) : ok()));
    await derrubarBanco();
  };

  try {
    const segredoJwt = randomBytes(32).toString("hex");
    // `allSettled`: se um falhar, o outro termina antes de a limpeza começar.
    const [banco, build] = await Promise.allSettled([subirBanco(segredoJwt), compilar()]);
    if (banco.status === "rejected") throw banco.reason;
    if (build.status === "rejected") throw build.reason;
    // Os processos dos testes herdam daqui.
    process.env.E2E_BANCO = JSON.stringify(banco.value.conexao);
    supabase = await subirSupabase(banco.value, segredoJwt);
    app = await subirApp();
  } catch (erro) {
    await desfazer().catch(() => {});
    throw erro;
  }
  return desfazer;
}
