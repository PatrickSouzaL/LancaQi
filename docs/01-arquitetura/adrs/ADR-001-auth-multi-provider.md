---
title: "ADR-001: Autenticação multi-provedor"
type: adr
status: aceito
updated: 2026-12-22
tags: [lancaqi, adr, auth, supabase, seguranca]
---

# ADR-001: Autenticação multi-provedor

Implementação prevista para a Fase 2. **Nada deste ADR existe no código ainda**, salvo quando indicado.

## Contexto

- O único login é Microsoft Entra ID, no botão fixo de `components/auth/LoginButton.tsx`. Se a empresa
  revogar o acesso ao tenant, ninguém entra.
- O projeto será apresentado como portfólio e precisa aceitar pessoas de fora do tenant.
- `handle_new_user()` supõe metadados da Microsoft, e o trigger que a chama não está versionado.
- `lib/clientes-fechamento.ts` traz nomes de clientes internos fixos no código, inclusive o da empresa.
- As policies partem da premissa de que toda conta autenticada é de um colaborador.

## Decisão

### 1. Provedores

| Método | Situação alvo |
| --- | --- |
| Microsoft (`azure`) | Visível quando `NEXT_PUBLIC_AUTH_AZURE_ENABLED === "true"` |
| Google (`google`) | Sempre visível |
| GitHub (`github`) | Sempre visível |
| E-mail e senha | Formulário em `/login` e cadastro em `/cadastro` |

A flag começa em `true` e passa a `false` quando a empresa cortar o acesso. Ausente equivale a `false`: por
isso a variável precisa estar na Vercel **antes** do deploy da Fase 2, ou o login atual some. Como é
`NEXT_PUBLIC_*`, qualquer mudança exige novo deploy. A flag controla só a interface; o desligamento real é no
Supabase.

### 2. Rotas

| Rota | Tipo | Papel |
| --- | --- | --- |
| `/login` | existente, ampliada | Provedores + e-mail/senha; passa a exibir `?error=` |
| `/cadastro` | nova | Nome, e-mail, senha e confirmação |
| `/esqueci-senha` | nova | Solicita o link de recuperação |
| `/redefinir-senha` | nova | Define a nova senha; exige sessão de recuperação |
| `/auth/callback` | existente, endurecida | PKCE dos provedores OAuth |
| `/auth/confirm` | nova, Route Handler | `verifyOtp` com `token_hash` e `type` |

Server Actions novas em `app/actions/auth-actions.ts`: `entrarComSenha`, `cadastrar`, `solicitarRecuperacao` e
`redefinirSenha`, todas com Zod.

### 3. Regras de fluxo

