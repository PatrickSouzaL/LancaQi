import "server-only";

import { cookies } from "next/headers";

import type { createClient } from "@/lib/supabase/server";

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;

/** Cookies da sessão, que pode estar fatiada em `.0`, `.1` etc. */
const COOKIE_SESSAO = /^sb-.+-auth-token/;

/**
 * Encerra a sessão e garante que ela saia deste navegador. Quando o Supabase Auth está
 * fora do ar ou recusa por limite, `signOut()` devolve erro sem apagar os cookies, e quem
 * abrisse o painel em seguida entraria direto na conta. Só em Server Action ou Route
 * Handler, onde dá para gravar cookies.
 */
export async function encerrarSessaoLocal(
  supabase: SupabaseServerClient,
  scope: "global" | "local",
): Promise<void> {
  const { error } = await supabase.auth.signOut({ scope });
  if (!error) return;
  console.error("encerrarSessaoLocal: revogação remota falhou.", error.code ?? error.name);
  const jar = await cookies();
  for (const { name } of jar.getAll()) {
    if (COOKIE_SESSAO.test(name)) jar.delete(name);
  }
}
