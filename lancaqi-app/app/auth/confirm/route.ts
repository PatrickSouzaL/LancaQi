import { NextResponse } from "next/server";

import { destinoPosLogin } from "@/lib/auth/destino";
import type { CodigoErroLogin } from "@/lib/auth/mensagens";
import { lerPerfilAcesso } from "@/lib/auth/perfil";
import { marcarRecuperacao } from "@/lib/auth/recuperacao";
import { ConfirmacaoSchema } from "@/lib/auth/schemas";
import { createClient } from "@/lib/supabase/server";
import { resolverBaseURL } from "@/lib/url";

/**
 * Links dos e-mails do Supabase (confirmação de cadastro e recuperação de senha).
 * Verifica o `token_hash` no servidor e grava a sessão. O destino é decidido pelo
 * tipo do link e pelo perfil: nenhum destino é aceito da URL.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const base = resolverBaseURL(request);
  const falhar = (codigo: CodigoErroLogin) =>
    NextResponse.redirect(`${base}/login?error=${codigo}`);

  const parsed = ConfirmacaoSchema.safeParse({
    token_hash: searchParams.get("token_hash"),
    type: searchParams.get("type"),
  });
  if (!parsed.success) return falhar("link_invalido");

  const supabase = await createClient();
  const { data, error } = await supabase.auth.verifyOtp(parsed.data);
  if (error || !data.user) {
    console.error("Falha ao verificar link de e-mail:", error?.message);
    return falhar("link_invalido");
  }

  if (parsed.data.type === "recovery") {
    await marcarRecuperacao(data.user.id);
    return NextResponse.redirect(`${base}/redefinir-senha`);
  }

  const perfil = await lerPerfilAcesso(supabase, data.user.id);
  if (!perfil) return falhar("perfil_ausente");
  return NextResponse.redirect(`${base}${destinoPosLogin(perfil)}`);
}

/**
 * Sem este handler, o Next atenderia HEAD executando o GET, e um verificador de
 * links de e-mail consumiria o token de uso único antes da pessoa.
 */
export function HEAD() {
  return new Response(null, { status: 200 });
}
