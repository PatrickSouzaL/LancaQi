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
| B. Abertura (passos 6 e 7) | Após a implementação da Fase 2 | [ ] pendente |

**Não bloqueia o código.** A implementação da Fase 2 pode começar em seguida, antes mesmo do bloco A.
**Não antecipe o bloco B:** abrir cadastros com as policies atuais expõe o cadastro de clientes.

## Concluídos

Nenhum.
