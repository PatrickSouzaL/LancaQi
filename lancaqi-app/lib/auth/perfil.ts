import "server-only";

import type { createClient } from "@/lib/supabase/server";
import type { StatusAcesso } from "@/lib/types";

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;

/**
 * Papel e status do usuário recém-autenticado, lidos com o mesmo client que
 * acabou de gravar a sessão. `null` quando não há linha em `usuarios`.
 */
export async function lerPerfilAcesso(
  supabase: SupabaseServerClient,
  userId: string,
): Promise<{ is_admin: boolean; status_acesso: StatusAcesso } | null> {
  const { data, error } = await supabase
    .from("usuarios")
    .select("is_admin, status_acesso")
    .eq("id", userId)
    .single();

  if (error || !data) {
    console.error(`lerPerfilAcesso: perfil ausente (user=${userId}).`, error?.message);
    return null;
  }
  return data as { is_admin: boolean; status_acesso: StatusAcesso };
}
