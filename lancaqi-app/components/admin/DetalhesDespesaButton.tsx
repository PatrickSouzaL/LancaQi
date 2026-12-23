"use client";

import { Eye } from "lucide-react";

import { StatusBadge, TipoBadge } from "@/components/admin/StatusBadges";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  formatarBRL,
  formatarData,
  formatarDiaDe,
  formatarKm,
} from "@/lib/format";
import type { Despesa } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Uma linha rótulo/valor do painel de detalhes. */
function Linha({
  rotulo,
  larga = false,
  children,
}: {
  rotulo: string;
  /** Ocupa as duas colunas. */
  larga?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("flex flex-col gap-0.5", larga && "col-span-2")}>
      <dt className="text-xs font-medium text-muted-foreground">{rotulo}</dt>
      <dd className="text-sm text-foreground">{children}</dd>
    </div>
  );
}

/**
 * Botão que abre os detalhes completos de uma despesa (leitura), com destaque
 * para o campo `descrição`, que não cabe nas colunas da tabela. Reutilizado na
 * Auditoria e na aba Aprovações. Todo texto é renderizado como conteúdo puro
 * (escape do React, sem HTML → sem XSS). "Fechar" é um `Cancel` porque é nele que o
 * AlertDialog põe o foco ao abrir.
 */
export function DetalhesDespesaButton({ despesa }: { despesa: Despesa }) {
  const temTrajeto = despesa.origem !== "—" || despesa.destino !== "—";

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="size-11 text-muted-foreground hover:text-foreground sm:size-8"
          aria-label={`Ver detalhes da despesa de ${despesa.usuario_nome}`}
        >
          <Eye className="size-4" />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Detalhes da despesa</AlertDialogTitle>
          <AlertDialogDescription>
            Despesa de {despesa.usuario_nome} em {formatarData(despesa.data)}.
          </AlertDialogDescription>
        </AlertDialogHeader>

        <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
          <Linha rotulo="Analista">{despesa.usuario_nome}</Linha>
          <Linha rotulo="Data">
            <span className="tabular-nums">{formatarData(despesa.data)}</span>
          </Linha>
          <Linha rotulo="Registrado em">
            <span className="tabular-nums">
              {formatarDiaDe(despesa.criado_em)} • {despesa.hora}
            </span>
          </Linha>
          <Linha rotulo="Tipo">
            <TipoBadge tipo={despesa.tipo} />
          </Linha>
          <Linha rotulo="Status">
            <StatusBadge status={despesa.status} />
          </Linha>

          {temTrajeto && (
            <Linha rotulo="Trajeto">
              {despesa.origem} <span className="text-muted-foreground">→</span>{" "}
              {despesa.destino}
            </Linha>
          )}
          {despesa.quantidade_km > 0 && (
            <Linha rotulo="Distância">
              <span className="tabular-nums">
                {formatarKm(despesa.quantidade_km)}
              </span>
            </Linha>
          )}

          <Linha rotulo="Valor">
            <span className="font-medium tabular-nums">
              {formatarBRL(despesa.valor_calculado)}
            </span>
          </Linha>
          {despesa.valor_declarado != null && (
            <Linha rotulo="Valor declarado">
              <span className="tabular-nums">
                {formatarBRL(despesa.valor_declarado)}
              </span>
            </Linha>
          )}

          <Linha rotulo="Descrição" larga>
            {despesa.descricao ? (
              <span className="whitespace-pre-wrap">{despesa.descricao}</span>
            ) : (
              <span className="text-muted-foreground">
                Sem descrição informada.
              </span>
            )}
          </Linha>

          {despesa.status === "NEGADO" && (
            <Linha rotulo="Motivo da negação" larga>
              <span className="whitespace-pre-wrap">
                {despesa.motivo_negacao ?? "Nenhum motivo informado."}
              </span>
            </Linha>
          )}
        </dl>

        <AlertDialogFooter>
          <AlertDialogCancel className="h-11 sm:h-8">Fechar</AlertDialogCancel>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
