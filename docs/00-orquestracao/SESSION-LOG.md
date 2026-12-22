---
title: Registro de sessões
type: estado
status: ativo
updated: 2026-12-22
tags: [lancaqi, orquestracao, log]
---

# Registro de sessões

Uma entrada por sessão, a mais recente no topo.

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
