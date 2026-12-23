"use client";

import { useId, useMemo, useState } from "react";

import { CelulaPrincipal } from "@/components/admin/AnalistaCell";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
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
import { SEM_CLIENTE_ID } from "@/lib/clientes-fechamento";
import { contarLancamentos, formatarBRL, formatarKm } from "@/lib/format";
import type { ResumoFechamentoCliente } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * Resumo do fechamento por cliente com filtro opcional de clientes internos
 * (`clientes.interno`). O total acompanha as linhas visíveis, e o valor oculto aparece
 * ao lado para a conta fechar com o resumo por analista. Client component só por causa
 * do estado do checkbox: os dados chegam prontos do servidor.
 */
export function ResumoClientesCard({
  resumoClientes,
  titulo,
  queryExport,
}: {
  resumoClientes: ResumoFechamentoCliente[];
  /** Recorte exibido, ex.: "Quinzena de 1–15 dez 2026". */
  titulo: string;
  /** Recorte e empresa exibidos, para o arquivo cobrir o que está na tela. */
  queryExport: string;
}) {
  const [ocultarInternos, setOcultarInternos] = useState(true);
  const checkboxId = useId();

  // `internos=1` espelha o checkbox da tela no arquivo.
  function hrefExport(base: string): string {
    const params = new URLSearchParams(queryExport);
    if (!ocultarInternos) params.set("internos", "1");
    return `${base}?${params}`;
  }

  // Só faz sentido oferecer o toggle quando há algum cliente interno no período.
  const temInternos = useMemo(
    () => resumoClientes.some((r) => r.interno),
    [resumoClientes],
  );

  const visiveis = useMemo(
    () =>
      ocultarInternos
        ? resumoClientes.filter((r) => !r.interno)
        : resumoClientes,
    [resumoClientes, ocultarInternos],
  );

  const totalOculto = ocultarInternos
    ? somar(
        resumoClientes.filter((r) => r.interno),
        (r) => r.totalPendente,
      )
    : 0;

  return (
    <Card className="shadow-sm">
      <CardHeader className="max-sm:grid-cols-1!">
        <CardTitle>Resumo por Cliente</CardTitle>
        <CardDescription>
          {titulo} • {formatarBRL(somar(visiveis, (r) => r.totalPendente))}
          {totalOculto > 0 && (
            <>
              {" "}
              • mais {formatarBRL(totalOculto)} em clientes internos ocultos
            </>
          )}
        </CardDescription>
        {temInternos && (
          <div className="mt-2 flex items-center gap-2">
            <Checkbox
              id={checkboxId}
              checked={ocultarInternos}
              onCheckedChange={(estado) => setOcultarInternos(estado === true)}
            />
            <Label
              htmlFor={checkboxId}
              className="text-xs font-normal text-muted-foreground"
            >
              Ocultar clientes internos
            </Label>
          </div>
        )}
        {visiveis.length > 0 && (
          <CardAction className="flex flex-wrap gap-2 max-sm:col-start-1 max-sm:row-span-1 max-sm:row-start-auto max-sm:mt-2 max-sm:justify-self-start">
            <Button variant="outline" asChild className="h-11 sm:h-8">
              <a href={hrefExport("/admin/fechamento/export/clientes")}>
                Exportar Excel
              </a>
            </Button>
            <Button variant="outline" asChild className="h-11 sm:h-8">
              <a href={hrefExport("/admin/fechamento/export/clientes/pdf")}>
                Exportar PDF
              </a>
            </Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent>
        {visiveis.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            {temInternos
              ? 'Só há despesas de clientes internos neste período. Desmarque "Ocultar clientes internos" para ver.'
              : "Nenhuma despesa aprovada no período."}
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Cliente</TableHead>
                <TableHead className={cn("text-right", COLUNA_LARGA)}>Lançamentos</TableHead>
                <TableHead className={cn("text-right", COLUNA_LARGA)}>KM</TableHead>
                <TableHead className="text-right">Total (R$)</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visiveis.map((r) => {
                const semCliente = r.cliente_id === SEM_CLIENTE_ID;
                return (
                  <TableRow key={r.cliente_id}>
                    <TableCell
                      className={cn(semCliente && "text-muted-foreground italic")}
                    >
                      <CelulaPrincipal titulo={r.cliente_nome}>
                        {contarLancamentos(r.quantidadeLancamentos)}
                        {r.totalKm > 0 && ` · ${formatarKm(r.totalKm)}`}
                      </CelulaPrincipal>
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
                );
              })}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
