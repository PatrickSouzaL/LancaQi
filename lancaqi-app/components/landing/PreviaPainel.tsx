"use client";

import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Check, RotateCcw } from "lucide-react";
import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";

import { StatusBadge, TipoBadge } from "@/components/admin/StatusBadges";
import {
  APROVADO_ANTES,
  EMPRESA_DEMO,
  FILA_DEMO,
  TAXAS_DEMO,
  type LancamentoDemo,
} from "@/components/landing/dados";
import { Button } from "@/components/ui/button";
import { arredondar, calcularPrevia } from "@/lib/calculo";
import { formatarBRL, formatarKm } from "@/lib/format";

const valorDe = (l: LancamentoDemo) =>
  calcularPrevia(l.tipo, l.km, TAXAS_DEMO, l.valorDeclarado);

/**
 * Fila de aprovação em miniatura, com os componentes e o cálculo do próprio app. Aprovar
 * soma no total da quinzena, que é a ideia central do produto.
 */
export function PreviaPainel() {
  const [aprovados, setAprovados] = useState<ReadonlySet<string>>(new Set());
  const caixa = useRef<HTMLElement>(null);
  const total = arredondar(
    APROVADO_ANTES +
      FILA_DEMO.filter((l) => aprovados.has(l.id)).reduce((s, l) => s + valorDe(l), 0),
  );
  const restantes = FILA_DEMO.length - aprovados.size;

  /** O botão usado some da tela: o foco segue para o próximo, senão o teclado se perde. */
  function mudar(proximos: ReadonlySet<string>) {
    flushSync(() => setAprovados(proximos));
    caixa.current?.querySelector("button")?.focus({ preventScroll: true });
  }

  return (
    <section
      ref={caixa}
      aria-label="Demonstração da fila de aprovações"
      className="rounded-2xl border bg-card shadow-[0_24px_60px_-28px_oklch(0.45_0.08_232/0.45)]"
    >
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2 border-b px-4 py-4 sm:px-5">
        <div>
          <p className="text-xs text-muted-foreground">{EMPRESA_DEMO}</p>
          <p className="mt-0.5 text-sm font-medium">Total aprovado na quinzena</p>
        </div>
        <p role="status" className="sr-only">
          Total aprovado: {formatarBRL(total)}
        </p>
        {/* A chave refaz o número a cada mudança; o total anterior sai por cima. */}
        <p
          aria-hidden
          className="relative overflow-hidden text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl"
        >
          <AnimatePresence mode="popLayout" initial={false}>
            <m.span
              key={total}
              className="inline-block"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -18 }}
              transition={{ duration: 0.28, ease: "easeOut" }}
            >
              {formatarBRL(total)}
            </m.span>
          </AnimatePresence>
        </p>
      </div>

      <ul className="divide-y">
        {FILA_DEMO.map((l) => {
          const aprovado = aprovados.has(l.id);
          return (
            <li
              key={l.id}
              className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 px-4 py-3.5 sm:px-5"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-medium">{l.pessoa}</span>
                  <TipoBadge tipo={l.tipo} />
                </div>
                <p className="mt-1 truncate text-xs text-muted-foreground">
                  {l.detalhe}
                  {l.km > 0 && ` · ${formatarKm(l.km)}`}
                </p>
              </div>
              <div className="flex flex-col items-end gap-1.5 sm:flex-row sm:items-center sm:gap-4">
                <span className="text-sm font-medium tabular-nums">
                  {formatarBRL(valorDe(l))}
                </span>
                {/* Largura fixa: trocar o botão pelo selo não move a linha. */}
                <span className="flex h-11 w-24 items-center justify-end sm:h-9">
                  {aprovado ? (
                    <m.span
                      initial={{ opacity: 0, scale: 0.85 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ duration: 0.2 }}
                    >
                      <StatusBadge status="APROVADO" />
                    </m.span>
                  ) : (
                    <Button
                      variant="outline"
                      className="h-full w-full"
                      onClick={() => mudar(new Set([...aprovados, l.id]))}
                      aria-label={`Aprovar ${formatarBRL(valorDe(l))} de ${l.pessoa}`}
                    >
                      <Check aria-hidden />
                      Aprovar
                    </Button>
                  )}
                </span>
              </div>
            </li>
          );
        })}
      </ul>

      <div className="flex min-h-13 items-center justify-between gap-3 border-t bg-muted/60 px-4 py-2 text-xs text-muted-foreground sm:px-5">
        <span>
          {restantes > 0
            ? `${restantes} ${restantes === 1 ? "lançamento aguarda" : "lançamentos aguardam"} decisão`
            : "Fila em dia. Pronto para o fechamento."}
        </span>
        {restantes === 0 ? (
          <Button
            variant="ghost"
            size="sm"
            className="h-11 text-xs sm:h-9"
            onClick={() => mudar(new Set())}
          >
            <RotateCcw aria-hidden />
            Recomeçar
          </Button>
        ) : (
          <span className="text-right">Demonstração com dados fictícios</span>
        )}
      </div>
    </section>
  );
}
