---
title: Mapa de arquivos
type: arquitetura
status: ativo
updated: 2026-12-22
tags: [lancaqi, arquitetura, navegacao]
---

# Mapa de arquivos

Caminhos relativos a `lancaqi-app/`. Use para abrir só o arquivo necessário.

## Entrada e sessão

| Arquivo | Papel |
| --- | --- |
| `proxy.ts` | Entrada do proxy; o matcher exclui assets estáticos |
| `lib/supabase/middleware.ts` | `updateSession`: renova cookies, protege `/admin` e `/analista` |
| `lib/supabase/server.ts` | Cliente para Server Components, actions e routes |
| `lib/supabase/client.ts` | Cliente do navegador |
| `lib/url.ts` | `getCanonicalBaseURL()` a partir de `NEXT_PUBLIC_SITE_URL` |
| `lib/navegacao.ts` | Menus e `rotaInicialPorPapel()` |

## Rotas

| Rota | Arquivo |
| --- | --- |
| `/` | `app/page.tsx` (fallback `?code=` e redirect por papel) |
| `/login` | `app/login/page.tsx` + `components/auth/LoginButton.tsx` |
| `/auth/callback` | `app/auth/callback/route.ts` |
| `/analista/dashboard`, `/historico`, `/lancamento` | `app/(analista)/analista/*` |
| `/admin/dashboard`, `/lancamento`, `/aprovacoes`, `/auditoria`, `/clientes`, `/fechamento`, `/configuracoes` | `app/(admin)/admin/*` |

## Exports (somente admin)

| Rota | Formato |
| --- | --- |
| `/admin/auditoria/export` | CSV |
| `/admin/fechamento/export` | CSV |
| `/admin/fechamento/export/analistas` | XLSX |
| `/admin/fechamento/export/analistas/pdf` | PDF |
| `/admin/fechamento/export/clientes` | XLSX |
| `/admin/fechamento/export/clientes/pdf` | PDF |

Os de fechamento aceitam `?periodo=anterior`; os de cliente aceitam também `?internos=1`.

## Server Actions

| Arquivo | Funções |
| --- | --- |
| `app/actions/auth-actions.ts` | `sair` |
| `app/actions/despesas-actions.ts` | `criarDespesa`, `editarDespesa`, `editarDespesaAdmin`, `excluirDespesa` |
| `app/actions/admin-actions.ts` | `aprovarDespesa`, `negarDespesa`, `reverterAprovacao`, `aprovarLote`, `marcarLotePago`, `salvarTaxas` |
| `app/actions/clientes-actions.ts` | `criarCliente`, `editarCliente`, `excluirCliente` |

## Camada de dados (`lib/data/`)

| Arquivo | Papel |
| --- | --- |
| `auth.ts` | `getUsuarioPerfil`, `requireAdmin` (memoizados por request) |
| `guards.ts` | `exigirAdmin` para actions e routes |
| `despesas.ts` | Listas, auditoria, fila de aprovação e base do fechamento |
| `dashboard.ts` | KPIs, gráficos e resumos de fechamento |
| `analista.ts` | Visão do próprio analista |
| `clientes.ts`, `configuracoes.ts` | Leitura de clientes e taxas |
| `mappers.ts` | Linha do banco → domínio; `DESPESA_SELECT` |

## Domínio e utilitários (`lib/`)

| Arquivo | Papel |
| --- | --- |
| `types.ts` | Tipos do domínio |
| `despesas-tipos.ts` | Tipos de despesa e regras de campo por tipo |
| `calculo.ts` | Regra de valor, usada na prévia e no servidor |
| `periodo.ts` | Quinzenas e filtros de período |
| `clientes-fechamento.ts` | Regra de cliente interno (lista fixa; ver ADR-001) |
| `csv.ts`, `xlsx.ts`, `pdf.ts` | Geração dos exports |
| `format.ts`, `utils.ts` | Formatação pt-BR e `cn()` |

## Interface

- `components/ui/*`: primitivas shadcn/ui.
- `components/admin/*`, `components/analista/*`, `components/dashboard/*`: componentes por área.
- `app/globals.css`: tokens de design.

## Banco e configuração

- `supabase/migrations/20261113000000_initial_schema.sql`: única migration versionada.
- `package-lock.json` + `.npmrc` (`legacy-peer-deps`, por causa do `react-day-picker` 8 com React 19).
- `.env.example`: incompleto; a lista correta está em [[03-runbooks/ambiente-local-e-deploy|Ambiente e deploy]].

Alguns comentários do código citam `_docs/`, pasta interna que não é versionada. Use este vault.
