"use client";

import { useEffect } from "react";
import { AlertTriangle, RotateCw } from "lucide-react";

import { Button } from "@/components/ui/button";

/**
 * Fallback de error boundary reaproveitado pelos `error.tsx` de cada segmento. Substitui a
 * página inteira, então traz o `h1` e se anuncia ao leitor de tela.
 *
 * `tentar` é o `retry` do segmento, que busca os dados de novo.
 */
export function ErrorState({
  error,
  tentar,
  titulo = "Algo deu errado",
  descricao = "Não foi possível carregar esta seção. Tente novamente.",
}: {
  /** Um componente cliente pode lançar qualquer valor, não só `Error`. */
  error: unknown;
  tentar: () => void;
  titulo?: string;
  descricao?: string;
}) {
  const { message, digest } = (error ?? {}) as { message?: string; digest?: string };

  useEffect(() => {
    console.error("ErrorBoundary:", message, digest);
  }, [message, digest]);

  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center gap-4 px-6 py-16 text-center"
    >
      <div className="flex size-14 items-center justify-center rounded-full bg-destructive/10">
        <AlertTriangle className="size-7 text-destructive" aria-hidden />
      </div>
      <div className="space-y-1">
        <h1 className="text-base font-semibold">{titulo}</h1>
        <p className="max-w-sm text-sm text-muted-foreground">{descricao}</p>
        {digest && (
          <p className="pt-1 font-mono text-xs text-muted-foreground">
            ref: {digest}
          </p>
        )}
      </div>
      <Button onClick={tentar} className="h-11">
        <RotateCw className="size-4" />
        Tentar novamente
      </Button>
    </div>
  );
}
