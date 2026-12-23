---
title: Banco de dados e RLS
type: arquitetura
status: ativo
updated: 2026-12-23
tags: [lancaqi, banco, rls, postgres]
---

# Banco de dados e RLS

Fonte: `lancaqi-app/supabase/migrations/`. A inicial (`20261113000000`) é um dump do schema `public`; as da Fase 2 e a
multi-tenant vêm em seguida. Este documento descreve o resultado de **todas**. Todas estão aplicadas em produção, segundo quem
administra o projeto; o repositório não tem como conferir.

| Ordem | Arquivo em `lancaqi-app/supabase/migrations/` | Conteúdo |
| --- | --- | --- |
| 1 | `20261222120000_usuarios_acesso_e_trigger.sql` | `status_acesso`, trigger de perfil, `tem_acesso()`, `definir_acesso_usuario()` |
| 2 | `20261222120100_rls_contas_liberadas.sql` | Todas as policies refeitas |
| 3 | `20261222120200_despesas_integridade.sql` | FK `RESTRICT` e trigger de valor e ciclo de vida |
| 4 | `20261222120300_clientes_interno.sql` | Coluna `clientes.interno` |
| 5 | `20261222130000_multi_tenant.sql` | Empresas, membros, convites, `organizacao_id` e policies por empresa |

A 5 redefine funções e policies das anteriores. Depois dela, não rode as outras de novo isoladamente. Exige PostgreSQL 15.
Decisão: [[01-arquitetura/adrs/ADR-003-multi-tenant|ADR-003]].

## Modelo

```mermaid
erDiagram
  AUTH_USERS ||--|| USUARIOS : "id, CASCADE"
  ORGANIZACOES ||--o{ MEMBROS_ORGANIZACAO : "organizacao_id"
  USUARIOS ||--o{ MEMBROS_ORGANIZACAO : "usuario_id"
  ORGANIZACOES ||--o{ CONVITES_ORGANIZACAO : "organizacao_id"
  ORGANIZACOES ||--|| CONFIGURACOES_TAXAS : "organizacao_id"
  ORGANIZACOES ||--o{ CLIENTES : "organizacao_id"
  ORGANIZACOES ||--o{ DESPESAS : "organizacao_id"
  USUARIOS ||--o{ DESPESAS : "usuario_id, RESTRICT"
  USUARIOS |o--o{ DESPESAS : "aprovador_id, SET NULL"
  CLIENTES |o--o{ DESPESAS : "cliente_id, SET NULL"
  DESPESAS ||--o{ DESPESAS_APROVACOES : "despesa_id, CASCADE"
  USUARIOS |o--o{ DESPESAS_APROVACOES : "aprovador_id, SET NULL"
```

> [!warning] Não exclua usuários; desative em `/admin/equipe`
> Com a migration 3, excluir no Supabase Auth uma conta com despesas falha. **Antes dela**, a exclusão apaga todo o
> histórico financeiro em cascata.

| Tabela | Conteúdo | Restrições relevantes |
| --- | --- | --- |
| `usuarios` | Perfil 1:1 com `auth.users` | `email` único; `status_acesso = 'BLOQUEADO'` suspende a conta em toda a plataforma; `is_admin` obsoleta, não autoriza nada |
| `organizacoes` | Empresa | Nome obrigatório |
| `membros_organizacao` | Vínculo e papel | Um por conta e empresa; `role` em `OWNER`, `ADMIN`, `ANALISTA`; `ativo`; `selecionada_em` define a empresa ativa |
| `convites_organizacao` | Convites | `token_hash` (SHA-256), não legível pela API; um em aberto por e-mail e empresa |
| `clientes` | Nome, endereço, CNPJ, telefone | Só `nome` obrigatório; `interno` default `false` |
| `configuracoes_taxas` | Taxas de reembolso | Uma linha por empresa; valores `NOT NULL` |
| `despesas` | Lançamentos | `CHECK` de tipo (12) e status (4); motivo obrigatório só em `NEGADO` |
| `despesas_aprovacoes` | Trilha de decisões | `acao` em `APROVADA`, `NEGADA`, `REVERTIDA` |

## Funções

