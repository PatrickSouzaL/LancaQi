---
title: Backlog
type: estado
status: ativo
updated: 2026-12-22
tags: [lancaqi, orquestracao, backlog]
---

# Backlog

## Fase 2: autenticação multi-provedor

Decisão: [[01-arquitetura/adrs/ADR-001-auth-multi-provider|ADR-001]].

- [ ] Migration: `handle_new_user()`, trigger, `is_admin NOT NULL`, perfis ausentes
- [ ] Migration: `acesso_liberado`, `tem_acesso()`, policies revistas, liberação por admin
- [ ] Migration: `INSERT` de `despesas` restrito e recálculo de valor no banco
- [ ] Migration e código: `clientes.interno` no lugar da lista fixa
- [ ] `/login` com quatro métodos, flag do Azure e exibição de erro
- [ ] `/cadastro`, `/esqueci-senha`, `/redefinir-senha`, `/auth/confirm`
- [ ] `destinoSeguro()` no callback e no confirm
- [ ] Tela de "aguardando liberação" e aviso para sessão sem perfil
- [ ] `.env.example`: incluir as variáveis reais e remover `AZURE_AD_*`
- [ ] Tirar `supabase/.temp/` do índice do Git e ignorar

## Fase 3: landing page

Decisão: [[01-arquitetura/adrs/ADR-002-landing-page-rotas|ADR-002]].

- [ ] `getUsuarioOpcional()` e nova `app/page.tsx`
- [ ] Seções, `Reveal` e CTAs conforme a sessão
- [ ] Metadata pública e imagem de compartilhamento

## Débitos técnicos

**Segurança**

- [ ] Neutralizar fórmulas em `escaparCampoCsv()`
- [ ] Zod nos query params `cliente`, `de` e `ate` da auditoria e do export
- [ ] Cabeçalhos de segurança em `next.config.ts`
- [ ] Remover e-mail do log de `requireAdmin`
- [ ] Avaliar `ON DELETE RESTRICT` em `despesas.usuario_id`

**Auditoria**

- [ ] Registrar pagamento em lote em `despesas_aprovacoes`
- [ ] Preservar a trilha quando um admin exclui despesa

**Qualidade**

- [ ] Testes unitários de `periodo`, `calculo` e `despesas-tipos`; testes de RLS por papel
- [ ] CI com lint, typecheck, build e varredura de segredos
- [ ] `supabase/config.toml` e seed para ambiente local

**Limpeza**

- [ ] Comentários que citam `_docs/`, "mock" ou contagem antiga de tipos
- [ ] `lancaqi-app/README.md`: cópia do README antigo; reduzir a um ponteiro para a raiz
- [ ] Decidir sobre `pnpm-lock.yaml` e `pnpm-workspace.yaml`, não versionados
- [ ] Migrar para `react-day-picker` 9 e remover `legacy-peer-deps`
