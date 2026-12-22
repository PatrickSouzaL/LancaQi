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
| `lib/url.ts` | `getCanonicalBaseURL()` e `resolverBaseURL()` |
| `lib/navegacao.ts` | Menus e `rotaInicialPorPapel()` |

## Autenticação (`lib/auth/`, `components/auth/`)

| Arquivo | Papel |
| --- | --- |
| `lib/auth/destino.ts` | `temAcesso`, `destinoSeguro`, `destinoPosLogin` |
| `lib/auth/schemas.ts` | Zod dos formulários e do link de e-mail; política de senha |
| `lib/auth/mensagens.ts` | Códigos de erro de `/login?error=` |
| `lib/auth/perfil.ts` | Papel e status logo após autenticar |
| `lib/auth/recuperacao.ts` | Marca de sessão de recuperação |
| `components/auth/*` | `AuthShell`, `AuthForm`, `OAuthButtons` (flag do Azure) |

## Rotas

| Rota | Arquivo |
| --- | --- |
| `/` | `app/page.tsx` (fallback `?code=` e redirect por papel) |
| `/login`, `/cadastro`, `/esqueci-senha`, `/redefinir-senha`, `/aguardando-aprovacao` | `app/<rota>/page.tsx` |
| `/auth/callback`, `/auth/confirm` | `app/auth/*/route.ts` |
| `/analista/dashboard`, `/historico`, `/lancamento` | `app/(analista)/analista/*` |
| `/admin/dashboard`, `/lancamento`, `/aprovacoes`, `/auditoria`, `/clientes`, `/usuarios`, `/fechamento`, `/configuracoes` | `app/(admin)/admin/*` |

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
| `app/actions/auth-actions.ts` | `entrarComSenha`, `cadastrar`, `solicitarRecuperacao`, `redefinirSenha`, `sair` |
| `app/actions/usuarios-actions.ts` | `definirAcesso` |
| `app/actions/despesas-actions.ts` | `criarDespesa`, `editarDespesa`, `editarDespesaAdmin`, `excluirDespesa` |
| `app/actions/admin-actions.ts` | `aprovarDespesa`, `negarDespesa`, `reverterAprovacao`, `aprovarLote`, `marcarLotePago`, `salvarTaxas` |
| `app/actions/clientes-actions.ts` | `criarCliente`, `editarCliente`, `excluirCliente` |

## Camada de dados (`lib/data/`)

| Arquivo | Papel |
| --- | --- |
| `auth.ts` | `getSessao` (não redireciona), `getUsuarioPerfil` (exige liberação), `requireAdmin` |
| `guards.ts` | `exigirAcesso` e `exigirAdmin` para actions e routes |
| `usuarios.ts` | Contas para a tela de liberação |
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
| `clientes-fechamento.ts` | Sentinela de despesa sem cliente |
| `auditoria-filtros.ts` | Zod dos filtros da auditoria, na tela e no export |
| `csv.ts`, `xlsx.ts`, `pdf.ts` | Geração dos exports |
| `format.ts`, `utils.ts` | Formatação pt-BR e `cn()` |

## Interface

- `components/ui/*`: primitivas shadcn/ui.
- `components/admin/*`, `components/analista/*`, `components/dashboard/*`: componentes por área.
- `app/globals.css`: tokens de design.

## Banco e configuração

- `supabase/migrations/`: schema inicial e quatro migrations da Fase 2 ([[01-arquitetura/banco-e-rls|lista]]).
- `supabase/tests/rls.test.mjs`: testes de RLS e integridade.
- `next.config.ts`: cabeçalhos de segurança.
- `package-lock.json` + `.npmrc` (`legacy-peer-deps`, por causa do `react-day-picker` 8 com React 19).
- `.env.example`: as quatro variáveis lidas pelo app. Ver [[03-runbooks/ambiente-local-e-deploy|Ambiente e deploy]].
