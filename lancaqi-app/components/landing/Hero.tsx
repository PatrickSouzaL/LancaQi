import { ArrowDown } from "lucide-react";
import Link from "next/link";

import { PreviaPainel } from "@/components/landing/PreviaPainel";
import { Button } from "@/components/ui/button";

/** Entrada por CSS, sem esperar o JavaScript. O título não anima: é o maior elemento. */
const ENTRADA =
  "motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-3 motion-safe:fill-mode-both motion-safe:duration-500";

export function Hero({ painel }: { painel: string | null }) {
  return (
    <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 pt-14 pb-20 sm:px-6 md:pt-20 lg:grid-cols-[1.02fr_1fr] lg:gap-14 lg:pb-28">
      <div>
        <h1 className="text-[2.1rem] leading-[1.08] font-semibold tracking-[-0.03em] text-balance sm:text-5xl lg:text-[3.4rem]">
          Da quilometragem ao fechamento da quinzena, sem planilha.
        </h1>
        <p
          className={`mt-6 max-w-[34rem] text-base leading-relaxed text-pretty text-muted-foreground sm:text-lg ${ENTRADA}`}
        >
          Quem está na rua lança o deslocamento ou a despesa. O gestor aprova. O total de cada
          pessoa sai pronto para pagar, calculado com as taxas da sua empresa.
        </p>
        <div className={`mt-8 flex flex-wrap gap-3 delay-100 ${ENTRADA}`}>
          <Button asChild className="h-12 px-6 text-base">
            <Link href={painel ?? "/cadastro"} prefetch={painel ? false : undefined}>
              {painel ? "Acessar painel" : "Criar conta"}
            </Link>
          </Button>
          <Button asChild variant="ghost" className="h-12 px-4 text-base">
            <a href="#como-funciona">
              Ver como funciona
              <ArrowDown aria-hidden />
            </a>
          </Button>
        </div>
      </div>

      <div className={`min-w-0 delay-150 ${ENTRADA}`}>
        <PreviaPainel />
      </div>
    </section>
  );
}
