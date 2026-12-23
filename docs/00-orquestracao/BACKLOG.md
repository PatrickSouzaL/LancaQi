---
title: Backlog
type: estado
status: ativo
updated: 2026-12-23
tags: [lancaqi, orquestracao, backlog]
---

# Backlog

Impacto: **A** muda dinheiro, segurança ou adoção; **M** melhora o uso; **B** acabamento.
Tipo: **local** cabe em uma sessão sem portal; **migration** exige banco em produção (HITL).

## Fases concluídas

| Fase | Decisão |
| --- | --- |
| 2. Autenticação multi-provedor | [[01-arquitetura/adrs/ADR-001-auth-multi-provider|ADR-001]] |
| 2.5. Multi-tenant | [[01-arquitetura/adrs/ADR-003-multi-tenant|ADR-003]] |
| 3. Landing page, endurecimento, testes e CI | [[01-arquitetura/adrs/ADR-002-landing-page-rotas|ADR-002]] |

## Banco e auditoria

| Item | Impacto | Tipo |
| --- | --- | --- |
| Trilha gravada pelo banco, com pagamento e cópia do que foi excluído. **SQL pronto e testado:** [[01-arquitetura/adrs/ADR-004-trilha-no-banco|ADR-004]] | A | migration |
| Validar a data da despesa no trigger: não futura, 3 dias na criação, 1 ano na edição. Os testes de banco usam datas fixas e precisam mudar junto | M | migration |
| `atualizado_em` em despesas e clientes, para recusar edição sobre versão antiga e aprovação de despesa com tipo, cliente ou texto alterado | M | migration |
| Limite de tamanho nos textos também no banco (`CHECK`) | B | migration |
| Remover `usuarios.is_admin`, obsoleta | B | migration |
| Marcar lote grande como pago em uma função do banco, numa transação só | M | migration |

## Produto

| Item | Impacto | Tipo |
| --- | --- | --- |
| Anexar comprovante à despesa (Supabase Storage, com policy por empresa) | A | migration |
| Avisar o analista por e-mail quando a despesa for decidida ou paga | A | migration e SMTP |
| Renomear a empresa pela interface | M | migration |
| Busca por analista na auditoria sem depender de acento (`unaccent` no banco) | B | migration |
| Avisar sobre CNPJ inválido e cliente com nome repetido: hoje os dois são aceitos | M | local |
| Transferir propriedade e sair de uma empresa | M | migration |
| Enviar o convite por e-mail | M | SMTP |
| Tela com pagamentos e exclusões, depois do ADR-004 | M | local |
| Cor própria para mais tipos quando houver poucos no período do gráfico | B | local |

## Segurança

| Item | Impacto | Tipo |
| --- | --- | --- |
| CAPTCHA em login, cadastro e recuperação | A | local, com chave de portal |
| Segundo fator para proprietário e administrador | M | local, com ativação no painel |

## Qualidade

| Item | Impacto | Tipo |
| --- | --- | --- |
| Testes de navegador versionados (autenticação, convite, aprovação, fechamento). O roteiro atual usa PostgreSQL e PostgREST locais e um Auth simulado, fora do repositório | A | local |
| Paginar a auditoria no servidor. A tela desenha 100 linhas por vez, mas ainda baixa todas: 2,3 MB com 2370 despesas | M | local |
| `supabase/config.toml` e seed para ambiente local | M | local |
| Somar os indicadores do dashboard em SQL, se uma quinzena passar de alguns milhares de despesas | B | migration |
| Migrar para `react-day-picker` 9 e remover `legacy-peer-deps` | B | local |
