---
title: Fila HITL
type: estado
status: ativo
updated: 2026-12-22
tags: [lancaqi, orquestracao, hitl]
---

# Fila HITL

Somente ações impossíveis pela CLI local: portais externos, migration em produção, custo real.

## Abertos

### HITL-001: configurar a autenticação nos portais externos

- **Runbook:** [[03-runbooks/auth-multi-provider|Autenticação multi-provedor]]
- **Portais:** Supabase, Microsoft Entra ID, Google Cloud, GitHub, Vercel, serviço de SMTP
- **Aberto em:** 2026-12-22

| Bloco | Quando | Situação |
| --- | --- | --- |
| A. Preparação (passos 0 a 5) | Agora | [ ] pendente |
| B. Abertura (passos 6 a 8) | Depois do bloco A. Código e migrations prontos | [ ] pendente |

**O que depende do bloco B:** toda correção de banco da Fase 2. Até as quatro migrations rodarem em produção, as falhas T5,
T6 e T7 do [[02-seguranca/threat-model|threat model]] seguem abertas lá, mesmo corrigidas no código.

**Ordem obrigatória:** cadastros fechados → migrations → `git push` e deploy → provedores → abrir cadastros. Publicar o
código antes das migrations derruba o login de todos.

## Concluídos

Nenhum.
