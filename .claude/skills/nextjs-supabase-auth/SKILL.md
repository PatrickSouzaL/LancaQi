---
name: nextjs-supabase-auth
description: Padrões de autenticação do LançaQi com @supabase/ssr e Next.js 16. Use ao mexer em login, cadastro, OAuth (Google, GitHub, Microsoft), recuperação de senha, /auth/callback, /auth/confirm, proxy.ts, trigger handle_new_user ou RLS de usuarios.
---

# Autenticação Next.js 16 + Supabase

Decisões: `docs/01-arquitetura/adrs/ADR-001-auth-multi-provider.md` (login) e `ADR-003-multi-tenant.md` (empresas e papéis).
Ameaças: `docs/02-seguranca/threat-model.md`. Painéis: `docs/03-runbooks/auth-multi-provider.md`.

## O que existe hoje

| Peça | Arquivo em `lancaqi-app/` |
| --- | --- |
| Cliente browser | `lib/supabase/client.ts` |
| Cliente servidor (async) | `lib/supabase/server.ts` |
| Renovação de sessão e bloqueio de rotas | `proxy.ts` → `lib/supabase/middleware.ts` |
| Perfil e guarda de página | `lib/data/auth.ts` (`getSessao`, `getUsuarioPerfil`, `requireAdmin`) |
| Guarda de action e route | `lib/data/guards.ts` (`exigirConta`, `exigirAcesso`, `exigirAdmin`) |
| Destino pós-login | `lib/auth/destino.ts` (`destinoPosLogin`, `destinoSeguro`) |
| Conta, empresas e empresa ativa | `lib/auth/perfil.ts` (`lerAcesso`) |
| Volta ao convite após confirmar o e-mail | `lib/auth/retorno.ts` |
| Política de senha (tela e servidor) | `lib/auth/senha.ts` |
| Zod dos formulários | `lib/auth/schemas.ts` |
| Encerrar sessão, mesmo com o Auth fora do ar | `lib/auth/sessao.ts` |
| Campo de senha, envio e reenvio de e-mail | `components/auth/CampoSenha.tsx`, `FluxoPorEmail.tsx` |
| OAuth e flag do Azure | `components/auth/OAuthButtons.tsx` |
| Actions | `app/actions/auth-actions.ts` |
| PKCE e links de e-mail | `app/auth/callback/route.ts`, `app/auth/confirm/page.tsx` |
| Empresa e equipe | `app/actions/empresa-actions.ts`, `app/actions/equipe-actions.ts` → funções do banco |
| URL canônica | `lib/url.ts` |

## Regras

1. Nada de código entre `createServerClient` e `getUser()` no proxy.
2. Todo redirect no proxy copia os cookies de `supabaseResponse`.
3. Autorizar com `getUser()` + `membros_organizacao`. Nunca `getSession()`.
4. A base do redirect é `getCanonicalBaseURL()`, para o cookie ficar no mesmo host.
5. O proxy é a primeira camada, não a única: layout, action e RLS também verificam.
6. OAuth parte sempre do cliente browser de `@supabase/ssr`, que usa PKCE.

## Destino pós-login seguro

Use sempre `destinoPosLogin(await lerAcesso(...), next)`: convite em `next` volta ao convite; sem empresa, `/onboarding`; com
empresa, `next` validado por `destinoSeguro` ou a rota inicial do papel. Nunca concatene `next` por conta própria.

## OAuth multi-provedor

- `provider`: `azure`, `google` ou `github`. No Azure, manter o escopo `email`.
- Microsoft só aparece com `process.env.NEXT_PUBLIC_AUTH_AZURE_ENABLED === "true"`.
- Variável `NEXT_PUBLIC_*` é embutida no build: mudar na Vercel exige novo deploy.

## E-mail e senha

- Server Actions com Zod: `entrarComSenha`, `cadastrar`, `reenviarConfirmacao`, `confirmarLink`, `solicitarRecuperacao`,
  `redefinirSenha`.
- Política espelhada no Supabase: mínimo de 12 caracteres, com maiúscula, minúscula, número e símbolo.
- Resposta idêntica para conta existente, inexistente ou não confirmada. No envio de e-mail, o erro 5xx também não é informado: só
  acontece quando havia para quem enviar.
- O cadastro envia apenas `nome`, `email` e `senha`. Ignore qualquer outro campo.

## `/auth/confirm`

- É uma página: abrir não consome o token. O botão chama a action `confirmarLink`, que faz o `verifyOtp`. Não volte a um Route
  Handler com `GET`: verificadores de e-mail abrem o link antes da pessoa.
- Valida `token_hash` e `type` com Zod (`signup`, `email`, `recovery`).
- Com sessão aberta, mostra o e-mail conectado e avisa que continuar troca de conta.
- `recovery` marca a sessão (`lib/auth/recuperacao.ts`) e vai para `/redefinir-senha`; nenhum destino vem da URL.
- Falha leva a `/login` com código de erro genérico, nunca a mensagem do Supabase.

## Pre-account takeover

- Confirmação de e-mail **obrigatória** no Supabase.
- O vínculo automático entre provedores é por e-mail; o Supabase remove identidades não confirmadas.
- Entra ID: configurar o claim opcional `xms_edov` para não aceitar e-mail não verificado.

## Trigger `handle_new_user()`

- `SECURITY DEFINER` com `SET search_path = public`.
- Nome: `COALESCE` de `full_name`, `name`, `user_name` e prefixo do e-mail.
- Cria só o perfil: nenhuma empresa nem papel sai dos metadados. `ON CONFLICT (id) DO NOTHING`.
- Trigger criado na migration `20261222120000`, se nenhum outro já chamar a função.
- `ON CONFLICT (id)` não cobre a constraint `usuarios_email_key`; ver ADR-001.

## Antes de concluir

- [ ] `//host`, `/\host`, `https://host` e `/administrador` caem no destino padrão
- [ ] Usuário novo nasce sem empresa e cai em `/onboarding`
- [ ] Convite aberto sem sessão volta ao convite após login e após cadastro
- [ ] Mensagens idênticas para e-mail existente e inexistente
- [ ] Login Microsoft continua funcionando com a flag ligada
- [ ] Página nova não envia dados a conta sem empresa (a guarda fica na leitura, não só no layout)
- [ ] `lint`, `tsc --noEmit`, `build` e `supabase/tests/` passam
