---
title: Visão geral da arquitetura
type: arquitetura
status: ativo
updated: 2026-12-23
tags: [lancaqi, arquitetura, nextjs, supabase]
---

# Visão geral da arquitetura

App Next.js 16 server-first e multi-tenant sobre Supabase. O navegador nunca é fonte de verdade: identidade, papel e
valor financeiro são resolvidos no servidor, e a RLS decide por último.

## Stack

| Camada | Tecnologia |
| --- | --- |
| Framework | Next.js 16.5.3 (App Router, Turbopack), React 19.2.4 |
| Linguagem | TypeScript `strict` |
| UI | Tailwind CSS v4, shadcn/ui (`radix-nova`), Radix UI, Lucide, Recharts, Sonner, Motion (só na landing) |
| Validação | Zod v4 |
| Dados e auth | Supabase PostgreSQL + Auth + RLS, `@supabase/ssr` |
| Exports | `exceljs` (XLSX), `pdfkit` (PDF), CSV em `lib/csv.ts` |
| Testes | `node:test`; PGlite para o banco; Playwright e axe para o navegador; GitHub Actions |

## Camadas

```mermaid
flowchart TD
  B["Navegador"] --> P["proxy.ts<br/>sessão, prefixos protegidos e CSP com nonce"]
  P --> L["Layouts server-side<br/>requireAdmin / getUsuarioPerfil"]
  L --> S["Server Components"]
  B --> A["Server Actions<br/>Zod + autorização"]
  B --> R["Route Handlers<br/>callback e exports"]
  S --> D["lib/data (DAL)"]
  R --> D
  D --> DB[("PostgreSQL + RLS")]
  A --> DB
```

## Autenticação

1. `/login` oferece Microsoft (sob flag), Google, GitHub e e-mail com senha. `/cadastro` cria conta.
2. OAuth volta em `/auth/callback` (PKCE). Links de e-mail abrem a página `/auth/confirm`, e só o botão dela verifica o token.
3. O trigger `handle_new_user()` cria só o perfil, sem empresa.
4. `destinoPosLogin()` decide a rota: convite pendente, `/convite/<token>`; sem empresa, `/onboarding`; com empresa, a área do
   papel ou um `next` aprovado por `destinoSeguro()`.
5. `/` é a landing page. Antes de tudo, encaminha `?code=` e `?error=` do OAuth para o callback.

Decisão da landing: [[01-arquitetura/adrs/ADR-002-landing-page-rotas|ADR-002]].

A base do redirect é `NEXT_PUBLIC_SITE_URL`. Sem ela, usa o host real da requisição. A URL específica
do deploy é evitada porque o cookie ficaria em outro host.

Decisão: [[01-arquitetura/adrs/ADR-001-auth-multi-provider|ADR-001]].

## Empresas

O papel é do vínculo entre conta e empresa. A empresa ativa vem de `membros_organizacao`, lida a cada requisição em
`lib/auth/perfil.ts`; o navegador nunca a define. Toda leitura e escrita filtra por ela, e a RLS confere de novo.

A empresa ativa vale para todas as abas. Por isso cada tela envia, só para conferência, a empresa em que foi montada: se ela
mudou em outra aba, a action responde com erro e o export com 409, em vez de gravar ou exportar da empresa errada.

Decisão: [[01-arquitetura/adrs/ADR-003-multi-tenant|ADR-003]].

## Autorização em camadas

| Camada | Onde | O que garante |
| --- | --- | --- |
| 1. Proxy | `lib/supabase/middleware.ts` | Sem sessão em rota protegida → `/login?redirectTo=` |
| 2. Layout | `app/(admin)/layout.tsx`, `app/(analista)/layout.tsx` | Empresa ativa; área de gestão exige `OWNER` ou `ADMIN` |
| 2b. DAL | `lib/data/*` | Cada leitura repete a guarda, porque layout e página renderizam em paralelo |
| 3. Action e Route | `lib/data/guards.ts` (`exigirAcesso`, `exigirAdmin`) | `getUser()` + empresa ativa, papel e empresa exibida antes de operar |
| 4. Banco | Policies RLS e trigger de integridade | Barreira final por empresa, linha, valor e transição |

