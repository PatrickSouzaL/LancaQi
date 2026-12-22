import "server-only";

import { requireAdmin } from "@/lib/data/auth";
import { createClient } from "@/lib/supabase/server";
import type { ConvitePendente, Membro, PapelOrganizacao } from "@/lib/types";

const ORDEM: Record<PapelOrganizacao, number> = { OWNER: 0, ADMIN: 1, ANALISTA: 2 };

/** Membros da empresa ativa: ativos primeiro, depois por papel e nome. */
export async function getMembros(): Promise<Membro[]> {
  const { organizacao } = await requireAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("membros_organizacao")
    .select(
      "id, usuario_id, role, ativo, criado_em, usuarios!membros_organizacao_usuario_id_fkey(nome, email)",
    )
    .eq("organizacao_id", organizacao.id);

  if (error) {
    console.error("getMembros: falha ao ler a equipe.", error.message);
    // Lista vazia pareceria uma equipe sem ninguém: deixa o error.tsx agir.
    throw new Error("Falha ao carregar a equipe.");
  }

  const linhas = data as unknown as {
    id: string;
    usuario_id: string;
    role: PapelOrganizacao;
    ativo: boolean;
    criado_em: string;
    usuarios: { nome: string | null; email: string };
  }[];
  return linhas
    .map((m) => ({
      id: m.id,
      usuario_id: m.usuario_id,
      nome: m.usuarios.nome ?? m.usuarios.email,
      email: m.usuarios.email,
      papel: m.role,
      ativo: m.ativo,
      criado_em: m.criado_em,
    }))
    .sort(
      (a, b) =>
        Number(b.ativo) - Number(a.ativo) ||
        ORDEM[a.papel] - ORDEM[b.papel] ||
        a.nome.localeCompare(b.nome, "pt-BR"),
    );
}

/** Convites em aberto e ainda no prazo da empresa ativa. O link não é recuperável. */
export async function getConvitesPendentes(): Promise<ConvitePendente[]> {
  const { organizacao } = await requireAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("convites_organizacao")
    .select("id, email, role, expira_em")
    .eq("organizacao_id", organizacao.id)
    .is("aceito_em", null)
    .is("revogado_em", null)
    .gt("expira_em", new Date().toISOString())
    .order("criado_em", { ascending: false });

  if (error) {
    console.error("getConvitesPendentes: falha ao ler convites.", error.message);
    throw new Error("Falha ao carregar os convites.");
  }
  return (data as { id: string; email: string; role: "ADMIN" | "ANALISTA"; expira_em: string }[]).map(
    ({ role, ...c }) => ({ ...c, papel: role }),
  );
}
