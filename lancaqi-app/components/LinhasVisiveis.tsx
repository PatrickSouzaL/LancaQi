"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";

/** Cada linha traz diálogos e botões: milhares delas travam a tela a cada tecla. */
const PASSO = 100;

/**
 * Desenha a lista aos poucos. Só o desenho é limitado: totais, ordenação, filtros e
 * seleção continuam valendo para a lista inteira.
 */
export function useLinhasVisiveis<T>(linhas: T[]) {
  const [limite, setLimite] = useState(PASSO);
  return {
    visiveis: linhas.length > limite ? linhas.slice(0, limite) : linhas,
    mostrarMais: () => setLimite((atual) => atual + PASSO),
  };
}

/** Rodapé da lista; some quando tudo já está na tela. */
export function MostrarMais({
  visiveis,
  total,
  onMostrar,
  nota,
}: {
  visiveis: number;
  total: number;
  onMostrar: () => void;
  nota?: string;
}) {
  if (total <= PASSO) return null;
  return (
    <div className="flex flex-col items-center gap-3 pt-4 text-center text-sm text-muted-foreground">
      <p role="status" className="tabular-nums">
        Mostrando {visiveis} de {total}.{nota && visiveis < total && ` ${nota}`}
      </p>
      {visiveis < total && (
        <Button variant="outline" onClick={onMostrar} className="h-11 sm:h-8">
          Mostrar mais {Math.min(PASSO, total - visiveis)}
        </Button>
      )}
    </div>
  );
}
