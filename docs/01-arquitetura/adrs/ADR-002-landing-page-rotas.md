---
title: "ADR-002: Landing page em / e rotas"
type: adr
status: aceito
updated: 2026-12-22
tags: [lancaqi, adr, landing, rotas, motion]
---

# ADR-002: Landing page em `/` e rotas

Implementação prevista para a Fase 3. Depende de [[01-arquitetura/adrs/ADR-001-auth-multi-provider|ADR-001]],
porque o CTA *Criar conta* leva a `/cadastro`.

## Contexto

`app/page.tsx` não tem interface. Ele encaminha `?code=` para `/auth/callback` e redireciona o resto conforme
sessão e papel. Quem chega sem conta vê apenas a tela de login, sem saber o que é o produto.

## Decisão

`/` passa a ser uma página pública, avaliada nesta ordem:

| Situação | Resultado |
| --- | --- |
| `?code=` presente | Redireciona para `/auth/callback`, preservando `next` |
| Visitante | Landing com **Entrar** (`/login`) e **Criar conta** (`/cadastro`) |
| Autenticado com empresa | Landing com **Acessar Painel** (`rotaInicialPorPapel`), sem redirect forçado |
| Autenticado sem empresa, ou conta suspensa | Landing com **Continuar** (`/onboarding`) |

### Fallback OAuth obrigatório

O bloco de `?code=` continua sendo a **primeira** instrução da página. Quando o `redirectTo` não está na
allowlist, o Supabase devolve o usuário à Site URL com o `code`; sem o fallback, o login falha em silêncio.

### Sessão opcional

`getUsuarioPerfil()` redireciona quando não há sessão ou empresa, então **não pode** ser usada na landing. Use
`getSessao()`, de `lib/data/auth.ts`: devolve `anonimo`, `sem_perfil`, `suspensa`, `sem_empresa` ou `ok` com conta e empresas,
sem redirecionar, e valida com `getUser()`. `sem_perfil` é tratado como visitante.

### Proteção intacta

`/admin/*`, `/analista/*`, `/onboarding` e `/convite/*` seguem protegidas por `proxy.ts`, layouts server-side e RLS. `ROTAS_PROTEGIDAS` não
muda, e a landing não lê nenhuma tabela além do próprio perfil e vínculos.

### Motion

- Shell e seções em Server Components; uma única client island, `components/landing/Reveal.tsx`.
- `IntersectionObserver` com transições de `opacity` e `transform`, uma vez por bloco.
- `prefers-reduced-motion` desliga o efeito; sem JavaScript, o conteúdo aparece normalmente.
- O título do hero não anima, para preservar o LCP.
- Sem nova dependência: Tailwind v4 e `tw-animate-css` bastam.

Padrão completo em `.claude/skills/ui-motion-landing/SKILL.md`.

### Conteúdo

Dados fictícios. A metadata em `app/layout.tsx` hoje descreve um "sistema interno" e deve ser revista.

## Alternativas

| Opção | Por que não |
| --- | --- |
| Landing em `/sobre` | A raiz é o endereço que as pessoas recebem |
| Redirecionar autenticado direto ao painel | Impede rever a página e esconde o estado da sessão |
| Mover `?code=` para o proxy e tornar `/` estática | Ganho pequeno; o CTA ainda depende da sessão |
| Framer Motion | JavaScript extra para um efeito que o CSS resolve |

## Consequências

- `/` segue dinâmica, por ler cookies e `searchParams`.
- Quem usava `/` como atalho para o painel passa a dar um clique a mais.

## Aceite

- [ ] `/?code=x&next=/admin/dashboard` chega em `/auth/callback` com os dois parâmetros
- [ ] Visitante e autenticado veem os CTAs corretos, sem loop de redirect
- [ ] `/admin/dashboard` sem sessão continua indo para `/login`
- [ ] Legível sem JavaScript e com movimento reduzido
