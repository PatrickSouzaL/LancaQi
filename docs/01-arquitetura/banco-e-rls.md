---
title: Banco de dados e RLS
type: arquitetura
status: ativo
updated: 2026-12-22
tags: [lancaqi, banco, rls, postgres]
---

# Banco de dados e RLS

Fonte: `lancaqi-app/supabase/migrations/20261113000000_initial_schema.sql`. É um dump do schema `public`;
objetos em `auth`, como o trigger de novos usuários, não estão nele.

## Modelo

```mermaid
erDiagram
  AUTH_USERS ||--|| USUARIOS : "id, CASCADE"
  USUARIOS ||--o{ DESPESAS : "usuario_id, CASCADE"
  USUARIOS |o--o{ DESPESAS : "aprovador_id, SET NULL"
  CLIENTES |o--o{ DESPESAS : "cliente_id, SET NULL"
  DESPESAS ||--o{ DESPESAS_APROVACOES : "despesa_id, CASCADE"
  USUARIOS |o--o{ DESPESAS_APROVACOES : "aprovador_id, SET NULL"
```

> [!danger] Nunca exclua um usuário no painel do Supabase Auth
> A exclusão percorre `auth.users` → `usuarios` → `despesas` → `despesas_aprovacoes` em `CASCADE` e apaga
> todo o histórico financeiro da pessoa.

| Tabela | Conteúdo | Restrições relevantes |
| --- | --- | --- |
| `usuarios` | Perfil 1:1 com `auth.users` | `email` único e obrigatório; `is_admin` default `false`, mas aceita `NULL` |
| `clientes` | Nome, endereço, CNPJ, telefone | Só `nome` obrigatório |
| `configuracoes_taxas` | Taxas de reembolso, linha única por convenção | Valores `NOT NULL` |
| `despesas` | Lançamentos | `CHECK` de tipo (12) e status (4); motivo obrigatório só em `NEGADO` |
| `despesas_aprovacoes` | Trilha de decisões | `acao` em `APROVADA`, `NEGADA`, `REVERTIDA` |

## Funções

| Função | Observação |
| --- | --- |
| `is_admin()` | `SECURITY DEFINER`, `search_path = public`; lê `usuarios` por `auth.uid()` |
| `handle_new_user()` | `SECURITY DEFINER` **sem** `search_path` fixo; usa só `full_name`; sem `ON CONFLICT` |

A migration define `handle_new_user()`, mas **não** contém o `CREATE TRIGGER` em `auth.users`. Um ambiente
criado só com ela autentica o usuário, mas não cria o perfil, e o app devolve a pessoa para `/login`.

## Policies atuais

RLS habilitada nas cinco tabelas.

| Tabela | SELECT | INSERT | UPDATE | DELETE |
| --- | --- | --- | --- | --- |
| `usuarios` | próprio ou admin | nenhuma | nenhuma | nenhuma |
| `clientes` | qualquer autenticado | admin | admin | admin |
| `configuracoes_taxas` | qualquer autenticado | nenhuma | admin | nenhuma |
| `despesas` | dono ou admin | dono | dono em `PENDENTE` ou admin | dono em `PENDENTE` ou admin |
| `despesas_aprovacoes` | admin ou dono da despesa | admin | nenhuma | nenhuma |

Sem policy, a operação é negada. Por isso `is_admin` não pode ser alterado por cliente, e a trilha de
aprovações não pode ser editada.

## Lacunas

As policies foram desenhadas para usuários internos e **não bastam para cadastro público**:

1. `clientes` e `configuracoes_taxas` são legíveis por qualquer conta autenticada.
2. A policy de `INSERT` em `despesas` valida o dono, mas não os campos controlados pelo servidor. O
   recálculo de valor vive só na Server Action.
3. A exclusão de uma despesa por admin remove também a trilha de decisões.
4. `marcarLotePago` não grava registro em `despesas_aprovacoes`.

As correções 1 e 2 são pré-requisito da Fase 2: [[01-arquitetura/adrs/ADR-001-auth-multi-provider|ADR-001]].
A análise de risco está em [[02-seguranca/threat-model|Threat model]].

## Convenções

- Mudança de schema é sempre migration nova; aplicar em produção é HITL.
- Tabela nova nasce com RLS, policies e constraints.
- `configuracoes_taxas` precisa de uma linha inicial: a migration não faz seed, e sem ela lançar despesa falha.
