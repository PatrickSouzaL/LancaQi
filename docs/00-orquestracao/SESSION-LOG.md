---
title: Registro de sessões
type: estado
status: ativo
updated: 2026-12-22
tags: [lancaqi, orquestracao, log]
---

# Registro de sessões

Uma entrada por sessão, a mais recente no topo.

## 2026-12-22: Fase 2.5, multi-tenant

**Entregue:** migration com empresas, membros, convites e `organizacao_id`; policies por empresa; camada de acesso, consultas e
actions filtradas pela empresa ativa; `/onboarding`, `/convite/[token]`, `/admin/equipe` e troca de empresa no menu; ADR-003 e
ameaças T9 a T11.

**Descobertas**

- Transição de Server Action fica presa de forma intermitente no build de produção (Next 16.2.9 e 16.2.12): o convite era
  gravado e o link, exibido uma única vez, não aparecia. Contornado com `useRetomarTransicao`.
- `next build` falha se `.next/dev/types` guardar rotas já removidas. Basta apagar a pasta.

**Decisões de execução**

- Todos os admins legados viram `OWNER`, por serem pares; conta pendente vira vínculo desativado.
- Convite sem envio de e-mail e preso ao endereço convidado.
- A migration para se houver mais de uma linha de taxas, em vez de escolher a vigente.

**Validação:** lint, typecheck e build sem erros. 26 testes de banco em memória. A migration também rodou duas vezes em PostgreSQL
15.20. 25 fluxos no navegador contra PostgreSQL e PostgREST reais, com o Auth simulado e roteiro não versionado: 24 na rodada
completa e o de lançamento de despesa à parte, após corrigir um seletor do roteiro. Repetições após a correção da transição:
20 convites, 30 atualizações de lista e 20 criações e trocas de empresa, sem falha.

**Não validado:** Supabase real, provedores OAuth, envio de e-mail e migrations em produção.

## 2026-12-22: Fase 2, autenticação multi-provedor

**Entregue:** quatro migrations e testes de RLS; login com Google, GitHub, e-mail/senha e Microsoft sob flag; cadastro,
recuperação de senha e `/auth/confirm`; aprovação de contas em `/admin/usuarios`; `clientes.interno`; correções T1, T2, T4 a
T6 e T8, e parte de T7.

**Descobertas**

- Layout e página renderizam em paralelo: `/analista/lancamento` enviava dados no HTML antes do redirect de uma conta sem
  acesso. A guarda passou para cada leitura da DAL.
- `HEAD` em Route Handler executa o `GET`: um verificador de links consumiria o token do e-mail. Handler próprio criado.

**Decisões de execução**

- `status_acesso` com três valores no lugar do booleano previsto, para separar conta nova de conta bloqueada.
- Conta existente que não é Microsoft nem admin entra pendente na migration.
- O banco também valida transições de status e carimba a decisão, além do valor.
- Removido o `CLAUDE.md` legado de dentro do app; valem os da raiz.

**Validação:** lint, typecheck e build sem erros. 11 testes de RLS e integridade em PostgreSQL em memória. 127 verificações
de fluxo contra um Supabase simulado, com roteiro não versionado. `/login` e `/cadastro` conferidas em captura de tela.

**Não validado:** provedores OAuth reais, envio de e-mail e migrations no banco de produção.

## 2026-12-22: Fase 1, fundação

**Entregue:** `CLAUDE.md`, `AGENTS.md`, 6 agentes, 3 skills, vault `docs/`, README, `next-step.md` e
`.gitignore` na raiz.

**Descobertas**

- As policies de RLS supõem que toda conta é interna; abrir cadastro exige revisão antes.
- `handle_new_user()` existe na migration, mas o trigger que a chama não.
- Excluir um usuário no Supabase Auth apaga as despesas dele em cascata.
- `NEXT_PUBLIC_AUTH_AZURE_ENABLED` ainda não é lida pelo código.
- SMTP embutido do Supabase não atende cadastro público.

**Decisões de execução**

- Nome corporativo encontrado no código foi omitido dos documentos, porque o repositório é público.
- Runbook dividido em preparação (A) e abertura (B), para não expor dados entre a Fase 1 e a 2.

**Validação:** lint, typecheck e build sem erros; links, frontmatter e varredura de segredos conferidos.
