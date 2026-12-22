---
title: Registro de sessões
type: estado
status: ativo
updated: 2026-12-22
tags: [lancaqi, orquestracao, log]
---

# Registro de sessões

Uma entrada por sessão, a mais recente no topo.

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
