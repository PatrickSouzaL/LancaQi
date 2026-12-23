"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import { marcarLotePago } from "@/app/actions/admin-actions";
import { AnalistaCell } from "@/components/admin/AnalistaCell";
import {
  CabecalhoOrdenavel,
  useDespesasOrdenadas,
} from "@/components/admin/OrdenacaoDespesas";
import { StatusBadge, TipoBadge } from "@/components/admin/StatusBadges";
import { useEmpresaExibida } from "@/components/EmpresaAtiva";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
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
  COLUNA_LARGA,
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
import type { ModoFechamento } from "@/lib/periodo";
import type { Despesa } from "@/lib/types";
import { cn } from "@/lib/utils";

const TITULO: Record<ModoFechamento, string> = {
  atual: "Despesas Aprovadas",
  anterior: "Despesas Aprovadas do Período",
  atrasadas: "Despesas Atrasadas",
};

/**
 * Consolidação das despesas para pagamento em lote no Fechamento.
 *
 * A lista só contém despesas que passaram pelo gate de aprovação. Na quinzena vigente e
 * nas atrasadas, todas as linhas são APROVADO (aguardando pagamento). Na quinzena
 * anterior entram também as PAGO: a coluna Status aparece e só as APROVADO ficam
 * selecionáveis, permitindo pagar em lote o que foi aprovado depois da virada.
 *
 * PAGO não tem volta, então o pagamento passa por uma confirmação com a quantidade e o
 * total. Os ids do cliente não são autoritativos: a action só paga APROVADO da empresa.
 */
