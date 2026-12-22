---
title: Threat model
type: seguranca
status: ativo
updated: 2026-12-22
tags: [lancaqi, seguranca, threat-model, rls, auth]
---

# Threat model

## Escopo e premissas

- **Ativos:** valores de reembolso, trilha de aprovação, cadastro de clientes, contas e papel de admin.
- **Atores:** visitante, conta recém-criada, analista, admin, terceiro com link malicioso.
- **Premissa central:** a URL e a chave anônima do Supabase são públicas por natureza. Todo autenticado pode
  chamar a API REST sem passar pelo app, então a RLS precisa se sustentar sozinha.
- O repositório é público. Aqui ficam a lacuna e a correção, sem roteiro de exploração.

## Resumo

| ID | Ameaça | Situação | Fase |
| --- | --- | --- | --- |
| T1 | Open Redirect | Parcial | 2 |
| T2 | Escalação para admin | Mitigado; reforço previsto | 2 |
| T3 | Pre-account takeover | A tratar ao abrir provedores | 2 |
| T4 | Enumeração de contas | Não se aplica hoje; previsto | 2 |
| T5 | Exposição de dados internos | **Aberto** | 2 |
| T6 | Bypass de regra via RLS | **Aberto** | 2 |
| T7 | Perda de histórico por exclusão | **Aberto** | operação |
| T8 | Injeção de fórmula em CSV | **Aberto** | backlog |

## T1: Open Redirect (CWE-601)

**Vetor:** `next` ou `redirectTo` manipulado para levar a pessoa a outro site após o login.

**Hoje:** o callback exige `/` inicial e prefixo do papel, e concatena com a base canônica, o que mantém o
destino no mesmo host. Pontos fracos: `startsWith("/admin")` aceita prefixos parecidos, e sem
`NEXT_PUBLIC_SITE_URL` a base vem de `x-forwarded-host`.

**Correção:** `destinoSeguro()` compartilhada (rejeita `//` e `\`, compara o segmento exato);
`NEXT_PUBLIC_SITE_URL` obrigatória em produção; allowlist exata no Supabase.

## T2: Escalação de privilégio (CWE-269)

**Vetor:** definir `is_admin` no cadastro, nos metadados ou por update direto.

**Hoje:** não há policy de `INSERT` ou `UPDATE` em `usuarios`, e o trigger não lê papel de metadados. Layout,
`exigirAdmin()` e `is_admin()` conferem no servidor.

**Reforço:** gravar `false` literal, `NOT NULL` na coluna, `search_path` fixo em `handle_new_user()`, e nenhuma
policy genérica de `UPDATE` em `usuarios`. Promoção só por SQL administrativo.

## T3: Pre-account takeover e vínculo de contas

**Vetor:** alguém cadastra o e-mail da vítima com senha própria e espera ela entrar por Google ou GitHub; ou um
provedor informa e-mail não verificado e assume a conta de outra pessoa.

**Correção:**

- Confirmação de e-mail obrigatória. Ao vincular, o Supabase remove identidades não confirmadas.
- No Entra ID, app *single-tenant* e claim opcional `xms_edov`.
- Vínculo manual só com a pessoa autenticada.

## T4: Enumeração de contas (CWE-204)

**Vetor:** comparar respostas de login, cadastro e recuperação para descobrir quem tem conta.

**Correção:** mensagem e status idênticos nos três fluxos; erro do Supabase só no log do servidor; rate limits
ajustados. Hoje não existe formulário de e-mail e senha no app.

## T5: Exposição de dados internos

**Vetores e situação:**

| Origem | Situação | Correção |
| --- | --- | --- |
| Leitura de `clientes` e taxas por qualquer conta autenticada | Aberto | `acesso_liberado` + `tem_acesso()` |
| Nome corporativo em código e comentários | Aberto | Coluna `clientes.interno` |
| `supabase/.temp/` versionado (identificadores do projeto, sem senha) | Aberto | Remover do índice e ignorar |
| E-mail pessoal em log de acesso negado (`requireAdmin`) | Aberto | Registrar só o ID |
| Prints e dados reais na landing | Preventivo | Somente dados fictícios |

O histórico do Git preserva o que já foi publicado. Identificador de projeto não é segredo, mas não há motivo
para divulgá-lo.

> [!warning] Condição para abrir cadastros
> Manter **Allow new users to sign up** desligado no Supabase até a RLS da Fase 2 estar em produção. Esconder a
> tela de cadastro não basta: o endpoint de cadastro do Supabase é público.

## T6: Bypass de regra de negócio via RLS (CWE-863)

**Vetor:** gravar direto na API, sem a Server Action.

**Hoje:** a policy confere o dono da linha, mas não os campos que só o servidor deveria definir em `despesas`
(status inicial, dados da decisão, valor calculado). O fluxo de aprovação e o recálculo dependem do app.

**Correção:** `WITH CHECK` que fixa estado inicial e campos de decisão, e trigger que recalcula o valor no banco.
Detalhes no [[01-arquitetura/adrs/ADR-001-auth-multi-provider|ADR-001]], seção 5.

## T7: Perda de histórico

**Vetor:** excluir um usuário no Supabase Auth apaga despesas e aprovações em cascata.

**Correção:** nunca excluir; bloquear o acesso. Avaliar `ON DELETE RESTRICT` em `despesas.usuario_id`.

## T8: Injeção de fórmula em CSV (CWE-1236)

**Vetor:** origem ou destino iniciado por `=`, `+`, `-` ou `@` é interpretado como fórmula ao abrir o CSV.

**Correção:** prefixar esses valores com apóstrofo em `escaparCampoCsv()`.

## Controles já ativos

- Zod nas Server Actions que recebem entrada; valor financeiro refeito no servidor.
- Transições de status condicionadas ao estado de origem.
- RLS habilitada em todas as tabelas; trilha de aprovação sem `UPDATE` nem `DELETE` direto.
- Exports verificam admin e respondem com `Cache-Control: no-store`.
- `.gitignore` cobre `.env*`, chaves, planilhas e dumps.

## Melhorias gerais

- Validar com Zod os query params `cliente`, `de` e `ate` da auditoria e do seu export.
- Cabeçalhos de segurança em `next.config.ts`: CSP, `frame-ancestors`, `Referrer-Policy`.
- Testes de RLS por papel e varredura de segredos em CI.
