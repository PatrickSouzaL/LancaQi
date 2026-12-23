import { NextResponse } from "next/server";

import { destinoPosLogin, rotaComConvite } from "@/lib/auth/destino";
import type { CodigoErroLogin } from "@/lib/auth/mensagens";
import { lerAcesso } from "@/lib/auth/perfil";
import { createClient } from "@/lib/supabase/server";
import { resolverBaseURL } from "@/lib/url";

/**
 * Callback OAuth (padrão @supabase/ssr): troca o `code` por uma sessão e roteia
 * pelo vínculo no banco: sem empresa, onboarding; com empresa, a área do papel. Um
 * deep-link prévio (`next`, setado pelo proxy) só é honrado se for um convite ou passar
 * por `destinoSeguro`.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const base = resolverBaseURL(request);
  const next = searchParams.get("next") ?? searchParams.get("redirectTo");
  // Quem veio de um convite não o perde ao cancelar no provedor.
  const falhar = (codigo: CodigoErroLogin) =>
    NextResponse.redirect(`${base}${rotaComConvite("/login", next, codigo)}`);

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

  const acesso = await lerAcesso(supabase, data.user.id);
  return NextResponse.redirect(`${base}${destinoPosLogin(acesso, next)}`);
}
