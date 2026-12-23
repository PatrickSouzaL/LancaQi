# Próximo passo

Abra uma sessão nova do Claude Code e peça para seguir a seção 4.

## 1. Contexto atual

- **Produto:** SaaS multi-tenant de reembolso com landing page pública, lançamento, aprovação, auditoria e fechamento quinzenal
  com exports em CSV, XLSX e PDF.
- **Última entrega (2026-12-23):** auditoria completa, landing page, CSP com nonce, testes, CI e uma revisão final com oito
  correções. Detalhes no topo de `docs/00-orquestracao/SESSION-LOG.md`.
- **Validação:** lint, tipos e build limpos; 67 testes de unidade, 27 de banco e 6 de HTTP. A CI roda tudo a cada push.
- **Branch:** `main`, publicada. **Banco de produção:** as cinco migrations multi-tenant (`20261222120000` a `20261222130000`)
  estão aplicadas. O código não usa nada fora delas.
- **Fora do repositório:** o que falta nos portais está em `docs/00-orquestracao/HITL-QUEUE.md`.

## 2. Novas ideias e oportunidades de evolução

Impacto: **A** muda dinheiro, segurança ou adoção; **M** melhora o uso; **B** acabamento. Lista completa em
`docs/00-orquestracao/BACKLOG.md`.

### 100% autônomo local

| Ideia | Área | Impacto |
| --- | --- | --- |
| Testes de navegador versionados, com PostgreSQL, PostgREST e Auth simulado, na CI | Qualidade | A |
| Paginar a auditoria no servidor: hoje baixa 2,3 MB com 2370 despesas | Performance | M |
| Avisar sobre CNPJ inválido e cliente com nome repetido | UX | M |
| `supabase/config.toml` e seed fictício para ambiente local | Arquitetura | M |
| Migrar para `react-day-picker` 9 e remover `legacy-peer-deps` | Arquitetura | B |

### Depende de migration ou ação externa (HITL)

| Ideia | Área | Impacto | Depende de |
| --- | --- | --- | --- |
| Trilha gravada pelo banco, com pagamento e exclusão. SQL pronto no ADR-004 | Banco | A | Migration (HITL-003) |
| Anexar comprovante à despesa | Produto | A | Migration e Storage |
| E-mail ao analista quando a despesa for decidida ou paga | Produto | A | Migration e SMTP |
| CAPTCHA em login, cadastro e recuperação | Segurança | A | Chave de portal |
| `atualizado_em`, para recusar decisão sobre versão antiga | Banco | M | Migration |
| Segundo fator para proprietário e administrador | Segurança | M | Ativação no painel |

## 3. Próximo passo recomendado

**Testes de navegador versionados.** Os defeitos mais sérios da última revisão só apareceram no navegador: botões de decisão fora da
tela a 1280 px, foco perdido e valor lido mil vezes menor. Lint, tipos e testes de unidade passavam. Hoje esses roteiros não estão no
repositório, então nada impede a volta desses erros. É trabalho 100% local e protege tudo o que vier depois.

**Pendências externas rápidas, em paralelo:**

1. HITL-003: aprovar o ADR-004 e aplicar o SQL. O app publicado continua funcionando sem deploy.
2. HITL-004: no GitHub, exigir a CI verde para merge em `main`.
3. HITL-001: conferir *Confirm email* e SMTP antes de abrir o cadastro por e-mail.

## 4. Próximo prompt pronto

```text
[MODO AI-FIRST: AUTONOMIA MÁXIMA LOCAL | TESTES DE NAVEGADOR VERSIONADOS]

Leia CLAUDE.md, AGENTS.md, o último bloco de docs/00-orquestracao/STATE.md e só os itens abertos de
docs/00-orquestracao/HITL-QUEUE.md. Não leia o vault inteiro.

REGRAS
1. Execute do plano ao commit sem pedir microaprovações e sem me pedir para rodar comandos. HITL só para portal externo,
   migration em produção ou custo real.
2. ZERO Co-Authored-By, Signed-off-by de IA ou crédito a ferramenta ou modelo em commit, mensagem ou PR.
3. ZERO segredos: não leia nem exponha .env*, tokens, caminhos locais ou nomes reais. Todo dado é fictício.
4. Não publique código que dependa de tabela, coluna, policy ou função fora das migrations de supabase/migrations/.
   Mudança de banco vira proposta em BACKLOG.md e HITL-QUEUE.md.
5. git push só com o portão verde. Nunca --force em main.

OBJETIVO
Colocar no repositório testes de navegador que rodem com um comando, no Windows e na CI, sem Supabase real.

ENTREGAS
1. ADR curta: ferramenta (Playwright é a candidata) e como subir o banco. Avalie PostgreSQL com PostgREST como serviços da CI,
   mais um Auth simulado mínimo, contra a CLI do Supabase em Docker. Escolha a mais simples e estável.
2. Seed fictício com duas empresas, um proprietário, um administrador e três analistas. Inclua um caso com mais de 1000 despesas,
   que é o limite de linhas por resposta do PostgREST.
3. Script npm run test:e2e cobrindo:
   - login, cadastro com confirmação, recuperação de senha e sair;
   - convite: aceitar, reusar, abrir com outro e-mail e revogar;
   - lançamento de cada tipo de despesa, com o valor gravado igual à prévia, e "1.500" recusado;
   - aprovar, negar com motivo, aprovar em lote e recusar quando valor ou data mudou em outra sessão;
   - fechamento: pagar em lote e conferir o total exportado contra o banco;
   - isolamento: usuário da empresa A não vê nem exporta dados da B;
   - acessibilidade: foco no título quando a linha some e axe sem violações;
   - nenhuma tela com rolagem lateral em 360, 768, 1280 e 1440 px, com os botões Aprovar e Negar visíveis.
4. Job próprio em .github/workflows/ci.yml, com permissions: contents: read, actions fixadas por SHA e, em falha, só capturas
   com dados fictícios como artefato.
5. Prove que os testes pegam defeito: reintroduza três erros reais, um por vez, veja falhar e desfaça.

VALIDAÇÃO (dentro de lancaqi-app/)
npm run lint, npx tsc --noEmit, npm test, npm run test:db, npm run build, npm run test:http, npm run test:e2e e, na raiz,
bash .github/scripts/higiene.sh. Corrija até tudo passar. Rode o e2e três vezes seguidas para descartar instabilidade.

FECHAMENTO
Atualize README.md, docs/01-arquitetura/visao-geral.md, mapa-de-arquivos.md, STATE.md, SESSION-LOG.md e BACKLOG.md. Reescreva
next-step.md com estas mesmas 4 seções. Commite, dê git push sem --force, confira a CI no GitHub e entregue um relatório curto:
commits, status da CI, defeitos encontrados e o que ficou pendente.
```
