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

**O que depende do bloco B:** toda correção de banco. Até as cinco migrations rodarem em produção, as falhas T5, T6, T7 e T9 do
[[02-seguranca/threat-model|threat model]] seguem abertas lá, mesmo corrigidas no código.

**Ordem obrigatória:** cadastros fechados → migrations → `git push` e deploy → provedores → abrir cadastros. Publicar o
código antes das migrations derruba o login de todos.

### HITL-002: aplicar a migration multi-tenant em produção

- **Runbook:** [[03-runbooks/auth-multi-provider|Autenticação multi-provedor]], passo 6. É a quinta e última da sequência
- **Portal:** Supabase, SQL Editor
- **Aberto em:** 2026-12-22

- [ ] Backup do banco
- [ ] Conferir PostgreSQL 15 ou superior e no máximo uma linha em `configuracoes_taxas`
- [ ] Executar `20261222130000_multi_tenant.sql` depois das quatro da Fase 2
- [ ] Conferir vínculos, garantir um `OWNER` ativo e dar o nome real à "Empresa inicial"
- [ ] Depois do deploy, convidar em `/admin/equipe` quem é da empresa e nunca entrou

## Concluídos

Nenhum.
