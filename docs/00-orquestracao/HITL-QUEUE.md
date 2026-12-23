---
title: Fila HITL
type: estado
status: ativo
updated: 2026-12-23
tags: [lancaqi, orquestracao, hitl]
---

# Fila HITL

Somente ações impossíveis pela CLI local: portais externos, migration em produção, custo real.

## Abertos

### HITL-001: configurar a autenticação nos portais externos

- **Runbook:** [[03-runbooks/auth-multi-provider|Autenticação multi-provedor]]
- **Portais:** Supabase, Microsoft Entra ID, Google Cloud, GitHub, Vercel, serviço de SMTP
- **Aberto em:** 2026-12-22

| Bloco | Situação |
| --- | --- |
| A. Preparação (passos 0 a 5) | [ ] conferir o que já foi feito |
| B. Migrations (passo 6) | [x] aplicadas em produção |
| B. Provedores, abertura e checklist (passos 7 e 8) | [ ] conferir |

O repositório não enxerga os painéis: marque cada passo do runbook depois de conferir. Cadastro por e-mail só deve abrir com
*Confirm email* ligado e SMTP próprio.

### HITL-003: aplicar a trilha gravada pelo banco

- **SQL e testes:** [[01-arquitetura/adrs/ADR-004-trilha-no-banco|ADR-004]]
- **Portal:** Supabase, SQL Editor. **Aberto em:** 2026-12-23
- **Por quê:** hoje o pagamento não entra na trilha, e excluir uma despesa apaga a dela
- **Risco:** o app publicado continua funcionando sem deploy

- [ ] Aprovar a decisão
- [ ] Backup do banco
- [ ] Executar o SQL
- [ ] Pagar uma despesa de teste e conferir a linha `PAGA` em `despesas_aprovacoes`

### HITL-004: ajustes de painel que o código não alcança

- **Runbook:** [[03-runbooks/auth-multi-provider|Autenticação multi-provedor]], passo 4. **Aberto em:** 2026-12-23

- [ ] Supabase → Rate Limits: rever login, verificação e renovação, que são compartilhados por todos (T13)
- [ ] Supabase: avaliar CAPTCHA e *Secure password change*
- [ ] Vercel → Domains: redirecionar domínios alternativos para o canônico
- [ ] Vercel → Functions: conferir o tempo máximo. Aprovar 5000 despesas de uma vez faz cerca de 154 requisições em sequência
- [ ] GitHub → Branches: exigir a CI verde para merge em `main`, incluindo o job `Navegador (Playwright)`

## Concluídos

### HITL-002: aplicar a migration multi-tenant em produção

Aplicada junto com as quatro da Fase 2, conforme informado em 2026-12-23. Vale conferir, se ainda não foi feito: um `OWNER` ativo
por empresa, o nome real da "Empresa inicial" e os convites de quem nunca entrou.
