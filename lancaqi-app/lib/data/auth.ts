import "server-only";

import { cache } from "react";
import { redirect } from "next/navigation";

import { ROTA_AGUARDANDO, temAcesso } from "@/lib/auth/destino";
import { createClient } from "@/lib/supabase/server";
import type { StatusAcesso, Usuario } from "@/lib/types";

/**
 * Data Access Layer de autenticação/autorização.
 *
 * Padrão recomendado pelo guia de auth do Next: centraliza a verificação de
 * sessão perto da fonte de dados, memoizada por request com `cache()` para não
 * repetir a query no mesmo render. A checagem de `getUser()` revalida no
 * servidor de Auth do Supabase (não confia apenas no cookie).
 */
interface UsuarioRow {
  id: string;
  nome: string | null;
  email: string;
  is_admin: boolean;
  status_acesso: StatusAcesso;
}

type Sessao =
  | { estado: "anonimo" }
  | { estado: "sem_perfil" }
  | { estado: "ok"; perfil: Usuario };

/**
 * Resolve a sessão sem redirecionar e sem exigir liberação. Base das demais
 * funções e das telas que atendem contas pendentes.
 */
export const getSessao = cache(async (): Promise<Sessao> => {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) return { estado: "anonimo" };

  const { data, error } = await supabase
    .from("usuarios")
    .select("id, nome, email, is_admin, status_acesso")
    .eq("id", user.id)
    .single();

  if (error || !data) {
    console.error(
      "getSessao: perfil não encontrado para o usuário autenticado.",
      error?.message,
    );
    return { estado: "sem_perfil" };
  }

  const row = data as UsuarioRow;
  return {
    estado: "ok",
    perfil: {
      id: row.id,
      nome: row.nome ?? row.email,
      email: row.email,
      is_admin: row.is_admin,
      status_acesso: row.status_acesso,
    },
  };
});

/**
 * Perfil do usuário autenticado E liberado. Sem sessão ou perfil → `/login`;
 * pendente ou bloqueado → `/aguardando-aprovacao`. Como toda leitura da área
 * restrita passa por aqui, a checagem vale também na navegação client-side, em
 * que o layout não é reexecutado.
 */
export const getUsuarioPerfil = cache(async (): Promise<Usuario> => {
  const sessao = await getSessao();
  if (sessao.estado === "anonimo") redirect("/login");
  if (sessao.estado === "sem_perfil") redirect("/login?error=perfil_ausente");
  if (!temAcesso(sessao.perfil)) redirect(ROTA_AGUARDANDO);
  return sessao.perfil;
});

/**
 * Exige privilégio de administrador. Autenticado mas sem `is_admin` → manda
 * para a área do analista (não para /login, pois a sessão é válida).
 */
export const requireAdmin = cache(async (): Promise<Usuario> => {
  const perfil = await getUsuarioPerfil();
  if (!perfil.is_admin) {
    console.error(`requireAdmin: acesso negado à área admin (user=${perfil.id}).`);
    redirect("/analista/dashboard");
  }
  return perfil;
});
