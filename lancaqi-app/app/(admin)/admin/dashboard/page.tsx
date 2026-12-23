import type { Metadata } from "next";

import { PageHeading } from "@/components/PageHeading";
import { DashboardPeriodFilter } from "@/components/dashboard/DashboardPeriodFilter";
import { ExpenseCharts } from "@/components/dashboard/ExpenseCharts";
import { RecentMovements } from "@/components/dashboard/RecentMovements";
import { SummaryCards } from "@/components/dashboard/SummaryCards";
import { requireAdmin } from "@/lib/data/auth";
import { getDadosDashboard } from "@/lib/data/dashboard";
import { getDespesasRecentes } from "@/lib/data/despesas";
import { resolverPeriodoDashboard } from "@/lib/periodo";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ period?: string; from?: string; to?: string }>;
}) {
  // RBAC (defesa em profundidade): o layout já exige admin, mas os totais
  // consolidados são reforçados aqui antes de qualquer agregação. A RLS
  // é a barreira final no banco.
  await requireAdmin();

  // Período resolvido/validado (Zod) a partir da URL. Input inválido cai em
  // fallback seguro (quinzena atual) — nenhuma data crua chega às consultas.
  const params = await searchParams;
  const { chave, periodo, periodoAnterior, from, to } =
    resolverPeriodoDashboard(params);

  // O cliente recebe os dados já somados. Gasto e gráficos cobrem aprovadas e pagas do
  // período; o card de pendências, a fila inteira.
  const [{ kpis, gastosPorDia, distribuicao }, recentes] = await Promise.all([
    getDadosDashboard(periodo, periodoAnterior),
    getDespesasRecentes(5),
  ]);

  return (
    <>
      <PageHeading
        titulo="Dashboard"
        descricao={`Despesas aprovadas e pagas, ${periodo.rotulo}.`}
        acao={<DashboardPeriodFilter chave={chave} from={from} to={to} />}
      />
      <SummaryCards kpis={kpis} baseComparacao={periodoAnterior.rotulo} />
      <ExpenseCharts
        gastosPorDia={gastosPorDia}
        distribuicao={distribuicao}
        empresaNova={recentes.length === 0}
      />
      <RecentMovements despesas={recentes} />
    </>
  );
}
