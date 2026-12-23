---
title: "ADR-001: Autenticação multi-provedor"
type: adr
status: aceito
updated: 2026-12-23
tags: [lancaqi, adr, auth, supabase, seguranca]
---

# ADR-001: Autenticação multi-provedor

**Implementado em 2026-12-22 (Fase 2).** As migrations já estão em produção; os portais seguem no runbook, bloco B.

> [!note] Substituído em parte pelo [[01-arquitetura/adrs/ADR-003-multi-tenant|ADR-003]]
> A liberação de contas por um admin (`status_acesso`, `tem_acesso()`, `/aguardando-aprovacao`, `/admin/usuarios`) deu lugar
> ao vínculo com empresas. Métodos de login, callback, confirmação e recuperação continuam valendo como descritos aqui.

> [!note] Revisto em 2026-12-23: `/auth/confirm` virou página com botão
> Antes, abrir o link já consumia o token, e o risco de um verificador de e-mail gastá-lo era aceito. Agora a página só mostra
> um botão, e o `POST` da action `confirmarLink` é que verifica o token. O texto abaixo já reflete a mudança.

## Contexto

Situação que motivou a decisão, anterior à Fase 2:

- O único login era Microsoft Entra ID, em um botão fixo. Se a empresa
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
| `/login` | ampliada | Provedores + e-mail/senha; exibe `?error=` por código |
| `/cadastro` | nova | Nome, e-mail, senha e confirmação |
| `/esqueci-senha` | nova | Solicita o link de recuperação |
| `/redefinir-senha` | nova | Define a nova senha; exige sessão de recuperação |
| `/aguardando-aprovacao` | nova | Conta pendente ou bloqueada; não lê nada além do próprio perfil |
| `/admin/usuarios` | nova | Admin libera ou bloqueia contas |
| `/auth/callback` | endurecida | PKCE dos provedores OAuth |
| `/auth/confirm` | nova, página | Botão que chama `verifyOtp` com `token_hash` e `type` |

Server Actions em `app/actions/auth-actions.ts`: `entrarComSenha`, `cadastrar`, `reenviarConfirmacao`, `confirmarLink`,
`solicitarRecuperacao` e `redefinirSenha`, todas com Zod.

### 3. Regras de fluxo

- **Senha:** mínimo de 12 caracteres, com maiúscula, minúscula, número e símbolo. `lib/auth/senha.ts` é a fonte da tela, que
  mostra cada requisito em tempo real, e do Zod. O painel do Supabase repete a mesma regra.
- **Confirmação de e-mail obrigatória.** Sem ela, não há sessão.
- **Mensagens genéricas:** conta existente, inexistente e não confirmada recebem a mesma resposta.
- **Redirect:** `destinoSeguro()`, em `lib/auth/destino.ts`. Exige `/` inicial, rejeita `//` e `\`, e
  compara o segmento exato do papel (`/admin` ou `/admin/...`). O confirm não aceita destino da URL.
- **Redefinição de senha:** exige sessão aberta por link de recuperação, marcada em cookie `httpOnly` de 15 minutos.
  Ao salvar, encerra as outras sessões.
- **`/auth/confirm`:** abrir não consome nada; aceita `signup`, `email` e `recovery`. `recovery` vai sempre para `/redefinir-senha`.
  Se já houver alguém conectado, a página avisa que continuar troca de conta.
- **Convite no meio do caminho:** cadastro e recuperação guardam o convite em cookie e voltam a ele. Vale o último pedido.

### 4. Migrations

| Ordem | Arquivo em `lancaqi-app/supabase/migrations/` | Conteúdo |
| --- | --- | --- |
| 1 | `20261222120000_usuarios_acesso_e_trigger.sql` | `status_acesso`, trigger de perfil, `tem_acesso()`, `definir_acesso_usuario()` |
| 2 | `20261222120100_rls_contas_liberadas.sql` | Todas as policies refeitas |
| 3 | `20261222120200_despesas_integridade.sql` | FK `RESTRICT` e trigger de valor e ciclo de vida |
| 4 | `20261222120300_clientes_interno.sql` | Coluna `clientes.interno` |

Todas são idempotentes. Escolhas que merecem registro:

- **Nome:** `COALESCE` de `full_name`, `name`, `user_name` e prefixo do e-mail. Papel e status são literais.
- **Trigger existente:** a migration só cria `on_auth_user_created` se nenhum outro trigger já chamar a função.
- **Contas existentes:** admins e contas Microsoft entram aprovadas, porque era o único login do app. As demais ficam
  pendentes, já que podem ter sido criadas direto pela API.
- **`usuarios_email_key`:** `ON CONFLICT (id)` não cobre e-mail repetido; o cadastro falha, o que é seguro.

### 5. RLS pronta para cadastro público

A chave anônima é pública e qualquer conta autenticada acessa a API do Supabase direto. Por isso:

- **`usuarios.status_acesso`:** `PENDENTE` (padrão), `APROVADO` ou `BLOQUEADO`. Um booleano não separaria conta nova
  de conta cortada.
- **`tem_acesso()`** entra nas policies de `clientes`, `configuracoes_taxas`, `despesas` e `despesas_aprovacoes`.
- **Liberação** por `definir_acesso_usuario()`, `SECURITY DEFINER`: exige `is_admin()`, recusa contas de admin e altera
  só as colunas de acesso.
- **Policies refeitas do zero**, com qualquer nome: policies permissivas se somam, e uma antiga anularia as novas.
- **Despesa** nasce `PENDENTE`, sem decisão. O banco recalcula o valor, valida as transições de status e carimba quem
  decidiu. Escrita sem usuário autenticado (SQL administrativo) não passa pelo trigger.
- **`despesas.usuario_id`** usa `ON DELETE RESTRICT`: a conta com despesas não pode ser excluída.

Alternativa considerada: projeto Supabase separado, só com dados fictícios, para a demonstração pública. As duas
opções podem coexistir.

### 6. Remoção dos hardcodes corporativos

A lista fixa no código virou a coluna `clientes.interno`, editável em `/admin/clientes`. Após a migration, um admin marca
os clientes internos na tela; até lá, eles aparecem no resumo e nos exports.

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