export function FechamentoClient({
  despesas,
  modo,
  queryExport,
}: {
  despesas: Despesa[];
  modo: ModoFechamento;
  /** Recorte e empresa exibidos, para o arquivo cobrir o que está na tela. */
  queryExport: string;
}) {
  const empresa = useEmpresaExibida();
  const [selecionados, setSelecionados] = useState<Set<string>>(new Set());
  const [confirmando, setConfirmando] = useState(false);
  // Fixado ao abrir a confirmação: paga exatamente o que o diálogo mostrou.
  const [lote, setLote] = useState<Despesa[]>([]);
  const [processando, startTransition] = useTransition();
  const tituloRef = useRef<HTMLDivElement>(null);
  const gatilhoRef = useRef<HTMLButtonElement>(null);

  const consulta = modo === "anterior";

  // Ordenação client-side (headers clicáveis). Padrão: data desc.
  const { ordenadas, ordenacao, alternar } = useDespesasOrdenadas(despesas);
  const { visiveis, mostrarMais } = useLinhasVisiveis(ordenadas);

  // Só APROVADO é pagável; as PAGO da consulta ficam apenas como leitura.
  const selecionaveis = useMemo(
    () => despesas.filter((d) => d.status === "APROVADO"),
    [despesas],
  );

  // A seleção vale só para o que está na tela: ids que saíram da lista não contam.
  const marcadas = useMemo(
    () => selecionaveis.filter((d) => selecionados.has(d.id)),
    [selecionaveis, selecionados],
  );

  const resumoSelecao = `${marcadas.length} ${
    marcadas.length === 1 ? "selecionada" : "selecionadas"
  } (${formatarBRL(somar(marcadas, (d) => d.valor_calculado))})`;

  const headerState: boolean | "indeterminate" =
    marcadas.length === 0
      ? false
      : marcadas.length === selecionaveis.length || "indeterminate";

  function alternarTodos(marcado: boolean | "indeterminate") {
    setSelecionados(
      marcado === true ? new Set(selecionaveis.map((d) => d.id)) : new Set(),
    );
  }

  function alternarUm(id: string, marcado: boolean | "indeterminate") {
    setSelecionados((prev) => {
      const proximo = new Set(prev);
      if (marcado === true) proximo.add(id);
      else proximo.delete(id);
      return proximo;
    });
  }

  function aoMudarConfirmacao(aberto: boolean) {
    if (processando) return;
    if (aberto) setLote(marcadas);
    setConfirmando(aberto);
  }

  function pagarLote(e: React.MouseEvent) {
    e.preventDefault();
    startTransition(async () => {
      const resultado = await executarAcao(() =>
        marcarLotePago(
          lote.map((d) => d.id),
          empresa.id,
        ),
      );
      setConfirmando(false);
      if (!resultado.ok) {
        avisarErro(resultado.error);
        return;
      }
      setSelecionados(new Set());
      if (resultado.aviso) {
        toast.warning(resultado.aviso);
      } else {
        toast.success(
          resultado.atualizadas === 1
            ? "1 despesa marcada como paga."
            : `${resultado.atualizadas} despesas marcadas como pagas.`,
        );
      }
    });
  }

  return (
    <Card className="shadow-sm">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-4">
        <div className="space-y-1.5">
          <CardTitle ref={tituloRef} tabIndex={-1} className="outline-none">
            {TITULO[modo]}
          </CardTitle>
          <CardDescription>
            {consulta ? (
              <>
                {despesas.length}{" "}
                {despesas.length === 1 ? "lançamento" : "lançamentos"} •{" "}
                {formatarBRL(somar(despesas, (d) => d.valor_calculado))} aprovados
                no período
                {selecionaveis.length > 0 && <> • {resumoSelecao}</>}
              </>
            ) : (
              <>
                {despesas.length} {despesas.length === 1 ? "aprovada" : "aprovadas"}{" "}
                • {resumoSelecao}
              </>
            )}
          </CardDescription>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" asChild className="h-11 sm:h-8">
            <a href={`/admin/fechamento/export?${queryExport}`}>Exportar CSV</a>
          </Button>
          {selecionaveis.length > 0 && (
            <AlertDialog open={confirmando} onOpenChange={aoMudarConfirmacao}>
              <AlertDialogTrigger asChild>
                <Button
                  ref={gatilhoRef}
                  disabled={marcadas.length === 0 || processando}
                  className="h-11 sm:h-8"
                >
                  Marcar como pagas
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent
                onCloseAutoFocus={(e) => {
                  // Depois de pagar, o botão some ou fica desabilitado e não recebe foco.
                  if (gatilhoRef.current?.disabled === false) return;
                  e.preventDefault();
                  tituloRef.current?.focus();
                }}
              >
                <AlertDialogHeader>
                  <AlertDialogTitle>
                    {lote.length === 1
                      ? "Marcar 1 despesa como paga?"
                      : `Marcar ${lote.length} despesas como pagas?`}
                  </AlertDialogTitle>
                  <AlertDialogDescription>
                    Total de{" "}
                    <span className="font-medium text-foreground tabular-nums">
                      {formatarBRL(somar(lote, (d) => d.valor_calculado))}
                    </span>
                    . Esta ação não pode ser desfeita.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel
                    disabled={processando}
                    className="h-11 sm:h-8"
                  >
                    Cancelar
                  </AlertDialogCancel>
                  <AlertDialogAction
                    onClick={pagarLote}
                    disabled={processando}
                    className="h-11 sm:h-8"
                  >
                    {processando ? (
                      <>
                        <Loader2 className="size-4 animate-spin" />
                        Processando...
                      </>
                    ) : (
                      "Marcar como pagas"
                    )}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </div>
      </CardHeader>
      <CardContent>
        {despesas.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            {modo === "atual" && (
              <>
                Nenhuma despesa aprovada para pagamento.{" "}
                <Link
                  href="/admin/aprovacoes"
                  className="inline-block py-0.5 font-medium text-primary underline underline-offset-4"
                >
                  Ver Aprovações
                </Link>
              </>
            )}
            {modo === "anterior" && "Nenhuma despesa aprovada no período."}
            {modo === "atrasadas" &&
              "Nenhuma despesa atrasada para pagar."}
          </p>
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10">
                    <Checkbox
                      checked={headerState}
                      onCheckedChange={alternarTodos}
                      aria-label="Selecionar todas"
                      disabled={selecionaveis.length === 0}
                    />
                  </TableHead>
                  {consulta && <TableHead className={COLUNA_LARGA}>Status</TableHead>}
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
                  >
                    Valor (R$)
                  </CabecalhoOrdenavel>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visiveis.map((d) => {
                  const marcado = d.status === "APROVADO" && selecionados.has(d.id);
                  return (
                    <TableRow
                      key={d.id}
                      data-state={marcado ? "selected" : undefined}
                    >
                      <TableCell>
                        {/* Só as APROVADO são pagáveis; as PAGO ficam sem
                            checkbox (a coluna Status ao lado indica o estado). */}
                        {d.status === "APROVADO" && (
                          <Checkbox
                            checked={marcado}
                            onCheckedChange={(v) => alternarUm(d.id, v)}
                            aria-label={`Selecionar despesa de ${d.usuario_nome}, ${formatarData(d.data)}, ${formatarBRL(d.valor_calculado)}`}
                          />
                        )}
                      </TableCell>
                      {consulta && (
                        <TableCell className={COLUNA_LARGA}>
                          <StatusBadge status={d.status} />
                        </TableCell>
                      )}
                      <TableCell>
                        <AnalistaCell nome={d.usuario_nome}>
                          {formatarData(d.data)}
                          <TipoBadge tipo={d.tipo} />
                          {d.quantidade_km > 0 && formatarKm(d.quantidade_km)}
                          {consulta && <StatusBadge status={d.status} />}
                        </AnalistaCell>
                      </TableCell>
                      <TableCell
                        className={cn("tabular-nums text-muted-foreground", COLUNA_LARGA)}
                      >
                        {formatarData(d.data)}
                      </TableCell>
                      <TableCell className={COLUNA_LARGA}>
                        <TipoBadge tipo={d.tipo} />
                      </TableCell>
                      <TableCell className={cn("text-right tabular-nums", COLUNA_LARGA)}>
                        {formatarKm(d.quantidade_km)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums font-medium">
                        {formatarBRL(d.valor_calculado)}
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
