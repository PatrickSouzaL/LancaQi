---
title: Banco de dados e RLS
type: arquitetura
status: ativo
updated: 2026-12-22
tags: [lancaqi, banco, rls, postgres]
---

# Banco de dados e RLS

Fonte: `lancaqi-app/supabase/migrations/`. A inicial (`20261113000000`) é um dump do schema `public`; as da Fase 2 vêm em
seguida. Este documento descreve o resultado de **todas**. Enquanto o bloco B do
[[03-runbooks/auth-multi-provider|runbook]] não for executado, a produção segue só com a inicial.

| Ordem | Arquivo em `lancaqi-app/supabase/migrations/` | Conteúdo |
| --- | --- | --- |
| 1 | `20261222120000_usuarios_acesso_e_trigger.sql` | `status_acesso`, trigger de perfil, `tem_acesso()`, `definir_acesso_usuario()` |
| 2 | `20261222120100_rls_contas_liberadas.sql` | Todas as policies refeitas |
| 3 | `20261222120200_despesas_integridade.sql` | FK `RESTRICT` e trigger de valor e ciclo de vida |
| 4 | `20261222120300_clientes_interno.sql` | Coluna `clientes.interno` |

## Modelo

```mermaid
erDiagram
  AUTH_USERS ||--|| USUARIOS : "id, CASCADE"
  USUARIOS ||--o{ DESPESAS : "usuario_id, RESTRICT"
  USUARIOS |o--o{ DESPESAS : "aprovador_id, SET NULL"
  CLIENTES |o--o{ DESPESAS : "cliente_id, SET NULL"
  DESPESAS ||--o{ DESPESAS_APROVACOES : "despesa_id, CASCADE"
  USUARIOS |o--o{ DESPESAS_APROVACOES : "aprovador_id, SET NULL"
```

> [!warning] Não exclua usuários; bloqueie
> Com a migration 3, excluir no Supabase Auth uma conta com despesas falha. **Antes dela**, a exclusão apaga todo o
> histórico financeiro em cascata.

| Tabela | Conteúdo | Restrições relevantes |
| --- | --- | --- |
| `usuarios` | Perfil 1:1 com `auth.users` | `email` único; `is_admin NOT NULL`; `status_acesso` em `PENDENTE`, `APROVADO`, `BLOQUEADO` |
| `clientes` | Nome, endereço, CNPJ, telefone | Só `nome` obrigatório; `interno` default `false` |
| `configuracoes_taxas` | Taxas de reembolso, linha única por convenção | Valores `NOT NULL` |
| `despesas` | Lançamentos | `CHECK` de tipo (12) e status (4); motivo obrigatório só em `NEGADO` |
| `despesas_aprovacoes` | Trilha de decisões | `acao` em `APROVADA`, `NEGADA`, `REVERTIDA` |

## Funções

| Função | Observação |
| --- | --- |
| `is_admin()` | Admin não bloqueado. `SECURITY DEFINER`, `search_path` fixo, como todas |
| `tem_acesso()` | Aprovado, ou admin não bloqueado |
| `definir_acesso_usuario(id, status)` | Libera ou bloqueia; só admin, nunca sobre outro admin |
| `handle_new_user()` | Trigger em `auth.users`: cria o perfil pendente e sem privilégio |
| `despesas_garantir_integridade()` | Trigger em `despesas`: valor, autoria, imutabilidade e transições |

## Policies atuais

RLS habilitada nas cinco tabelas.

| Tabela | SELECT | INSERT | UPDATE | DELETE |
| --- | --- | --- | --- | --- |
| `usuarios` | próprio ou admin | nenhuma | nenhuma | nenhuma |
| `clientes` | conta liberada | admin | admin | admin |
| `configuracoes_taxas` | conta liberada | nenhuma | admin | nenhuma |
| `despesas` | dono liberado ou admin | dono liberado, `PENDENTE` e sem decisão | dono em `PENDENTE` ou admin | dono em `PENDENTE` ou admin |
| `despesas_aprovacoes` | admin ou dono liberado | admin, em seu próprio nome | nenhuma | nenhuma |

Sem policy, a operação é negada. Por isso `is_admin` não pode ser alterado por cliente, e a trilha de
aprovações não pode ser editada.

## Lacunas

1. A exclusão de uma despesa por admin remove também a trilha de decisões.
2. `marcarLotePago` não grava registro em `despesas_aprovacoes`.

## Testes

`supabase/tests/rls.test.mjs` aplica as migrations duas vezes em um PostgreSQL em memória (PGlite) e testa visitante,
conta pendente, analista, admin e bloqueados. Como rodar: [[03-runbooks/ambiente-local-e-deploy|Ambiente local]].

## Convenções

- Mudança de schema é sempre migration nova; aplicar em produção é HITL.
- Tabela nova nasce com RLS, policies e constraints.
- `configuracoes_taxas` precisa de uma linha inicial: a migration não faz seed, e sem ela lançar despesa falha.
