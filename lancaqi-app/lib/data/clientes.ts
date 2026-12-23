import "server-only";

import { getUsuarioPerfil } from "@/lib/data/auth";
import { createClient } from "@/lib/supabase/server";
import type { Cliente } from "@/lib/types";

/**
 * Clientes da empresa ativa. A RLS permite SELECT aos membros; a escrita (Server
 * Actions) é restrita à gestão. Ordena por nome para uma listagem previsível.
 */

const CLIENTE_SELECT = "id, nome, endereco, cnpj, telefone, interno, criado_em";

/** Linha crua de `clientes` (tipagem estrita da resposta do PostgREST). */
interface ClienteRow {
  id: string;
  nome: string;
  endereco: string | null;
  cnpj: string | null;
  telefone: string | null;
  interno: boolean;
  criado_em: string;
}

function mapClienteFromDb(row: ClienteRow): Cliente {
  return {
    id: row.id,
    nome: row.nome,
    endereco: row.endereco,
    cnpj: row.cnpj,
    telefone: row.telefone,
    interno: row.interno,
    criado_em: row.criado_em,
  };
}

export async function getClientes(): Promise<Cliente[]> {
  const { organizacao } = await getUsuarioPerfil();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("clientes")
    .select(CLIENTE_SELECT)
    .eq("organizacao_id", organizacao.id)
    .order("nome", { ascending: true });

  if (error) {
    console.error("getClientes: falha ao ler clientes.", error.message);
    return [];
  }
  return (data as unknown as ClienteRow[]).map(mapClienteFromDb);
}
