"use server";

import { createHash, randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";

import { EmailSchema } from "@/lib/auth/schemas";
import { rotaConvite } from "@/lib/convites";
import { exigirAdmin } from "@/lib/data/guards";
import { mensagemDoBanco } from "@/lib/erros-banco";
import { getCanonicalBaseURL } from "@/lib/url";

/**
 * Equipe da empresa ativa. A escrita passa por funções do banco, que repetem a checagem
 * de papel: OWNER gerencia todos; ADMIN, só analistas.
 */

const ConviteSchema = z.object({
  email: EmailSchema,
  papel: z.enum(["ANALISTA", "ADMIN"], "Escolha o papel."),
});

export type CriarConviteState =
  | { ok: true; link: string; email: string; empresa: string }
  /** `email` devolve o que foi digitado, para o formulário não perdê-lo. */
  | { ok: false; error: string; email: string }
  | null;

export type EquipeState = { ok: true } | { ok: false; error: string };

/**
 * Gera o convite. O token só existe nesta resposta: o banco recebe o SHA-256 e define a
 * validade de 7 dias. Perdeu o link, gera-se outro, que substitui o anterior.
 */
export async function criarConvite(
  _anterior: CriarConviteState,
  formData: FormData,
): Promise<CriarConviteState> {
  const digitado = formData.get("email");
  const email = typeof digitado === "string" ? digitado : "";
  const falhar = (error: string) => ({ ok: false as const, error, email });

  const ctx = await exigirAdmin(formData.get("empresa"));
  if (!ctx.ok) return falhar(ctx.error);

  const parsed = ConviteSchema.safeParse({ email, papel: formData.get("papel") });
  if (!parsed.success) {
    return falhar(parsed.error.issues[0]?.message ?? "Dados inválidos.");
  }

  const token = randomBytes(32).toString("base64url");
  const { error } = await ctx.supabase.rpc("criar_convite", {
    p_organizacao_id: ctx.organizacaoId,
    p_email: parsed.data.email,
    p_role: parsed.data.papel,
    p_token_hash: createHash("sha256").update(token).digest("hex"),
  });
  if (error) {
    console.error("criarConvite: falha na RPC.", error.message);
    return falhar(mensagemDoBanco(error, "Não foi possível criar o convite."));
  }

  revalidatePath("/admin/equipe");
  // Sem URL canônica, a origem da própria requisição: o Next já a confere com o host.
  const base = getCanonicalBaseURL() ?? (await headers()).get("origin") ?? "";
  return {
    ok: true,
    link: `${base}${rotaConvite(token)}`,
    email: parsed.data.email,
    empresa: ctx.organizacaoNome,
  };
}

export async function revogarConvite(id: string, empresa: string): Promise<EquipeState> {
  const ctx = await exigirAdmin(empresa);
  if (!ctx.ok) return ctx;

  const parsed = z.uuid().safeParse(id);
  if (!parsed.success) return { ok: false, error: "Identificador inválido." };

  const { error } = await ctx.supabase.rpc("revogar_convite", { p_convite_id: parsed.data });
  if (error) {
    console.error("revogarConvite: falha na RPC.", error.message);
    // A recusa costuma ser lista desatualizada: o convite ou o vínculo já mudou.
    revalidatePath("/admin/equipe");
    return { ok: false, error: mensagemDoBanco(error, "Não foi possível revogar o convite.") };
  }

  revalidatePath("/admin/equipe");
  return { ok: true };
}

/** Desativa ou reativa um membro. O histórico de despesas não é tocado. */
export async function definirMembroAtivo(
  id: string,
  ativo: boolean,
  empresa: string,
): Promise<EquipeState> {
  const ctx = await exigirAdmin(empresa);
  if (!ctx.ok) return ctx;

  const parsed = z.object({ id: z.uuid(), ativo: z.boolean() }).safeParse({ id, ativo });
  if (!parsed.success) return { ok: false, error: "Dados inválidos." };

  const { error } = await ctx.supabase.rpc("definir_membro_ativo", {
    p_membro_id: parsed.data.id,
    p_ativo: parsed.data.ativo,
  });
  if (error) {
    console.error("definirMembroAtivo: falha na RPC.", error.message);
    revalidatePath("/admin/equipe");
    return { ok: false, error: mensagemDoBanco(error, "Não foi possível alterar o acesso.") };
  }

  revalidatePath("/admin/equipe");
  return { ok: true };
}
