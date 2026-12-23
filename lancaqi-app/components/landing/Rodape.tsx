import Link from "next/link";

import { BrandMark } from "@/components/BrandMark";
import { SECOES } from "@/components/landing/dados";
import { Button } from "@/components/ui/button";

export function ChamadaFinal({ painel }: { painel: string | null }) {
  return (
    <section className="bg-[oklch(0.33_0.08_238)] text-white">
      <div className="mx-auto flex max-w-6xl flex-col items-start gap-8 px-4 py-20 sm:px-6 md:flex-row md:items-center md:justify-between md:py-24">
        <div className="max-w-xl">
          <h2 className="text-3xl font-semibold tracking-[-0.02em] text-balance sm:text-4xl">
            Feche a próxima quinzena por aqui.
          </h2>
          <p className="mt-4 text-base leading-relaxed text-white/85 sm:text-lg">
            Crie a empresa, defina as taxas e convide a equipe por link.
          </p>
        </div>
        <Button
          asChild
          className="h-12 bg-white px-6 text-base text-[oklch(0.33_0.08_238)] hover:bg-white/90 focus-visible:border-white focus-visible:ring-white/70"
        >
          <Link href={painel ?? "/cadastro"} prefetch={painel ? false : undefined}>
            {painel ? "Acessar painel" : "Criar conta"}
          </Link>
        </Button>
      </div>
    </section>
  );
}

export function Rodape() {
  return (
    <footer className="border-t bg-card">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:px-6 md:flex-row md:items-center md:justify-between">
        <p className="flex items-center gap-2 text-sm font-medium">
          <BrandMark className="size-4 text-primary" />
          LançaQi
          <span className="font-normal text-muted-foreground">
            Reembolso de despesas e deslocamentos
          </span>
        </p>
        <nav aria-label="Rodapé">
          <ul className="-mx-2 flex flex-wrap text-sm text-muted-foreground">
            {SECOES.map((s) => (
              <li key={s.id}>
                <a
                  href={`#${s.id}`}
                  className="flex min-h-11 items-center rounded-lg px-2 hover:text-foreground"
                >
                  {s.rotulo}
                </a>
              </li>
            ))}
            <li>
              <Link
                href="/login"
                className="flex min-h-11 items-center rounded-lg px-2 hover:text-foreground"
              >
                Entrar
              </Link>
            </li>
          </ul>
        </nav>
      </div>
    </footer>
  );
}
