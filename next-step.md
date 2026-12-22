# Próximo passo

## Fase 1: concluída

Governança de IA (`CLAUDE.md`, `AGENTS.md`, 6 agentes, 3 skills), vault `docs/`, README e runbooks. Nenhum código
funcional mudou.

## HITL-001: portais externos

Siga [`docs/03-runbooks/auth-multi-provider.md`](docs/03-runbooks/auth-multi-provider.md):

- **Bloco A, agora:** fechar novos cadastros, criar credenciais Google e GitHub, URLs, SMTP, templates e Vercel.
- **Bloco B, depois da Fase 2:** aplicar migrations, publicar, ativar os provedores e abrir cadastros.

A Fase 2 pode começar já. Só o bloco B precisa esperar por ela.

## Prompt da Fase 2

```text
[MODO IMPLEMENTAÇÃO: FASE 2, AUTENTICAÇÃO MULTI-PROVEDOR]

Você é o executor principal do repositório LançaQi. Execute a Fase 2 de ponta a ponta com autonomia local total,
conforme AGENTS.md. HITL só para portal externo, migration em produção ou custo real.

CONTEXTO MÍNIMO
1. AGENTS.md, último bloco de docs/00-orquestracao/STATE.md e HITL abertos.
2. docs/01-arquitetura/adrs/ADR-001-auth-multi-provider.md (decisão a implementar).
3. docs/02-seguranca/threat-model.md, itens T1 a T6.
4. .claude/skills/nextjs-supabase-auth/SKILL.md.
5. Next 16 mudou convenções: consulte lancaqi-app/node_modules/next/dist/docs/ na dúvida.

REGRAS
- Fidelidade ao código real: leia antes de editar e preserve os padrões existentes.
- Nunca leia nem imprima .env*. Nenhum nome de empresa, cliente ou URL interna em código, migration ou docs.
- O login Microsoft não pode quebrar em nenhum momento.
- Migrations são arquivos novos em lancaqi-app/supabase/migrations/. Não edite a inicial nem aplique em produção.

ENTREGA 1: MIGRATIONS (idempotentes, em arquivos separados)
a) handle_new_user() com SET search_path = public, COALESCE (full_name, name, user_name, prefixo do e-mail),
   is_admin = false literal e ON CONFLICT (id) DO NOTHING; CREATE TRIGGER on_auth_user_created;
   is_admin NOT NULL; REVOKE EXECUTE; inserção dos perfis ausentes.
b) usuarios.acesso_liberado (default false; true para quem já existe), função tem_acesso(), policies de clientes,
   configuracoes_taxas e despesas revistas, e função de liberação restrita a admin.
c) INSERT em despesas exigindo status PENDENTE e campos de decisão nulos; trigger que recalcula valor_calculado
   quando tipo, quantidade_km, valor_declarado ou valor_calculado mudam, com a mesma regra de lib/calculo.ts.
d) clientes.interno boolean NOT NULL DEFAULT false, sem citar nomes.

ENTREGA 2: AUTENTICAÇÃO
- /login: Microsoft (se NEXT_PUBLIC_AUTH_AZURE_ENABLED === "true"), Google, GitHub e e-mail/senha; exibir ?error=
  com texto genérico; preservar redirectTo.
- /cadastro: nome, e-mail, senha e confirmação. Resposta única para e-mail novo ou existente.
- /esqueci-senha e /redefinir-senha (esta exige sessão de recuperação).
- Route Handler /auth/confirm: Zod em token_hash e type (signup, email, recovery), verifyOtp, recovery sempre para
  /redefinir-senha, erro genérico com orientação para pedir novo link.
- destinoSeguro() compartilhada por /auth/callback e /auth/confirm: rejeita "//", "\" e URL absoluta, compara o
  segmento exato do papel.
- Server Actions entrarComSenha, cadastrar, solicitarRecuperacao e redefinirSenha, todas com Zod. Senha: mínimo de 12,
  com maiúscula, minúscula, número e símbolo.
- Tela "aguardando liberação" para acesso_liberado = false e aviso para sessão sem perfil, sem loop com /login.
- Liberação de contas pelo admin, em tela simples dentro da área administrativa.

ENTREGA 3: DESACOPLAMENTO CORPORATIVO
- Remover CLIENTES_INTERNOS e isClienteInterno; usar clientes.interno na DAL, nos tipos, no formulário de clientes,
  no resumo e nos exports. Trocar rótulos e comentários que citam nomes.

ENTREGA 4: HIGIENE
- .env.example com as quatro variáveis reais e sem AZURE_AD_*.
- git rm --cached de lancaqi-app/supabase/.temp e regra no .gitignore.
- requireAdmin sem e-mail no log.

VALIDAÇÃO
- lint, tsc --noEmit e build.
- destinoSeguro() exercitada com //host, /\host, https://host, /administrador e caminhos válidos de cada papel.
- Se houver Docker, subir o Supabase local e testar as policies como visitante, conta não liberada, analista e admin.
  Se não houver, declarar que a RLS não foi testada em banco.
- Conferir no navegador /login, /cadastro, /esqueci-senha e /redefinir-senha.
- Varredura de segredos, caminhos locais e nomes corporativos.

FECHAMENTO
- Atualizar ADR-001 (status), threat model, banco-e-rls, mapa-de-arquivos, visao-geral, ambiente, README, BACKLOG,
  STATE e SESSION-LOG. Ajustar o bloco B do HITL-001 com os nomes das migrations.
- Reescrever next-step.md com o prompt da Fase 3.
- Commits locais atômicos em branch própria. Sem git push.
- Responder com arquivos alterados, resultado real das validações, pendências e bloco B do HITL-001.
```

## Previsão da Fase 3: landing page

Decisão em [`ADR-002`](docs/01-arquitetura/adrs/ADR-002-landing-page-rotas.md):

- `/` pública, com o encaminhamento de `?code=` para `/auth/callback` como primeira instrução.
- Visitante vê **Entrar** e **Criar conta**; autenticado vê **Acessar Painel**, sem redirect forçado.
- Animações de scroll com `opacity` e `transform`, uma client island e respeito a `prefers-reduced-motion`.
- Proteção de `/admin/*` e `/analista/*` inalterada.
