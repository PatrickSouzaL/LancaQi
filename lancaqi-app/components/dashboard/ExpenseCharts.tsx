"use client";

// Client por conta do Recharts (usa hooks/medições no browser).
import { useMemo } from "react";
import Link from "next/link";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Label,
  Pie,
  PieChart,
  XAxis,
} from "recharts";
import type { TooltipContentProps } from "recharts";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  type ChartConfig,
} from "@/components/ui/chart";
import { somar } from "@/lib/agregacoes";
import { formatarBRL, formatarData, labelTipo } from "@/lib/format";
import type { DistribuicaoTipo, GastoDiario, TipoDespesa } from "@/lib/types";

// Uma cor por série, a mesma nos dois gráficos. Os tokens `--chart-*` foram escolhidos em
// conjunto para continuarem distintos entre si com daltonismo: não reaproveite uma cor
// para outra série nem acrescente uma sem conferir todos os pares.
const chartConfig = {
  ESCRITORIO: { label: "Escritório", color: "var(--chart-1)" },
  CARRO: { label: "Carro", color: "var(--chart-2)" },
  MOTO: { label: "Moto", color: "var(--chart-3)" },
  DESLOCAMENTO: { label: "Deslocamento", color: "var(--chart-4)" },
  DESPESA: { label: "Despesa", color: "var(--chart-5)" },
} satisfies ChartConfig;

/** Tipos com cor própria no donut. Os demais dividem a cor neutra e viram uma fatia só. */
const COR_DO_TIPO: Partial<Record<TipoDespesa, string>> = {
  ESCRITORIO: chartConfig.ESCRITORIO.color,
  CARRO: chartConfig.CARRO.color,
  MOTO: chartConfig.MOTO.color,
  ALIMENTACAO_EXTERNA: "var(--chart-6)",
  HOSPEDAGEM: "var(--chart-7)",
};
const COR_DEMAIS = "var(--chart-8)";

interface Fatia {
  rotulo: string;
  valor: number;
  fill: string;
  /** Tipos reunidos em "Demais tipos", para a legenda não esconder nenhum valor. */
  detalhe: DistribuicaoTipo[];
}

function montarFatias(distribuicao: DistribuicaoTipo[]): Fatia[] {
  const fatias: Fatia[] = [];
  const demais: DistribuicaoTipo[] = [];
  for (const d of distribuicao) {
    const fill = COR_DO_TIPO[d.tipo];
    if (fill) {
      fatias.push({ rotulo: labelTipo(d.tipo), valor: d.valor, fill, detalhe: [] });
    } else {
      demais.push(d);
    }
  }
  if (demais.length === 1) {
    fatias.push({
      rotulo: labelTipo(demais[0].tipo),
      valor: demais[0].valor,
      fill: COR_DEMAIS,
      detalhe: [],
    });
  } else if (demais.length > 1) {
    fatias.push({
      rotulo: "Demais tipos",
      valor: somar(demais, (d) => d.valor),
      fill: COR_DEMAIS,
      detalhe: demais,
    });
  }
  return fatias;
}

function participacao(valor: number, total: number): string {
  return (valor / total).toLocaleString("pt-BR", {
    style: "percent",
    maximumFractionDigits: 1,
  });
}

function rotuloDia(iso: string): string {
  const [, mes, dia] = iso.split("-");
  return `${dia}/${mes}`;
}

/** Séries empilhadas do gráfico de barras (chaves de dado). */
type SerieBarra = "ESCRITORIO" | "CARRO" | "MOTO" | "DESLOCAMENTO" | "DESPESA";

/** Comum a todas as barras: o contorno na cor do cartão separa os segmentos da pilha. */
const BARRA = {
  stackId: "a",
  maxBarSize: 32,
  stroke: "var(--card)",
  strokeWidth: 1,
} as const;

/** Canto arredondado aplicado ao topo da pilha. */
const RAIO_TOPO: [number, number, number, number] = [4, 4, 0, 0];

function LinhaTooltip({
  cor,
  rotulo,
  valor,
}: {
  cor?: string;
  rotulo: string;
  valor: number;
}) {
  return (
    <div className="flex items-center justify-between gap-6">
      <div className="flex items-center gap-1.5">
        <span
          className="size-2.5 shrink-0 rounded-[2px]"
          style={{ backgroundColor: cor }}
        />
        <span className="text-muted-foreground">{rotulo}</span>
      </div>
      <span className="font-mono font-medium tabular-nums text-foreground">
        {formatarBRL(valor)}
      </span>
    </div>
  );
}

