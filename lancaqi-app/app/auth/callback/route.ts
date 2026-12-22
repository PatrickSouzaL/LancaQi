import { NextResponse } from "next/server";

import { destinoPosLogin } from "@/lib/auth/destino";
import type { CodigoErroLogin } from "@/lib/auth/mensagens";
import { lerPerfilAcesso } from "@/lib/auth/perfil";
import { createClient } from "@/lib/supabase/server";
import { resolverBaseURL } from "@/lib/url";

/**
 * Callback OAuth (padrão @supabase/ssr): troca o `code` por uma sessão e roteia
 * pelo perfil no banco. Conta pendente ou bloqueada vai para a tela de espera;
 * liberada vai para a área do papel. Um deep-link prévio (`next`, setado pelo
 * proxy) só é honrado se passar por `destinoSeguro`.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const base = resolverBaseURL(request);
  const falhar = (codigo: CodigoErroLogin) =>
    NextResponse.redirect(`${base}/login?error=${codigo}`);

  const code = searchParams.get("code");
  if (!code) {
    // O Supabase devolve o motivo na query (ex.: cadastros fechados no painel).
    return falhar(
      searchParams.get("error_code") === "signup_disabled"
        ? "cadastro_fechado"
        : "auth_callback",
    );
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error || !data.user) {
    console.error("Falha ao trocar code por sessão:", error?.message);
    return falhar("auth_callback");
  }

  const perfil = await lerPerfilAcesso(supabase, data.user.id);
  if (!perfil) return falhar("perfil_ausente");

  const next = searchParams.get("next") ?? searchParams.get("redirectTo");
  return NextResponse.redirect(`${base}${destinoPosLogin(perfil, next)}`);
}
