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
 *
 * A empresa ativa fica no banco e vale para todas as abas. Por isso a tela informa em qual
 * empresa foi montada (`empresaExibida`): se a ativa mudou em outra aba, a operação é
 * recusada em vez de gravar na empresa errada. O valor só serve para essa conferência;
 * nunca escolhe a empresa.
 */

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;

/** `status` é o código HTTP equivalente, usado pelas rotas de export. */
type Negado = { ok: false; error: string; status: 401 | 403 | 409 | 503 };

const INDISPONIVEL: Negado = {
  ok: false,
  error: "Não foi possível verificar seu acesso. Tente novamente.",
  status: 503,
};

export const ERRO_EMPRESA_MUDOU =
  "A empresa ativa mudou em outra aba. Recarregue a página antes de continuar.";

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
      organizacaoNome: string;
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
  // Supabase fora do ar não é sessão expirada: mandar entrar de novo não resolveria.
  if (error?.name === "AuthRetryableFetchError") return INDISPONIVEL;
  if (error || !user) {
    return { ok: false, error: "Sessão expirada. Faça login novamente.", status: 401 };
  }
  return { ok: true, supabase, userId: user.id };
}

/**
 * Exige membro ativo de uma empresa e que ela seja a exibida na tela. O contexto é o da
 * empresa ativa, lida do banco.
 */
export async function exigirAcesso(empresaExibida: unknown): Promise<AcessoContext> {
  const conta = await exigirConta();
  if (!conta.ok) return conta;

  const acesso = await lerAcesso(conta.supabase, conta.userId);
  if (acesso.estado === "erro") return INDISPONIVEL;
  if (acesso.estado !== "ok") {
    console.error(`exigirAcesso: acesso negado (user=${conta.userId}, ${acesso.estado}).`);
    return { ok: false, error: "Sua conta não tem acesso a esta empresa.", status: 403 };
  }

  const [ativa] = acesso.organizacoes;
  if (empresaExibida !== ativa.id) {
    return { ok: false, error: ERRO_EMPRESA_MUDOU, status: 409 };
  }
  return {
    ...conta,
    organizacaoId: ativa.id,
    organizacaoNome: ativa.nome,
    papel: ativa.papel,
  };
}

/** Exige OWNER ou ADMIN na empresa ativa, que deve ser a exibida na tela. */
export async function exigirAdmin(empresaExibida: unknown): Promise<AcessoContext> {
  const ctx = await exigirAcesso(empresaExibida);
  if (ctx.ok && !ehGestor(ctx.papel)) {
    console.error(`exigirAdmin: acesso negado (user=${ctx.userId}).`);
    return { ok: false, error: "Ação restrita a administradores.", status: 403 };
  }
  return ctx;
}
