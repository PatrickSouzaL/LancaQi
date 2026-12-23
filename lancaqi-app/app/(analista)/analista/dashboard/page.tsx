import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, PlusCircle, Receipt, Wallet } from "lucide-react";

import { PageHeading } from "@/components/PageHeading";
import { StatusBadge } from "@/components/admin/StatusBadges";
import { AnalistaGastosChart } from "@/components/dashboard/AnalistaGastosChart";
import { AnalistaPagoCard } from "@/components/dashboard/AnalistaPagoCard";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { resumirDoAnalista, somarPagas, totalizarPorDia } from "@/lib/agregacoes";
import {
  getDespesasDoAnalista,
  getUltimasDespesasDoAnalista,
} from "@/lib/data/analista";
import { getUsuarioPerfil } from "@/lib/data/auth";
import { formatarBRL, formatarData, labelTipo } from "@/lib/format";
import {
  mesAnterior,
  quinzenaAnterior,
  quinzenaAtual,
  ultimosDias,
  type Periodo,
} from "@/lib/periodo";

export const metadata: Metadata = { title: "Dashboard" };

export default async function AnalistaDashboardPage() {
  // Recortes de período: gráfico (7 dias móveis vs. quinzena anterior fechada)
  // e bloco de reembolso (quinzena anterior vs. mês-calendário anterior).
  const janela7 = ultimosDias(7);
  const quinzenaAnt = quinzenaAnterior();
  const mesAnt = mesAnterior();
  const quinzenaCorrente = quinzenaAtual();

  // Os recortes se sobrepõem e cabem todos entre o início do mês anterior e o fim da
  // quinzena atual: uma leitura só, e cada bloco filtra a sua parte.
  const [perfil, despesas, ultimasDespesas] = await Promise.all([
    getUsuarioPerfil(),
    getDespesasDoAnalista({ ...quinzenaCorrente, inicio: mesAnt.inicio }),
    getUltimasDespesasDoAnalista(5),
  ]);
  const noPeriodo = ({ inicio, fim }: Periodo) =>
    despesas.filter((d) => d.data >= inicio && d.data <= fim);

  const daQuinzenaAnterior = noPeriodo(quinzenaAnt);
  const resumo = resumirDoAnalista(noPeriodo(quinzenaCorrente));
  const vazio = resumo.quantidade === 0;
  const primeiroNome = perfil.nome.split(/\s+/)[0];

  return (
    <>
      <PageHeading
        titulo={`Olá, ${primeiroNome}`}
        descricao="Resumo dos seus lançamentos na quinzena atual."
        acao={
          <Button asChild className="h-11">
            <Link href="/analista/lancamento">
              <PlusCircle className="size-4" />
              Novo Lançamento
            </Link>
          </Button>
        }
      />

      {/* Elemento de maior peso visual da tela. */}
      <Card className="shadow-sm">
        <CardHeader>
          <CardDescription className="flex items-center gap-2">
            <Wallet className="size-4" />
            Total acumulado na quinzena
          </CardDescription>
          <CardTitle className="text-4xl font-extrabold tracking-tight tabular-nums sm:text-5xl">
            {formatarBRL(resumo.totalQuinzena)}
          </CardTitle>
        </CardHeader>
        {/* Card focado apenas no valor total; a contagem fica no mini-card da coluna
            direita. Com o total zerado, explica por quê e diz o próximo passo. */}
        {vazio && (
          <CardContent>
            <p className="text-sm text-muted-foreground">
              {resumo.negadas === 0
                ? "Você ainda não tem lançamentos nesta quinzena."
                : resumo.negadas === 1
                  ? "O único lançamento desta quinzena foi negado."
                  : `Os ${resumo.negadas} lançamentos desta quinzena foram negados.`}{" "}
              <Link
                href={resumo.negadas === 0 ? "/analista/lancamento" : "/analista/historico"}
                className="font-medium text-primary underline underline-offset-4"
              >
                {resumo.negadas === 0 ? "Registrar o primeiro" : "Ver o motivo no histórico"}
              </Link>
            </p>
          </CardContent>
        )}
      </Card>

      {/* Seção principal: gráfico ocupa 3/5 e é o elemento dominante; a
          coluna direita (2/5) é um stack vertical. O grid estica as colunas à
          mesma altura (definida pelo gráfico). Na direita, o card de reembolso
          é fit-content no topo e o mini-card cresce (`flex-1`) até encostar a
          base exatamente na base do gráfico — sem ultrapassar. Empilha no
          mobile. */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <AnalistaGastosChart
            seteDias={totalizarPorDia(noPeriodo(janela7))}
            quinzena={totalizarPorDia(daQuinzenaAnterior)}
            rotuloQuinzena={quinzenaAnt.rotulo}
          />
        </div>

        <div className="flex h-full flex-col gap-4 lg:col-span-2">
          {/* Já reembolsado — altura só do conteúdo (fit-content), no topo. */}
          <AnalistaPagoCard
            quinzena={{
              total: somarPagas(daQuinzenaAnterior),
              rotulo: quinzenaAnt.rotulo,
            }}
            mes={{ total: somarPagas(noPeriodo(mesAnt)), rotulo: mesAnt.rotulo }}
          />

          {/* Mini-card: total de lançamentos da quinzena atual. `flex-1` +
              `min-h-0` faz a base ancorar na base do gráfico à esquerda. */}
          <Card className="flex min-h-0 flex-1 flex-col justify-center shadow-sm">
            <CardHeader>
              <CardDescription className="flex items-center gap-2">
                <Receipt className="size-4 text-primary" />
                Lançamentos no período
              </CardDescription>
              <CardTitle className="text-3xl font-bold tabular-nums">
                {resumo.quantidade}
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                quinzena atual · {quinzenaCorrente.rotulo}
              </p>
              {resumo.negadas > 0 && (
                <p className="text-xs text-muted-foreground">
                  {resumo.negadas === 1
                    ? "1 negado, fora da contagem"
                    : `${resumo.negadas} negados, fora da contagem`}
                </p>
              )}
            </CardHeader>
          </Card>
        </div>
      </div>

      <div className="space-y-4">
        <h2 className="text-lg font-bold text-foreground">Últimos Lançamentos</h2>

        {ultimasDespesas.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border p-8 text-center bg-card">
            <p className="text-sm text-muted-foreground">Nenhuma movimentação registrada.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Desktop Table */}
            <div className="hidden overflow-x-auto rounded-xl border border-border bg-card md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[120px]">Data</TableHead>
                    <TableHead className="w-[150px]">Tipo</TableHead>
                    <TableHead>Trajeto</TableHead>
                    <TableHead className="w-[120px] text-right">Valor (R$)</TableHead>
                    <TableHead className="w-[120px] text-center">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {ultimasDespesas.map((d) => (
                    <TableRow key={d.id}>
                      <TableCell className="w-[120px] tabular-nums font-medium">
                        {formatarData(d.data)}
                      </TableCell>
                      <TableCell className="w-[150px] font-medium text-foreground">
                        {labelTipo(d.tipo)}
                      </TableCell>
                      <TableCell className="min-w-32 wrap-anywhere whitespace-normal">
                        {d.origem === "—" && d.destino === "—" ? (
                          <span className="text-xs text-muted-foreground">—</span>
                        ) : (
                          <span>
                            {d.origem} <span className="text-muted-foreground">→</span> {d.destino}
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="w-[120px] text-right font-semibold tabular-nums text-primary">
                        {formatarBRL(d.valor_calculado)}
                      </TableCell>
                      <TableCell className="w-[120px] text-center">
                        <StatusBadge status={d.status} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {/* Mobile Cards */}
            <ul className="space-y-3 md:hidden">
              {ultimasDespesas.map((d) => (
                <li
                  key={d.id}
                  className="rounded-xl border border-border bg-card p-4 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold tabular-nums">
                        {formatarData(d.data)}
                      </p>
                      <p className="mt-1 text-xs wrap-anywhere text-muted-foreground">
                        {d.origem === "—" && d.destino === "—"
                          ? labelTipo(d.tipo)
                          : `${d.origem} → ${d.destino}`}
                      </p>
                    </div>
                    <StatusBadge status={d.status} />
                  </div>
                  <div className="mt-3 flex items-center justify-between border-t pt-3">
                    <span className="text-xs text-muted-foreground">
                      Valor Reembolso
                    </span>
                    <span className="text-base font-bold tabular-nums text-primary">
                      {formatarBRL(d.valor_calculado)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>

            <div className="flex justify-end pt-2">
              <Button
                asChild
                variant="outline"
                className="h-11 w-full justify-between sm:w-auto"
              >
                <Link href="/analista/historico">
                  Ver histórico completo
                  <ArrowRight className="size-4" />
                </Link>
              </Button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
