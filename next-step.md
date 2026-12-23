[MODO AI-FIRST — ESFORÇO MÁXIMO & AUTONOMIA TOTAL | EVOLUÇÃO NÍVEL MERCADO + LANDING PAGE + AUDITORIA COMPLETA + PUSH AUTORIZADO]

Você tem autonomia técnica total para transformar o **LançaQi** (`lancaqi-app/`) em um produto SaaS multi-tenant refinado, pronto para vitrine de mercado. Trabalhe pelo máximo de tempo necessário encadeando todas as trilhas abaixo, tomando decisões técnicas sólidas, corrigindo qualquer erro que encontrar, validando tudo automaticamente e fazendo o `git push` ao final.

incremento durante a refatoração e adição lembre-se de remover arquivos que não são importantes, obsoletos e atualizar a documentação principal e também o readme, para de fato ser um exemplo de desenvolvimento para ser apresentavel

### REGRAS INVIOLÁVEIS DESTA EXECUÇÃO
1. **Autonomia 100% AI-First:** NÃO pare para pedir micro-aprovações, NÃO peça para eu rodar comandos no PowerShell/terminal e NÃO deixe pendências locais por fazer. Execute tudo localmente até passar 100% nas validações.
2. **ZERO `Co-Authored-By` (Regra Absoluta):** NENHUM commit, mensagem ou PR pode conter `Co-Authored-By`, `Signed-off-by` de IA ou qualquer atribuição de ferramenta/modelo.
3. **Trava de Zero-Downtime em Produção (Crítica):** O Supabase de produção já está rodando com as 5 migrations (`20261113000000` até `20261222130000`). Portanto, **NÃO** publique código de aplicação que dependa de qualquer nova tabela, coluna, policy ou RPC que ainda não exista nessas 5 migrations. Se você identificar melhorias úteis de banco (ex.: registrar `marcarLotePago` na trilha ou soft-delete de despesa preservando `despesas_aprovacoes`), registre a proposta pronta em `docs/00-orquestracao/BACKLOG.md` e `HITL-QUEUE.md` sem quebrar a compatibilidade do app atual com o banco em produção.
4. **Zero Segredos & Zero Dados Corporativos:** Nunca leia/exponha `.env*`, tokens, IDs privados, caminhos absolutos locais (`C:\Users\...`) ou nomes/dados reais de empresa. Todos os exemplos e previews visuais devem usar dados 100% fictícios.
5. **Commit Atômico por Trilha + Push Autorizado:** Faça commits limpos e atômicos ao fim de cada trilha concluída. Ao final da Trilha 6 (com todos os portões verdes), execute o `git push` da branch atual (NUNCA use `--force` em `main`).

---

### TRILHA 1 — GOVERNANÇA ZERO `Co-Authored-By` & LIMPEZA INICIAL
1. Configure `.claude/settings.json` (versionado) desativando permanentemente qualquer atribuição automática em commits/PRs (`"includeCoAuthoredBy": false` e `"attribution": { "commit": "", "pr": "" }`).
2. Grave a proibição permanente de `Co-Authored-By` em `CLAUDE.md`, `AGENTS.md` e `.claude/agents/orchestrator.md`.
3. Audite o histórico local ainda não enviado (`@{u}..HEAD` ou commits da branch atual fora de `main`). Se algum commit não enviado tiver `Co-Authored-By`, limpe localmente antes do push. Se houver commits antigos já publicados na `main` com o trailer, NÃO reescreva a `main` — apenas reporte a contagem no resumo final.
4. Verifique se há arquivos untracked indevidos (como `pnpm-lock.yaml` / `pnpm-workspace.yaml`) e garanta que não entrem em nenhum commit.

---

### TRILHA 2 — AUDITORIA PROATIVA FULL-STACK (BUG HUNT, UX, AUTH & APPSEC)
Antes de construir código novo, faça uma auditoria real e profunda em `lancaqi-app/app/`, `components/`, `lib/` e `next.config.ts`, corrigindo tudo o que for factível sem quebrar o schema atual do banco:

