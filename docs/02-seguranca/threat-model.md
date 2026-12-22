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

**Corrigido no código** significa implementado e testado localmente. Só protege a produção depois de aplicar as
migrations e publicar: [[03-runbooks/auth-multi-provider|runbook]], bloco B.

| ID | Ameaça | Situação |
| --- | --- | --- |
| T1 | Open Redirect | Corrigido no código; allowlist no Supabase é HITL |
| T2 | Escalação para admin | Corrigido no código |
| T3 | Pre-account takeover | Depende de *Confirm email* e do Entra ID (HITL) |
| T4 | Enumeração de contas | Corrigido no código |
| T5 | Exposição de dados internos | Corrigido no código |
| T6 | Bypass de regra via RLS | Corrigido no código |
| T7 | Perda de histórico por exclusão | Parcial: conta coberta; exclusão de despesa por admin apaga a trilha |
| T8 | Injeção de fórmula em CSV | Corrigido no código |

## T1: Open Redirect (CWE-601)

**Vetor:** `next` ou `redirectTo` manipulado para levar a pessoa a outro site após o login.

**Controle:** `destinoSeguro()` em `lib/auth/destino.ts`, usada no callback e no login por senha, rejeita `//`, `\` e URL
absoluta e compara o segmento exato do papel. `/auth/confirm` não aceita destino da URL.

**Resta:** definir `NEXT_PUBLIC_SITE_URL` em produção (sem ela, a base vem de `x-forwarded-host`) e manter allowlist exata
no Supabase.

## T2: Escalação de privilégio (CWE-269)

**Vetor:** definir `is_admin` no cadastro, nos metadados ou por update direto.

**Controle:** nenhuma policy de escrita em `usuarios`; trigger grava `false` e `PENDENTE` literais; `is_admin` é
`NOT NULL`; `search_path` fixo. A liberação passa por `definir_acesso_usuario()`, que não toca em `is_admin`. Promoção só
por SQL administrativo.

## T3: Pre-account takeover e vínculo de contas

**Vetor:** alguém cadastra o e-mail da vítima com senha própria e espera ela entrar por Google ou GitHub; ou um
provedor informa e-mail não verificado e assume a conta de outra pessoa.

**Correção:**

- Confirmação de e-mail obrigatória. Ao vincular, o Supabase remove identidades não confirmadas.
- No Entra ID, app *single-tenant* e claim opcional `xms_edov`.
- Vínculo manual só com a pessoa autenticada.
- Se *Confirm email* estiver desligado, a action de cadastro descarta a sessão e registra o erro no log. É um alarme, não
  uma proteção: a API pública continuaria aceitando o cadastro.

## T4: Enumeração de contas (CWE-204)

**Vetor:** comparar respostas de login, cadastro e recuperação para descobrir quem tem conta.

**Controle:** login, cadastro e recuperação devolvem o mesmo texto para e-mail existente e inexistente; o motivo vai só para
o log, sem e-mail. Rede indisponível, limite de tentativas e cadastro fechado são informados, pois independem da conta.
O limite de envio de e-mail não é informado: ele é por endereço e revelaria a existência da conta.

## T5: Exposição de dados internos

**Vetores e situação:**

| Origem | Situação | Correção |
| --- | --- | --- |
| Leitura de `clientes` e taxas por qualquer conta autenticada | Corrigido | `status_acesso` + `tem_acesso()` |
| Página enviava dados antes do redirect do layout | Corrigido | Guarda em cada leitura de `lib/data/*` |
| Nome corporativo em código e comentários | Corrigido | Coluna `clientes.interno` |
| `supabase/.temp/` versionado (identificadores, sem senha) | Corrigido | Fora do índice e ignorado |
| E-mail pessoal em log de acesso negado | Corrigido | Só o ID |
| Prints e dados reais na landing | Preventivo | Somente dados fictícios |

O histórico do Git preserva o que já foi publicado. Identificador de projeto não é segredo, mas não há motivo
para divulgá-lo.

> [!warning] Condição para abrir cadastros
> Manter **Allow new users to sign up** desligado no Supabase até as migrations da Fase 2 estarem em produção. Esconder a
> tela de cadastro não basta: o endpoint de cadastro do Supabase é público.

## T6: Bypass de regra de negócio via RLS (CWE-863)

**Vetor:** gravar direto na API, sem a Server Action.

**Controle:** `WITH CHECK` fixa `PENDENTE` e campos de decisão nulos; o trigger `despesas_integridade` recalcula o valor,
trava dono e conteúdo já decidido, valida as transições e carimba autor e horário da decisão. A trilha só aceita registro
assinado pelo próprio admin. Vale também para admin.

**Atenção:** a regra de valor existe em `lib/calculo.ts` e no trigger. Mudou em um, mude no outro.

## T7: Perda de histórico

**Vetor:** excluir um usuário no Supabase Auth apagava despesas e aprovações em cascata.

**Controle:** `ON DELETE RESTRICT` em `despesas.usuario_id`. Para cortar o acesso, bloqueie em `/admin/usuarios`.

**Aberto:** quando um admin exclui uma despesa, a trilha de decisões dela também é removida.

## T8: Injeção de fórmula em CSV (CWE-1236)

**Vetor:** origem ou destino iniciado por `=`, `+`, `-` ou `@` é interpretado como fórmula ao abrir o CSV.

**Controle:** `escaparCampoCsv()` prefixa esses valores com apóstrofo.

## Controles já ativos

- Zod nas Server Actions que recebem entrada; valor financeiro refeito no servidor.
- Transições de status condicionadas ao estado de origem.
- RLS habilitada em todas as tabelas; trilha de aprovação sem `UPDATE` nem `DELETE` direto.
- Conta bloqueada perde o acesso na requisição seguinte, mesmo com sessão aberta.
- CSP parcial (`frame-ancestors`, `base-uri`, `object-src`, `form-action`), `nosniff`, `Referrer-Policy` e
  `Permissions-Policy`.
- Exports verificam admin e respondem com `Cache-Control: no-store`.
- `.gitignore` cobre `.env*`, chaves, planilhas e dumps.

## Melhorias gerais

- CSP com `script-src` e nonce.
- CI com lint, typecheck, build, testes de RLS e varredura de segredos.
