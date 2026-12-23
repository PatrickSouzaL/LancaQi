# Próximo passo

Abra uma sessão nova do Claude Code e peça para seguir a seção 4.

## 1. Contexto atual

- **Produto:** SaaS multi-tenant de reembolso com landing page pública, lançamento, aprovação, auditoria e fechamento quinzenal
  com exports em CSV, XLSX e PDF.
- **Última entrega (2026-12-23):** testes de navegador no repositório e na CI (`npm run test:e2e`), contra PostgreSQL e PostgREST
  reais, com Auth simulado. Acharam três defeitos, já corrigidos. Decisão no ADR-005; detalhes no topo de
  `docs/00-orquestracao/SESSION-LOG.md`.
- **Validação:** lint, tipos e build limpos; 67 testes de unidade, 27 de banco, 6 de HTTP e 60 de navegador. A CI roda tudo a
  cada push.
- **Branch:** `main`, publicada. **Banco de produção:** as cinco migrations multi-tenant (`20261222120000` a `20261222130000`)
  estão aplicadas. O código não usa nada fora delas.
- **Fora do repositório:** o que falta nos portais está em `docs/00-orquestracao/HITL-QUEUE.md`.

## 2. Novas ideias e oportunidades de evolução

Impacto: **A** muda dinheiro, segurança ou adoção; **M** melhora o uso; **B** acabamento. Lista completa em
`docs/00-orquestracao/BACKLOG.md`.

### 100% autônomo local

| Ideia | Área | Impacto |
| --- | --- | --- |
| Paginar a auditoria no servidor: hoje baixa 2,3 MB com 2370 despesas | Performance | M |
| Avisar sobre CNPJ inválido e cliente com nome repetido | UX | M |
| Subir o ambiente dos testes de navegador para uso manual (`npm run dev:local`), com o mesmo seed fictício | Arquitetura | M |
| Migrar para `react-day-picker` 9 e remover `legacy-peer-deps`. O foco do calendário já tem teste | Arquitetura | B |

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

**Auditoria paginada no servidor e avisos no cadastro de clientes.** A auditoria é a única tela cujo peso cresce sem limite: ela
baixa todas as despesas da empresa para mostrar 100. O cadastro de clientes aceita CNPJ inválido e nome repetido, e os dois
estragam o resumo por cliente do fechamento. São 100% locais, sem migration, e agora têm testes de navegador para segurar regressão.

**Pendências externas rápidas, em paralelo:**

1. HITL-003: aprovar o ADR-004 e aplicar o SQL. É o item de maior impacto da lista, e o app publicado continua funcionando sem
   deploy.
2. HITL-004: no GitHub, exigir a CI verde para merge em `main`, já com o job `Navegador (Playwright)`.
3. HITL-001: conferir *Confirm email* e SMTP antes de abrir o cadastro por e-mail.

## 4. Próximo prompt pronto

```text
[MODO AI-FIRST: AUTONOMIA MÁXIMA LOCAL | AUDITORIA PAGINADA E CADASTRO DE CLIENTES]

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
Fazer a auditoria carregar só o que mostra, com qualquer volume, e avisar sobre cliente suspeito antes de gravar.

ENTREGAS
1. Auditoria paginada no servidor, 100 linhas por vez. Página, filtros e ordenação ficam na URL e são validados com Zod. O voltar do
   navegador e o link copiado abrem a mesma lista.
2. A ordenação vale para a lista inteira, inclusive por analista e por valor, com desempate estável: nenhuma linha se repete nem
   some entre páginas.
3. O total de linhas continua exato. O export continua com todas as linhas do filtro, não só as da página.
4. Excluir a última linha de uma página leva à anterior, com o foco no título.
5. Clientes: CNPJ com dígito verificador inválido e nome repetido (sem diferenciar maiúscula, acento ou espaço) geram aviso com a
   opção de gravar mesmo assim. Nada passa a ser proibido. A checagem é do servidor.
6. Testes: unidade para as regras novas e navegador para paginação com mais de 1000 despesas, ordenação, voltar, export e avisos.
7. Meça antes e depois, com 2000 despesas ou mais: tamanho da resposta e tempo da tela. Registre os números.
8. Prove que os testes pegam defeito: plante três erros, um por vez, veja falhar e desfaça.

VALIDAÇÃO (dentro de lancaqi-app/)
npm run lint, npx tsc --noEmit, npm test, npm run test:db, npm run build, npm run test:http, npm run test:e2e e, na raiz,
bash .github/scripts/higiene.sh. Corrija até tudo passar.

FECHAMENTO
Atualize visao-geral.md, mapa-de-arquivos.md, STATE.md, SESSION-LOG.md e BACKLOG.md; README.md só se algo visível mudar. Reescreva
next-step.md com estas mesmas 4 seções. Commite, dê git push sem --force, confira a CI no GitHub e entregue um relatório curto:
commits, status da CI, defeitos encontrados e o que ficou pendente.
```
