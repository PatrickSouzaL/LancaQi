import type { Metadata } from "next";

import { PageHeading } from "@/components/PageHeading";
import { AuditoriaClient } from "@/components/admin/AuditoriaClient";
import { getClientes } from "@/lib/data/clientes";
import { getConfiguracoesTaxas } from "@/lib/data/configuracoes";
import { getDespesasParaAuditoria } from "@/lib/data/despesas";
import { lerFiltrosAuditoria } from "@/lib/auditoria-filtros";

export const metadata: Metadata = { title: "Auditoria" };

export default async function AuditoriaPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const filtros = lerFiltrosAuditoria(await searchParams);

  // Filtros server-side (analista/cliente/tipo/período) + dados para filtro e
  // edição. Tudo restrito à empresa ativa.
  const [despesas, clientes, taxas] = await Promise.all([
    getDespesasParaAuditoria(filtros),
    getClientes(),
    getConfiguracoesTaxas(),
  ]);

  return (
    <>
      <PageHeading
        titulo="Auditoria"
        descricao="Relatório completo de despesas: filtre, edite, exclua e exporte."
      />
      <AuditoriaClient
        despesas={despesas}
        clientes={clientes}
        taxas={taxas}
        termoInicial={filtros.termo ?? ""}
        clienteInicial={filtros.clienteId ?? null}
        tipoInicial={filtros.tipo ?? null}
        dataInicioInicial={filtros.dataInicio ?? null}
        dataFimInicial={filtros.dataFim ?? null}
      />
    </>
  );
}
