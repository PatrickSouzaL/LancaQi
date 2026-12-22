---
name: nextjs-supabase-auth
description: Padrões de autenticação do LançaQi com @supabase/ssr e Next.js 16. Use ao mexer em login, cadastro, OAuth (Google, GitHub, Microsoft), recuperação de senha, /auth/callback, /auth/confirm, proxy.ts, trigger handle_new_user ou RLS de usuarios.
---

# Autenticação Next.js 16 + Supabase

Decisão completa: `docs/01-arquitetura/adrs/ADR-001-auth-multi-provider.md`.
Ameaças: `docs/02-seguranca/threat-model.md`. Painéis: `docs/03-runbooks/auth-multi-provider.md`.

## O que existe hoje

| Peça | Arquivo em `lancaqi-app/` |
| --- | --- |
| Cliente browser | `lib/supabase/client.ts` |
| Cliente servidor (async) | `lib/supabase/server.ts` |
| Renovação de sessão e bloqueio de rotas | `proxy.ts` → `lib/supabase/middleware.ts` |
| Perfil e guarda de página | `lib/data/auth.ts` (`getUsuarioPerfil`, `requireAdmin`) |
| Guarda de action e route | `lib/data/guards.ts` (`exigirAdmin`) |
| OAuth Microsoft (`azure`) | `components/auth/LoginButton.tsx` |
| Troca PKCE | `app/auth/callback/route.ts` |
| URL canônica | `lib/url.ts` |

Google, GitHub, e-mail/senha, `/cadastro`, `/esqueci-senha`, `/redefinir-senha`, `/auth/confirm` e a
flag `NEXT_PUBLIC_AUTH_AZURE_ENABLED` são **Fase 2**. Confira o código antes de assumir que existem.

## Regras

1. Nada de código entre `createServerClient` e `getUser()` no proxy.
2. Todo redirect no proxy copia os cookies de `supabaseResponse`.
3. Autorizar com `getUser()` + `usuarios`. Nunca `getSession()`.
4. A base do redirect é `getCanonicalBaseURL()`, para o cookie ficar no mesmo host.
5. O proxy é a primeira camada, não a única: layout, action e RLS também verificam.
6. OAuth parte sempre do cliente browser de `@supabase/ssr`, que usa PKCE.

## Destino pós-login seguro

```ts
/** Só aceita caminho interno pertencente à área do papel. */
export function destinoSeguro(next: string | null, isAdmin: boolean): string {
  const padrao = rotaInicialPorPapel(isAdmin);
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) {
    return padrao;
  }
  const area = isAdmin ? "/admin" : "/analista";
  const { pathname, search } = new URL(next, "http://interno.invalid");
  return pathname === area || pathname.startsWith(`${area}/`)
    ? `${pathname}${search}`
    : padrao;
}
```

Use a mesma função em `/auth/callback` e `/auth/confirm`.

## OAuth multi-provedor

- `provider`: `azure`, `google` ou `github`. No Azure, manter o escopo `email`.
- Microsoft só aparece com `process.env.NEXT_PUBLIC_AUTH_AZURE_ENABLED === "true"`.
- Variável `NEXT_PUBLIC_*` é embutida no build: mudar na Vercel exige novo deploy.

## E-mail e senha

- Server Actions com Zod: `entrarComSenha`, `cadastrar`, `solicitarRecuperacao`, `redefinirSenha`.
- Política espelhada no Supabase: mínimo de 12 caracteres, com maiúscula, minúscula, número e símbolo.
- Resposta idêntica para conta existente, inexistente ou não confirmada.
- O cadastro envia apenas `nome`, `email` e `senha`. Ignore qualquer outro campo.

## `/auth/confirm`

- Valida `token_hash` e `type` com Zod (`signup`, `email`, `recovery`).
- Chama `supabase.auth.verifyOtp({ type, token_hash })`.
- `recovery` vai sempre para `/redefinir-senha`; os demais usam `destinoSeguro`.
- Falha leva a `/login` com código de erro genérico, nunca a mensagem do Supabase.
- Scanners de e-mail podem abrir o link antes do usuário e consumir o token. A tela de erro deve
  orientar a entrar normalmente ou pedir um novo link.

## Pre-account takeover

- Confirmação de e-mail **obrigatória** no Supabase.
- O vínculo automático entre provedores é por e-mail; o Supabase remove identidades não confirmadas.
- Entra ID: configurar o claim opcional `xms_edov` para não aceitar e-mail não verificado.

## Trigger `handle_new_user()`

- `SECURITY DEFINER` com `SET search_path = public`.
- Nome: `COALESCE` de `full_name`, `name`, `user_name` e prefixo do e-mail.
- `is_admin` gravado como `false` literal. `ON CONFLICT (id) DO NOTHING`.
- `CREATE TRIGGER on_auth_user_created` faz parte da migration: hoje ele não está versionado.
- `ON CONFLICT (id)` não cobre a constraint `usuarios_email_key`; ver ADR-001.

## Antes de concluir

- [ ] `//host`, `/\host`, `https://host` e `/administrador` caem no destino padrão
- [ ] Usuário novo nasce sem admin e sem acesso aos dados internos
- [ ] Mensagens idênticas para e-mail existente e inexistente
- [ ] Login Microsoft continua funcionando com a flag ligada
- [ ] `lint`, `tsc --noEmit` e `build` passam
