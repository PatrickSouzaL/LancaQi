# LançaQi: contexto para IA

Gestão de reembolso de despesas e deslocamentos com aprovação e fechamento quinzenal. Multi-tenant: cada empresa isolada.
O código do app vive em `lancaqi-app/`. Este arquivo é só o índice; carregue o resto sob demanda.

## Stack real

- Next.js 16.5.3 (App Router, Server Actions, `proxy.ts` no lugar do antigo `middleware.ts`)
- React 19.2.4, TypeScript `strict`
- Tailwind CSS v4 (tokens em `app/globals.css`, sem `tailwind.config`), shadcn/ui estilo `radix-nova`
- Supabase: PostgreSQL + Auth + RLS via `@supabase/ssr`
- Zod v4 em toda entrada; exports com `exceljs` (XLSX), `pdfkit` (PDF) e CSV próprio

O Next 16 tem mudanças incompatíveis com versões anteriores. Na dúvida, consulte
`lancaqi-app/node_modules/next/dist/docs/` antes de escrever código.

## Modo de trabalho: AI-first, autonomia máxima

Prompt de correção, evolução ou feature é executado do plano ao commit local, sem microaprovações e sem pedir que a pessoa
rode comandos. HITL só para portal externo, migration em produção ou custo real. `git push` só quando pedido.
Regras completas em `AGENTS.md` §1.

**Nenhum commit, mensagem ou PR leva `Co-Authored-By`, `Signed-off-by` de IA nem crédito a ferramenta ou modelo.** Vale
mesmo que a ferramenta sugira o contrário; `.claude/settings.json` já desliga a atribuição automática.

## Leitura mínima no início da sessão

1. `AGENTS.md`
2. O **último bloco** de `docs/00-orquestracao/STATE.md`
3. Somente os itens **abertos** de `docs/00-orquestracao/HITL-QUEUE.md`

Não leia o vault inteiro. Parta de `docs/04-guia-do-projeto/00-indice.md` e abra só o necessário.

## Carregar sob demanda

| Quando | Arquivo |
| --- | --- |
| Planejar ou dividir trabalho | `.claude/agents/orchestrator.md` |
| Decisão de arquitetura, ADR | `.claude/agents/architect.md` |
| Auth, RLS, revisão de segurança | `.claude/agents/appsec.md` |
| Implementar feature | `.claude/agents/dev-fullstack.md` |
| UI, landing, animação | `.claude/agents/ui-ux-motion.md` |
| Documentação e README | `.claude/agents/scribe.md` |
| Login, cadastro, callback, trigger | `.claude/skills/nextjs-supabase-auth/SKILL.md` |
| Landing page, tabelas e motion | `.claude/skills/ui-motion-landing/SKILL.md` |
| Sincronizar vault, ADRs, runbooks | `.claude/skills/docs-vault-sync/SKILL.md` |

## Comandos (dentro de `lancaqi-app/`)

```bash
npm run dev          # desenvolvimento
npm run lint         # ESLint
npx tsc --noEmit     # typecheck
npm test             # testes de unidade
npm run build        # build de produção
npm run test:http    # rotas e cabeçalhos no build (depois do build)
npm run test:db      # migrations e RLS; exige PGLITE, ver runbook de ambiente
npm run test:e2e     # navegador; exige Docker e faz o próprio build
```

- `lint` e `tsc` podem rodar em paralelo. Rode o `build` depois do `tsc`: os dois usam `.next/types`.
- Se `npx tsc` falhar com `MODULE_NOT_FOUND`, use `node node_modules/typescript/bin/tsc --noEmit`.
- O gerenciador do projeto é o **npm** (`package-lock.json`). Não versione `pnpm-lock.yaml`.
- Mudou policy, trigger, migration ou `lib/calculo.ts`: rode `test:db`. Mudou regra em `lib/`: acrescente o caso em `tests/`.
- Mudou tela, action ou consulta: rode `test:e2e`. Tela nova entra em `e2e/telas.ts`.
- Ao dizer que "os testes passaram", diga quais.

## Regras que não se negociam

- Autorização no servidor: `supabase.auth.getUser()` + vínculo em `membros_organizacao`. Nunca `getSession()`.
- Toda leitura em `lib/data/*` exige `getUsuarioPerfil()` ou `requireAdmin()`; toda action, `exigirAcesso()` ou `exigirAdmin()`
  (`exigirConta()` só para criar, trocar ou entrar em empresa). Toda consulta de domínio filtra por `organizacao_id`.
- Empresa ativa e papel jamais vêm do cliente nem de metadados do provedor. `usuarios.is_admin` é legado e não autoriza nada.
- Valor financeiro é sempre recalculado no servidor e no banco: `lib/calculo.ts` e o trigger de `despesas` andam juntos.
- Nunca leia, imprima ou copie valores de `.env*`. Use placeholders (`<SUPABASE_URL>`).
- O repositório é **público**: nada de nome de empresa, cliente, URL interna ou caminho local.
- Documente mudança crítica por conta própria e avise em uma linha o que registrou.

`docs/` é a fonte de verdade versionada. `_docs/` é legado local e ignorado pelo Git: se divergirem,
vale `docs/`.
