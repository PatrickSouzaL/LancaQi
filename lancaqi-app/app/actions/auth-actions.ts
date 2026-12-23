"use server";

import { redirect } from "next/navigation";
import type { z } from "zod";

import { destinoPosLogin } from "@/lib/auth/destino";
import { lerAcesso } from "@/lib/auth/perfil";
import { limparRecuperacao, recuperacaoAtiva } from "@/lib/auth/recuperacao";
import { guardarConvite } from "@/lib/auth/retorno";
import {
  CadastroSchema,
  EntrarSchema,
  RecuperacaoSchema,
  RedefinirSchema,
} from "@/lib/auth/schemas";
import { createClient } from "@/lib/supabase/server";

/**
 * Server Actions de autenticação. São endpoints públicos: toda entrada passa por
 * Zod e nenhuma resposta revela se um e-mail tem conta (CWE-204). O motivo real
 * vai só para o log, sem e-mail nem senha.
 */
export type AuthState =
  | { ok: true; message: string }
  | {
      ok: false;
      error?: string;
      fieldErrors?: Record<string, string>;
      /** Devolvidos para o formulário não perder o que foi digitado. Nunca a senha. */
      valores?: Partial<Record<"nome" | "email" | "empresa" | "convite", string>>;
    }
  | null;

const ERRO_CAMPOS = "Verifique os campos do formulário.";
const ERRO_LIMITE = "Muitas tentativas. Aguarde alguns minutos e tente de novo.";
const ERRO_CONEXAO = "Serviço indisponível no momento. Tente novamente.";

function fieldErrorsDe(error: z.ZodError): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    fieldErrors[String(issue.path[0] ?? "form")] ??= issue.message;
  }
  return fieldErrors;
}

const texto = (formData: FormData, campo: string): string => {
  const valor = formData.get(campo);
  return typeof valor === "string" ? valor : "";
};

/** Falha de rede ou indisponibilidade: independe da conta, então pode ser dita. */
const ehFalhaDeConexao = (erro: { name: string }) =>
  erro.name === "AuthRetryableFetchError";

/** Login com e-mail e senha. */
export async function entrarComSenha(
  _anterior: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const valores = { email: texto(formData, "email") };
  const parsed = EntrarSchema.safeParse({
    email: valores.email,
    senha: texto(formData, "senha"),
  });
  if (!parsed.success) {
    return {
      ok: false,
      error: ERRO_CAMPOS,
      fieldErrors: fieldErrorsDe(parsed.error),
      valores,
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.senha,
  });

  if (error) {
    console.error("entrarComSenha: login recusado.", error.code ?? error.name);
    if (ehFalhaDeConexao(error)) return { ok: false, error: ERRO_CONEXAO, valores };
    if (error.status === 429) return { ok: false, error: ERRO_LIMITE, valores };
    // Mesma resposta para senha errada, conta inexistente ou não confirmada.
    return {
      ok: false,
      error: "E-mail ou senha incorretos, ou e-mail ainda não confirmado.",
      valores,
    };
  }

  const acesso = await lerAcesso(supabase, data.user.id);
  redirect(destinoPosLogin(acesso, texto(formData, "next")));
}

/**
 * Cadastro com e-mail e senha. A conta nasce sem empresa pelo trigger
 * `handle_new_user()`; daqui só sai o nome como metadado. Um convite em `next` é
 * guardado até a confirmação do e-mail.
 */
