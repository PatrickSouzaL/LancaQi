import "server-only";

import { ehGestor } from "@/lib/auth/papeis";
import { lerAcesso } from "@/lib/auth/perfil";
import { createClient } from "@/lib/supabase/server";
import type { PapelOrganizacao } from "@/lib/types";

/**
 * Guards de autorização para Server Actions e Route Handlers.
 *
 * Centralizam o padrão `getUser()` → empresa e papel em `membros_organizacao`.
 * Retornam (discriminado por `ok`) o client autenticado e o contexto, ou a mensagem de
 * erro para a action repassar. A RLS continua sendo a barreira final no banco; aqui é
 * defesa em profundidade, com feedback claro em vez de um erro de RLS opaco.
 *
 * Toda consulta de domínio deve filtrar ou gravar `organizacaoId`: a RLS libera todas as
 * empresas da pessoa, e só este valor diz em qual ela está trabalhando.
 */

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;

type Negado = { ok: false; error: string };

export type ContaContext =
  | Negado
  | { ok: true; supabase: SupabaseServerClient; userId: string };

export type AcessoContext =
  | Negado
  | {
      ok: true;
      supabase: SupabaseServerClient;
      userId: string;
      organizacaoId: string;
      papel: PapelOrganizacao;
    };

/**
 * Exige só sessão válida. Para quem ainda não tem empresa (criar empresa, aceitar
 * convite); a função do banco confere se a conta não está suspensa.
 */
export async function exigirConta(): Promise<ContaContext> {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) {
    return { ok: false, error: "Sessão expirada. Faça login novamente." };
  }
  return { ok: true, supabase, userId: user.id };
}

/** Exige membro ativo de uma empresa. O contexto é o da empresa ativa. */
export async function exigirAcesso(): Promise<AcessoContext> {
  const conta = await exigirConta();
  if (!conta.ok) return conta;

  const acesso = await lerAcesso(conta.supabase, conta.userId);
  if (acesso.estado === "erro") {
    return { ok: false, error: "Não foi possível verificar seu acesso. Tente novamente." };
  }
  if (acesso.estado !== "ok") {
    console.error(`exigirAcesso: acesso negado (user=${conta.userId}, ${acesso.estado}).`);
    return { ok: false, error: "Sua conta não tem acesso a esta empresa." };
  }

  const [ativa] = acesso.organizacoes;
  return { ...conta, organizacaoId: ativa.id, papel: ativa.papel };
}

/** Exige OWNER ou ADMIN na empresa ativa. */
export async function exigirAdmin(): Promise<AcessoContext> {
  const ctx = await exigirAcesso();
  if (ctx.ok && !ehGestor(ctx.papel)) {
    console.error(`exigirAdmin: acesso negado (user=${ctx.userId}).`);
    return { ok: false, error: "Ação restrita a administradores." };
  }
  return ctx;
}
