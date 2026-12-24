---
title: Registro de sessões
type: estado
status: ativo
updated: 2026-12-24
tags: [lancaqi, orquestracao, log]
---

# Registro de sessões

Uma entrada por sessão, a mais recente no topo.

## 2026-12-24: crédito a IA retirado do histórico

**Entregue:** `main` e `docs/fase-1-fundacao-ia` reescritas para tirar o trailer `Co-Authored-By` de 14 commits de 2026-12-22,
com autorização explícita para o push forçado.

**Efeito:** 29 commits da `main` mudaram de hash. Clones anteriores a esta data devem ser refeitos, sem merge com a `main` antiga.

**Validação:** árvore, autor, datas e título de cada commit iguais aos de antes; nenhum trailer restante nas duas branches.

## 2026-12-23: testes de navegador versionados

**Entregue:** `npm run test:e2e`, com 60 testes em Playwright contra PostgreSQL e PostgREST reais e Auth simulado; job `navegador`
na CI; [[01-arquitetura/adrs/ADR-005-testes-de-navegador|ADR-005]].

**Defeitos do app que os testes acharam, corrigidos**

- A 360 px, uma despesa de "Licença de software" alargava a tabela e cortava o botão Negar.
- Ao abrir o calendário na edição, o foco ia para "Mês anterior", e não para o dia escolhido.
- O nome acessível do menu do analista não continha o texto visível, que no celular são só as iniciais.

**Prova de que os testes pegam defeito:** cinco erros plantados, um por vez, e a suíte falhou em todos: coluna a mais em 1280 px,
`1.500` aceito, foco não devolvido ao título, aprovação sem conferir a data e fechamento sem o filtro de empresa.

**Descobertas**

- Com uma pessoa em duas empresas, a RLS deixa ler as duas. Por isso o seed tem uma proprietária nas duas: sem ela, a falta do
  filtro por `organizacao_id` passaria despercebida.
- A fonte sai um pouco mais larga no Linux que no Windows. A primeira rodada na CI achou 1 px de rolagem a 360 px na tela de
  Aprovações, que ganhou folga.
- A lista de clientes devolve o foco ao próprio campo ao fechar. O teste que digita logo em seguida precisa esperar isso.

**Validação:** lint, typecheck e build sem erros; 67 testes de unidade, 27 de banco, 6 de HTTP e 60 de navegador, estes em três
rodadas seguidas.

**Não validado:** Supabase real, provedores OAuth, envio de e-mail e leitor de tela.

## 2026-12-23: auditoria, landing page, testes e CI

**Entregue:** landing page em `/`; CSP com nonce; testes de unidade e de HTTP; CI; ADR-004 (proposta); imagens do README; e uma
revisão completa do que foi escrito, com as correções abaixo.

**Corrigido na revisão**

- A 1280 px de largura, os botões Aprovar e Negar ficavam fora da área visível da tabela.
- Digitar `1.500` em um campo de valor virava R$ 1,50. Agora é recusado, com explicação.
- A aprovação não percebia mudança de data feita pelo analista, e a data decide a quinzena do pagamento.
- O foco ia para o `body` quando a linha sumia após aprovar, negar, excluir ou limpar filtros.
- Com 2370 despesas, a auditoria tinha 23 MB de HTML e levava 4 s por tecla. Agora são 2,3 MB e menos de 0,2 s.
- "Selecionar todas" mostrava o mesmo sinal com parte ou com todas as linhas marcadas.
- No CSV, um texto com vírgula podia virar fórmula ao abrir no Excel em inglês.
- A checagem de higiene só olhava a versão final dos arquivos: um segredo incluído e apagado em seguida passava.

**Descobertas**

- `node --test <pasta>` funciona no Node 26 e falha no 24, o da CI. Os scripts usam padrão de arquivos.
- `useRetomarTransicao` deixou de ser necessário na versão atual do Next e foi removido.
- De 95 defeitos plantados em `lib/`, os testes não viam 55. Agora não veem 5: dois sem efeito e três cobertos por outra camada.

**Validação:** lint, typecheck e build sem erros; 67 testes de unidade, 27 de banco e 6 de HTTP. Fluxos de gestão, autenticação,
analista e landing no navegador, contra PostgreSQL e PostgREST reais com 2300 despesas em uma quinzena, Auth simulado e roteiro
não versionado.

**Não validado:** Supabase real, provedores OAuth, envio de e-mail e leitor de tela.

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
