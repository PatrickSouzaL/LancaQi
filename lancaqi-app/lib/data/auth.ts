import "server-only";

import { cache } from "react";
import { redirect } from "next/navigation";

import { ROTA_ONBOARDING } from "@/lib/auth/destino";
import { ehGestor } from "@/lib/auth/papeis";
import { lerAcesso, type Acesso } from "@/lib/auth/perfil";
import { createClient } from "@/lib/supabase/server";
import type { Usuario } from "@/lib/types";

/**
 * Data Access Layer de autenticação/autorização.
 *
 * Centraliza a verificação perto da fonte de dados, memoizada por request com
 * `cache()`. `getUser()` revalida no servidor de Auth do Supabase, sem confiar no
 * cookie; empresa e papel vêm de `membros_organizacao`, nunca do cliente.
 */
type Sessao = { estado: "anonimo" } | Exclude<Acesso, { estado: "erro" }>;

/**
 * Resolve a sessão sem redirecionar. Base das demais funções e das telas que atendem
 * contas sem empresa. Falha de consulta lança erro, para o `error.tsx` agir.
 */
export const getSessao = cache(async (): Promise<Sessao> => {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  // Serviço fora do ar não é visitante: mandar ao login só esconderia a falha.
  if (error?.name === "AuthRetryableFetchError") {
    console.error("getSessao: Supabase Auth indisponível.", error.status);
    throw new Error("Falha ao carregar a sessão.");
  }
  if (error || !user) return { estado: "anonimo" };

  const acesso = await lerAcesso(supabase, user.id);
  if (acesso.estado === "erro") throw new Error("Falha ao carregar a sessão.");
  return acesso;
});

/**
 * Usuário autenticado e membro ativo de uma empresa. Sem sessão ou perfil → `/login`;
 * sem empresa ou suspenso → `/onboarding`. Como toda leitura da área restrita passa por
 * aqui, a checagem vale também na navegação client-side, em que o layout não é reexecutado.
 */
export const getUsuarioPerfil = cache(async (): Promise<Usuario> => {
  const sessao = await getSessao();
  switch (sessao.estado) {
    case "anonimo":
      redirect("/login");
    case "sem_perfil":
      redirect("/login?error=perfil_ausente");
    case "suspensa":
    case "sem_empresa":
      redirect(ROTA_ONBOARDING);
    case "ok": {
      const [organizacao] = sessao.organizacoes;
      return { ...sessao.conta, organizacao, organizacoes: sessao.organizacoes };
    }
  }
});

/**
 * Exige OWNER ou ADMIN na empresa ativa. Analista → área do analista (não /login, pois
 * a sessão é válida).
 */
export const requireAdmin = cache(async (): Promise<Usuario> => {
  const perfil = await getUsuarioPerfil();
  if (!ehGestor(perfil.organizacao.papel)) {
    console.error(`requireAdmin: acesso negado à área admin (user=${perfil.id}).`);
    redirect("/analista/dashboard");
  }
  return perfil;
});
