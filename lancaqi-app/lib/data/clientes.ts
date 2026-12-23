import "server-only";

import { getUsuarioPerfil } from "@/lib/data/auth";
import { lerTodas } from "@/lib/data/paginacao";
import { createClient } from "@/lib/supabase/server";
import type { Cliente } from "@/lib/types";

/**
 * Clientes da empresa ativa. A RLS permite SELECT aos membros; a escrita (Server
 * Actions) é restrita à gestão. Falha de leitura lança erro: uma lista vazia trocaria os
 * nomes por "Cliente removido" e revelaria os clientes internos no Fechamento.
 */
export async function getClientes(): Promise<Cliente[]> {
  const { organizacao } = await getUsuarioPerfil();
  const supabase = await createClient();
  return lerTodas<Cliente>("getClientes", ({ de, ate, comTotal }) =>
    supabase
      .from("clientes")
      .select("id, nome, endereco, cnpj, telefone, interno, criado_em", {
        count: comTotal ? "exact" : undefined,
      })
      .eq("organizacao_id", organizacao.id)
      .order("nome", { ascending: true })
      .order("id")
      .range(de, ate),
  );
}