1. **Revisão ponta a ponta de Autenticação (E-mail/Senha + Google + GitHub):**
   - Revise `/login`, `/cadastro`, `/esqueci-senha`, `/redefinir-senha`, `/auth/confirm`, `/auth/callback`, `/onboarding` e `/convite/[token]`.
   - Garanta UX excelente na criação de conta com e-mail/senha: indicador claro e em tempo real dos requisitos de senha (12+ chars, maiúscula, minúscula, número, símbolo), toggle de visibilidade de senha acessível, feedback claro pós-cadastro instruindo a confirmar o e-mail, tratamento impecável de erros e `useRetomarTransicao` nos formulários suscetíveis ao bug do Next 16.
   - Preserve intactos todos os controles do Threat Model (`T1` Open Redirect, `T3` `Confirm email` obrigatório com descarte de sessão se desligado, `T4` anti-enumeração, `T10` convites).
2. **Caça a Bugs e Edge Cases de Domínio e UI:**
   - Audite `lib/periodo.ts`, `lib/calculo.ts`, `lib/dashboard.ts` / `lib/data/*`, `app/actions/*`, `lib/csv.ts`, `lib/xlsx.ts`, `lib/pdf.ts` em busca de: bugs de fuso horário em datas de quinzena, divisão por zero ou `NaN` em KPIs/gráficos com zero despesas, duplo clique/race condition em botões de submit, vazamento de stack/erro cru do banco, ausência de filtro explícito por `organizacao_id` na DAL/actions, e inconsistências ao trocar de empresa pelo `EmpresasMenu`.
   - Audite a qualidade visual e responsividade (mobile + desktop) de `/login`, `/cadastro`, `/onboarding`, `/convite/[token]`, `/admin/*` e `/analista/*`: melhore *empty states*, estados de carregamento (`loading.tsx`), hierarquia visual, contraste, foco de teclado (`focus-visible`) e tratamento em `error.tsx` / `not-found.tsx`.
3. **Hardening de Headers & CSP:**
   - Audite `next.config.ts` e `proxy.ts`. Endureça os cabeçalhos de segurança (`Strict-Transport-Security`, `Referrer-Policy`, `X-Content-Type-Options`, `Permissions-Policy`, `Content-Security-Policy`) até o nível máximo que funcione 100% em produção sem quebrar Next.js 16, Tailwind v4, Recharts ou hidratação (valide no build real!).
   - Rode `npm audit` em `lancaqi-app/` e corrija vulnerabilidades de dependências que não introduzam breaking changes.

---

### TRILHA 3 — LANDING PAGE NÍVEL MERCADO EM `/` (`ADR-002`)
Construa a nova página inicial pública em `lancaqi-app/app/page.tsx` + `components/landing/*` seguindo `ADR-002` e `.claude/skills/ui-motion-landing/SKILL.md` com nível visual de SaaS comercial real:

1. **Roteamento & Proteção:**
   - **Fallback OAuth obrigatório:** se `/` receber `?code=`, redirecione imediatamente para `/auth/callback` preservando os parâmetros relevantes.
   - **Sessão inteligente (sem redirect forçado):** leia `getSessao()` no Server Component raiz. Visitante vê **"Entrar"** (`/login`) e **"Criar conta"** (`/cadastro`); usuário autenticado vê **"Acessar painel"** apontando para o destino correto (`/admin/dashboard`, `/analista/dashboard` ou `/onboarding`).
   - Todas as rotas protegidas (`/admin/*`, `/analista/*`, `/onboarding`, `/convite/*`) permanecem blindadas.
2. **Design System, Motion & Arquitetura de Performance:**
   - Mantenha a identidade visual real do LançaQi (`globals.css`, Tailwind v4, `shadcn/ui radix-nova`, fonte Geist) — estética sóbria, limpa, de alta confiança financeira (sem clichês genéricos de gradientes neon exagerados).
   - Instale `motion` (compatível com React 19, respeitando `.npmrc` dentro de `lancaqi-app/`) encapsulado em `<MotionConfig reducedMotion="user">`.
   - Shell da página 100% **Server Component**; isole `"use client"` apenas nos blocos animados/interativos. Anime apenas `transform` e `opacity` (GPU-only, 60fps).
