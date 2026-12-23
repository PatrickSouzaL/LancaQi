---
name: ui-motion-landing
description: Design system e animações de scroll do LançaQi (Tailwind v4, shadcn/ui radix-nova). Use ao criar a landing page em /, seções de marketing, reveal on scroll ou qualquer motion novo.
---

# UI e motion da landing

Decisão de rota e sessão: `docs/01-arquitetura/adrs/ADR-002-landing-page-rotas.md` (Fase 3).

## Base existente

- Tailwind v4 configurado em `lancaqi-app/app/globals.css` (`@theme inline`), sem `tailwind.config`.
- shadcn/ui estilo `radix-nova`, base `neutral`, ícones `lucide-react`.
- `tw-animate-css` já instalado. Não adicione biblioteca de animação.
- Primária: `--primary` = `oklch(0.58 0.13 232)`. Raio: `--radius` = `0.75rem`. Fontes: Geist e Geist Mono.
- Tema claro fixo. Marca: `components/BrandMark.tsx`.

## Estrutura

```text
app/page.tsx                  Server Component: ?code=, sessão opcional, composição
components/landing/*.tsx      Seções em Server Components
components/landing/Reveal.tsx Única client island de scroll
```

## Reveal

```tsx
"use client";

import { useEffect, useRef } from "react";

/** Revela o bloco ao entrar na tela. Sem JS, o conteúdo permanece visível. */
export function Reveal({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Já visível no carregamento: não esconder, para não piscar nem atrasar o LCP.
    if (el.getBoundingClientRect().top < innerHeight) return;

    el.dataset.reveal = "oculto";
    const io = new IntersectionObserver(
      ([entrada]) => {
        if (!entrada.isIntersecting) return;
        el.dataset.reveal = "visivel";
        io.disconnect();
      },
      { threshold: 0.15 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className="transition-[opacity,transform] duration-500 ease-out data-[reveal=oculto]:translate-y-4 data-[reveal=oculto]:opacity-0 motion-reduce:transition-none"
    >
      {children}
    </div>
  );
}
```

## Limites

- Só `opacity` e `transform`. Nada de `height`, `top`, `filter` ou `box-shadow` animados.
- Deslocamento máximo de 16 a 24 px, duração de 300 a 600 ms, cada bloco anima uma vez.
- Atraso entre itens de até 80 ms, no máximo 4 itens.
- Sem parallax, scroll-jacking, autoplay ou loop infinito.
- O hero não anima a entrada do título: ele é o LCP.

## Conteúdo

- Dados demonstrativos fictícios. Nunca print, cliente, valor ou nome real.
- Visitante: CTAs **Entrar** (`/login`) e **Criar conta** (`/cadastro`).
- Autenticado: CTA **Acessar Painel**, sem redirect forçado.

## Antes de concluir

- [ ] Legível com JavaScript desligado e com `prefers-reduced-motion`
- [ ] 360, 768 e 1280 px sem rolagem horizontal
- [ ] Foco visível, um único `h1`, contraste AA
- [ ] CLS próximo de zero; Lighthouse conferido
- [ ] `/?code=...` ainda chega em `/auth/callback`
