"use server";

import type { AuthError } from "@supabase/supabase-js";
import { redirect, RedirectType } from "next/navigation";
import type { z } from "zod";

import { destinoPosLogin, rotaComConvite } from "@/lib/auth/destino";
import { lerAcesso } from "@/lib/auth/perfil";
import {
  limparRecuperacao,
  marcarRecuperacao,
  recuperacaoAtiva,
} from "@/lib/auth/recuperacao";
import { guardarConvite, retirarConvite } from "@/lib/auth/retorno";
import {
  CadastroSchema,
  ConfirmacaoSchema,
  EntrarSchema,
  RecuperacaoSchema,
  RedefinirSchema,
} from "@/lib/auth/schemas";
import { encerrarSessaoLocal } from "@/lib/auth/sessao";
import { createClient } from "@/lib/supabase/server";

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;

/**
 * Server Actions de autenticação. São endpoints públicos: toda entrada passa por
 * Zod e nenhuma resposta revela se um e-mail tem conta (CWE-204). O motivo real
 * vai só para o log, sem e-mail nem senha.
 */
export type AuthState =
  /** Pedido aceito. Não diz se um e-mail foi enviado; `email` é só o que foi digitado. */
  | { ok: true; email: string }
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

/** Falha de rede ou serviço fora do ar. Só onde a resposta não depende da conta. */
const ehFalhaDeConexao = (erro: AuthError) => erro.name === "AuthRetryableFetchError";

/**
 * Versão para as ações que enviam e-mail: o erro 5xx de um SMTP fora do ar tem o mesmo
 * nome, mas só acontece quando o provedor tentou enviar, e isso revelaria a conta.
 */
const semResposta = (erro: AuthError) => ehFalhaDeConexao(erro) && !erro.status;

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
    if (semResposta(error)) return { ok: false, error: ERRO_CONEXAO, valores };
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
    await encerrarSessaoLocal(supabase, "local");
  }

  // Também quando o cadastro falhou: a resposta não pode variar com a conta.
  await guardarConvite(texto(formData, "next"));
  return { ok: true, email: parsed.data.email };
}

/**
 * Pede um e-mail com link. Todo desfecho que dependa de a conta existir, inclusive falha
 * ou limite de envio, dá a mesma resposta. Um convite em `next` espera a volta pelo link.
 */
async function pedirEmail(
  origem: string,
  formData: FormData,
  enviar: (
    supabase: SupabaseServerClient,
    email: string,
  ) => Promise<{ error: AuthError | null }>,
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

  const { error } = await enviar(await createClient(), parsed.data.email);
  if (error) {
    console.error(`${origem}: falha no envio.`, error.code ?? error.name);
    if (semResposta(error)) return { ok: false, error: ERRO_CONEXAO, valores };
    if (error.code === "over_request_rate_limit") {
      return { ok: false, error: ERRO_LIMITE, valores };
    }
  }

  await guardarConvite(texto(formData, "next"));
  return { ok: true, email: parsed.data.email };
}

/** Pede o link de recuperação. A resposta é idêntica exista ou não a conta. */
export async function solicitarRecuperacao(
  _anterior: AuthState,
  formData: FormData,
): Promise<AuthState> {
  return pedirEmail("solicitarRecuperacao", formData, (supabase, email) =>
    supabase.auth.resetPasswordForEmail(email),
  );
}

/** Pede de novo o link de confirmação do cadastro, com a mesma resposta uniforme. */
export async function reenviarConfirmacao(
  _anterior: AuthState,
  formData: FormData,
): Promise<AuthState> {
  return pedirEmail("reenviarConfirmacao", formData, (supabase, email) =>
    supabase.auth.resend({ type: "signup", email }),
  );
}

/**
 * Conclui um link de e-mail do Supabase (confirmação de cadastro ou recuperação de senha).
 * Só por POST, a partir do botão: um verificador de links que abra a página não consome o
 * token de uso único. O destino sai do tipo do link e do vínculo, nunca da URL; o convite
 * volta pelo cookie gravado no pedido.
 */
export async function confirmarLink(tokenHash: string, tipo: string): Promise<AuthState> {
  const parsed = ConfirmacaoSchema.safeParse({ token_hash: tokenHash, type: tipo });
  if (!parsed.success) redirect(rotaComConvite("/login", null, "link_invalido"));

  const supabase = await createClient();
  const { data, error } = await supabase.auth.verifyOtp(parsed.data);
  if (error) {
    console.error("confirmarLink: link recusado.", error.code ?? error.name);
    if (ehFalhaDeConexao(error)) return { ok: false, error: ERRO_CONEXAO };
    if (error.status === 429) return { ok: false, error: ERRO_LIMITE };
  }

  // `replace` tira do histórico a URL com o token.
  const convite = await retirarConvite();
  if (error || !data.user) {
    redirect(rotaComConvite("/login", convite, "link_invalido"), RedirectType.replace);
  }
  if (parsed.data.type === "recovery") {
    await marcarRecuperacao(data.user.id);
    redirect(rotaComConvite("/redefinir-senha", convite), RedirectType.replace);
  }
  redirect(
    destinoPosLogin(await lerAcesso(supabase, data.user.id), convite),
    RedirectType.replace,
  );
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

  const next = texto(formData, "next");
  const supabase = await createClient();
  const {
    data: { user },
    error: erroSessao,
  } = await supabase.auth.getUser();
  if (erroSessao && ehFalhaDeConexao(erroSessao)) return { ok: false, error: ERRO_CONEXAO };
  if (!user || !(await recuperacaoAtiva(user.id))) {
    redirect(rotaComConvite("/login", next, "link_invalido"));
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
    if (ehFalhaDeConexao(error)) return { ok: false, error: ERRO_CONEXAO };
    if (error.status === 429) return { ok: false, error: ERRO_LIMITE };
    return { ok: false, error: "Não foi possível salvar a senha. Peça um novo link." };
  }

  // Quem estivesse usando a conta com a senha antiga perde o acesso.
  const { error: erroSessoes } = await supabase.auth.signOut({ scope: "others" });
  if (erroSessoes) {
    console.error("redefinirSenha: outras sessões não encerradas.", erroSessoes.message);
  }
  await limparRecuperacao();

  redirect(destinoPosLogin(await lerAcesso(supabase, user.id), next));
}

/**
 * Encerra a sessão do usuário (admin ou analista) e volta ao login. Se a revogação remota
 * falhar, a sessão sai ao menos deste navegador.
 */
export async function sair(): Promise<void> {
  await encerrarSessaoLocal(await createClient(), "global");
  redirect("/login");
}