3. **Seções de Alto Valor (dados 100% fictícios):**
   - **Navbar fixa com backdrop-blur sutil no scroll:** `BrandMark`, links de navegação suaves (*Recursos*, *Como funciona*, *Perfis*, *Segurança*) e CTAs dinâmicos (com menu mobile funcional).
   - **Hero Section:** proposta de valor cristalina (gestão multi-tenant de reembolsos corporativos, deslocamentos por KM e fechamento quinzenal), CTAs claros e uma **prévia visual rica/interativa construída em UI real** (mini-dashboard com KPIs, status de aprovação e resumo da quinzena usando dados fictícios) com entrada escalonada suave.
   - **Fluxo Ponta a Ponta (Scroll Reveal em 4 etapas):** *Crie sua empresa em segundos* → *Convide analistas e gestores por link seguro* → *Lance despesas e deslocamentos com cálculo automático* → *Aprove em lote e exporte fechamentos em CSV, XLSX e PDF*.
   - **Bento Grid de Recursos:** cálculo automático de KM (carro, moto e fixo), trilha de auditoria de decisões, multi-tenant isolado por empresa com RLS no PostgreSQL e exportação pronta para o financeiro.
   - **Comparativo Interativo de Perfis (Analista vs. Gestor):** alternância fluida exibindo o painel, permissões e ganhos de cada papel dentro da empresa.
   - **Bloco de Confiança & Arquitetura (enxuto, foco em valor):** isolamento por empresa, validação server-side de valores, convites de uso único e trilha de auditoria.
   - **CTA Final + Footer limpo:** conversão direta para `/cadastro` e `/login`.
4. **SEO Técnico, Acessibilidade e Acabamento de Mercado:**
   - Complete `metadata` em `app/layout.tsx` e `app/page.tsx` (`title` template, `description`, `openGraph`, `twitter`, `metadataBase` via `NEXT_PUBLIC_SITE_URL` com fallback seguro).
   - Crie `app/robots.ts` (bloqueando indexação de `/admin`, `/analista`, `/onboarding`, `/convite`, `/auth`), `app/sitemap.ts` (rotas públicas) e ícone/OpenGraph limpos (`opengraph-image.tsx` ou equivalente leve se estável no build).
   - Garanta responsividade total (360px a 1440px+, zero overflow horizontal) e navegação completa por teclado.

---

### TRILHA 4 — ENGENHARIA DE QUALIDADE: TESTES AUTOMATIZADOS + GITHUB ACTIONS CI
Feche duas limitações explícitas de `docs/01-arquitetura/visao-geral.md` e `threat-model.md`:

