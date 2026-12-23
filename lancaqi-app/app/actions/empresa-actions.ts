"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import type { AuthState } from "@/app/actions/auth-actions";
import { destinoPosLogin } from "@/lib/auth/destino";
import { lerAcesso } from "@/lib/auth/perfil";
import { rotaConvite, tokenDoTexto, tokenValido } from "@/lib/convites";
import { exigirConta } from "@/lib/data/guards";
import { mensagemDoBanco } from "@/lib/erros-banco";

/**
 * Empresa do usuário: criar, entrar por convite e trocar a ativa. As tabelas não têm
 * policy de escrita; tudo passa por funções do banco, que conferem conta, papel e
 * e-mail. Por isso basta `exigirConta()`: quem chega aqui pode ainda não ter empresa.
 */

const EmpresaSchema = z
  .string()
  .trim()
  .min(2, "Informe o nome da empresa.")
  .max(120, "Nome muito longo.");

const texto = (formData: FormData, campo: string): string => {
  const valor = formData.get(campo);
  return typeof valor === "string" ? valor : "";
};

/** Cria a empresa com taxas padrão e deixa quem criou como OWNER. */
export async function criarEmpresa(
  _anterior: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const ctx = await exigirConta();
  if (!ctx.ok) return ctx;

  const valores = { empresa: texto(formData, "empresa") };
  const parsed = EmpresaSchema.safeParse(valores.empresa);
  if (!parsed.success) {
    return { ok: false, fieldErrors: { empresa: parsed.error.issues[0].message }, valores };
  }

  const { error } = await ctx.supabase.rpc("criar_organizacao", { p_nome: parsed.data });
  if (error) {
    console.error("criarEmpresa: falha na RPC.", error.message);
    return {
      ok: false,
      error: mensagemDoBanco(error, "Não foi possível criar a empresa."),
      valores,
    };
  }

  revalidatePath("/", "layout");
  redirect("/admin/dashboard");
}

/** Leva ao convite a partir do link ou código colado no onboarding. */
export async function abrirConvite(
  _anterior: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const valores = { convite: texto(formData, "convite").slice(0, 500) };
  const token = tokenDoTexto(valores.convite);
  if (!token) {
    return {
      ok: false,
      fieldErrors: { convite: "Cole o link ou o código completo do convite." },
      valores,
    };
  }
  redirect(rotaConvite(token));
}

/**
 * Aceita o convite. Só por POST, a partir do botão: abrir o link (ou um leitor de
 * prévias abri-lo) não consome nada.
 */
export async function aceitarConvite(token: string): Promise<AuthState> {
  const ctx = await exigirConta();
  if (!ctx.ok) return ctx;
  if (typeof token !== "string" || !tokenValido(token)) {
    return { ok: false, error: "Convite inválido, expirado ou já utilizado." };
  }

  const { error } = await ctx.supabase.rpc("aceitar_convite", { p_token: token });
  if (error) {
    console.error("aceitarConvite: recusado.", error.message);
    return {
      ok: false,
      error: mensagemDoBanco(error, "Não foi possível aceitar o convite."),
    };
  }

  revalidatePath("/", "layout");
  redirect(destinoPosLogin(await lerAcesso(ctx.supabase, ctx.userId)));
}

/**
 * Troca a empresa ativa. O banco recusa uma empresa da qual a pessoa não faz parte; a
 * recusa volta para a tela, que segue na empresa atual.
 */
export async function trocarEmpresa(
  formData: FormData,
): Promise<{ ok: false; error: string } | void> {
  const ctx = await exigirConta();
  if (!ctx.ok) redirect("/login");

  const id = z.uuid().safeParse(formData.get("id"));
  if (!id.success) return { ok: false, error: "Empresa inválida." };

  const { error } = await ctx.supabase.rpc("definir_organizacao_ativa", {
    p_organizacao_id: id.data,
  });
  revalidatePath("/", "layout");
  if (error) {
    console.error("trocarEmpresa: recusada.", error.message);
    return {
      ok: false,
      error: mensagemDoBanco(error, "Não foi possível trocar de empresa."),
    };
  }

  redirect(destinoPosLogin(await lerAcesso(ctx.supabase, ctx.userId)));
}