- **Senha:** mínimo de 12 caracteres, com maiúscula, minúscula, número e símbolo. Igual no Zod e no Supabase.
- **Confirmação de e-mail obrigatória.** Sem ela, não há sessão.
- **Mensagens genéricas:** conta existente, inexistente e não confirmada recebem a mesma resposta.
- **Redirect:** função única `destinoSeguro()` para callback e confirm. Exige `/` inicial, rejeita `//` e `\`, e
  compara o segmento exato do papel (`/admin` ou `/admin/...`). Hoje o callback usa só `startsWith`.
- **`/auth/confirm`:** aceita `signup`, `email` e `recovery`. `recovery` vai sempre para `/redefinir-senha`.
- **Scanner de e-mail:** serviços como o Safe Links podem abrir o link e consumir o token antes da pessoa. A
  tela de erro orienta a entrar ou pedir outro link. Se ocorrer na prática, trocar por página com botão e `POST`.

### 4. Migration de `handle_new_user()`

```sql
UPDATE public.usuarios SET is_admin = false WHERE is_admin IS NULL;
ALTER TABLE public.usuarios
  ALTER COLUMN is_admin SET DEFAULT false,
  ALTER COLUMN is_admin SET NOT NULL;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.usuarios (id, email, nome, is_admin)
  VALUES (
    NEW.id,
    NEW.email,
    left(COALESCE(
      NULLIF(btrim(NEW.raw_user_meta_data ->> 'full_name'), ''),
      NULLIF(btrim(NEW.raw_user_meta_data ->> 'name'), ''),
      NULLIF(btrim(NEW.raw_user_meta_data ->> 'user_name'), ''),
      split_part(NEW.email, '@', 1)
    ), 120),
    false -- nunca derivado de metadados
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
```

Pontos de atenção:

- **Trigger com outro nome em produção:** dois triggers rodariam. O `ON CONFLICT (id)` torna isso inofensivo,
  mas convém listar os existentes antes (consulta no runbook).
- **`usuarios_email_key`:** `ON CONFLICT (id)` não cobre e-mail repetido. O conflito aborta o cadastro inteiro,
  o que é seguro, mas pode ocorrer se um e-mail antigo ficou parado em `usuarios`, já que nada o sincroniza.
- **Contas sem perfil:** a mesma migration insere as linhas ausentes a partir de `auth.users`.

### 5. RLS pronta para cadastro público

Complemento necessário: a chave anônima é pública, e qualquer conta autenticada acessa a API do Supabase
direto. Abrir o cadastro com as policies atuais exporia dados de clientes a qualquer pessoa.

- **Liberação de acesso:** coluna `usuarios.acesso_liberado boolean NOT NULL DEFAULT false`, com `true` para quem
  já existe. A função `tem_acesso()` entra nas policies de `clientes`, `configuracoes_taxas` e `despesas`.
- **Quem não foi liberado** vê uma tela de "aguardando liberação", sem dados.
- **Liberação** por função `SECURITY DEFINER` que exige `is_admin()` e altera só essa coluna.
- **`INSERT` em `despesas`** passa a exigir `status = 'PENDENTE'` e campos de decisão nulos.
- **Trigger de cálculo** em `despesas` recalcula `valor_calculado` no banco quando tipo, KM ou valor mudam.

Alternativa considerada: projeto Supabase separado, só com dados fictícios, para a demonstração pública. É mais
isolado, mas exige manter dois ambientes. As duas opções podem coexistir.

### 6. Remoção dos hardcodes corporativos

A lista `CLIENTES_INTERNOS` vira a coluna `clientes.interno boolean NOT NULL DEFAULT false`, editável em
`/admin/clientes`.

| Arquivo | Mudança |
| --- | --- |
| `lib/clientes-fechamento.ts` | Remove a lista e `isClienteInterno`; mantém `SEM_CLIENTE_ID` |
| `lib/data/dashboard.ts` | Lê `interno` do cadastro em vez do nome |
| `lib/data/clientes.ts`, `lib/types.ts` | Campo `interno` |
| `app/actions/clientes-actions.ts`, `components/admin/ClienteFormSheet.tsx` | Campo no Zod e no formulário |
| `components/admin/ResumoClientesCard.tsx` | Rótulo "Ocultar clientes internos", sem nomes |
| `app/(admin)/admin/fechamento/export/clientes/route.ts` | Comentário sem nomes |

A migration não pode citar os nomes, porque o repositório é público. Após aplicá-la, um admin marca os clientes
internos na tela. Até lá, eles aparecem no resumo e nos exports.

## Alternativas

| Opção | Por que não |
| --- | --- |
| Remover o Entra ID agora | Interrompe quem usa hoje |
| Flag só no banco | Mais infraestrutura do que uma variável resolve |
| Auth.js ou Clerk | Perde `auth.uid()`, base de toda a RLS |
| Só OAuth, sem senha | Exclui quem não usa Google ou GitHub |

## Consequências

- O login deixa de depender de um único tenant.
- E-mail transacional passa a ser dependência: exige SMTP próprio, porque o serviço embutido do Supabase só envia
  para membros do projeto, com limite de 2 mensagens por hora.
- Contas com o mesmo e-mail são vinculadas pelo Supabase; e-mails diferentes geram contas distintas.

## Ordem de implantação

1. Runbook, bloco A: credenciais, URLs, SMTP e flag na Vercel, com novos cadastros ainda **fechados**.
2. Código e migrations da Fase 2.
3. Aplicar as migrations em produção.
4. Deploy.
5. Runbook, bloco B: abrir cadastros e ativar os provedores.

Passos em [[03-runbooks/auth-multi-provider|Runbook de autenticação]]. Riscos em [[02-seguranca/threat-model|Threat model]].
