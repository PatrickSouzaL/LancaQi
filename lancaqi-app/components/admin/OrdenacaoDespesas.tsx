"use client";

import { useMemo, useState } from "react";
import { ChevronDown, ChevronsUpDown, ChevronUp } from "lucide-react";

import { TableHead } from "@/components/ui/table";
import { labelTipo } from "@/lib/format";
import type { Despesa } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Colunas ordenáveis das tabelas de despesa (Fechamento e Auditoria). */
export type ChaveDespesa =
  | "usuario_nome"
  | "data"
  | "tipo"
  | "origem"
  | "destino"
  | "quantidade_km"
  | "valor_calculado"
  | "status";

export interface Ordenacao {
  coluna: ChaveDespesa | null;
  direcao: "asc" | "desc";
}

function comparar(a: Despesa, b: Despesa, chave: ChaveDespesa): number {
  switch (chave) {
    case "quantidade_km":
    case "valor_calculado":
      return a[chave] - b[chave];
    case "data":
      return a.data.localeCompare(b.data); // ISO — comparável lexicograficamente
    case "tipo":
      return labelTipo(a.tipo).localeCompare(labelTipo(b.tipo), "pt-BR");
    default:
      return String(a[chave]).localeCompare(String(b[chave]), "pt-BR");
  }
}

/** Ordem neutra padrão: pela DATA da despesa, mais nova primeiro. */
const POR_DATA_DESC = (a: Despesa, b: Despesa) => b.data.localeCompare(a.data);

/**
 * Ordenação client-side de despesas com ciclo de 3 estados por coluna:
 * neutro → crescente → decrescente → neutro.
 *
 * No estado neutro (padrão), usa `ordemNeutra` — por padrão a DATA da despesa
 * (mais nova primeiro). O sort é estável, então empates preservam a ordem
 * original recebida.
 */
export function useDespesasOrdenadas(
  despesas: Despesa[],
  ordemNeutra: (a: Despesa, b: Despesa) => number = POR_DATA_DESC,
) {
  const [ordenacao, setOrdenacao] = useState<Ordenacao>({
    coluna: null,
    direcao: "asc",
  });

  function alternar(coluna: ChaveDespesa) {
    setOrdenacao((prev) => {
      if (prev.coluna !== coluna) return { coluna, direcao: "asc" };
      if (prev.direcao === "asc") return { coluna, direcao: "desc" };
      return { coluna: null, direcao: "asc" }; // volta ao neutro
    });
  }

  const ordenadas = useMemo(() => {
    const base = [...despesas];
    if (ordenacao.coluna === null) {
      return base.sort(ordemNeutra);
    }
    const fator = ordenacao.direcao === "asc" ? 1 : -1;
    const chave = ordenacao.coluna;
    return base.sort((a, b) => fator * comparar(a, b, chave));
  }, [despesas, ordenacao, ordemNeutra]);

  return { ordenadas, ordenacao, alternar };
}

/**
 * Cabeçalho de tabela clicável com indicador de ordenação. Sem coluna ativa,
 * mostra o ícone neutro (setas duplas); ativo, mostra a seta do sentido.
 */
export function CabecalhoOrdenavel({
  children,
  chave,
  ordenacao,
  onOrdenar,
  className,
  align = "left",
}: {
  children: React.ReactNode;
  chave: ChaveDespesa;
  ordenacao: Ordenacao;
  onOrdenar: (coluna: ChaveDespesa) => void;
  className?: string;
  align?: "left" | "right" | "center";
}) {
  const ativo = ordenacao.coluna === chave;
  const Icone = ativo
    ? ordenacao.direcao === "asc"
      ? ChevronUp
      : ChevronDown
    : ChevronsUpDown;

  return (
    <TableHead
      aria-sort={
        !ativo
          ? "none"
          : ordenacao.direcao === "asc"
            ? "ascending"
            : "descending"
      }
      className={cn(
        align === "right" && "text-right",
        align === "center" && "text-center",
        className,
      )}
    >
      <button
        type="button"
        onClick={() => onOrdenar(chave)}
        className={cn(
          "inline-flex h-11 items-center gap-1 transition-colors select-none hover:text-foreground sm:h-10",
          align === "right" && "flex-row-reverse",
        )}
      >
        {children}
        <Icone
          className={cn(
            "size-3.5 shrink-0",
            ativo ? "text-foreground" : "text-muted-foreground/80",
          )}
        />
      </button>
    </TableHead>
  );
}