export async function cadastrar(
  _anterior: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const valores = { nome: texto(formData, "nome"), email: texto(formData, "email") };
  const parsed = CadastroSchema.safeParse({
    ...valores,
    senha: texto(formData, "senha"),
    confirmacao: texto(formData, "confirmacao"),
  });
  if (!parsed.success) {
    return {
      ok: false,
      error: ERRO_CAMPOS,
      fieldErrors: fieldErrorsDe(parsed.error),
      valores,
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.senha,
    options: { data: { full_name: parsed.data.nome } },
  });

  if (error) {
    console.error("cadastrar: cadastro não concluído.", error.code ?? error.name);
    // Só motivos que independem de o e-mail já ter conta chegam ao usuário.
    if (ehFalhaDeConexao(error)) return { ok: false, error: ERRO_CONEXAO, valores };
    if (error.code === "signup_disabled" || error.code === "email_provider_disabled") {
      return {
        ok: false,
        error: "Novos cadastros estão fechados no momento. Tente mais tarde.",
        valores,
      };
    }
    if (error.code === "weak_password") {
      return {
        ok: false,
        error: ERRO_CAMPOS,
        fieldErrors: { senha: "Senha fraca ou já vazada. Escolha outra." },
        valores,
      };
    }
    if (error.code === "over_request_rate_limit") {
      return { ok: false, error: ERRO_LIMITE, valores };
    }
  } else if (data.session) {
    // Sessão imediata significa "Confirm email" desligado no Supabase, o que abre
    // espaço para pre-account takeover. Não mantemos a sessão.
    console.error("cadastrar: confirmação de e-mail está DESLIGADA no Supabase.");
    await supabase.auth.signOut({ scope: "local" });
  }

  // Também quando o cadastro falhou: a resposta não pode variar com a conta.
  await guardarConvite(texto(formData, "next"));

  return {
    ok: true,
    message:
      "Se o e-mail puder ser usado, você receberá um link para confirmar a conta. Confira também o spam. Já tem conta? Entre ou recupere a senha.",
  };
}

/** Pede o link de recuperação. A resposta é idêntica exista ou não a conta. */
export async function solicitarRecuperacao(
  _anterior: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const valores = { email: texto(formData, "email") };
  const parsed = RecuperacaoSchema.safeParse(valores);
  if (!parsed.success) {
    return {
      ok: false,
      error: ERRO_CAMPOS,
      fieldErrors: fieldErrorsDe(parsed.error),
      valores,
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email);
  if (error) {
    console.error("solicitarRecuperacao: falha no envio.", error.code ?? error.name);
    if (ehFalhaDeConexao(error)) return { ok: false, error: ERRO_CONEXAO, valores };
  }

  return {
    ok: true,
    message:
      "Se houver uma conta com este e-mail, você receberá um link para criar uma nova senha. Confira também o spam.",
  };
}

/** Grava a nova senha. Exige sessão aberta por um link de recuperação. */
export async function redefinirSenha(
  _anterior: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const parsed = RedefinirSchema.safeParse({
    senha: texto(formData, "senha"),
    confirmacao: texto(formData, "confirmacao"),
  });
  if (!parsed.success) {
    return { ok: false, error: ERRO_CAMPOS, fieldErrors: fieldErrorsDe(parsed.error) };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !(await recuperacaoAtiva(user.id))) {
    redirect("/login?error=link_invalido");
  }

  const { error } = await supabase.auth.updateUser({ password: parsed.data.senha });
  if (error) {
    console.error("redefinirSenha: falha.", error.code ?? error.name);
    if (error.code === "same_password") {
      return { ok: false, fieldErrors: { senha: "Use uma senha diferente da atual." } };
    }
    if (error.code === "weak_password") {
      return {
        ok: false,
        fieldErrors: { senha: "Senha fraca ou já vazada. Escolha outra." },
      };
    }
    return { ok: false, error: "Não foi possível salvar a senha. Peça um novo link." };
  }

  // Quem estivesse usando a conta com a senha antiga perde o acesso.
  const { error: erroSessoes } = await supabase.auth.signOut({ scope: "others" });
  if (erroSessoes) {
    console.error("redefinirSenha: outras sessões não encerradas.", erroSessoes.message);
  }
  await limparRecuperacao();

  redirect(destinoPosLogin(await lerAcesso(supabase, user.id)));
}

/**
 * Encerra a sessão do usuário (admin ou analista) e volta ao login.
 *
 * `signOut()` limpa os cookies da sessão — em Server Actions há resposta para
 * mutar, então o `setAll` do `createClient` grava sem lançar (ao contrário de
 * um Server Component). O `redirect` precisa ficar FORA de try/catch porque
 * sinaliza via throw de `NEXT_REDIRECT`.
 */
export async function sair(): Promise<void> {
  const supabase = await createClient();

  const { error } = await supabase.auth.signOut();
  if (error) {
    // Mesmo se a revogação remota falhar, seguimos para o login: os cookies
    // locais são removidos e a sessão deixa de ser válida no próximo getUser().
    console.error("sair: falha ao encerrar a sessão.", error.message);
  }

  redirect("/login");
}
