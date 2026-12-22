---
title: Backlog
type: estado
status: ativo
updated: 2026-12-22
tags: [lancaqi, orquestracao, backlog]
---

# Backlog

## Fase 2: autenticação multi-provedor (concluída no código)

Decisão: [[01-arquitetura/adrs/ADR-001-auth-multi-provider|ADR-001]]. Falta o bloco B do HITL-001 para valer em produção.

## Fase 2.5: multi-tenant (concluída no código)

Decisão: [[01-arquitetura/adrs/ADR-003-multi-tenant|ADR-003]]. Falta a migration em produção (HITL-002).

## Fase 3: landing page

Decisão: [[01-arquitetura/adrs/ADR-002-landing-page-rotas|ADR-002]].

- [ ] Nova `app/page.tsx`, com `getSessao()`
- [ ] Seções, `Reveal` e CTAs conforme a sessão
- [ ] Metadata pública e imagem de compartilhamento

## Débitos técnicos

**Empresas**

- [ ] Renomear empresa pela interface
- [ ] Transferir propriedade e sair de uma empresa
- [ ] Enviar o convite por e-mail, quando houver SMTP
- [ ] Remover `usuarios.is_admin` em migration própria, depois do deploy estável

**Segurança**

- [ ] CSP com `script-src` e nonce
- [ ] Página de confirmação com botão, se scanners de e-mail consumirem os links

**Auditoria**

- [ ] Registrar pagamento em lote em `despesas_aprovacoes`
- [ ] Preservar a trilha quando um admin exclui despesa

**Qualidade**

- [ ] Testes unitários de `periodo`, `calculo` e `despesas-tipos`
- [ ] Versionar testes de ponta a ponta de autenticação, convite e isolamento
- [ ] Rever `useRetomarTransicao` a cada atualização do Next
- [ ] CI com lint, typecheck, build, testes de RLS e varredura de segredos
- [ ] `supabase/config.toml` e seed para ambiente local

**Limpeza**

- [ ] `lancaqi-app/README.md`: cópia do README antigo; reduzir a um ponteiro para a raiz
- [ ] Decidir sobre `pnpm-lock.yaml` e `pnpm-workspace.yaml`, não versionados
- [ ] Migrar para `react-day-picker` 9 e remover `legacy-peer-deps`
