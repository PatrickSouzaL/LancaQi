import "server-only";

import type { createClient } from "@/lib/supabase/server";
import type { Conta, PapelOrganizacao, VinculoOrganizacao } from "@/lib/types";

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;

/**
 * Situação de uma conta autenticada:
 *  - `erro`: a consulta falhou. Não confundir com `sem_empresa`, que convida a
 *    criar uma empresa.
 *  - `ok`: `organizacoes[0]` é a empresa ativa.
 */
export type Acesso =
  | { estado: "erro" }
  | { estado: "sem_perfil" }
  | { estado: "suspensa"; conta: Conta }
  | { estado: "sem_empresa"; conta: Conta }
  | {
      estado: "ok";
      conta: Conta;
      organizacoes: [VinculoOrganizacao, ...VinculoOrganizacao[]];
    };

interface AcessoRow {
  id: string;
  nome: string | null;
  email: string;
  status_acesso: string;
  membros_organizacao: {
    organizacao_id: string;
    role: PapelOrganizacao;
    organizacoes: { nome: string };
  }[];
}

/**
 * Lê conta, empresas e papéis do usuário autenticado, em uma consulta. Fonte única
 * para páginas, actions, Route Handlers e destino pós-login. A empresa ativa é o
 * vínculo ativo escolhido por último, na mesma ordem de `public.organizacao_ativa()`.
 */
export async function lerAcesso(
  supabase: SupabaseServerClient,
  userId: string,
): Promise<Acesso> {
  const { data, error } = await supabase
    .from("usuarios")
    .select(
      "id, nome, email, status_acesso, membros_organizacao!membros_organizacao_usuario_id_fkey(organizacao_id, role, organizacoes(nome))",
    )
    .eq("id", userId)
    .eq("membros_organizacao.ativo", true)
    .order("selecionada_em", { referencedTable: "membros_organizacao", ascending: false })
    .order("organizacao_id", { referencedTable: "membros_organizacao" })
    .maybeSingle();

  if (error) {
    console.error(`lerAcesso: falha na consulta (user=${userId}).`, error.message);
    return { estado: "erro" };
  }
  if (!data) {
    console.error(`lerAcesso: perfil ausente (user=${userId}).`);
    return { estado: "sem_perfil" };
  }

  const row = data as unknown as AcessoRow;
  const conta: Conta = { id: row.id, nome: row.nome ?? row.email, email: row.email };
  if (row.status_acesso === "BLOQUEADO") return { estado: "suspensa", conta };

  const [ativa, ...outras] = row.membros_organizacao.map(
    (m): VinculoOrganizacao => ({
      id: m.organizacao_id,
      nome: m.organizacoes.nome,
      papel: m.role,
    }),
  );
  return ativa
    ? { estado: "ok", conta, organizacoes: [ativa, ...outras] }
    : { estado: "sem_empresa", conta };
}