| Função | Observação |
| --- | --- |
| `minhas_organizacoes()`, `organizacoes_geridas()` | Empresas em que quem chama é membro ativo ou gestor. Base das policies |
| `papel_na_organizacao(id)`, `organizacao_ativa()` | Papel na empresa; empresa selecionada (padrão de `organizacao_id`) |
| `criar_organizacao(nome)` | Cria a empresa, o vínculo `OWNER` e as taxas padrão |
| `definir_organizacao_ativa(id)` | Troca a empresa ativa, só entre as próprias |
| `criar_convite(...)`, `revogar_convite(id)` | `OWNER` convida `ADMIN` e `ANALISTA`; `ADMIN`, só `ANALISTA` |
| `consultar_convite(token)`, `aceitar_convite(token)` | Recebem o token e comparam o hash; exigem o e-mail convidado |
| `definir_membro_ativo(id, ativo)` | Desativa ou reativa; nunca um `OWNER` nem a si mesmo |
| `handle_new_user()` | Trigger em `auth.users`: cria só o perfil, sem empresa |
| `despesas_garantir_integridade()` | Trigger em `despesas`: valor pela taxa da empresa, autoria, imutabilidade e transições |

Todas são `SECURITY DEFINER` ou de trigger, com `search_path` fixo. Erro com código `P0001` traz texto escrito para a tela;
os demais viram mensagem genérica no app (`lib/erros-banco.ts`).

## Policies atuais

RLS habilitada nas oito tabelas. "Membro" e "gestor" valem **na empresa da linha**, com vínculo ativo e conta não suspensa.

| Tabela | SELECT | INSERT | UPDATE | DELETE |
| --- | --- | --- | --- | --- |
| `usuarios` | próprio ou gestor de empresa da pessoa | nenhuma | nenhuma | nenhuma |
| `organizacoes` | membro | nenhuma | nenhuma | nenhuma |
| `membros_organizacao` | próprio ou gestor | nenhuma | nenhuma | nenhuma |
| `convites_organizacao` | gestor, sem `token_hash` | nenhuma | nenhuma | nenhuma |
| `clientes` | membro | gestor | gestor | gestor |
| `configuracoes_taxas` | membro | nenhuma | gestor | nenhuma |
| `despesas` | dono membro ou gestor | dono membro, `PENDENTE` e sem decisão | dono em `PENDENTE` ou gestor | dono em `PENDENTE` ou gestor |
| `despesas_aprovacoes` | gestor ou dono membro | gestor, em seu próprio nome | nenhuma | nenhuma |

Sem policy, a operação é negada: papel e vínculo só mudam pelas funções, e a trilha de aprovações não pode ser editada.
Os privilégios também foram reduzidos: `anon` não tem nenhum, e `organizacao_id` não é alterável.

## Lacunas

1. A exclusão de uma despesa pelo gestor remove também a trilha de decisões.
2. `marcarLotePago` não grava registro em `despesas_aprovacoes`.
3. O trigger não trava `cliente_id` em despesa já decidida: pela API, um gestor consegue trocar.
4. O trigger não confere a data: os limites de futuro, 3 dias e 1 ano só existem na aplicação.

As três primeiras têm migration pronta em [[01-arquitetura/adrs/ADR-004-trilha-no-banco|ADR-004]].

## Testes

Aplicam as migrations duas vezes em um PostgreSQL em memória (PGlite):

- `supabase/tests/rls.test.mjs`: dados legados, papéis dentro da empresa e ciclo da despesa.
- `supabase/tests/tenant.test.mjs`: isolamento entre empresas, convites e equipe.
- `supabase/tests/calculo.test.mjs`: o trigger e `lib/calculo.ts` chegam ao mesmo centavo.

Como rodar: [[03-runbooks/ambiente-local-e-deploy|Ambiente local]].

## Convenções

- Mudança de schema é sempre migration nova; aplicar em produção é HITL.
- Tabela nova de domínio nasce com `organizacao_id NOT NULL`, FK composta, RLS e policies por empresa.
- Policies usam as funções em `IN (SELECT ...)`, avaliadas uma vez por consulta.
- A linha de taxas nasce com a empresa, em `criar_organizacao()`.
