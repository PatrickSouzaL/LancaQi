# Próximo passo

## Fase 2: concluída no código

Login com Google, GitHub, e-mail/senha e Microsoft sob flag, aprovação de contas pelo admin, RLS para cadastro público e
integridade de despesas no banco. Nada foi publicado: sem `git push` e sem migration em produção.

## HITL-001: portais externos

Siga [`docs/03-runbooks/auth-multi-provider.md`](docs/03-runbooks/auth-multi-provider.md):

- **Bloco A:** fechar novos cadastros, credenciais Google e GitHub, URLs, SMTP, templates e variáveis na Vercel.
- **Bloco B:** backup e quatro migrations, **depois** publicar o código, testar, ativar provedores e abrir cadastros.

> Publicar o código antes das migrations impede o login de todos.

A Fase 3 pode começar sem esperar o HITL.

## Prompt da Fase 3

```text
[MODO IMPLEMENTAÇÃO: FASE 3, LANDING PAGE EM /]

Você é o executor principal do repositório LançaQi. Execute a Fase 3 de ponta a ponta com autonomia local total, conforme
AGENTS.md. HITL só para portal externo, migration em produção ou custo real.

CONTEXTO MÍNIMO
1. AGENTS.md, último bloco de docs/00-orquestracao/STATE.md e HITL abertos.
2. docs/01-arquitetura/adrs/ADR-002-landing-page-rotas.md (decisão a implementar).
3. .claude/skills/ui-motion-landing/SKILL.md e .claude/agents/ui-ux-motion.md.
4. lancaqi-app/app/page.tsx, app/layout.tsx, app/globals.css, lib/data/auth.ts, lib/auth/destino.ts e
   components/auth/AuthShell.tsx.
5. Next 16 mudou convenções: consulte lancaqi-app/node_modules/next/dist/docs/ na dúvida.

REGRAS
- Continue na branch atual. Commits locais atômicos, sem git push.
- Nunca leia nem imprima valores de .env*. Nenhum nome de empresa, cliente, URL interna ou dado real.
- Não altere proxy.ts, ROTAS_PROTEGIDAS, guardas, actions de autenticação nem migrations.
- Sem dependência nova: Tailwind v4, tw-animate-css, shadcn/ui e Lucide bastam.
- Só anuncie funcionalidades que existem no código.

ENTREGA 1: ROTA /
- Primeira instrução: ?code= vai para /auth/callback, preservando next, como hoje.
- Sessão com getSessao(), que não redireciona. Nunca getUsuarioPerfil() nem getSession() aqui.
- CTAs: visitante ou sessão sem perfil vê Entrar (/login) e Criar conta (/cadastro); conta liberada vê Acessar Painel
  (rotaInicialPorPapel); conta pendente ou bloqueada vê Ver status da conta (/aguardando-aprovacao).
- Sem redirect forçado de quem está autenticado.

ENTREGA 2: SEÇÕES (Server Components em components/landing/)
- Cabeçalho com marca e CTA; hero; como funciona (lançar, aprovar, fechar); recursos do analista e do admin; segurança;
  chamada final e rodapé.
- Demonstração visual do produto feita em HTML e CSS, com dados fictícios. Sem capturas de dados reais.
- Textos curtos em português, sem métricas, clientes ou depoimentos inventados.

ENTREGA 3: MOTION
- Uma client island, components/landing/Reveal.tsx: IntersectionObserver, opacity e transform, uma vez por bloco.
- prefers-reduced-motion desliga o efeito; sem JavaScript, todo o conteúdo aparece.
- O título do hero não anima.

ENTREGA 4: METADATA
- Revisar title e description de app/layout.tsx, que ainda falam em sistema interno; Open Graph e imagem de
  compartilhamento gerada no projeto; metadataBase a partir de NEXT_PUBLIC_SITE_URL, com fallback local.
- robots: indexar só as páginas públicas.

VALIDAÇÃO
- lint, tsc --noEmit e build, corrigindo até passar.
- Servidor local contra um Supabase simulado: os quatro estados de sessão mostram o CTA certo; /?code=x&next=/admin/dashboard
  chega ao callback com os dois parâmetros; /admin/dashboard sem sessão vai para /login; nenhum loop.
- Capturas em 375, 768 e 1280 px, com movimento reduzido e sem JavaScript. Contraste AA, um único h1, foco visível.
- Varredura de segredos, caminhos locais e nomes corporativos no diff.

FECHAMENTO
- Atualizar ADR-002 (status), visao-geral, mapa-de-arquivos, README (fluxo e funcionalidades), BACKLOG, STATE,
  SESSION-LOG e a skill ui-motion-landing, se o padrão mudar.
- Reescrever next-step.md com o próximo passo.
- Responder só com resumo do que foi implementado, commits e passos que restaram em portais externos.
```
