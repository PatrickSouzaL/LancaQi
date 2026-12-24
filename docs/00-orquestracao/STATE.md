---
title: Estado do projeto
type: estado
status: ativo
updated: 2026-12-24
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

---

## 2026-12-22: Fase 2.5 concluída no código (multi-tenant)

**Onde estamos**

- Qualquer conta cria sua empresa em `/onboarding` e convida a equipe em `/admin/equipe`. Dados isolados por empresa.
- Papéis `OWNER`, `ADMIN` e `ANALISTA` no vínculo; `usuarios.is_admin` não autoriza mais nada.
- `/aguardando-aprovacao` e `/admin/usuarios` deixaram de existir.
- Cinco migrations prontas. **Nenhuma aplicada em produção.** Tudo em commits locais, sem `git push`.

**Para onde vamos**

1. HITL-001 e HITL-002: [[03-runbooks/auth-multi-provider|runbook]].
2. Fase 3, landing em `/`: prompt em `next-step.md`. Não depende do HITL.

**O que bloqueia**

- Publicar depende das cinco migrations em produção. Deploy antes delas impede o login de todos.
- Cadastro por e-mail depende de SMTP próprio. Convite não: o link é copiado.

**Não verificado**

- Migrations no banco de produção, provedores OAuth reais e entrega de e-mail.

**Decisões**

- Isolamento por `organizacao_id` com RLS, empresa ativa no vínculo e convite preso ao e-mail:
  [[01-arquitetura/adrs/ADR-003-multi-tenant|ADR-003]].

---

## 2026-12-23: auditoria, landing page, testes e CI

**Onde estamos**

- Landing page pública em `/`, com retorno do OAuth preservado. CSP com nonce e cabeçalhos endurecidos.
- Testes de unidade, de banco e de HTTP; CI no GitHub Actions a cada push e pull request.
- Aprovação condicionada ao valor e à data que o gestor viu. Listas longas desenhadas em partes.
- As cinco migrations multi-tenant estão em produção. O código não depende de nada fora delas.

**Para onde vamos**

1. Trilha gravada pelo banco: [[01-arquitetura/adrs/ADR-004-trilha-no-banco|ADR-004]], com SQL e testes prontos.
2. Testes de navegador no repositório. Hoje os roteiros não são versionados.

O prompt da próxima sessão está em `next-step.md`, na raiz do repositório.

**O que bloqueia**

- O ADR-004 depende de aprovação e de aplicar o SQL em produção (HITL-003).
- Abrir o cadastro por e-mail depende de *Confirm email* e SMTP próprio (HITL-001).

**Não verificado**

- Supabase real: provedores OAuth, entrega de e-mail e limites de requisição.
- Leitor de tela real. Foco, nomes acessíveis e contraste foram conferidos por ferramenta.

**Decisões**

- Pagamento e exclusão na trilha pelo banco, ainda não aplicado: [[01-arquitetura/adrs/ADR-004-trilha-no-banco|ADR-004]].

---

## 2026-12-23: testes de navegador no repositório

**Onde estamos**

- `npm run test:e2e` cobre acesso, convites, lançamento, aprovação, fechamento, isolamento, acessibilidade e layout. Roda igual no
  Windows e na CI, só com Docker, sem Supabase real.
- Cinco suítes de validação: tipos e lint, unidade, banco, HTTP e navegador. A CI roda todas a cada push.
- O código não depende de nada fora das migrations já aplicadas em produção.

**Para onde vamos**

1. Auditoria paginada no servidor e avisos no cadastro de clientes: prompt em `next-step.md`, na raiz do repositório.
2. Trilha gravada pelo banco: [[01-arquitetura/adrs/ADR-004-trilha-no-banco|ADR-004]], quando houver aprovação.

**O que bloqueia**

- O ADR-004 depende de aprovação e de aplicar o SQL em produção (HITL-003).
- Abrir o cadastro por e-mail depende de *Confirm email* e SMTP próprio (HITL-001).

**Não verificado**

- Supabase real: provedores OAuth, entrega de e-mail e limites de requisição.
- Leitor de tela real.

**Decisões**

- Banco real em contêiner e Auth simulado, em vez da CLI do Supabase:
  [[01-arquitetura/adrs/ADR-005-testes-de-navegador|ADR-005]].

---

## 2026-12-24: histórico sem crédito a IA

**Onde estamos**

- Histórico da `main` reescrito para tirar o trailer de IA de 14 commits. O conteúdo do app não mudou; clones antigos devem ser
  refeitos.
- `npm run test:e2e` cobre acesso, convites, lançamento, aprovação, fechamento, isolamento, acessibilidade e layout. Roda igual no
  Windows e na CI, só com Docker, sem Supabase real.
- Cinco suítes de validação: tipos e lint, unidade, banco, HTTP e navegador. A CI roda todas a cada push.
- O código não depende de nada fora das migrations já aplicadas em produção.

**Para onde vamos**

1. Auditoria paginada no servidor e avisos no cadastro de clientes: prompt em `next-step.md`, na raiz do repositório.
2. Trilha gravada pelo banco: [[01-arquitetura/adrs/ADR-004-trilha-no-banco|ADR-004]], quando houver aprovação.

**O que bloqueia**

- O ADR-004 depende de aprovação e de aplicar o SQL em produção (HITL-003).
- Abrir o cadastro por e-mail depende de *Confirm email* e SMTP próprio (HITL-001).

**Não verificado**

- Supabase real: provedores OAuth, entrega de e-mail e limites de requisição.
- Leitor de tela real.

**Decisões**

- Banco real em contêiner e Auth simulado, em vez da CLI do Supabase:
  [[01-arquitetura/adrs/ADR-005-testes-de-navegador|ADR-005]].
