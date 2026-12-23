import type { Metadata } from "next";

import { PageHeading } from "@/components/PageHeading";
import { ConfiguracoesForm } from "@/components/admin/ConfiguracoesForm";
import { requireAdmin } from "@/lib/data/auth";
import { getConfiguracoesTaxas } from "@/lib/data/configuracoes";

export const metadata: Metadata = { title: "Configurações de Taxas" };

export default async function ConfiguracoesPage() {
  const { organizacao } = await requireAdmin();
  const configuracoes = await getConfiguracoesTaxas();

  return (
    <>
      <PageHeading
        titulo="Configurações de Taxas"
        descricao={`Parâmetros do cálculo automático dos reembolsos de ${organizacao.nome}.`}
      />
      {/* Os campos guardam estado próprio: outra empresa precisa de outro formulário. */}
      <ConfiguracoesForm
        key={organizacao.id}
        empresaId={organizacao.id}
        configuracoes={configuracoes}
      />
    </>
  );
}
