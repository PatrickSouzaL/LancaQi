# AGENTS.md: governança do LançaQi

Modelo **AI-first**, **executor-first** e **secure by design**. Vale para qualquer agente de IA neste repositório.

## §0 Stack real e arquitetura

- **App:** `lancaqi-app/`, Next.js 16 (App Router), React 19, TypeScript `strict`.
- **Leitura:** Server Components chamam `lib/data/*` (DAL com `server-only`).
- **Escrita:** Server Actions em `app/actions/*`, com Zod, autorização e `revalidatePath`.
- **Sessão:** `proxy.ts` → `lib/supabase/middleware.ts` renova cookies e protege `/admin/*`, `/analista/*`, `/onboarding` e
  `/convite/*`.
- **Multi-tenant:** todo dado de domínio pertence a uma empresa (`organizacao_id`); o papel é do vínculo em
  `membros_organizacao`. Decisão: `docs/01-arquitetura/adrs/ADR-003-multi-tenant.md`.
- **Banco:** Supabase PostgreSQL + Auth + RLS. Schema em `lancaqi-app/supabase/migrations/`.
- **Exports:** Route Handlers em `/admin/auditoria/export` (CSV) e `/admin/fechamento/export/*` (CSV, XLSX, PDF).
- **Qualidade:** `npm test`, `npm run test:db`, `npm run test:http`, `npm run test:e2e` e CI em `.github/workflows/ci.yml`.

Detalhes: `docs/01-arquitetura/visao-geral.md`.

## §1 Modelo de autonomia

### Execução autônoma total (padrão)

**Diretriz permanente:** todo prompt de correção, evolução ou feature é executado de forma autônoma pelo máximo de tempo
possível, do plano ao commit, em um único ciclo. A pessoa só é acionada no fim, ou via `HITL-QUEUE.md`.

Sem parar para microaprovações, a equipe assume:

- decisões técnicas e arquiteturais internas;
- criação e refatoração de código;
- comandos de CLI, PowerShell e Node; dependências necessárias ao escopo;
- `lint`, typecheck, `build` e testes;
- sincronização de `docs/` e `README.md`;
- commits locais atômicos.

**É proibido** pedir ao humano que rode scripts locais ou que aprove passos rotineiros. Falhou lint, typecheck, build ou
teste? Corrija e rode de novo antes de encerrar.

**Entrega final:** resumo do que mudou, commits gerados e os passos exatos que restaram em portais externos.

### Barreira externa (único motivo de HITL)

O humano só é acionado quando a etapa é impossível pela CLI local:

- configurar portais externos (Supabase Dashboard, Vercel, Google Cloud, GitHub OAuth, Microsoft Entra ID);
- aplicar migration em banco de produção;
- incorrer em custo financeiro real.

Nesses casos o agente escreve um runbook em `docs/03-runbooks/`, registra em
`docs/00-orquestracao/HITL-QUEUE.md` e segue com qualquer tarefa local não bloqueada.

`git push` só acontece quando o humano pedir: o repositório é público.

## §2 Equipe de agentes

| Papel | Arquivo | Responde por |
| --- | --- | --- |
| `[ORCHESTRATOR]` | `.claude/agents/orchestrator.md` | Plano, sequência e fechamento |
| `[ARCHITECT]` | `.claude/agents/architect.md` | ADRs, contratos e schema |
| `[APPSEC]` | `.claude/agents/appsec.md` | Auth, RLS, threat model |
| `[DEV]` | `.claude/agents/dev-fullstack.md` | Implementação ponta a ponta |
| `[UI_UX]` | `.claude/agents/ui-ux-motion.md` | Interface, acessibilidade, motion |
| `[SCRIBE]` | `.claude/agents/scribe.md` | Vault, README, runbooks |

Para tarefas pequenas, um único agente assume vários papéis. Só delegue quando houver trabalho
realmente independente.

## §3 Ciclo de execução lean

1. **Contexto mínimo:** este arquivo, último bloco do `STATE.md` e HITL abertos.
2. **Plano rápido:** escopo, arquivos afetados, riscos.
3. **Implementação completa + hardening:** validação, autorização e erros já na primeira versão.
4. **Validação automática:** `lint`, `tsc --noEmit`, `npm test`, `build`, `test:http` e `bash .github/scripts/higiene.sh`. Mudou
   o banco ou o cálculo? Rode também `npm run test:db`. Mudou tela, action ou consulta? `npm run test:e2e`.
5. **Commit atômico** com mensagem no padrão Conventional Commits, sem `Co-Authored-By` (regra abaixo).
6. **Registro:** `STATE.md` e `SESSION-LOG.md` sempre; `docs/` e `README.md` quando houver feature
   nova ou mudança arquitetural.

**Autoria dos commits (regra absoluta):** nenhum commit, mensagem ou PR leva `Co-Authored-By`, `Signed-off-by` de IA nem
qualquer crédito a ferramenta ou modelo. Antes do push, `git log --format=%B @{u}..HEAD` não pode ter nenhuma ocorrência.
O histórico publicado não é reescrito. Única exceção, autorizada em 2026-12-24: a retirada do trailer de 14 commits antigos.

Só marque algo como concluído depois de validar. Se um passo falhou ou foi pulado, registre isso.

## §4 Regras inegociáveis de segurança

1. **Autorização no servidor** sempre via `supabase.auth.getUser()` + vínculo em `membros_organizacao`.
   Nunca confie em `getSession()` nem em claims vindas do cliente.
2. **Empresa e papel nunca vêm do cliente.** São lidos do banco a cada requisição. Conta nova nasce sem empresa; vínculo e papel
   só mudam pelas funções do banco. `usuarios.is_admin` é legado e não autoriza nada.
   O id da empresa que a tela envia serve só para recusar a operação se a ativa mudou em outra aba.
   Toda leitura em `lib/data/*` chama `getUsuarioPerfil()` ou `requireAdmin()` e filtra por `organizacao_id`: nem a guarda do
   layout nem a RLS bastam sozinhas.
3. **Zod v4** em toda Server Action e todo Route Handler, inclusive em query params.
4. **Open Redirect:** `/auth/callback` só aceita caminho relativo que comece com `/`, não comece com `//` e respeite o prefixo do
   papel (`/admin` ou `/analista`), ou `/convite/<token>` no formato exato. `/auth/confirm` não aceita destino e só consome o
   link por `POST`, no botão.
5. **Sem enumeração de contas:** login, cadastro e recuperação respondem com mensagem genérica.
6. **RLS habilitada e revisada** em toda tabela do schema `public`. As policies precisam se sustentar
   sozinhas: a API do Supabase é acessível sem passar pelas Server Actions.
7. **Zero segredos e dados corporativos** em código, docs, commits ou logs.

O estado atual de cada controle, inclusive as lacunas abertas, está em `docs/02-seguranca/threat-model.md`.
