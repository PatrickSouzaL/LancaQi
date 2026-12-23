"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";

import { BrandMark } from "@/components/BrandMark";
import { Acoes } from "@/components/landing/Acoes";
import { SECOES } from "@/components/landing/dados";
import { Button } from "@/components/ui/button";

/**
 * Barra fixa com as âncoras da página. No celular o menu é um painel simples que abre
 * abaixo da barra: não prende o foco nem cobre a página, então não precisa ser um diálogo.
 */
export function Navbar({ painel }: { painel: string | null }) {
  const [aberto, setAberto] = useState(false);
  const barra = useRef<HTMLElement>(null);
  const botao = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!aberto) return;
    function aoTeclar(evento: KeyboardEvent) {
      if (evento.key !== "Escape") return;
      setAberto(false);
      botao.current?.focus();
    }
    function aoTocarFora(evento: PointerEvent) {
      if (!barra.current?.contains(evento.target as Node)) setAberto(false);
    }
    document.addEventListener("keydown", aoTeclar);
    document.addEventListener("pointerdown", aoTocarFora);
    return () => {
      document.removeEventListener("keydown", aoTeclar);
      document.removeEventListener("pointerdown", aoTocarFora);
    };
  }, [aberto]);

  return (
    <header
      ref={barra}
      className="sticky top-0 z-40 border-b bg-background/85 backdrop-blur-md supports-[not(backdrop-filter:blur(0))]:bg-background"
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link
          href="/"
          className="flex min-h-11 items-center gap-2.5 rounded-lg text-lg font-semibold tracking-tight"
        >
          <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <BrandMark className="size-4.5" />
          </span>
          LançaQi
        </Link>

        <nav aria-label="Seções da página" className="hidden md:block">
          <ul className="flex items-center gap-1">
            {SECOES.map((s) => (
              <li key={s.id}>
                <a
                  href={`#${s.id}`}
                  className="rounded-lg px-3 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                  {s.rotulo}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          <Acoes painel={painel} className="h-10 px-4" />
        </div>

        <Button
          ref={botao}
          variant="ghost"
          className="-mr-2 size-11 md:hidden"
          aria-expanded={aberto}
          aria-controls="menu-landing"
          aria-label={aberto ? "Fechar menu" : "Abrir menu"}
          onClick={() => setAberto((v) => !v)}
        >
          {aberto ? <X className="size-5" /> : <Menu className="size-5" />}
        </Button>
      </div>

      <div
        id="menu-landing"
        hidden={!aberto}
        className="border-t bg-background px-4 pt-2 pb-5 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-2 md:hidden"
      >
        <nav aria-label="Seções da página">
          <ul>
            {SECOES.map((s) => (
              <li key={s.id}>
                <a
                  href={`#${s.id}`}
                  onClick={() => setAberto(false)}
                  className="flex min-h-12 items-center rounded-lg px-2 text-base"
                >
                  {s.rotulo}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <Acoes painel={painel} className="h-11" />
        </div>
      </div>
    </header>
  );
}
