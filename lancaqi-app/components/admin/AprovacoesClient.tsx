"use client";

import { useCallback, useMemo, useState, useTransition } from "react";
import { CalendarClock, CheckCircle2, Loader2, TriangleAlert } from "lucide-react";
import { toast } from "sonner";

import { aprovarLote } from "@/app/actions/admin-actions";
import {
  CabecalhoOrdenavel,
  useDespesasOrdenadas,
} from "@/components/admin/OrdenacaoDespesas";
import { AnalistaCell } from "@/components/admin/AnalistaCell";
import { AprovarDespesaButton } from "@/components/admin/AprovarDespesaButton";
import { DetalhesDespesaButton } from "@/components/admin/DetalhesDespesaButton";
import { NegarDespesaButton } from "@/components/admin/NegarDespesaButton";
import { TipoBadge } from "@/components/admin/StatusBadges";
import { useEmpresaExibida } from "@/components/EmpresaAtiva";
import { FocoNoTitulo } from "@/components/FocoNoTitulo";
import { MostrarMais, useLinhasVisiveis } from "@/components/LinhasVisiveis";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  COLUNA_EXTRA,
  COLUNA_LARGA,
  COLUNA_MEDIA,
  SO_ESTREITA,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { avisarErro, executarAcao } from "@/lib/acao-cliente";
import { somar } from "@/lib/agregacoes";
import { formatarBRL, formatarData, formatarKm } from "@/lib/format";
import type { Despesa } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * Painel de Aprovações (gate do Admin). Lista as despesas PENDENTES enviadas
 * pelos analistas. Duas formas de aprovar:
 *  - Em massa: seleção por checkbox + "Aprovar selecionadas" (`aprovarLote`).
 *  - Individual: negar exige um motivo por linha (`NegarDespesaButton`).
 *
 * As decisões rodam em Server Actions que revalidam esta rota: as linhas
 * decididas somem da fila na próxima renderização. A aprovação envia o valor e a
 * data que o gestor viu, e o servidor recusa se o analista os mudou nesse meio tempo. A lista do
 * cliente nunca é autoritativa: o servidor só transiciona PENDENTE e a RLS é a barreira
 * final. Cabeçalhos ordenáveis; ordem neutra pela DATA (desc).
 *
 * Lançamentos de antes da quinzena vigente ganham um selo porque a competência é a DATA
 * da despesa: ao serem aprovados, somam na aba "Quinzena anterior" ou "Atrasadas" do
 * Fechamento, não na atual. Enquanto seguirem pendentes, não somam em nenhuma.
 */
