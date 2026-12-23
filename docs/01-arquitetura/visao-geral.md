---
title: Visão geral da arquitetura
type: arquitetura
status: ativo
updated: 2026-12-22
tags: [lancaqi, arquitetura, nextjs, supabase]
---

# Visão geral da arquitetura

App Next.js 16 server-first e multi-tenant sobre Supabase. O navegador nunca é fonte de verdade: identidade, papel e
valor financeiro são resolvidos no servidor, e a RLS decide por último.

## Stack

| Camada | Tecnologia |
| --- | --- |
| Framework | Next.js 16.2.9 (App Router, Turbopack), React 19.2.4 |
| Linguagem | TypeScript `strict` |
| UI | Tailwind CSS v4, shadcn/ui (`radix-nova`), Radix UI, Lucide, Recharts, Sonner |
| Validação | Zod v4 |
| Dados e auth | Supabase PostgreSQL + Auth + RLS, `@supabase/ssr` |
| Exports | `exceljs` (XLSX), `pdfkit` (PDF), CSV em `lib/csv.ts` |

## Camadas

```mermaid
flowchart TD
  B["Navegador"] --> P["proxy.ts<br/>renova sessão e protege prefixos"]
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
2. OAuth volta em `/auth/callback` (PKCE); links de e-mail, em `/auth/confirm` (`verifyOtp`).
3. O trigger `handle_new_user()` cria só o perfil, sem empresa.
4. `destinoPosLogin()` decide a rota: convite pendente, `/convite/<token>`; sem empresa, `/onboarding`; com empresa, a área do
   papel ou um `next` aprovado por `destinoSeguro()`.
5. `/` encaminha `?code=` para o callback; sem `code`, redireciona conforme sessão e papel.

A base do redirect é `NEXT_PUBLIC_SITE_URL`. Sem ela, usa o host real da requisição. A URL específica
do deploy é evitada porque o cookie ficaria em outro host.

Decisão: [[01-arquitetura/adrs/ADR-001-auth-multi-provider|ADR-001]].

## Empresas

O papel é do vínculo entre conta e empresa. A empresa ativa vem de `membros_organizacao`, lida a cada requisição em
`lib/auth/perfil.ts`; o navegador nunca a define. Toda leitura e escrita filtra por ela, e a RLS confere de novo.

Decisão: [[01-arquitetura/adrs/ADR-003-multi-tenant|ADR-003]].

## Autorização em camadas

| Camada | Onde | O que garante |
| --- | --- | --- |
| 1. Proxy | `lib/supabase/middleware.ts` | Sem sessão em rota protegida → `/login?redirectTo=` |
| 2. Layout | `app/(admin)/layout.tsx`, `app/(analista)/layout.tsx` | Empresa ativa; área de gestão exige `OWNER` ou `ADMIN` |
| 2b. DAL | `lib/data/*` | Cada leitura repete a guarda, porque layout e página renderizam em paralelo |
| 3. Action e Route | `lib/data/guards.ts` (`exigirAcesso`, `exigirAdmin`) | `getUser()` + empresa ativa e papel antes de operar |
| 4. Banco | Policies RLS e trigger de integridade | Barreira final por empresa, linha, valor e transição |

Um gestor pode abrir `/analista/*`; um analista em `/admin/*` volta para `/analista/dashboard`.

## Escrita

Server Actions em `app/actions/*`. Todas validam com Zod antes de gravar, com exceção de `sair`, que não
recebe entrada. As transições de status filtram pelo estado de origem, o que evita decisão dupla.
`valor_calculado` nunca é lido do formulário. Empresa, equipe e convite mudam só por funções do banco.

## Renderização

As rotas que leem cookies ou `searchParams` são dinâmicas; `/esqueci-senha` não lê nenhum dos dois.
Os exports XLSX e PDF fixam `runtime = "nodejs"`, e o `pdfkit` fica fora do bundle
(`serverExternalPackages`).

### Transição presa após Server Action

No build de produção, a transição de uma action que revalida a rota às vezes fica suspensa sem retomar, e o resultado só
aparece na renderização seguinte. Medido na tela de equipe: até metade das tentativas, no Next 16.2.9 e também no 16.2.12. O
estado interno do React mostra a atualização suspensa, sem nova renderização agendada.

`useRetomarTransicao(pendente)` renderiza de novo enquanto houver pendência. Já está em `AuthForm` e `ConvidarForm`. Use em
formulário novo cujo resultado apareça sem toast nem diálogo fechando, que já causam essa renderização. Ao atualizar o Next,
meça de novo e remova se não for mais preciso.

## Limitações conhecidas

- Testes automatizados só de banco (RLS e integridade); sem CI.
- Agregações do dashboard somam em JavaScript, não em SQL.
- A CSP não restringe scripts.
- Riscos: [[02-seguranca/threat-model|Threat model]].

Relacionados: [[01-arquitetura/mapa-de-arquivos|Mapa de arquivos]], [[01-arquitetura/banco-e-rls|Banco e RLS]].
