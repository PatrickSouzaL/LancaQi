"use client";

import { useEffect, useRef } from "react";

/** Para o botão que some ao ser usado. O campo de busca abriria o teclado do celular. */
export function focarTitulo() {
  document.querySelector<HTMLElement>("h1")?.focus({ preventScroll: true });
}

/**
 * Leva o foco ao `h1` quando a lista encolhe e o botão usado some junto com a linha. Sem
 * isto o foco cai no `body`, e quem usa teclado ou leitor de tela recomeça do topo sem
 * aviso. Não mexe no foco de quem já está em outro controle.
 */
export function FocoNoTitulo({ itens }: { itens: number }) {
  const anterior = useRef(itens);

  useEffect(() => {
    const encolheu = itens < anterior.current;
    anterior.current = itens;
    if (!encolheu) return;
    const ativo = document.activeElement;
    if (ativo && ativo !== document.body && !ativo.matches(":disabled")) return;
    focarTitulo();
  }, [itens]);

  return null;
}