export function AprovacoesClient({
  pendentes,
  inicioQuinzenaAtual,
  inicioQuinzenaAnterior,
}: {
  pendentes: Despesa[];
  /** Primeiro dia da quinzena vigente (ISO), resolvido no servidor. */
  inicioQuinzenaAtual: string;
  /** Primeiro dia da quinzena anterior (ISO); antes dele, a despesa está atrasada. */
  inicioQuinzenaAnterior: string;
}) {
  const empresa = useEmpresaExibida();
  // Id → o que foi visto ao marcar (`vista`).
  const [selecionados, setSelecionados] = useState<Map<string, string>>(new Map());
  const [processando, startTransition] = useTransition();

  const { ordenadas, ordenacao, alternar } = useDespesasOrdenadas(pendentes);
  const { visiveis, mostrarMais } = useLinhasVisiveis(ordenadas);

  const total = useMemo(
    () => somar(pendentes, (d) => d.valor_calculado),
    [pendentes],
  );

  // A seleção vale só para o que está na tela e com o valor e a data de quando foi marcada.
  // Se a lista volta do servidor diferente, a linha desmarca e pede nova conferência.
  const estaMarcada = useCallback(
    (d: Despesa) => selecionados.get(d.id) === vista(d),
    [selecionados],
  );
  const marcadas = useMemo(
    () => pendentes.filter(estaMarcada),
    [pendentes, estaMarcada],
  );

  const headerState: boolean | "indeterminate" =
    marcadas.length === 0
      ? false
      : marcadas.length === pendentes.length || "indeterminate";

  function alternarTodos(marcado: boolean | "indeterminate") {
    setSelecionados(
      new Map(
        marcado === true ? pendentes.map((d) => [d.id, vista(d)]) : [],
      ),
    );
  }

  function alternarUm(d: Despesa, marcado: boolean | "indeterminate") {
    setSelecionados((prev) => {
      const proximo = new Map(prev);
      if (marcado === true) proximo.set(d.id, vista(d));
      else proximo.delete(d.id);
      return proximo;
    });
  }

  function aprovarSelecionados() {
    if (marcadas.length === 0) return;
    startTransition(async () => {
      const resultado = await executarAcao(() =>
        aprovarLote(
          marcadas.map((d) => ({ id: d.id, valor: d.valor_calculado, data: d.data })),
          empresa.id,
        ),
      );
      if (!resultado.ok) {
        avisarErro(resultado.error);
        return;
      }
      setSelecionados(new Map());
      if (resultado.aviso) {
        toast.warning(resultado.aviso);
      } else {
        toast.success(
          resultado.atualizadas === 1
            ? "1 despesa aprovada."
            : `${resultado.atualizadas} despesas aprovadas.`,
        );
      }
    });
  }

  return (
    <Card className="shadow-sm">
      <FocoNoTitulo itens={pendentes.length} />
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-4">
        <div className="space-y-1.5">
          <CardTitle>Despesas aguardando aprovação</CardTitle>
          <CardDescription>
            {pendentes.length}{" "}
            {pendentes.length === 1 ? "pendente" : "pendentes"} •{" "}
            {formatarBRL(total)}
            {marcadas.length > 0 && (
              <>
                {" "}
                • {marcadas.length}{" "}
                {marcadas.length === 1 ? "selecionada" : "selecionadas"} (
                {formatarBRL(somar(marcadas, (d) => d.valor_calculado))})
              </>
            )}
          </CardDescription>
        </div>
        {pendentes.length > 0 && (
          <Button
            disabled={marcadas.length === 0 || processando}
            onClick={aprovarSelecionados}
            className="h-11 bg-emerald-700 text-white hover:bg-emerald-800 sm:h-8"
          >
            {processando ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Aprovando...
              </>
            ) : (
              <>
                <CheckCircle2 className="size-4" />
                Aprovar selecionadas
              </>
            )}
          </Button>
        )}
      </CardHeader>
      <CardContent>
        {pendentes.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            Nenhuma despesa pendente de aprovação. Novos lançamentos da equipe
            aparecem aqui.
          </p>
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-8 @4xl/tabela:w-10">
                    <Checkbox
                      checked={headerState}
                      onCheckedChange={alternarTodos}
                      aria-label="Selecionar todas"
                    />
                  </TableHead>
                  <CabecalhoOrdenavel
                    chave="usuario_nome"
                    ordenacao={ordenacao}
                    onOrdenar={alternar}
                  >
                    Analista
                  </CabecalhoOrdenavel>
                  <CabecalhoOrdenavel
                    chave="data"
                    ordenacao={ordenacao}
                    onOrdenar={alternar}
                    className={COLUNA_LARGA}
                  >
                    Data
                  </CabecalhoOrdenavel>
                  <CabecalhoOrdenavel
                    chave="tipo"
                    ordenacao={ordenacao}
                    onOrdenar={alternar}
                    className={COLUNA_LARGA}
                  >
                    Tipo
                  </CabecalhoOrdenavel>
                  <TableHead className={COLUNA_EXTRA}>Origem</TableHead>
                  <TableHead className={COLUNA_MEDIA}>Destino</TableHead>
                  <CabecalhoOrdenavel
                    chave="quantidade_km"
                    ordenacao={ordenacao}
                    onOrdenar={alternar}
                    align="right"
                    className={COLUNA_LARGA}
                  >
                    KM
                  </CabecalhoOrdenavel>
                  <CabecalhoOrdenavel
                    chave="valor_calculado"
                    ordenacao={ordenacao}
                    onOrdenar={alternar}
                    align="right"
                    className={COLUNA_LARGA}
                  >
                    Valor (R$)
                  </CabecalhoOrdenavel>
                  <TableHead className="text-right max-sm:px-0">
                    <span className={SO_ESTREITA}>Valor e ações</span>
                    <span className="hidden @4xl/tabela:inline">Ações</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visiveis.map((d) => {
                  const marcado = estaMarcada(d);
                  const selo = d.data < inicioQuinzenaAtual && (
                    <SeloQuinzena atrasada={d.data < inicioQuinzenaAnterior} />
                  );
                  return (
                    <TableRow
                      key={d.id}
                      data-state={marcado ? "selected" : undefined}
                    >
                      <TableCell>
                        <Checkbox
                          checked={marcado}
                          onCheckedChange={(v) => alternarUm(d, v)}
                          aria-label={`Selecionar despesa de ${d.usuario_nome}, ${formatarData(d.data)}, ${formatarBRL(d.valor_calculado)}`}
                        />
                      </TableCell>
                      <TableCell>
                        <AnalistaCell nome={d.usuario_nome}>
                          {formatarData(d.data)}
                          <TipoBadge tipo={d.tipo} />
                          {selo}
                        </AnalistaCell>
                      </TableCell>
                      <TableCell
                        className={cn("tabular-nums text-muted-foreground", COLUNA_LARGA)}
                      >
                        <span className="flex flex-col items-start gap-1">
                          {formatarData(d.data)}
                          {selo}
                        </span>
                      </TableCell>
                      <TableCell className={COLUNA_LARGA}>
                        <TipoBadge tipo={d.tipo} />
                      </TableCell>
                      <TableCell className={cn("text-muted-foreground", COLUNA_EXTRA)}>
                        <span className="block max-w-32 truncate" title={d.origem}>
                          {d.origem}
                        </span>
                      </TableCell>
                      <TableCell className={cn("text-muted-foreground", COLUNA_MEDIA)}>
                        <span className="block max-w-44 truncate" title={d.destino}>
                          {d.destino}
                        </span>
                      </TableCell>
                      <TableCell className={cn("text-right tabular-nums", COLUNA_LARGA)}>
                        {formatarKm(d.quantidade_km)}
                      </TableCell>
                      <TableCell
                        className={cn("text-right font-medium tabular-nums", COLUNA_LARGA)}
                      >
                        {formatarBRL(d.valor_calculado)}
                      </TableCell>
                      <TableCell className="max-sm:px-0">
                        <p className={cn("text-right font-medium tabular-nums", SO_ESTREITA)}>
                          {formatarBRL(d.valor_calculado)}
                        </p>
                        <div className="flex items-center justify-end @4xl/tabela:gap-1">
                          <DetalhesDespesaButton despesa={d} />
                          <AprovarDespesaButton despesa={d} />
                          <NegarDespesaButton id={d.id} nome={d.usuario_nome} />
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
            <MostrarMais
              visiveis={visiveis.length}
              total={ordenadas.length}
              onMostrar={mostrarMais}
              nota="“Selecionar todas” inclui as que ainda não aparecem."
            />
          </>
        )}
      </CardContent>
    </Card>
  );
}

/** O que o gestor confere antes de aprovar, em uma chave comparável. */
const vista = (d: Despesa) => `${d.valor_calculado}|${d.data}`;

/** A despesa atravessou a virada: diz em qual aba do Fechamento ela entra se aprovada. */
function SeloQuinzena({ atrasada }: { atrasada: boolean }) {
  const Icone = atrasada ? TriangleAlert : CalendarClock;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium",
        atrasada
          ? "border-rose-300 bg-rose-50 text-rose-800"
          : "border-amber-300 bg-amber-50 text-amber-800",
      )}
      title={`Ao aprovar, entra na aba "${
        atrasada ? "Atrasadas" : "Quinzena anterior"
      }" do Fechamento.`}
    >
      <Icone className="hidden size-3 @4xl/tabela:block" />
      {atrasada ? "atrasada" : "quinzena anterior"}
    </span>
  );
}
