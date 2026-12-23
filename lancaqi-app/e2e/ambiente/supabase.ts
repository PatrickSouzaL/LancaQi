import { createHmac, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { createServer, request, type IncomingMessage, type Server, type ServerResponse } from "node:http";

import { Pool } from "pg";

import { CHAVE_ANONIMA, PORTA_SUPABASE } from "./constantes";
import type { Banco } from "./banco";

/**
 * Faz as vezes do endereço público do Supabase: `/rest/v1` segue para o PostgREST e
 * `/auth/v1` é um Auth mínimo, só com o que o app usa em login por senha, cadastro, links de
 * e-mail, troca de senha e saída. OAuth fica de fora. Os e-mails vão para `auth.emails`.
 *
 * As respostas e os códigos de erro seguem os do Supabase Auth, porque o app decide por eles.
 */

const VALIDADE_S = 3600;

interface UsuarioAuth {
  id: string;
  email: string;
  senha: string | null;
  raw_user_meta_data: Record<string, unknown> | null;
  email_confirmed_at: Date | null;
  created_at: Date;
}

interface Sessao {
  id: string;
  usuarioId: string;
  renovacao: string;
}

class ErroAuth extends Error {
  constructor(
    readonly status: number,
    readonly codigo: string,
  ) {
    super(codigo);
  }
}

const b64 = (texto: string) => Buffer.from(texto).toString("base64url");

export async function subirSupabase(banco: Banco, segredoJwt: string): Promise<Server> {
  const pool = new Pool({ ...banco.conexao, max: 5 });
  const sessoes = new Map<string, Sessao>();

  const assinar = (conteudo: string) =>
    createHmac("sha256", segredoJwt).update(conteudo).digest("base64url");

  function emitirJwt(claims: object): string {
    const conteudo = `${b64(JSON.stringify({ alg: "HS256", typ: "JWT" }))}.${b64(JSON.stringify(claims))}`;
    return `${conteudo}.${assinar(conteudo)}`;
  }

  /** Sessão do token, conferindo assinatura, validade e se ela ainda não foi encerrada. */
  function sessaoDe(req: IncomingMessage): Sessao {
    const token = req.headers.authorization?.replace(/^Bearer /, "") ?? "";
    const [cabecalho, corpo, assinatura = ""] = token.split(".");
    const esperada = Buffer.from(assinar(`${cabecalho}.${corpo}`));
    const recebida = Buffer.from(assinatura);
    if (esperada.length !== recebida.length || !timingSafeEqual(esperada, recebida)) {
      throw new ErroAuth(403, "bad_jwt");
    }
    const claims = JSON.parse(Buffer.from(corpo, "base64url").toString()) as {
      exp: number;
      session_id: string;
    };
    if (claims.exp < Date.now() / 1000) throw new ErroAuth(403, "bad_jwt");
    const sessao = sessoes.get(claims.session_id);
    if (!sessao) throw new ErroAuth(403, "session_not_found");
    return sessao;
  }

  async function buscar(coluna: "id" | "email", valor: string): Promise<UsuarioAuth | undefined> {
    const r = await pool.query<UsuarioAuth>(`SELECT * FROM auth.users WHERE ${coluna} = $1`, [valor]);
    return r.rows[0];
  }

  const publico = (u: UsuarioAuth) => ({
    id: u.id,
    aud: "authenticated",
    role: "authenticated",
    email: u.email,
    email_confirmed_at: u.email_confirmed_at,
    app_metadata: { provider: "email", providers: ["email"] },
    user_metadata: u.raw_user_meta_data ?? {},
    identities: [],
    created_at: u.created_at,
  });

  function responderSessao(u: UsuarioAuth, id: string = randomUUID()) {
    const agora = Math.floor(Date.now() / 1000);
    const renovacao = randomBytes(16).toString("hex");
    sessoes.set(id, { id, usuarioId: u.id, renovacao });
    return {
      access_token: emitirJwt({
        sub: u.id,
        aud: "authenticated",
        role: "authenticated",
        email: u.email,
        session_id: id,
        iat: agora,
        exp: agora + VALIDADE_S,
      }),
      token_type: "bearer",
      expires_in: VALIDADE_S,
      expires_at: agora + VALIDADE_S,
      refresh_token: renovacao,
      user: publico(u),
    };
  }

  /** Um link novo invalida o anterior do mesmo tipo, como no Supabase. */
  async function enviarEmail(email: string, tipo: "signup" | "recovery") {
    await pool.query("UPDATE auth.emails SET usado = true WHERE email = $1 AND tipo = $2", [email, tipo]);
    await pool.query("INSERT INTO auth.emails (email, tipo, token_hash) VALUES ($1, $2, $3)", [
      email,
      tipo,
      randomBytes(28).toString("hex"),
    ]);
  }

  type Corpo = Record<string, string> & { data?: Record<string, unknown> };
  type Rota = (corpo: Corpo, req: IncomingMessage, query: URLSearchParams) => Promise<unknown>;

  const rotas: Record<string, Rota> = {
    "POST /token": async (corpo, _req, query) => {
      if (query.get("grant_type") === "refresh_token") {
        const sessao = [...sessoes.values()].find((s) => s.renovacao === corpo.refresh_token);
        const usuario = sessao && (await buscar("id", sessao.usuarioId));
        if (!usuario) throw new ErroAuth(400, "refresh_token_not_found");
        return responderSessao(usuario, sessao.id);
      }
      if (query.get("grant_type") !== "password") throw new ErroAuth(400, "validation_failed");
      const usuario = await buscar("email", corpo.email);
      if (!usuario?.senha || usuario.senha !== corpo.password) {
        throw new ErroAuth(400, "invalid_credentials");
      }
      if (!usuario.email_confirmed_at) throw new ErroAuth(400, "email_not_confirmed");
      return responderSessao(usuario);
    },

    "POST /signup": async (corpo) => {
      const existente = await buscar("email", corpo.email);
      // Conta confirmada: resposta de cadastro normal, com id inventado e sem e-mail.
      if (existente?.email_confirmed_at) return { ...publico(existente), id: randomUUID() };
      const usuario =
        existente ??
        (
          await pool.query<UsuarioAuth>(
            `INSERT INTO auth.users (email, senha, raw_user_meta_data, raw_app_meta_data, email_confirmed_at)
             VALUES ($1, $2, $3, '{"provider":"email"}', NULL) RETURNING *`,
            [corpo.email, corpo.password, JSON.stringify(corpo.data ?? {})],
          )
        ).rows[0];
      await enviarEmail(usuario.email, "signup");
      return publico(usuario);
    },

    "POST /resend": async (corpo) => {
      const usuario = await buscar("email", corpo.email);
      if (usuario && !usuario.email_confirmed_at) await enviarEmail(usuario.email, "signup");
      return {};
    },

    "POST /recover": async (corpo) => {
      const usuario = await buscar("email", corpo.email);
      if (usuario) await enviarEmail(usuario.email, "recovery");
      return {};
    },

    "POST /verify": async (corpo) => {
      const tipo = corpo.type === "email" ? "signup" : corpo.type;
      const { rows } = await pool.query<{ email: string }>(
        "UPDATE auth.emails SET usado = true WHERE token_hash = $1 AND tipo = $2 AND NOT usado RETURNING email",
        [corpo.token_hash, tipo],
      );
      if (rows.length === 0) throw new ErroAuth(403, "otp_expired");
      const r = await pool.query<UsuarioAuth>(
        "UPDATE auth.users SET email_confirmed_at = COALESCE(email_confirmed_at, now()) WHERE email = $1 RETURNING *",
        [rows[0].email],
      );
      return responderSessao(r.rows[0]);
    },

    "GET /user": async (_corpo, req) => publico((await buscar("id", sessaoDe(req).usuarioId))!),

    "PUT /user": async (corpo, req) => {
      const usuario = (await buscar("id", sessaoDe(req).usuarioId))!;
      if (usuario.senha === corpo.password) throw new ErroAuth(422, "same_password");
      await pool.query("UPDATE auth.users SET senha = $1 WHERE id = $2", [corpo.password, usuario.id]);
      return publico(usuario);
    },

    "POST /logout": async (_corpo, req, query) => {
      const atual = sessaoDe(req);
      const escopo = query.get("scope") ?? "global";
      for (const s of [...sessoes.values()]) {
        if (s.usuarioId !== atual.usuarioId) continue;
        if (escopo === "local" && s.id !== atual.id) continue;
        if (escopo === "others" && s.id === atual.id) continue;
        sessoes.delete(s.id);
      }
      return null;
    },
  };

  function responder(res: ServerResponse, status: number, corpo: unknown) {
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(corpo === null ? undefined : JSON.stringify(corpo));
  }

  async function atenderAuth(req: IncomingMessage, res: ServerResponse, url: URL) {
    const chave = `${req.method} ${url.pathname.slice("/auth/v1".length)}`;
    try {
      const rota = rotas[chave];
      // Rota nova no app precisa entrar aqui: falhar alto evita um teste que passa à toa.
      if (!rota) throw new Error(`Auth simulado sem a rota ${chave}.`);
      let bruto = "";
      for await (const parte of req) bruto += parte;
      const corpo = await rota(bruto ? (JSON.parse(bruto) as Corpo) : ({} as Corpo), req, url.searchParams);
      responder(res, corpo === null ? 204 : 200, corpo);
    } catch (erro) {
      if (!(erro instanceof ErroAuth)) console.error(erro);
      const { status, codigo } = erro instanceof ErroAuth ? erro : new ErroAuth(500, "unexpected_failure");
      responder(res, status, { code: status, error_code: codigo, msg: codigo });
    }
  }

  function repassar(req: IncomingMessage, res: ServerResponse) {
    const headers = { ...req.headers };
    // Sem sessão, o cliente manda a chave anônima, que no Supabase é trocada pelo papel `anon`.
    if (headers.authorization === `Bearer ${CHAVE_ANONIMA}`) delete headers.authorization;
    const destino = request(
      banco.urlPostgrest + req.url!.slice("/rest/v1".length),
      { method: req.method, headers },
      (resposta) => {
        res.writeHead(resposta.statusCode!, resposta.headers);
        resposta.pipe(res);
      },
    );
    destino.on("error", () => {
      if (res.headersSent) res.destroy();
      else responder(res, 502, { message: "PostgREST fora do ar" });
    });
    req.pipe(destino);
  }

  const servidor = createServer((req, res) => {
    const url = new URL(req.url!, "http://interno");
    if (req.headers.apikey !== CHAVE_ANONIMA) responder(res, 401, { message: "apikey ausente" });
    else if (url.pathname.startsWith("/rest/v1/")) repassar(req, res);
    else if (url.pathname.startsWith("/auth/v1/")) void atenderAuth(req, res, url);
    else responder(res, 404, { message: "rota desconhecida" });
  });
  servidor.on("close", () => void pool.end());
  await new Promise<void>((ok, falha) => {
    servidor.once("error", falha).listen(PORTA_SUPABASE, "127.0.0.1", ok);
  });
  return servidor;
}