1. **Suíte de Testes Unitários & Contratos (`lancaqi-app/`):**
   - Crie testes automatizados rápidos (usando `node:test` nativo + runner TS mínimo ou a abordagem mais limpa e leve para o stack atual, com script `npm test` em `package.json`) cobrindo obrigatoriamente:
     - `lib/calculo.ts` (todos os tipos de despesa, deslocamentos KM carro/moto/fixo, arredondamentos e bordas);
     - `lib/periodo.ts` (1ª e 2ª quinzena, virada de mês/ano, período anterior e customizado);
     - `lib/csv.ts` (escaping de fórmulas `=`, `+`, `-`, `@`, aspas, ponto e vírgula, BOM);
     - `lib/auth/destino.ts` (proteção contra Open Redirect `//`, `\`, URLs absolutas, prefixos `/admin`, `/analista` e `/convite/<token>`);
     - `lib/auth/schemas.ts` (política de senha de 12 chars, validação de formulários e tokens);
     - `lib/convites.ts`, `lib/auditoria-filtros.ts` e `lib/erros-banco.ts`.
   - Rode também os **26 testes de banco PGlite** (`supabase/tests/`) garantindo 100% de aprovação.
2. **Pipeline de CI Seguro (`.github/workflows/ci.yml`):**
   - Crie workflow de CI rodando em `push` e `pull_request` com `permissions: contents: read` (sem `pull_request_target`) executando:
     - `npm ci`, `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run build` (com env placeholders públicos no build) e os testes de banco PGlite (`supabase/tests/`);
     - Checagem básica de higiene/segredos (sem padrões de segredos, sem `.env` versionado).

---

### TRILHA 5 — SINCRONIZAÇÃO COMPLETA DA DOCUMENTAÇÃO & VITRINE (`README.md` + `docs/`)
Atualize todos os documentos para refletir 100% a realidade pós-refinamento:
- `README.md` na raiz: vitrine de portfólio impecável (badges atualizados incluindo CI/testes, arquitetura multi-tenant, Landing Page + fluxo completo, tabela de variáveis, comandos de teste e links íntegros para `docs/`).
- `docs/01-arquitetura/visao-geral.md`, `mapa-de-arquivos.md`, `docs/02-seguranca/threat-model.md`, `docs/03-runbooks/ambiente-local-e-deploy.md`, `docs/00-orquestracao/STATE.md`, `BACKLOG.md`, `SESSION-LOG.md`, `HITL-QUEUE.md` e `next-step.md`.
- Se você identificou melhorias futuras que exigem nova migration SQL ou decisão de produto, liste-as organizadas em `BACKLOG.md` e no resumo final.

---

### TRILHA 6 — PORTÃO FINAL DE VERIFICAÇÃO & `git push` AUTORIZADO
Execute todos os checks abaixo antes do push (corrigindo qualquer falha até tudo passar limpo):
1. `npm run lint` → 0 erros.
2. `npx tsc --noEmit` → 0 erros.
3. `npm test` (unitários) → 100% verde.
4. Testes de banco PGlite (`supabase/tests/`) → 100% verde.
5. `npm run build` → 100% verde.
6. Se conseguir subir o servidor local em modo produção (`npm run start`) rapidamente via script headless/HTTP, valide: `/` (200 sem erro, sem redirect forçado), `/?code=teste` (redireciona para `/auth/callback`), `/login` (200), `/cadastro` (200), `/admin/dashboard` deslogado (redireciona para `/login`), `/robots.txt` (200) e cabeçalhos de segurança presentes. Encerre o processo local ao finalizar.
7. Auditoria final de higiene e commits:
   - Conferir `git log --format="%h %s%n%b" @{u}..HEAD` (ou últimos 15 commits locais): **0 ocorrências** de `Co-Authored-By`.
   - Conferir `git diff` / arquivos rastreados: **0 segredos**, **0 caminhos locais**, **0 nomes corporativos reais**, **0 arquivos temporários**.
   - Conferir compatibilidade com o banco de produção (nenhuma chamada a objeto de banco fora das 5 migrations já aplicadas).
8. **Executar `git push` autorizado** na branch atual (nunca `--force` em `main`).

Ao concluir, entregue um relatório executivo curto e objetivo contendo:
- Commits publicados no push e status do CI;
- Bugs/gaps encontrados e corrigidos na auditoria proativa;
- Resumo da Landing Page, testes criados e endurecimento de segurança;
- Oportunidades futuras que exigiriam nova migration (se houver, deixadas em backlog) e se existem commits antigos já publicados na `main` com `Co-Authored-By`.

- **Arquivo `./next-step.md` (Criar ou Reescrever na Raiz — Continuidade AI-First):**
  Atualize integralmente (ou crie, se não existir) o `./next-step.md` na raiz do repositório para que a próxima sessão limpa comece em 1 segundo, contendo obrigatoriamente estas 4 seções:
  1. **Contexto Atual:** resumo curto do que foi entregue, status dos testes/CI e da branch/deploy (sem repetir o `STATE.md` inteiro, mantendo baixo consumo de tokens).
  2. **Novas Ideias e Oportunidades de Evolução:** liste todas as melhorias reais identificadas durante sua auditoria (produto, UX/UI, performance, arquitetura, segurança e banco), classificando cada item por **impacto** e sinalizando claramente o que é **100% autônomo local** vs. o que depende de **nova migration / ação externa (HITL)**.
  3. **Próximo Passo Recomendado:** defina objetivamente qual é a próxima trilha prioritária do projeto e por que ela gera mais valor agora, separando eventuais pendências externas rápidas (se houver).
  4. **Próximo Prompt Pronto (Bloco Copiável):** redija um bloco ` ```text ... ``` ` completo, autocontido e pronto para eu só abrir uma nova sessão do Claude Code e mandar seguir o `@next-step.md` — já herdando o modo **AI-first (autonomia máxima local)**, **zero `Co-Authored-By`**, **zero segredos** e validação completa (`lint`, `tsc`, `test`, `build`).