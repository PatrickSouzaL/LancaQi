---
title: "Runbook: ambiente local e deploy"
type: runbook
status: ativo
updated: 2026-12-22
tags: [lancaqi, runbook, setup, vercel, supabase]
---

# Runbook: ambiente local e deploy

## Requisitos

- Node.js 20.9 ou superior
- npm (o projeto usa `package-lock.json`)
- Um projeto Supabase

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
npm run build
```

`lint` e `tsc` podem rodar em paralelo; o `build` vem depois, porque também escreve em `.next/types`.

### Testes de banco: RLS, integridade e isolamento entre empresas

Rodam em um PostgreSQL em memória, sem tocar em banco remoto. O PGlite não é dependência do projeto: instale em uma pasta
temporária fora do repositório.

```bash
npm install --prefix <PASTA_TEMP> @electric-sql/pglite
PGLITE=<PASTA_TEMP>/node_modules/@electric-sql/pglite/dist/index.js node --test supabase/tests/
```

Obrigatórios em toda mudança de policy, trigger ou migration.

## Deploy na Vercel

- **Root Directory:** `lancaqi-app`
- **Variáveis:** as da tabela, em Production
- `NEXT_PUBLIC_*` é embutida no build. Alterou, faça novo deploy.
- Migration em produção é passo humano: backup, aplicação e conferência antes do deploy que depende dela.

## Problemas comuns

| Sintoma | Causa provável | Ação |
| --- | --- | --- |
| `/login?error=perfil_ausente` | Sem linha em `usuarios` | Conferir migrations e trigger |
| Todos caem em erro ao entrar após um deploy | Código multi-tenant sem a migration 5 | Aplicar as migrations pendentes |
| Conta existente cai em `/onboarding` | Sem empresa, ou vínculo desativado | Gestor convida ou reativa em `/admin/equipe` |
| Link de convite aponta para o host errado | `NEXT_PUBLIC_SITE_URL` incorreta | Corrigir e fazer novo deploy |
| Volta deslogado após o provedor | Callback em host diferente | Ajustar `NEXT_PUBLIC_SITE_URL` e as Redirect URLs |
| `/login?error=auth_callback` | Falha na troca do `code` | Ver o log do servidor |
| `npx tsc` falha com `MODULE_NOT_FOUND` | `node_modules` misturando pnpm e npm | `npm ci`, ou `node node_modules/typescript/bin/tsc --noEmit` |
| Erro de peer dependency na instalação | `.npmrc` ignorado | Instalar de dentro de `lancaqi-app/` |
