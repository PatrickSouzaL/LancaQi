import "server-only";

import { requireAdmin } from "@/lib/data/auth";
import { createClient } from "@/lib/supabase/server";
import type { StatusAcesso, UsuarioGestao } from "@/lib/types";

const ORDEM: Record<StatusAcesso, number> = { PENDENTE: 0, APROVADO: 1, BLOQUEADO: 2 };

/** Contas do app para a tela de liberação: pendentes primeiro, depois por nome. */
export async function getUsuariosGestao(): Promise<UsuarioGestao[]> {
  await requireAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("usuarios")
    .select("id, nome, email, is_admin, status_acesso, criado_em")
    .order("nome", { ascending: true });

  if (error) {
    console.error("getUsuariosGestao: falha ao ler usuários.", error.message);
    // Lista vazia faria o admin achar que não há pendências: deixa o error.tsx agir.
    throw new Error("Falha ao carregar usuários.");
  }

  return (data as (Omit<UsuarioGestao, "nome"> & { nome: string | null })[])
    .map((u) => ({ ...u, nome: u.nome ?? u.email }))
    .sort((a, b) => ORDEM[a.status_acesso] - ORDEM[b.status_acesso]);
}
