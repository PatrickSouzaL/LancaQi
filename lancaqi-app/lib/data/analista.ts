import "server-only";

import { getUsuarioPerfil } from "@/lib/data/auth";
import {
  DESPESA_SELECT,
  mapDespesaFromDb,
  type DespesaRow,
} from "@/lib/data/mappers";
import { lerTodas } from "@/lib/data/paginacao";
import type { Periodo } from "@/lib/periodo";
import { createClient } from "@/lib/supabase/server";
import type { Despesa } from "@/lib/types";

/**
 * Dados do próprio analista na empresa ativa. A RLS garante o isolamento; os filtros
 * explícitos por `usuario_id` e `organizacao_id` fazem um gestor ver só o próprio aqui
 * e impedem misturar empresas de quem participa de mais de uma.
 *
 * Falha de leitura lança erro: lista vazia pareceria "nenhum lançamento" e a pessoa
 * lançaria tudo de novo.
 */

/** Despesas do analista, da mais nova para a mais antiga; sem `periodo`, todas. */
export async function getDespesasDoAnalista(periodo?: Periodo): Promise<Despesa[]> {
  const perfil = await getUsuarioPerfil();
  const supabase = await createClient();

  const linhas = await lerTodas<DespesaRow>("getDespesasDoAnalista", ({ de, ate, comTotal }) => {
    let query = supabase
      .from("despesas")
      .select(DESPESA_SELECT, { count: comTotal ? "exact" : undefined })
      .eq("organizacao_id", perfil.organizacao.id)
      .eq("usuario_id", perfil.id);
    if (periodo) query = query.gte("data", periodo.inicio).lte("data", periodo.fim);
    return query
      .order("data", { ascending: false })
      .order("criado_em", { ascending: false })
      .order("id")
      .range(de, ate);
  });
  return linhas.map(mapDespesaFromDb);
}

/** Os lançamentos mais recentes do analista, sem ler o histórico inteiro. */
export async function getUltimasDespesasDoAnalista(limite = 5): Promise<Despesa[]> {
  const perfil = await getUsuarioPerfil();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("despesas")
    .select(DESPESA_SELECT)
    .eq("organizacao_id", perfil.organizacao.id)
    .eq("usuario_id", perfil.id)
    .order("data", { ascending: false })
    .order("criado_em", { ascending: false })
    .limit(limite);

  if (error) {
    console.error("getUltimasDespesasDoAnalista: falha na leitura.", error.message);
    throw new Error("Falha ao carregar os lançamentos.");
  }
  return (data as unknown as DespesaRow[]).map(mapDespesaFromDb);
}
