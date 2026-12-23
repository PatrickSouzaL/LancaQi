---
name: ui-motion-landing
description: Design system e animações de scroll do LançaQi (Tailwind v4, shadcn/ui radix-nova). Use ao criar a landing page em /, seções de marketing, reveal on scroll ou qualquer motion novo.
---

# UI e motion da landing

Decisão de rota, sessão e motion: `docs/01-arquitetura/adrs/ADR-002-landing-page-rotas.md`.

## Base existente

- Tailwind v4 configurado em `lancaqi-app/app/globals.css` (`@theme inline`), sem `tailwind.config`.
- shadcn/ui estilo `radix-nova`, base `neutral`, ícones `lucide-react`.
- Animação: `motion` na landing, `tw-animate-css` nas entradas simples. Não adicione outra biblioteca.
- Primária: `--primary` = `oklch(0.505 0.13 232)`, 5,5:1 sobre branco. Raio: `--radius` = `0.75rem`. Fontes: Geist e Geist Mono.
- Tema claro fixo. Marca: `components/BrandMark.tsx`.

## Estrutura

```text
app/page.tsx                    Server Component: retorno do OAuth, sessão opcional, composição
components/landing/dados.ts     Dados fictícios e âncoras do menu
components/landing/Motion.tsx   MotionProvider, Reveal e LinhaDeRota (client)
components/landing/Secao.tsx    Moldura de seção: âncora, h2 e texto de apoio
components/landing/*.tsx        Hero, Fluxo, Recursos, Perfis, Confianca, Rodape, Acoes, Navbar
```

## Reveal

`Reveal` (em `Motion.tsx`) embrulha blocos de Server Components. Regras que ele garante e uma peça nova deve manter:

- `initial={false}`: o HTML do servidor sai visível, e sem JavaScript a página aparece inteira.
- Só esconde o que está abaixo da tela depois da montagem; nada que já apareceu some para reaparecer.
- Use `m.*` de `motion/react-m`. O `LazyMotion strict` lança erro se alguém importar `motion.*`.
- Botão que some depois do clique precisa mover o foco (ver `mudar` em `PreviaPainel.tsx`).

## Limites

- Só `opacity` e `transform`. Nada de `height`, `top`, `filter` ou `box-shadow` animados.
- Deslocamento máximo de 16 a 24 px, duração de 300 a 600 ms, cada bloco anima uma vez.
- Atraso entre itens de até 80 ms, no máximo 4 itens.
- Sem parallax, scroll-jacking, autoplay ou loop infinito.
- O hero não anima a entrada do título: ele é o LCP.

## Conteúdo

- Dados demonstrativos fictícios. Nunca print, cliente, valor ou nome real.
- Visitante: CTAs **Entrar** (`/login`) e **Criar conta** (`/cadastro`).
- Autenticado: CTA **Acessar painel**, sem redirect forçado.
- Só afirme o que o código faz. A trilha cobre aprovação, negação e reversão, não o pagamento.

## Telas do app

- Tabelas usam `COLUNA_LARGA`, `COLUNA_MEDIA`, `COLUNA_EXTRA` e `CelulaPrincipal`: a coluna some conforme a largura do contêiner, e o
  dado dela passa para baixo do nome. Nenhuma tela rola para o lado em 360 px.
- Alvo de toque de 44 px no celular; `focus-visible:ring-ring/75`; nenhum significado só por cor.

## Antes de concluir

- [ ] Legível com JavaScript desligado e com `prefers-reduced-motion`
- [ ] 360, 768 e 1280 px sem rolagem horizontal
- [ ] Foco visível, um único `h1`, contraste AA
- [ ] CLS próximo de zero; Lighthouse conferido
- [ ] `/?code=...` ainda chega em `/auth/callback`
