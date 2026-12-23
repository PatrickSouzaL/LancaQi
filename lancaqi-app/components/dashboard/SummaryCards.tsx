import Link from "next/link";
import {
  ArrowDownRight,
  ArrowUpRight,
  Clock,
  Route,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatarBRL, formatarKm } from "@/lib/format";
import type { DashboardKpis } from "@/lib/types";
import { cn } from "@/lib/utils";

/** "+12,4%" / "-3,1%" — sinal explícito, separador pt-BR, 1 casa. */
function pct(valor: number): string {
  const sinal = valor > 0 ? "+" : "";
  return `${sinal}${valor.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
}

/** "+2" / "-1" / "0" — variação absoluta com sinal. */
function inteiro(valor: number): string {
  return valor > 0 ? `+${valor}` : String(valor);
}

/**
 * Selo de variação. A seta segue a direção numérica e a cor diz se ela é boa ou ruim.
 * Sem base (`null`) ou sem mudança (zero), o selo é neutro.
 */
function VariacaoBadge({
  variacao,
  formatar,
  altaEhBoa,
}: {
  variacao: number | null;
  formatar: (valor: number) => string;
  altaEhBoa: boolean;
}) {
  const base =
    "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium tabular-nums";
  if (!variacao) {
    return (
      <span className={cn(base, "bg-muted text-muted-foreground")}>
        {variacao === null ? "Sem base anterior" : formatar(0)}
      </span>
    );
  }

  const Icone = variacao > 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <span
      className={cn(
        base,
        variacao > 0 === altaEhBoa
          ? "bg-emerald-100 text-emerald-800"
          : "bg-red-100 text-red-700",
      )}
    >
      <Icone className="size-3" aria-hidden />
      {formatar(variacao)}
    </span>
  );
}

function CartaoKpi({
  titulo,
  valor,
  icone: Icone,
  selo,
  rodape,
}: {
  titulo: string;
  valor: string;
  icone: LucideIcon;
  selo?: React.ReactNode;
  rodape: React.ReactNode;
}) {
  return (
    <Card className="shadow-sm">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
          <Icone className="size-4 shrink-0" aria-hidden />
          {titulo}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-1">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <span className="text-2xl font-bold tracking-tight tabular-nums 2xl:text-3xl">
            {valor}
          </span>
          {selo}
        </div>
        <div className="text-xs text-muted-foreground">{rodape}</div>
      </CardContent>
    </Card>
  );
}

export function SummaryCards({
  kpis,
  baseComparacao,
}: {
  kpis: DashboardKpis;
  /** Rótulo do período usado nas variações, ex.: "1 dez – 3 dez 2026". */
  baseComparacao: string;
}) {
  const comparacao = `Comparado a ${baseComparacao}`;

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <CartaoKpi
        titulo="Total Gasto"
        valor={formatarBRL(kpis.totalGasto)}
        icone={Wallet}
        selo={
          <VariacaoBadge
            variacao={kpis.variacaoGastoPct}
            formatar={pct}
            altaEhBoa={false}
          />
        }
        rodape={comparacao}
      />
      <CartaoKpi
        titulo="Total de KM Rodado"
        valor={formatarKm(kpis.totalKm)}
        icone={Route}
        selo={
          <VariacaoBadge variacao={kpis.variacaoKmPct} formatar={pct} altaEhBoa />
        }
        rodape={comparacao}
      />
      <CartaoKpi
        titulo="Despesas pendentes de Aprovação"
        valor={String(kpis.despesasPendentes)}
        icone={Clock}
        rodape={
          <div className="flex flex-wrap items-center justify-between gap-x-2">
            <span>
              {kpis.pendentesAnteriores > 0
                ? `${kpis.pendentesAnteriores} de quinzenas anteriores`
                : "Fila inteira, de qualquer período"}
            </span>
            <Link
              href="/admin/aprovacoes"
              className="inline-flex min-h-11 items-center rounded-sm font-medium text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/75 sm:min-h-6"
            >
              Ver aprovações
            </Link>
          </div>
        }
      />
      <CartaoKpi
        titulo="Analistas Ativos"
        valor={String(kpis.analistasAtivos)}
        icone={Users}
        selo={
          <VariacaoBadge
            variacao={kpis.variacaoAnalistas}
            formatar={inteiro}
            altaEhBoa
          />
        }
        rodape={comparacao}
      />
    </div>
  );
}
