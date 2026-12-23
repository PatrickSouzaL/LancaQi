---
title: Mapa de arquivos
type: arquitetura
status: ativo
updated: 2026-12-23
tags: [lancaqi, arquitetura, navegacao]
---

# Mapa de arquivos

Caminhos relativos a `lancaqi-app/`. Use para abrir só o arquivo necessário.

## Entrada e sessão

| Arquivo | Papel |
| --- | --- |
| `proxy.ts` | Entrada do proxy; o matcher exclui assets estáticos |
| `lib/supabase/middleware.ts` | `updateSession`: renova cookies, protege `/admin`, `/analista`, `/onboarding` e `/convite`, e define a CSP |
| `lib/csp.ts` | CSP com nonce das páginas e a base das demais respostas |
| `lib/supabase/server.ts` | Cliente para Server Components, actions e routes |
| `lib/supabase/client.ts` | Cliente do navegador |
| `lib/supabase/cookies.ts` | Atributos dos cookies de sessão |
| `lib/url.ts` | Base dos redirects e `getURLPublica()`, base dos metadados |
| `lib/navegacao.ts` | Menus e `rotaInicialPorPapel()` |

## Autenticação (`lib/auth/`, `components/auth/`)

| Arquivo | Papel |
| --- | --- |
| `lib/auth/destino.ts` | `destinoSeguro`, `destinoPosLogin`, `ROTA_ONBOARDING` |
| `lib/auth/papeis.ts` | `ehGestor` e nome de cada papel |
| `lib/auth/retorno.ts` | Cookie que devolve ao convite após confirmar o e-mail ou recuperar a senha |
| `lib/convites.ts` | Formato do token e da rota de convite |
| `lib/auth/senha.ts` | Política de senha, fonte da tela e do servidor |
| `lib/auth/schemas.ts` | Zod dos formulários e do link de e-mail |
| `lib/auth/sessao.ts` | Encerra a sessão mesmo com o Supabase Auth fora do ar |
| `lib/auth/mensagens.ts` | Códigos de erro de `/login?error=` |
| `lib/auth/perfil.ts` | `lerAcesso`: conta, empresas e empresa ativa |
| `lib/auth/recuperacao.ts` | Marca de sessão de recuperação |
| `components/auth/*` | `AuthShell`, `AuthForm`, `Campo`, `CampoSenha` (requisitos em tempo real), `FluxoPorEmail` (envio e reenvio), `ContaAtual`, `OAuthButtons` (flag do Azure) |

## Rotas

| Rota | Arquivo |
| --- | --- |
| `/` | `app/page.tsx` (retorno do OAuth e landing page) |
| `/login`, `/cadastro`, `/esqueci-senha`, `/redefinir-senha`, `/onboarding` | `app/<rota>/page.tsx` |
| `/convite/[token]` | `app/convite/[token]/page.tsx` |
| `/auth/callback` | `app/auth/callback/route.ts` |
| `/auth/confirm` | `app/auth/confirm/page.tsx` (botão que verifica o link do e-mail) |
| `/robots.txt`, `/sitemap.xml`, `/opengraph-image` | `app/robots.ts`, `app/sitemap.ts`, `app/opengraph-image.tsx` |
| `/analista/dashboard`, `/historico`, `/lancamento` | `app/(analista)/analista/*` |
| `/admin/dashboard`, `/lancamento`, `/aprovacoes`, `/auditoria`, `/clientes`, `/equipe`, `/fechamento`, `/configuracoes` | `app/(admin)/admin/*` |

## Exports (somente gestor)

| Rota | Formato |
| --- | --- |
| `/admin/auditoria/export` | CSV |
| `/admin/fechamento/export` | CSV |
| `/admin/fechamento/export/analistas` | XLSX |
| `/admin/fechamento/export/analistas/pdf` | PDF |
| `/admin/fechamento/export/clientes` | XLSX |
| `/admin/fechamento/export/clientes/pdf` | PDF |

Todos usam `responderExport()`, de `lib/exportacao.ts`, e exigem `empresa`, o id da empresa exibida. Os de fechamento aceitam
`periodo` (`atual`, `anterior` ou `atrasadas`) e `ref`, uma data da quinzena; os de cliente, também `internos=1`. Recusas:
401 sem sessão, 403 sem papel, 409 se a empresa ativa mudou e 503 se o serviço falhou.

## Server Actions

