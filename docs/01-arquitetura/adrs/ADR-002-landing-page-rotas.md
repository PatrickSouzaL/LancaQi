---
title: "ADR-002: Landing page em / e rotas"
type: adr
status: aceito
updated: 2026-12-23
tags: [lancaqi, adr, landing, rotas, motion]
---

# ADR-002: Landing page em `/` e rotas

Implementada na Fase 3. Depende de [[01-arquitetura/adrs/ADR-001-auth-multi-provider|ADR-001]], porque o CTA
*Criar conta* leva a `/cadastro`.

## Contexto

Antes, `app/page.tsx` não tinha interface: encaminhava `?code=` para `/auth/callback` e redirecionava o resto conforme
sessão e papel. Quem chegava sem conta via apenas a tela de login, sem saber o que é o produto.

## Decisão

`/` passa a ser uma página pública, avaliada nesta ordem:

| Situação | Resultado |
| --- | --- |
| `?code=`, `?error=` ou `?error_code=` | Redireciona para `/auth/callback`, com os parâmetros do OAuth |
| Visitante | Landing com **Entrar** (`/login`) e **Criar conta** (`/cadastro`) |
| Autenticado com empresa | Landing com **Acessar painel** (`rotaInicialPorPapel`), sem redirect forçado |
| Autenticado sem empresa, ou conta suspensa | Landing com **Acessar painel** (`/onboarding`) |
| Supabase fora do ar | Landing como para um visitante |

### Fallback OAuth obrigatório

Esse encaminhamento é a **primeira** instrução da página. Quando o `redirectTo` não está na allowlist ou o `state`
expirou, o Supabase devolve a pessoa à Site URL com `code` ou com o erro; sem o fallback, o login falha em silêncio.

### Sessão opcional

`getUsuarioPerfil()` redireciona quando não há sessão ou empresa, então **não pode** ser usada na landing. Use
`getSessao()`, de `lib/data/auth.ts`: devolve `anonimo`, `sem_perfil`, `suspensa`, `sem_empresa` ou `ok` com conta e empresas,
sem redirecionar, e valida com `getUser()`. `sem_perfil` é tratado como visitante.

### Proteção intacta

`/admin/*`, `/analista/*`, `/onboarding` e `/convite/*` seguem protegidas por `proxy.ts`, layouts server-side e RLS. `ROTAS_PROTEGIDAS` não
muda, e a landing não lê nenhuma tabela além do próprio perfil e vínculos.

### Motion

- Dependência: `motion`, carregada com `LazyMotion` e `domAnimation` (`m.*`), que traz só o necessário.
- `MotionConfig reducedMotion="user"` envolve a página. Só `opacity` e `transform` são animados, uma vez por bloco.
- As seções continuam Server Components. São client: `Motion`, `Navbar`, `PreviaPainel`, `CalculadoraKm` e `Perfis`.
- O HTML do servidor sai visível. Só o que está abaixo da tela é escondido depois da montagem, para revelar no scroll:
  sem JavaScript, a página aparece inteira.
- O título do hero não anima, para preservar o LCP. O resto do hero entra por CSS, sem esperar o JavaScript.

Padrão completo em `.claude/skills/ui-motion-landing/SKILL.md`.

### Conteúdo

Empresa, pessoas, trajetos e valores fictícios, em `components/landing/dados.ts`. As demonstrações usam os componentes
e o cálculo do próprio app (`StatusBadge`, `TipoBadge`, `calcularPrevia`), então não envelhecem separadas dele.
Toda afirmação precisa ser verdadeira no código: a de segurança se apoia em [[02-seguranca/threat-model|threat model]].

### Metadados

Título com template, Open Graph, `robots.txt`, `sitemap.xml` e imagem de compartilhamento usam `getURLPublica()`:
`NEXT_PUBLIC_SITE_URL`, depois o domínio de produção da Vercel, depois `localhost`. Valor malformado não derruba o build.

## Alternativas

| Opção | Por que não |
| --- | --- |
| Landing em `/sobre` | A raiz é o endereço que as pessoas recebem |
| Redirecionar autenticado direto ao painel | Impede rever a página e esconde o estado da sessão |
| Mover `?code=` para o proxy e tornar `/` estática | Ganho pequeno; o CTA ainda depende da sessão |
| Só CSS e `IntersectionObserver` | Bastava para o reveal. A troca de total na prévia e a saída de elementos pedem uma biblioteca |

## Consequências

- `/` segue dinâmica, por ler cookies e `searchParams` e pelo nonce da CSP.
- Quem usava `/` como atalho para o painel passa a dar um clique a mais.

## Aceite

- [x] `/?code=x&next=...` chega em `/auth/callback` com os dois parâmetros (`npm run test:http`)
- [x] Visitante e autenticado veem os CTAs corretos, sem loop de redirect
- [x] `/admin/dashboard` sem sessão continua indo para `/login` (`npm run test:http`)
- [x] Legível sem JavaScript e com movimento reduzido
