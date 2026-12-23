---
title: Índice do vault
type: guia
status: ativo
updated: 2026-12-23
tags: [lancaqi, indice]
---

# Índice do vault

Abra a pasta `docs/` como cofre no Obsidian. Leia só o que a tarefa pede.

## Onde estamos

- [[00-orquestracao/STATE|Estado do projeto]]: o último bloco é o atual
- [[00-orquestracao/HITL-QUEUE|Fila HITL]]: o que depende de uma pessoa
- [[00-orquestracao/BACKLOG|Backlog]]: fases e débitos
- [[00-orquestracao/SESSION-LOG|Registro de sessões]]

## Como funciona

- [[04-guia-do-projeto/01-fluxo-reembolsos|Fluxo de reembolsos]]: regras de negócio
- [[01-arquitetura/visao-geral|Visão geral da arquitetura]]
- [[01-arquitetura/mapa-de-arquivos|Mapa de arquivos]]
- [[01-arquitetura/banco-e-rls|Banco e RLS]]

## Por que é assim

- [[01-arquitetura/adrs/ADR-001-auth-multi-provider|ADR-001: autenticação multi-provedor]]
- [[01-arquitetura/adrs/ADR-002-landing-page-rotas|ADR-002: landing page e rotas]]
- [[01-arquitetura/adrs/ADR-003-multi-tenant|ADR-003: arquitetura multi-tenant]]
- [[01-arquitetura/adrs/ADR-004-trilha-no-banco|ADR-004: trilha gravada pelo banco]] (proposta)
- [[01-arquitetura/adrs/ADR-005-testes-de-navegador|ADR-005: testes de navegador]]

## Como operar

- [[03-runbooks/ambiente-local-e-deploy|Ambiente local e deploy]]
- [[03-runbooks/auth-multi-provider|Autenticação multi-provedor]]
- [[02-seguranca/threat-model|Threat model]]

## Atalhos por tarefa

| Tarefa | Leia |
| --- | --- |
| Mexer em login ou cadastro | ADR-001, threat model |
| Mexer em despesas ou fechamento | Fluxo de reembolsos, mapa de arquivos |
| Mudar schema ou policy | Banco e RLS, ADR-003, threat model |
| Mexer em empresas, equipe ou convites | ADR-003, threat model |
| Mexer na landing | ADR-002 |
| Mexer na trilha, no pagamento ou na exclusão | ADR-004 |
| Criar tela ou mudar um fluxo | ADR-005, mapa de arquivos |
| Montar o ambiente | Ambiente local e deploy |
