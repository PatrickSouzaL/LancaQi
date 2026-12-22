---
title: Estado do projeto
type: estado
status: ativo
updated: 2026-12-22
tags: [lancaqi, orquestracao, estado]
---

# Estado do projeto

Leia só o **último bloco**. Blocos novos entram no fim.

---

## 2026-12-22: Fase 1 concluída (fundação de IA e documentação)

**Onde estamos**

- Produto funcional: lançamento, aprovação, auditoria, fechamento e exports.
- Login somente por Microsoft Entra ID.
- Governança em `AGENTS.md`, agentes, skills e vault criados. Nenhum código funcional alterado.
- Validação: lint, typecheck e build sem erros. Não há testes automatizados.

**Para onde vamos**

1. Fase 2: autenticação multi-provedor e RLS pronta para cadastro público.
2. Fase 3: landing page em `/`.

O prompt da Fase 2 está em `next-step.md`, na raiz do repositório.

**O que bloqueia**

- Nada bloqueia o código da Fase 2.
- Abrir cadastro ao público depende das migrations de RLS e do bloco B do HITL-001.

**Não verificado**

- Nome e existência do trigger de novos usuários em produção.
- Configuração atual do Supabase: cadastro aberto, providers, templates e SMTP.

**Decisões**

- Azure sob flag, com Google, GitHub e e-mail/senha:
  [[01-arquitetura/adrs/ADR-001-auth-multi-provider|ADR-001]].
- Landing em `/` com fallback OAuth preservado: [[01-arquitetura/adrs/ADR-002-landing-page-rotas|ADR-002]].

---

## 2026-12-22: Fase 2 concluída no código (autenticação e RLS)

**Onde estamos**

- Login por Google, GitHub, e-mail/senha e Microsoft sob `NEXT_PUBLIC_AUTH_AZURE_ENABLED`.
- Conta nova nasce pendente; admin libera em `/admin/usuarios`.
- Quatro migrations escritas e testadas em memória. **Nenhuma aplicada em produção.**
- Tudo em commits locais, sem `git push`.

**Para onde vamos**

1. HITL-001, blocos A e B: [[03-runbooks/auth-multi-provider|runbook]].
2. Fase 3, landing em `/`: prompt em `next-step.md`. Não depende do HITL.

**O que bloqueia**

- Publicar depende das migrations em produção. Deploy antes delas impede o login de todos.
- Cadastro por e-mail depende de SMTP próprio.

**Não verificado**

- Provedores OAuth reais, entrega de e-mail e migrations no banco de produção.

**Decisões**

- `status_acesso` com três valores, policies refeitas do zero e integridade de despesa no banco:
  [[01-arquitetura/adrs/ADR-001-auth-multi-provider|ADR-001]].