Um gestor pode abrir `/analista/*`; um analista em `/admin/*` volta para `/analista/dashboard`.

## Escrita

Server Actions em `app/actions/*`. Toda entrada é validada antes de gravar: Zod nos formulários e
`tokenValido()` nos convites. As transições de status filtram pelo estado de origem, o que evita decisão dupla.
`valor_calculado` nunca é lido do formulário. Empresa, equipe e convite mudam só por funções do banco.

- **Aprovação condicionada:** só vale se o valor e a data ainda forem os que o gestor viu na tela.
- **Lotes:** até 5000 itens, em blocos sequenciais. Um lote não é uma transação: falha no meio devolve o que já foi gravado.
- **No cliente:** `executarAcao()` transforma queda de rede em mensagem, sem derrubar a página nem apagar o formulário.

## Leitura

`lerTodas()`, em `lib/data/paginacao.ts`, percorre todas as páginas e confere o total. O Supabase corta a resposta em 1000 linhas
sem avisar; um `select` direto daria totais e exports menores que os reais. Falha em qualquer página lança erro: nunca há lista
parcial com cara de completa.

## Renderização

Todas as páginas são dinâmicas: a CSP usa um nonce por requisição, e o Next só o aplica a HTML gerado na hora. Ficam estáticos
os assets, `robots.txt`, `sitemap.xml`, ícones e a imagem de compartilhamento. Os exports XLSX e PDF fixam
`runtime = "nodejs"`, e `pdfkit` e `exceljs` ficam fora do bundle (`serverExternalPackages`).

O Zod não vai para o navegador: `lib/datas.ts` e `lib/auth/senha.ts` guardam, sem ele, o que a tela e o servidor compartilham.

## Interface

- **Tabelas:** colunas que não cabem somem, e o dado delas passa para baixo do nome. As de despesa da gestão respondem à largura
  do próprio contêiner (`components/ui/table.tsx`); as demais, à da tela. Nenhuma tela rola para o lado a partir de 360 px.
- **Listas longas:** 100 linhas por vez (`components/LinhasVisiveis.tsx`). Totais, filtros, ordenação e seleção valem para a lista
  inteira. Com 2370 despesas, desenhar tudo dava 23 MB de HTML e 4 s por tecla na auditoria.
- **Foco:** se a linha some depois da ação, o foco vai para o `h1` (`components/FocoNoTitulo.tsx`).
- **Gráficos:** `--chart-1` a `--chart-8`, uma cor fixa por tipo ou soma. Os tipos menos comuns dividem a neutra, "Demais tipos", e a
  legenda traz nome, valor e percentual.

## Qualidade

| Suíte | Comando | Cobre |
| --- | --- | --- |
| Unidade | `npm test` | Cálculo, quinzenas, CSV, exports, redirects, senha, filtros e erros |
| Banco | `npm run test:db` | RLS, isolamento, convites e o cálculo do app contra o do trigger |
| HTTP | `npm run test:http` | Rotas públicas, proteção das áreas, cabeçalhos e nonce no build real |
| Navegador | `npm run test:e2e` | Acesso, convites, lançamento, aprovação, fechamento, isolamento, axe e layout de 360 a 1440 px |

A suíte de navegador usa PostgreSQL e PostgREST reais e um Auth simulado:
[[01-arquitetura/adrs/ADR-005-testes-de-navegador|ADR-005]].

A CI (`.github/workflows/ci.yml`) roda as quatro com lint, tipos e build, mais `npm audit` e uma checagem de segredos e autoria.

## Limitações conhecidas

- Nenhum teste fala com um Supabase real: OAuth, entrega de e-mail e limites de requisição ficam de fora.
- Agregações do dashboard somam em JavaScript, não em SQL. Medido em máquina local com 2313 despesas em uma quinzena: totais
  iguais aos do banco, com resposta do dashboard e do fechamento em menos de 1 s.
- A trilha é gravada pela aplicação, fora da transação. Proposta: [[01-arquitetura/adrs/ADR-004-trilha-no-banco|ADR-004]].
- Riscos: [[02-seguranca/threat-model|Threat model]].

Relacionados: [[01-arquitetura/mapa-de-arquivos|Mapa de arquivos]], [[01-arquitetura/banco-e-rls|Banco e RLS]].
