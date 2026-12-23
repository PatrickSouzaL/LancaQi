---
name: docs-vault-sync
description: Mantém o vault docs/ (Obsidian), ADRs, runbooks e README do LançaQi sincronizados com o código, sem vazar segredos ou dados corporativos. Use ao fim de feature, decisão, mudança de schema, variável de ambiente ou sessão.
---

# Sincronização do vault

## Onde cada coisa mora

| Mudou | Atualizar |
| --- | --- |
| Qualquer sessão com entrega | `00-orquestracao/STATE.md` (novo bloco no fim) e `SESSION-LOG.md` |
| Ideia ou débito fora do escopo | `00-orquestracao/BACKLOG.md` |
| Ação em portal externo | runbook em `03-runbooks/` + item em `HITL-QUEUE.md` |
| Decisão estrutural | novo ADR em `01-arquitetura/adrs/` |
| Rota, módulo ou pasta | `01-arquitetura/mapa-de-arquivos.md` |
| Tabela, policy, função, trigger | `01-arquitetura/banco-e-rls.md` |
| Controle ou lacuna de segurança | `02-seguranca/threat-model.md` |
| Variável de ambiente | `03-runbooks/ambiente-local-e-deploy.md` e `README.md` |
| Regra de negócio | `04-guia-do-projeto/01-fluxo-reembolsos.md` |
| Feature visível | `README.md` |

## Frontmatter obrigatório

```yaml
---
title: Título curto
type: arquitetura | adr | runbook | seguranca | estado | guia
status: ativo | proposto | aceito | implementado | substituido
updated: AAAA-MM-DD
tags: [lancaqi, tema]
---
```

## Escrita

- Wikilinks a partir da raiz do vault: `[[01-arquitetura/visao-geral|Visão geral]]`.
- No `README.md` da raiz, links Markdown comuns: o GitHub não resolve wikilinks.
- Uma ideia por documento. Código só quando for contrato (SQL, assinatura, configuração).
- "Existe hoje" e "planejado" em seções separadas. Não documente suposição como fato.
- ADR aceito não é reescrito: crie outro e marque o antigo como `substituido`.

## Nunca publicar

- Valores de `.env*`, chaves, tokens, project ref, URL do pooler, tenant ID.
- Caminhos absolutos da máquina, e-mails, nomes de empresa, de cliente ou de usuário.
- Conteúdo de `_docs/`. Use placeholders: `<PROJECT_REF>`, `<GOOGLE_CLIENT_ID>`, `<DOMINIO_PRODUCAO>`.

## Verificação antes do commit

```bash
# Rodar na raiz. Nenhuma saída = limpo.
git diff --cached | grep -nE '^\+.*(eyJ[A-Za-z0-9_-]{20,}|sb_(secret|publishable)_[A-Za-z0-9]{8,}|GOCSPX-|gh[pousr]_[A-Za-z0-9]{20,}|C:[\\/]+Users)'
```

Confirme também que cada wikilink e cada link relativo do README aponta para um arquivo existente.

Feche avisando em uma linha: `Documentado em <arquivo>: <o que mudou>`.