const CAIXA_TOOLTIP =
  "grid min-w-40 gap-1.5 rounded-lg border border-border/50 bg-background px-2.5 py-1.5 text-xs shadow-xl";

/**
 * Tooltip do gráfico de barras. Lista só as séries com valor > 0 (nos dias com
 * despesa, os 3 tipos de deslocamento vêm zerados; nos dias sem, o agregado),
 * cada uma com sua cor, rótulo e valor em BRL.
 */
function TooltipGastos({
  active,
  payload,
  label,
}: Partial<TooltipContentProps<number, string>>) {
  if (!active || !payload?.length) return null;
  const itens = payload.filter((p) => Number(p.value) > 0);
  if (!itens.length) return null;

  return (
    <div className={CAIXA_TOOLTIP}>
      <div className="font-medium">{rotuloDia(String(label))}</div>
      <div className="grid gap-1.5">
        {itens.map((item) => {
          const chave = String(item.dataKey) as keyof typeof chartConfig;
          return (
            <LinhaTooltip
              key={chave}
              cor={item.color}
              rotulo={chartConfig[chave].label}
              valor={Number(item.value)}
            />
          );
        })}
      </div>
    </div>
  );
}

/** Os mesmos valores das barras em texto, para leitor de tela. */
function TabelaPorDia({ gastosPorDia }: { gastosPorDia: GastoDiario[] }) {
  return (
    <div className="sr-only">
      <table>
        <caption>Gastos por dia</caption>
        <thead>
          <tr>
            <th scope="col">Dia</th>
            <th scope="col">Escritório</th>
            <th scope="col">Carro</th>
            <th scope="col">Moto</th>
            <th scope="col">Despesa</th>
          </tr>
        </thead>
        <tbody>
          {gastosPorDia.map((g) => (
            <tr key={g.data}>
              <th scope="row">{formatarData(g.data)}</th>
              <td>{formatarBRL(g.ESCRITORIO)}</td>
              <td>{formatarBRL(g.CARRO)}</td>
              <td>{formatarBRL(g.MOTO)}</td>
              <td>{formatarBRL(g.DESPESA)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Legenda do donut: tipo, valor e participação, sem depender da cor nem do tooltip. */
function LegendaTipos({ fatias, total }: { fatias: Fatia[]; total: number }) {
  return (
    <ul className="w-full min-w-0 space-y-1.5 text-sm">
      {fatias.map((f) => (
        <li key={f.rotulo}>
          <LinhaLegenda cor={f.fill} rotulo={f.rotulo} valor={f.valor} total={total} />
          {f.detalhe.length > 0 && (
            <ul className="mt-1 space-y-1 pl-4 text-xs">
              {f.detalhe.map((d) => (
                <li key={d.tipo}>
                  <LinhaLegenda
                    rotulo={labelTipo(d.tipo)}
                    valor={d.valor}
                    total={total}
                  />
                </li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </ul>
  );
}

function LinhaLegenda({
  cor,
  rotulo,
  valor,
  total,
}: {
  cor?: string;
  rotulo: string;
  valor: number;
  total: number;
}) {
  return (
    <div className="flex items-center gap-2">
      {cor && (
        <span
          className="size-2.5 shrink-0 rounded-[2px]"
          style={{ backgroundColor: cor }}
          aria-hidden
        />
      )}
      <span className="min-w-0 flex-1 text-muted-foreground">{rotulo}</span>
      <span className="font-medium tabular-nums">{formatarBRL(valor)}</span>
      <span className="w-12 shrink-0 text-right tabular-nums text-muted-foreground">
        {participacao(valor, total)}
      </span>
    </div>
  );
}

/** Tooltip do donut: tipo e valor da fatia apontada. */
function TooltipFatia({
  active,
  payload,
}: Partial<TooltipContentProps<number, string>>) {
  const fatia = payload?.[0]?.payload as Fatia | undefined;
  if (!active || !fatia) return null;
  return (
    <div className={CAIXA_TOOLTIP}>
      <LinhaTooltip cor={fatia.fill} rotulo={fatia.rotulo} valor={fatia.valor} />
    </div>
  );
}

const PRIMEIROS_PASSOS = [
  { rotulo: "Cadastrar clientes", href: "/admin/clientes" },
  { rotulo: "Convidar equipe", href: "/admin/equipe" },
  { rotulo: "Conferir taxas", href: "/admin/configuracoes" },
];

/** Ocupa o lugar do gráfico quando não há valor aprovado para mostrar. */
function GraficoVazio({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-64 w-full flex-col items-center justify-center gap-4 rounded-xl border border-dashed border-border p-4 text-center text-sm text-muted-foreground">
      {children}
    </div>
  );
}

export function ExpenseCharts({
  gastosPorDia,
  distribuicao,
  empresaNova,
}: {
  gastosPorDia: GastoDiario[];
  distribuicao: DistribuicaoTipo[];
  /** A empresa ainda não tem lançamento algum: o vazio mostra os primeiros passos. */
  empresaNova: boolean;
}) {
  const total = somar(distribuicao, (d) => d.valor);
  const vazio = total === 0;
  const fatias = useMemo(() => montarFatias(distribuicao), [distribuicao]);

  // Barras empilhadas por dia. Valor 0 vira null → recharts não desenha o
  // segmento nem lista no tooltip. Dias COM despesa: deslocamento agregado numa
  // barra + despesa. Dias SEM despesa: deslocamento detalhado nos 3 tipos.
  const dadosBarra = useMemo(() => {
    const naoZero = (v: number) => (v > 0 ? v : null);
    return gastosPorDia.map((g) => {
      const semDespesa = g.DESPESA === 0;
      const deslocamento = g.ESCRITORIO + g.CARRO + g.MOTO;
      return {
        data: g.data,
        ESCRITORIO: semDespesa ? naoZero(g.ESCRITORIO) : null,
        CARRO: semDespesa ? naoZero(g.CARRO) : null,
        MOTO: semDespesa ? naoZero(g.MOTO) : null,
        DESLOCAMENTO: semDespesa ? null : naoZero(deslocamento),
        DESPESA: semDespesa ? null : naoZero(g.DESPESA),
      };
    });
  }, [gastosPorDia]);

  // Séries que de fato têm dado no período — só elas viram barra e entram na
  // legenda (que fica dinâmica). Sem despesa no período, "Despesa" e o
  // "Deslocamento" agregado somem; sobram só Escritório/Carro/Moto.
  const seriesAtivas = useMemo(() => {
    const tem = (k: SerieBarra) => dadosBarra.some((d) => d[k] != null);
    return {
      ESCRITORIO: tem("ESCRITORIO"),
      CARRO: tem("CARRO"),
      MOTO: tem("MOTO"),
      DESLOCAMENTO: tem("DESLOCAMENTO"),
      DESPESA: tem("DESPESA"),
    };
  }, [dadosBarra]);

  // Topo de cada grupo (recebe o canto arredondado). Detalhe e agregado são
  // mutuamente exclusivos por dia, então cada grupo arredonda seu próprio topo.
  const topoDetalhe = seriesAtivas.MOTO
    ? "MOTO"
    : seriesAtivas.CARRO
      ? "CARRO"
      : seriesAtivas.ESCRITORIO
        ? "ESCRITORIO"
        : null;
  const topoAgregado = seriesAtivas.DESPESA
    ? "DESPESA"
    : seriesAtivas.DESLOCAMENTO
      ? "DESLOCAMENTO"
      : null;

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
      <Card className="shadow-sm xl:col-span-2">
        <CardHeader>
          <CardTitle>Gastos por Dia</CardTitle>
          <CardDescription>
            Evolução diária no período. Nos dias com despesa, o deslocamento aparece
            somado.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {vazio ? (
            <GraficoVazio>
              {empresaNova ? (
                <>
                  <p>
                    Nenhuma despesa lançada ainda. Deixe a empresa pronta para os
                    primeiros lançamentos.
                  </p>
                  <div className="flex flex-wrap justify-center gap-2">
                    {PRIMEIROS_PASSOS.map((passo) => (
                      <Button
                        key={passo.href}
                        variant="outline"
                        asChild
                        className="h-11 text-foreground sm:h-9"
                      >
                        <Link href={passo.href}>{passo.rotulo}</Link>
                      </Button>
                    ))}
                  </div>
                </>
              ) : (
                <p>
                  Nenhuma despesa aprovada neste período. Escolha outro período ou
                  confira a fila de aprovações.
                </p>
              )}
            </GraficoVazio>
          ) : (
            <>
              <ChartContainer config={chartConfig} className="aspect-auto h-64 w-full xl:h-96">
                <BarChart
                  accessibilityLayer
                  data={dadosBarra}
                  aria-label="Gráfico de gastos por dia. Use as setas para percorrer os dias."
                >
                  <CartesianGrid vertical={false} />
                  <XAxis
                    dataKey="data"
                    tickLine={false}
                    axisLine={false}
                    tickMargin={8}
                    tickFormatter={rotuloDia}
                  />
                  <ChartTooltip content={<TooltipGastos />} />
                  <ChartLegend
                    // Sem isto a legenda sai em ordem alfabética, não na da pilha.
                    itemSorter={null}
                    content={
                      <ChartLegendContent className="flex-wrap gap-x-4 gap-y-1 text-xs" />
                    }
                  />
                  {/* Detalhe do deslocamento (dias sem despesa). Só renderiza a
                      série que tem dado — a legenda acompanha. */}
                  {seriesAtivas.ESCRITORIO && (
                    <Bar
                      dataKey="ESCRITORIO"
                      {...BARRA}
                      fill="var(--color-ESCRITORIO)"
                      radius={topoDetalhe === "ESCRITORIO" ? RAIO_TOPO : undefined}
                    />
                  )}
                  {seriesAtivas.CARRO && (
                    <Bar
                      dataKey="CARRO"
                      {...BARRA}
                      fill="var(--color-CARRO)"
                      radius={topoDetalhe === "CARRO" ? RAIO_TOPO : undefined}
                    />
                  )}
                  {seriesAtivas.MOTO && (
                    <Bar
                      dataKey="MOTO"
                      {...BARRA}
                      fill="var(--color-MOTO)"
                      radius={topoDetalhe === "MOTO" ? RAIO_TOPO : undefined}
                    />
                  )}
                  {/* Deslocamento agregado + despesa (dias com despesa). */}
                  {seriesAtivas.DESLOCAMENTO && (
                    <Bar
                      dataKey="DESLOCAMENTO"
                      {...BARRA}
                      fill="var(--color-DESLOCAMENTO)"
                      radius={topoAgregado === "DESLOCAMENTO" ? RAIO_TOPO : undefined}
                    />
                  )}
                  {seriesAtivas.DESPESA && (
                    <Bar
                      dataKey="DESPESA"
                      {...BARRA}
                      fill="var(--color-DESPESA)"
                      radius={topoAgregado === "DESPESA" ? RAIO_TOPO : undefined}
                    />
                  )}
                </BarChart>
              </ChartContainer>
              <TabelaPorDia gastosPorDia={gastosPorDia} />
            </>
          )}
        </CardContent>
      </Card>

      <Card className="shadow-sm">
        <CardHeader>
          <CardTitle>Distribuição por Tipo</CardTitle>
          <CardDescription>Participação no total do período</CardDescription>
        </CardHeader>
        <CardContent>
          {vazio ? (
            <GraficoVazio>
              <p>A divisão por tipo aparece quando houver despesa aprovada.</p>
            </GraficoVazio>
          ) : (
            <div className="flex flex-col items-center gap-4 lg:flex-row lg:gap-8 xl:flex-col xl:gap-4">
              {/* A legenda ao lado traz os mesmos dados em texto. */}
              <ChartContainer
                config={chartConfig}
                aria-hidden
                className="aspect-square w-full max-w-64 shrink-0"
              >
                <PieChart accessibilityLayer={false}>
                  <ChartTooltip content={<TooltipFatia />} />
                  <Pie
                    data={fatias}
                    dataKey="valor"
                    nameKey="rotulo"
                    innerRadius="65%"
                    outerRadius="95%"
                    stroke="var(--card)"
                    strokeWidth={2}
                    rootTabIndex={-1}
                  >
                    <Label
                      content={({ viewBox }) => {
                        if (!viewBox || !("cx" in viewBox)) return null;
                        return (
                          <text
                            x={viewBox.cx}
                            y={viewBox.cy}
                            textAnchor="middle"
                            dominantBaseline="middle"
                          >
                            <tspan
                              x={viewBox.cx}
                              y={(viewBox.cy ?? 0) - 8}
                              className="fill-foreground text-lg font-semibold tabular-nums"
                            >
                              {formatarBRL(total)}
                            </tspan>
                            <tspan
                              x={viewBox.cx}
                              y={(viewBox.cy ?? 0) + 14}
                              className="fill-muted-foreground text-xs"
                            >
                              Total
                            </tspan>
                          </text>
                        );
                      }}
                    />
                  </Pie>
                </PieChart>
              </ChartContainer>
              <LegendaTipos fatias={fatias} total={total} />
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
