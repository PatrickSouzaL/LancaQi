import type { Metadata } from "next";
import Link from "next/link";
import { CalendarClock, TriangleAlert } from "lucide-react";

import { PageHeading } from "@/components/PageHeading";
import { AnalistaCell } from "@/components/admin/AnalistaCell";
import { FechamentoClient } from "@/components/admin/FechamentoClient";
import { ResumoClientesCard } from "@/components/admin/ResumoClientesCard";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  COLUNA_LARGA,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { somar } from "@/lib/agregacoes";
import { requireAdmin } from "@/lib/data/auth";
import { getFechamento } from "@/lib/data/dashboard";
import { contarAprovadasAntesDe } from "@/lib/data/despesas";
import { contarLancamentos, formatarBRL, formatarKm } from "@/lib/format";
import {
  periodoFechamento,
  quinzenaAnterior,
  type ModoFechamento,
} from "@/lib/periodo";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Fechamento Quinzenal" };

const HREF_ATRASADAS = "/admin/fechamento?periodo=atrasadas";

const ABAS: { modo: ModoFechamento; rotulo: string; href: string }[] = [
  { modo: "atual", rotulo: "Quinzena atual", href: "/admin/fechamento" },
  {
    modo: "anterior",
    rotulo: "Quinzena anterior",
    href: "/admin/fechamento?periodo=anterior",
  },
  { modo: "atrasadas", rotulo: "Atrasadas", href: HREF_ATRASADAS },
];

/**
 * Fechamento em três recortes: a quinzena vigente, a anterior (aprovadas e já pagas,
 * para conferência) e as atrasadas, aprovadas de antes da quinzena anterior que ainda
 * não foram pagas. PENDENTE e NEGADO nunca somam.
 */
export default async function FechamentoPage({
  searchParams,
}: {
  searchParams: Promise<{ periodo?: string | string[] }>;
}) {
  const { periodo } = await searchParams;
  const recorte = periodoFechamento({ periodo });

  const [{ organizacao }, { despesas, porAnalista, porCliente }, atrasadas] =
    await Promise.all([
      requireAdmin(),
      getFechamento(recorte),
      contarAprovadasAntesDe(quinzenaAnterior().inicio),
    ]);

  // Os exports recebem o recorte e a empresa exibidos: o arquivo sai igual à tela mesmo
  // que a quinzena vire ou a empresa ativa mude em outra aba.
  const params = new URLSearchParams(recorte.query);
  params.set("empresa", organizacao.id);
  const queryExport = params.toString();

  const totalPeriodo = somar(porAnalista, (r) => r.totalPendente);

  return (
    <>
      <PageHeading
        titulo="Fechamento Quinzenal"
        descricao="Consolide e pague em lote as despesas aprovadas do período."
        acao={
          <span className="inline-flex w-fit shrink-0 items-center gap-1.5 rounded-full border border-border bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">
            <CalendarClock className="size-3.5" />
            {recorte.titulo}
          </span>
        }
      />

      <nav
        aria-label="Período do fechamento"
        className="flex w-full rounded-lg border border-border p-0.5 sm:w-fit"
      >
        {ABAS.map((aba) => {
          const ativa = aba.modo === recorte.modo;
          return (
            <Button
              key={aba.modo}
              asChild
              size="sm"
              variant={ativa ? "secondary" : "ghost"}
              className={cn(
                "h-auto min-h-11 flex-1 px-2 text-center whitespace-normal sm:min-h-8 sm:flex-none sm:px-2.5 sm:whitespace-nowrap",
                ativa && "shadow-sm",
              )}
            >
              <Link href={aba.href} aria-current={ativa ? "page" : undefined}>
                {aba.rotulo}
                {aba.modo === "atrasadas" && atrasadas > 0 && ` (${atrasadas})`}
              </Link>
            </Button>
          );
        })}
      </nav>

      {recorte.modo !== "atrasadas" && atrasadas > 0 && (
        <p className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" />
          <span>
            {atrasadas === 1
              ? "1 despesa aprovada de quinzena mais antiga ainda não foi paga."
              : `${atrasadas} despesas aprovadas de quinzenas mais antigas ainda não foram pagas.`}{" "}
            <Link
              href={HREF_ATRASADAS}
              className="inline-block py-0.5 font-medium underline underline-offset-4"
            >
              Ver atrasadas
            </Link>
          </span>
        </p>
      )}

      <Card className="shadow-sm">
        <CardHeader className="max-sm:grid-cols-1!">
          <CardTitle>Resumo por Analista</CardTitle>
          <CardDescription>
            {recorte.titulo} • {formatarBRL(totalPeriodo)}{" "}
            {recorte.incluirPagas ? "aprovados no período" : "a pagar"}
          </CardDescription>
          {porAnalista.length > 0 && (
            <CardAction className="flex flex-wrap gap-2 max-sm:col-start-1 max-sm:row-span-1 max-sm:row-start-auto max-sm:mt-2 max-sm:justify-self-start">
              <Button variant="outline" asChild className="h-11 sm:h-8">
                <a href={`/admin/fechamento/export/analistas?${queryExport}`}>
                  Exportar Excel
                </a>
              </Button>
              <Button variant="outline" asChild className="h-11 sm:h-8">
                <a href={`/admin/fechamento/export/analistas/pdf?${queryExport}`}>
                  Exportar PDF
                </a>
              </Button>
            </CardAction>
          )}
        </CardHeader>
        <CardContent>
          {porAnalista.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Nenhuma despesa aprovada no período.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Analista</TableHead>
                  <TableHead className={cn("text-right", COLUNA_LARGA)}>
                    Lançamentos
                  </TableHead>
                  <TableHead className={cn("text-right", COLUNA_LARGA)}>KM</TableHead>
                  <TableHead className="text-right">Total (R$)</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {porAnalista.map((r) => (
                  <TableRow key={r.usuario_id}>
                    <TableCell>
                      <AnalistaCell nome={r.usuario_nome}>
                        {contarLancamentos(r.quantidadeLancamentos)}
                        {r.totalKm > 0 && ` · ${formatarKm(r.totalKm)}`}
                      </AnalistaCell>
                    </TableCell>
                    <TableCell className={cn("text-right tabular-nums", COLUNA_LARGA)}>
                      {r.quantidadeLancamentos}
                    </TableCell>
                    <TableCell className={cn("text-right tabular-nums", COLUNA_LARGA)}>
                      {formatarKm(r.totalKm)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums font-medium">
                      {formatarBRL(r.totalPendente)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <ResumoClientesCard
        resumoClientes={porCliente}
        titulo={recorte.titulo}
        queryExport={queryExport}
      />

      {/* A troca de aba só muda a query, e o Next preserva o estado do cliente nesse
          caso. A key zera a seleção de pagamento. */}
      <FechamentoClient
        key={queryExport}
        despesas={despesas}
        modo={recorte.modo}
        queryExport={queryExport}
      />
    </>
  );
}
