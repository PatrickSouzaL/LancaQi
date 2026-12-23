import "server-only";

import { getUsuarioPerfil } from "@/lib/data/auth";
import { createClient } from "@/lib/supabase/server";
import type { ConfiguracoesTaxas } from "@/lib/types";

/**
 * Taxas da empresa ativa: uma linha por organização, criada junto com ela (RLS: leitura
 * para membros). Decimais podem vir como string do PostgREST → normaliza para number.
 *
 * Sem valores padrão em caso de falha: o gestor os veria no formulário e, ao salvar,
 * gravaria por cima das taxas reais.
 */
export async function getConfiguracoesTaxas(): Promise<ConfiguracoesTaxas> {
  const { organizacao } = await getUsuarioPerfil();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("configuracoes_taxas")
    .select("id, valor_fixo_escritorio, taxa_km_moto, taxa_km_carro")
    .eq("organizacao_id", organizacao.id)
    .single();

  if (error || !data) {
    console.error("getConfiguracoesTaxas: falha ao ler as taxas.", error?.message);
    throw new Error("Falha ao carregar as taxas.");
  }

  return {
    id: data.id,
    valor_fixo_escritorio: Number(data.valor_fixo_escritorio),
    taxa_km_moto: Number(data.taxa_km_moto),
    taxa_km_carro: Number(data.taxa_km_carro),
  };
}