| Arquivo | Funções |
| --- | --- |
| `app/actions/auth-actions.ts` | `entrarComSenha`, `cadastrar`, `reenviarConfirmacao`, `confirmarLink`, `solicitarRecuperacao`, `redefinirSenha`, `sair` |
| `app/actions/empresa-actions.ts` | `criarEmpresa`, `abrirConvite`, `aceitarConvite`, `trocarEmpresa` |
| `app/actions/equipe-actions.ts` | `criarConvite`, `revogarConvite`, `definirMembroAtivo` |
| `app/actions/despesas-actions.ts` | `criarDespesa`, `editarDespesa`, `editarDespesaAdmin`, `excluirDespesa` |
| `app/actions/admin-actions.ts` | `aprovarDespesa`, `negarDespesa`, `reverterAprovacao`, `aprovarLote`, `marcarLotePago`, `salvarTaxas` |
| `app/actions/clientes-actions.ts` | `criarCliente`, `editarCliente`, `excluirCliente` |

## Camada de dados (`lib/data/`)

| Arquivo | Papel |
| --- | --- |
| `auth.ts` | `getSessao` (não redireciona), `getUsuarioPerfil` (exige empresa), `requireAdmin` |
| `guards.ts` | `exigirConta`, `exigirAcesso` e `exigirAdmin` para actions e routes |
| `paginacao.ts` | `lerTodas`: lê além das 1000 linhas por resposta |
| `equipe.ts` | Membros e convites pendentes |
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
| `datas.ts` | Hoje em São Paulo e limites de data, sem Zod |
| `periodo.ts` | Quinzenas, recorte do fechamento e filtro do dashboard |
| `agregacoes.ts` | Somas e agrupamentos de despesas |
| `clientes-fechamento.ts` | Sentinela de despesa sem cliente |
| `auditoria-filtros.ts` | Zod dos filtros da auditoria, na tela e no export |
| `exportacao.ts` | Guarda, nome do arquivo e recorte comuns aos exports |
| `csv.ts`, `xlsx.ts`, `pdf.ts` | Geração dos exports |
| `acao-cliente.ts` | Chamada de action no navegador, com tratamento de queda de rede |
| `erros-banco.ts` | Mensagem de erro das funções do banco |
| `format.ts`, `utils.ts` | Formatação pt-BR e `cn()` |

## Interface

- `components/ui/*`: primitivas shadcn/ui.
- `components/landing/*`: seções da landing; dados fictícios em `dados.ts`. Ver [[01-arquitetura/adrs/ADR-002-landing-page-rotas|ADR-002]].
- `components/EmpresasMenu.tsx`: troca de empresa. `components/EmpresaAtiva.tsx`: empresa em que a tela foi montada.
- `components/ConfirmarAcaoButton.tsx`: ação com confirmação. `components/FocoNoTitulo.tsx`: foco quando a linha some.
- `components/LinhasVisiveis.tsx`: listas longas, 100 linhas por vez.
- `components/admin/*`, `components/analista/*`, `components/dashboard/*`: componentes por área.
- `app/globals.css`: tokens de design. `app/shadcn.css`: variantes e utilitários do shadcn/ui.
- `app/error.tsx`, `app/global-error.tsx`, `app/not-found.tsx`: falhas e página inexistente.

## Banco e configuração

- `supabase/migrations/`: schema inicial, quatro migrations da Fase 2 e a multi-tenant ([[01-arquitetura/banco-e-rls|lista]]).
- `supabase/tests/`: testes de RLS, integridade, isolamento e paridade do cálculo (`apoio.mjs` é o suporte; `base.mjs`, a parte comum
  com os testes de navegador).
- `e2e/`: testes de navegador, um `*.spec.ts` por área. `base.ts` tem as fixtures; `cenario.ts`, o seed fictício; `telas.ts`, a lista
  de telas que os testes de layout e de acessibilidade percorrem. **Tela nova entra nela.**
- `e2e/ambiente/`: sobe PostgreSQL, PostgREST, Auth simulado e app. Ver [[01-arquitetura/adrs/ADR-005-testes-de-navegador|ADR-005]].
- `tests/`: testes de unidade e `http.test.mjs`; `alias.mjs` resolve `@/` e os módulos do Next no `node:test`.
- `.github/workflows/ci.yml` e `.github/scripts/higiene.sh`, na raiz do repositório: CI e checagem de segredos e autoria.
- `next.config.ts`: cabeçalhos de segurança. `playwright.config.ts`: execução dos testes de navegador.
- `package-lock.json` + `.npmrc` (`legacy-peer-deps`, por causa do `react-day-picker` 8 com React 19).
- `.env.example`: as quatro variáveis lidas pelo app. Ver [[03-runbooks/ambiente-local-e-deploy|Ambiente e deploy]].
