import "server-only";

import { temAcesso } from "@/lib/auth/destino";
import { createClient } from "@/lib/supabase/server";
import type { StatusAcesso } from "@/lib/types";

/**
 * Guards de autorização para Server Actions e Route Handlers.
 *
 * Centralizam o padrão `getUser()` → checagem em `usuarios`. Retornam
 * (discriminado por `ok`) o client autenticado e o id do usuário, ou a mensagem
 * de erro para a action repassar ao cliente. A RLS continua sendo a barreira
 * final no banco; esta checagem é defesa em profundidade e dá feedback claro em
 * vez de um erro de RLS opaco.
 */

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;

/** Linha de `usuarios` mínima para a checagem de privilégio. */
interface PerfilRow {
  is_admin: boolean;
  status_acesso: StatusAcesso;
}

export type AcessoContext =
  | { ok: false; error: string }
  | { ok: true; supabase: SupabaseServerClient; userId: string; isAdmin: boolean };

/** Exige sessão válida de uma conta liberada (aprovada ou admin não bloqueado). */
export async function exigirAcesso(): Promise<AcessoContext> {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { ok: false, error: "Sessão expirada. Faça login novamente." };
  }

  const { data, error } = await supabase
    .from("usuarios")
    .select("is_admin, status_acesso")
    .eq("id", user.id)
    .single();

  const perfil = data as PerfilRow | null;
  if (error || !perfil || !temAcesso(perfil)) {
    console.error(
      `exigirAcesso: acesso negado (user=${user.id}, status=${perfil?.status_acesso}).`,
      error?.message,
    );
    return { ok: false, error: "Sua conta não está liberada para esta ação." };
  }

  return { ok: true, supabase, userId: user.id, isAdmin: perfil.is_admin };
}

/** Exige administrador não bloqueado. */
export async function exigirAdmin(): Promise<AcessoContext> {
  const ctx = await exigirAcesso();
  if (ctx.ok && !ctx.isAdmin) {
    console.error(`exigirAdmin: acesso negado (user=${ctx.userId}).`);
    return { ok: false, error: "Ação restrita a administradores." };
  }
  return ctx;
}
