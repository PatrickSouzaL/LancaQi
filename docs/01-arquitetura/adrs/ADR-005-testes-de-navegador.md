---
title: "ADR-005: Testes de navegador com banco real e Auth simulado"
type: adr
status: aceito
updated: 2026-12-23
tags: [lancaqi, adr, testes, ci]
---

# ADR-005: Testes de navegador com banco real e Auth simulado

## Contexto

Os defeitos mais sérios da última revisão só apareceram no navegador: botões de decisão fora da tela, foco perdido e valor lido
mil vezes menor. Os roteiros que os acharam não estavam no repositório.

Os testes precisam rodar com um comando, no Windows e na CI, sem Supabase real, e ainda assim passar pela RLS, pelos triggers e
pelo limite de 1000 linhas da API, que é onde o app erra se algo mudar.

## Decisão

1. **Playwright** com Chromium e `@axe-core/playwright`.
2. **PostgreSQL e PostgREST em contêineres**, com imagem fixada por digest. O próprio teste os sobe, igual na máquina e na CI.
3. **Auth simulado em Node**, só com as rotas que o app usa: senha, cadastro, links de e-mail, troca de senha e saída. Rota que
   ele não conhece devolve erro, para nenhum teste passar à toa. Os e-mails viram linhas de uma tabela.
4. **Build próprio** em `.next-e2e`. As variáveis do processo valem mais que as de `.env*`: o teste nunca fala com o Supabase
   configurado na máquina.
5. **Um cenário por teste:** cada um cria duas empresas e cinco pessoas com nomes novos. Por isso todos rodam em paralelo.
6. **Sem repetição automática.** Teste instável é defeito a corrigir.

## Alternativas

| Opção | Por que não |
| --- | --- |
| CLI do Supabase em Docker | Sobe perto de dez serviços e baixa alguns GB para usar dois. O e-mail dependeria de mais um |
| `services:` do GitHub Actions | Só existe na CI: haveria um caminho para a máquina e outro para lá. O PostgREST também precisa subir depois das migrations |
| PGlite, já usado em `test:db` | Uma conexão só e sem PostgREST: o limite de linhas e os filtros da API ficariam de fora |
| Simular a API inteira | Não testaria RLS, trigger nem consulta, que é o que mais importa |

## Consequências

- Exige Docker em execução. O restante da validação continua sem ele.
- O Auth simulado não prova OAuth, entrega de e-mail nem limites de requisição do Supabase.
- Ação nova que use outra rota do Auth precisa entrar em `e2e/ambiente/supabase.ts`.
- Subir a versão do banco em produção pede trocar o digest em `e2e/ambiente/banco.ts`.

Como rodar: [[03-runbooks/ambiente-local-e-deploy|Ambiente local e deploy]].
