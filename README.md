# LançaQi

**Reembolso de despesas e deslocamentos, do lançamento ao fechamento quinzenal.**

[![CI](https://github.com/PatrickSouzaL/LancaQi/actions/workflows/ci.yml/badge.svg)](https://github.com/PatrickSouzaL/LancaQi/actions/workflows/ci.yml)
![Next.js 16](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-20232A?logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?logo=tailwindcss&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Postgres_+_RLS-3FCF8E?logo=supabase&logoColor=white)
![Testes](https://img.shields.io/badge/testes-node:test_+_PGlite_+_Playwright-5FA04E?logo=nodedotjs&logoColor=white)

![Página inicial do LançaQi, com a prévia de uma quinzena](docs/assets/landing.png)

## O problema

Equipes que atendem clientes em campo acumulam quilometragem, pedágios, almoços e hospedagens. Quando o controle
vive em planilhas e mensagens, o valor depende de quem preencheu, a aprovação não deixa rastro e o fechamento
vira conferência manual.

## A solução

O LançaQi concentra esse ciclo em um só lugar. Cada empresa tem seu espaço isolado, e quem a cria convida a equipe. O analista
lança a despesa em poucos campos, o servidor calcula o valor pelas taxas vigentes, o administrador aprova ou nega com motivo, e
a quinzena fecha com relatórios prontos.

```mermaid
flowchart LR
  V(["Visitante"]) --> L["Página inicial"]
  L --> A{"Autenticação"}
  A -->|"Microsoft, Google,<br/>GitHub ou e-mail"| W{"Tem<br/>empresa?"}
  W -->|"Não"| X["Cria a empresa ou<br/>aceita um convite"]
  X --> P
  W -->|"Sim"| P{"Papel na<br/>empresa"}
  P -->|"Analista"| N["Lança despesas<br/>e acompanha status"]
  P -->|"Admin"| G["Convida a equipe"]
  P -->|"Admin"| Q["Fila de aprovação"]
  N --> Q
  Q -->|"Aprova"| F["Fechamento quinzenal"]
  Q -->|"Nega com motivo"| N
  P -->|"Admin"| U["Auditoria"]
  F --> E["CSV, XLSX e PDF"]
  U --> C["CSV"]
```

![Aprovação de despesas, com dados fictícios](docs/assets/aprovacoes.png)

## Funcionalidades

**Página inicial**
- Prévia interativa e calculadora de KM que usam o cálculo real do app
- Legível sem JavaScript, navegável por teclado e com movimento reduzido

**Acesso**
- Login com Google, GitHub, e-mail e senha, e Microsoft sob feature flag
- Cadastro com requisitos de senha em tempo real, confirmação de e-mail e recuperação de senha

**Empresas e equipe**
- Qualquer pessoa cria sua empresa e começa a usar
- Convite por link pessoal, com papel, validade de 7 dias e uso único
- Papéis de proprietário, administrador e analista, por empresa
- Desativação de membros sem perder o histórico
- Uma conta em várias empresas, com troca pelo menu

**Analista**
- Lançamento de 12 tipos de despesa, com prévia do valor em tempo real
- Histórico próprio, com edição e exclusão enquanto a despesa está pendente
- Dashboard pessoal com totais da quinzena

**Administrador**
- Dashboard com indicadores, gráficos e filtro de período
- Aprovação individual ou em lote, negação com motivo e reversão
- Auditoria com filtros por analista, cliente, tipo e período
- Fechamento quinzenal com resumo por analista e por cliente, pagamento em lote e despesas atrasadas
- Exports em CSV, XLSX (uma aba por analista ou cliente) e PDF
- Cadastro de clientes e configuração de taxas

O que vem a seguir está no [backlog](docs/00-orquestracao/BACKLOG.md).

## Como o valor é calculado

| Tipo | Regra |
| --- | --- |
| Escritório | Valor fixo por dia presencial |
| Moto e Carro | Quilometragem × taxa do veículo |
| Demais despesas | Valor declarado, com descrição obrigatória |

O navegador mostra só uma prévia. O valor gravado é refeito no servidor e de novo por um trigger no PostgreSQL. Um teste confere
que as duas contas chegam ao mesmo centavo.

## Engenharia e segurança

- **Server-first:** leitura em Server Components, escrita em Server Actions validadas com Zod v4.
- **Sessão centralizada:** `proxy.ts` renova a sessão do Supabase e protege as áreas restritas.
- **Autorização em camadas:** proxy, layout, guarda em cada leitura e operação, e RLS no PostgreSQL.
- **Isolamento entre empresas:** toda linha pertence a uma empresa, com RLS por vínculo e chaves compostas que recusam
  referência cruzada. Há [testes de isolamento](lancaqi-app/supabase/tests/tenant.test.mjs).
- **Convites seguros:** o banco guarda só o hash do token, e o convite só serve ao e-mail convidado.
- **Banco que se defende sozinho:** policies e triggers impedem valor, status ou autoria forjados mesmo em chamada direta
  à API, com [testes por papel](lancaqi-app/supabase/tests/rls.test.mjs).
- **Navegador restrito:** CSP com nonce por requisição, HSTS e cabeçalhos [conferidos no build real](lancaqi-app/tests/http.test.mjs).
- **Sem ação na empresa errada:** se a empresa ativa mudou em outra aba, a operação é recusada.
- **Autenticação sem vazamento:** respostas iguais para conta existente ou não, redirects só para rotas internas.
- **Transições de estado seguras:** cada mudança confere o status de origem, o que evita decisão duplicada.
- **Trilha de decisões:** aprovação, negação e reversão registram autor e data.
- **Testado no navegador:** [fluxos completos](lancaqi-app/e2e) contra PostgreSQL e PostgREST reais, com isolamento entre
  empresas, acessibilidade (axe) e layout de 360 a 1440 px.
- **CI:** lint, tipos, testes, build, migrations, navegador, `npm audit` e varredura de segredos em cada push.
- **Riscos documentados:** o [threat model](docs/02-seguranca/threat-model.md) separa o que está mitigado do que
  está aberto.
- **Governança multiagente:** [`AGENTS.md`](AGENTS.md) define papéis e limites para agentes de IA, com
  [agentes](.claude/agents) e [skills](.claude/skills) carregados sob demanda.

## Stack

| Camada | Tecnologia |
| --- | --- |
| Framework | Next.js 16 (App Router), React 19, TypeScript |
| Interface | Tailwind CSS v4, shadcn/ui, Radix UI, Lucide, Recharts, Motion |
| Dados e autenticação | Supabase (PostgreSQL, Auth, RLS) |
| Validação | Zod v4 |
| Relatórios | ExcelJS, PDFKit |
| Qualidade | `node:test`, PGlite, Playwright, axe, ESLint, GitHub Actions |

## Rodando localmente

Requisitos: Node.js 20.9 ou superior (22.18 para os testes), npm e um projeto Supabase.

```bash
git clone https://github.com/PatrickSouzaL/LancaQi.git
cd LancaQi/lancaqi-app
npm ci
cp .env.example .env.local   # ajuste conforme a tabela abaixo
npm run dev
```

O banco precisa das migrations; a empresa é criada no primeiro acesso. O passo a passo está em
[Ambiente local e deploy](docs/03-runbooks/ambiente-local-e-deploy.md).

### Variáveis de ambiente

| Variável | Obrigatória | Descrição |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Sim | URL do projeto Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Sim | Chave anônima; pública e limitada pela RLS |
| `NEXT_PUBLIC_SITE_URL` | Em produção | URL canônica, base dos redirects de autenticação |
| `NEXT_PUBLIC_AUTH_AZURE_ENABLED` | Não | `true` mostra o login Microsoft |

Credenciais dos provedores OAuth ficam no painel do Supabase, não no app.

### Scripts

| Comando | Ação |
| --- | --- |
| `npm run dev` | Servidor de desenvolvimento |
| `npm run lint` | ESLint |
| `npx tsc --noEmit` | Checagem de tipos |
| `npm test` | Testes de unidade |
| `npm run test:db` | Migrations, RLS e isolamento em PostgreSQL em memória ([como rodar](docs/03-runbooks/ambiente-local-e-deploy.md)) |
| `npm run build` | Build de produção |
| `npm run test:http` | Rotas, cabeçalhos e nonce no build |
| `npm run test:e2e` | Fluxos no navegador, com dados fictícios; só precisa do Docker |

## Estrutura

```text
.
├── AGENTS.md, CLAUDE.md    Governança e contexto para agentes de IA
├── .claude/                Agentes e skills
├── .github/                CI e checagem de segredos
├── docs/                   Vault de documentação (Obsidian)
└── lancaqi-app/
    ├── app/                Rotas, Server Actions e Route Handlers
    ├── components/         UI base e componentes de domínio
    ├── e2e/                Testes de navegador
    ├── lib/                Acesso a dados, regras e geração de relatórios
    ├── supabase/           Migrations e testes de banco
    ├── tests/              Testes de unidade e de HTTP
    └── proxy.ts            Sessão e proteção de rotas
```

## Documentação

| Tema | Documento |
| --- | --- |
| Começo | [Índice do vault](docs/04-guia-do-projeto/00-indice.md) |
| Negócio | [Fluxo de reembolsos](docs/04-guia-do-projeto/01-fluxo-reembolsos.md) |
| Arquitetura | [Visão geral](docs/01-arquitetura/visao-geral.md) · [Mapa de arquivos](docs/01-arquitetura/mapa-de-arquivos.md) · [Banco e RLS](docs/01-arquitetura/banco-e-rls.md) |
| Decisões | [ADR-001: autenticação](docs/01-arquitetura/adrs/ADR-001-auth-multi-provider.md) · [ADR-002: landing page](docs/01-arquitetura/adrs/ADR-002-landing-page-rotas.md) · [ADR-003: multi-tenant](docs/01-arquitetura/adrs/ADR-003-multi-tenant.md) · [ADR-004: trilha no banco (proposta)](docs/01-arquitetura/adrs/ADR-004-trilha-no-banco.md) · [ADR-005: testes de navegador](docs/01-arquitetura/adrs/ADR-005-testes-de-navegador.md) |
| Segurança | [Threat model](docs/02-seguranca/threat-model.md) |
| Operação | [Ambiente e deploy](docs/03-runbooks/ambiente-local-e-deploy.md) · [Autenticação nos portais](docs/03-runbooks/auth-multi-provider.md) |
| Andamento | [Estado](docs/00-orquestracao/STATE.md) · [Backlog](docs/00-orquestracao/BACKLOG.md) · [Fila HITL](docs/00-orquestracao/HITL-QUEUE.md) · [Sessões](docs/00-orquestracao/SESSION-LOG.md) |

## Licença

© 2026 [Patrick Souza](https://github.com/PatrickSouzaL). Todos os direitos reservados.
