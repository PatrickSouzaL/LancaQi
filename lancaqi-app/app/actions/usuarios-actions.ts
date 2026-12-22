"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { exigirAdmin } from "@/lib/data/guards";

const AcessoSchema = z.object({
  id: z.uuid("Identificador inválido."),
  status: z.enum(["APROVADO", "BLOQUEADO"]),
});

export type DefinirAcessoState = { ok: true } | { ok: false; error: string };

/**
 * Libera ou bloqueia uma conta. A escrita passa pela função
 * `definir_acesso_usuario` do banco, que confere `is_admin()`, recusa contas de
 * administrador e altera só as colunas de acesso: `usuarios` não tem policy de
 * UPDATE, para proteger `is_admin`.
 */
export async function definirAcesso(
  id: string,
  status: "APROVADO" | "BLOQUEADO",
): Promise<DefinirAcessoState> {
  const ctx = await exigirAdmin();
  if (!ctx.ok) return ctx;

  const parsed = AcessoSchema.safeParse({ id, status });
  if (!parsed.success) return { ok: false, error: "Dados inválidos." };

  const { error } = await ctx.supabase.rpc("definir_acesso_usuario", {
    p_usuario_id: parsed.data.id,
    p_status: parsed.data.status,
  });
  if (error) {
    console.error("definirAcesso: falha na RPC.", error.message);
    return { ok: false, error: "Não foi possível alterar o acesso desta conta." };
  }

  revalidatePath("/admin/usuarios");
  return { ok: true };
}
