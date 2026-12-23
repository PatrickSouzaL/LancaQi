---
title: "Runbook: ambiente local e deploy"
type: runbook
status: ativo
updated: 2026-12-23
tags: [lancaqi, runbook, setup, vercel, supabase]
---

# Runbook: ambiente local e deploy

## Requisitos

- Node.js 20.9 ou superior para o app; **22.18 ou superior para `npm test`**, que executa TypeScript direto. A CI usa o 24
- npm (o projeto usa `package-lock.json`)
- Um projeto Supabase
- Docker em execução, só para os testes de navegador

## Rodar localmente

```bash
cd lancaqi-app
npm ci
cp .env.example .env.local
npm run dev
```

Depois de copiar, ajuste `.env.local` conforme a tabela abaixo e abra `http://localhost:3000`.

## Variáveis de ambiente

| Variável | Uso | Situação |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | URL do projeto Supabase | Obrigatória |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Chave anônima; pública, limitada pela RLS | Obrigatória |
| `NEXT_PUBLIC_SITE_URL` | Base canônica dos redirects | Obrigatória em produção, opcional local |
| `NEXT_PUBLIC_AUTH_AZURE_ENABLED` | `true` mostra o login Microsoft | Opcional; ausente equivale a `false` |

- Credenciais dos provedores OAuth ficam no painel do Supabase, nunca aqui.
- Nenhuma variável exige a chave `service_role`. Não a adicione.

## Preparar um banco novo

1. Aplicar todos os arquivos de `supabase/migrations/`, na ordem do nome. O repositório não tem `supabase/config.toml`; use
   o SQL Editor ou rode `supabase init` antes de usar a CLI.
2. O trigger de perfil já vem na migration `20261222120000`.
3. Ativar o provider no Supabase: [[03-runbooks/auth-multi-provider|Runbook de autenticação]].
4. Entrar no app e criar a empresa em `/onboarding`. Quem cria vira proprietário, e as taxas nascem com valores padrão.

Exige PostgreSQL 15 ou superior. Nenhum passo manual de SQL é necessário depois das migrations.

## Validar antes do commit

```bash
npm run lint
npx tsc --noEmit
npm test             # unidade: segundos, sem rede nem banco
npm run build
npm run test:http    # sobe o build e confere rotas, cabeçalhos e nonce
```

`lint`, `tsc` e `test` podem rodar em paralelo; o `build` vem depois, porque também escreve em `.next/types`, e o `test:http`
depende dele. O `build` precisa das variáveis `NEXT_PUBLIC_SUPABASE_*`; valores fictícios servem.

### Testes de banco: RLS, integridade, isolamento e cálculo

Rodam em um PostgreSQL em memória, sem tocar em banco remoto. O PGlite não é dependência do projeto: instale em uma pasta
temporária fora do repositório.

```bash
npm install --prefix <PASTA_TEMP> @electric-sql/pglite
PGLITE=<PASTA_TEMP>/node_modules/@electric-sql/pglite/dist/index.js npm run test:db
```

Obrigatórios em toda mudança de policy, trigger, migration ou `lib/calculo.ts`.

### Testes de navegador

```bash
npm run test:e2e                          # tudo
npx playwright test aprovacoes            # um arquivo
E2E_REUSAR_BUILD=1 npx playwright test    # sem refazer o build, quando só os testes mudaram
```

Só precisa do Docker: o comando baixa o Chromium, faz um build próprio em `.next-e2e`, sobe banco, API e Auth simulado e remove
tudo no fim. Não lê nem usa o Supabase do `.env.local`. Em falha, a captura e o rastro ficam em `test-results/`; o que o app
registrou, em `.next-e2e/servidor.log`.

Rode em toda mudança de tela, action ou consulta. Tela nova entra em `e2e/telas.ts`.

### CI

`.github/workflows/ci.yml` repete tudo isso em cada push e pull request, e roda `npm audit` e `.github/scripts/higiene.sh`. O script
também funciona local, a partir da raiz: `bash .github/scripts/higiene.sh origin/main`.

## Deploy na Vercel

- **Root Directory:** `lancaqi-app`
- **Variáveis:** as da tabela, em Production
- `NEXT_PUBLIC_*` é embutida no build. Alterou, faça novo deploy.
- Migration em produção é passo humano: backup, aplicação e conferência antes do deploy que depende dela.
- Use um único domínio. Se houver outro apontando para o app, redirecione-o para o canônico: o login por OAuth iniciado em um
  domínio e concluído em outro falha.
- O app envia HSTS de dois anos: depois do primeiro acesso, o navegador só abre o domínio por HTTPS.

## Problemas comuns

| Sintoma | Causa provável | Ação |
| --- | --- | --- |
| `/login?error=perfil_ausente` | Sem linha em `usuarios` | Conferir migrations e trigger |
| Todos caem em erro ao entrar após um deploy | Código multi-tenant sem a migration 5 | Aplicar as migrations pendentes |
| Conta existente cai em `/onboarding` | Sem empresa, ou vínculo desativado | Gestor convida ou reativa em `/admin/equipe` |
| Link de convite aponta para o host errado | `NEXT_PUBLIC_SITE_URL` incorreta | Corrigir e fazer novo deploy |
| Volta deslogado após o provedor | Callback em host diferente | Ajustar `NEXT_PUBLIC_SITE_URL` e as Redirect URLs |
| `/login?error=auth_callback` | Falha na troca do `code`, ou login iniciado em outro domínio | Ver o log do servidor e abrir pelo domínio canônico |
| "A empresa ativa mudou em outra aba" | Troca de empresa com outra tela aberta | Recarregar; nada foi gravado |
| Script bloqueado pela CSP no console | Script de terceiro sem nonce | Ajustar `lib/csp.ts`; não afrouxe `script-src` |
| `tsc` acusa rota removida em `.next/types` | Tipos de um build antigo | `npx next typegen` ou novo `build` |
| `npx tsc` falha com `MODULE_NOT_FOUND` | `node_modules` misturando pnpm e npm | `npm ci`, ou `node node_modules/typescript/bin/tsc --noEmit` |
| `test:e2e` diz que a porta 4310 ou 4311 está em uso | Outra rodada aberta ou interrompida | Encerrar o processo `node` que ficou nela |
| Erro de peer dependency na instalação | `.npmrc` ignorado | Instalar de dentro de `lancaqi-app/` |
