---
title: "Runbook: autenticação multi-provedor"
type: runbook
status: ativo
updated: 2026-12-23
tags: [lancaqi, runbook, auth, supabase, hitl]
---

# Runbook: autenticação multi-provedor

Só o que exige ação em portal externo. Corresponde ao **HITL-001**.
Decisão: [[01-arquitetura/adrs/ADR-001-auth-multi-provider|ADR-001]].

| Placeholder | Onde encontrar |
| --- | --- |
| `<PROJECT_REF>` | Supabase → Project Settings → General |
| `<DOMINIO_PRODUCAO>` | Vercel → Project → Domains, sem `https://` |

URL de callback dos três provedores, sempre a do Supabase:

```text
https://<PROJECT_REF>.supabase.co/auth/v1/callback
```

## Ordem segura

| Bloco | Quando | Passos |
| --- | --- | --- |
| **A. Preparação** | Agora | 0 a 5 |
| **B. Abertura** | Depois do bloco A; o código das fases 2 e 2.5 já está pronto | 6 a 8 |

> [!danger] Não abra cadastros antes do bloco B
> Sem as cinco migrations em produção, qualquer conta nova consegue ler o cadastro de clientes pela API.

---

# Bloco A: preparação

## 0. Fechar novos cadastros

Supabase → **Authentication → Sign In / Providers**:

- [ ] **Allow new users to sign up**: desligado
- [ ] **Allow anonymous sign-ins**: desligado
- [ ] Conferir em **Authentication → Users** se há contas que você não reconhece. Não exclua antes das
      migrations: a exclusão apaga as despesas em cascata. Investigue primeiro.

Quem já tem conta continua entrando. Uma conta nova só conseguirá o primeiro acesso após o bloco B.

## 1. Microsoft Entra ID: manter

- [ ] Supabase → Providers → **Azure**: continua ativado
- [ ] Entra → **App registrations** → app → **Authentication**: Redirect URI (Web) igual à URL de callback acima
- [ ] **Supported account types**: *My organization only*
- [ ] Supabase → **Azure Tenant URL**: `https://login.microsoftonline.com/<TENANT_ID>`
- [ ] **Certificates & secrets**: anotar o vencimento do secret; ao vencer, o login para
- [ ] **Token configuration**: avaliar o claim opcional `xms_edov`, recomendado pelo Supabase contra e-mail não
      verificado. A inclusão é pelo **Manifest**, conforme a documentação do provider

O plano de desligamento está no fim deste documento.

## 2. Google: criar credenciais

[Google Cloud Console](https://console.cloud.google.com/auth/overview) → Google Auth Platform:

- [ ] **Branding:** nome do app, e-mail de suporte, domínio
- [ ] **Audience:** *External*. Em *Testing*, só entram os test users; para abrir a todos, **Publish app**
- [ ] **Data Access:** somente `openid`, `userinfo.email` e `userinfo.profile`
- [ ] **Clients → Create client → Web application**
  - Authorized JavaScript origins: `https://<DOMINIO_PRODUCAO>` e `http://localhost:3000`
  - Authorized redirect URIs: a URL de callback do Supabase, exata
- [ ] Guardar Client ID e Client Secret em um gerenciador de senhas

Ainda **não** ative no Supabase.

## 3. GitHub: criar credenciais

[GitHub → Settings → Developer settings → OAuth Apps](https://github.com/settings/developers) → **New OAuth App**:

- [ ] Homepage URL: `https://<DOMINIO_PRODUCAO>`
- [ ] Authorization callback URL: a URL de callback do Supabase, exata
- [ ] **Enable Device Flow**: desmarcado
- [ ] **Generate a new client secret** e guardar com o Client ID

Ainda **não** ative no Supabase.

## 4. Supabase: URLs, senha, SMTP e templates

### URL Configuration

- [ ] **Site URL:** `https://<DOMINIO_PRODUCAO>`
- [ ] **Redirect URLs:**

```text
https://<DOMINIO_PRODUCAO>/auth/callback
http://localhost:3000/auth/callback
```

Não use `**` em produção nem `https://*.vercel.app/**`: outros projetos também publicam nesse domínio.

O app envia `?next=...` no callback. Se o login local cair em produção ou na raiz ao usar um link direto,
acrescente a entrada restrita `http://localhost:3000/auth/callback?next=*`.

### Provider Email

- [ ] **Confirm email**: ligado. É a defesa contra pre-account takeover
- [ ] **Minimum password length**: 12
- [ ] **Password requirements**: minúsculas, maiúsculas, números e símbolos
- [ ] **Leaked password protection**: ligar, se o plano permitir (Pro ou superior)
- [ ] **Secure password change**: avaliar. Exige login recente para trocar a senha, também para quem usa a API direto

A regra de senha do app fica em `lib/auth/senha.ts`. Mudou lá, mude aqui.

### SMTP próprio

Obrigatório para cadastro público. O serviço embutido só envia para membros da equipe do projeto e limita a
2 mensagens por hora.

- [ ] Criar conta em um serviço de e-mail transacional e validar o domínio (SPF, DKIM, DMARC)
- [ ] **Authentication → SMTP Settings**: host, porta, usuário, senha e remetente
- [ ] Desligar o rastreamento de links no serviço, para não alterar a URL do token

Pode haver custo, conforme o serviço escolhido.

### Templates

No plano gratuito, projetos criados a partir de 3 de junho de 2026 só editam templates com SMTP próprio.

**Confirm sign up:**

```html
<h2>Confirme seu e-mail</h2>
<p>Para ativar sua conta no LançaQi, confirme seu endereço:</p>
<p><a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=signup">Confirmar e-mail</a></p>
<p>Se você não criou esta conta, ignore esta mensagem.</p>
```

**Reset password:**

```html
<h2>Redefinir senha</h2>
<p>Recebemos um pedido para redefinir sua senha no LançaQi:</p>
<p><a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery">Criar nova senha</a></p>
<p>Se não foi você, ignore esta mensagem. Sua senha continua a mesma.</p>
```

Abrir o link não confirma nada: a página mostra um botão, e só ele usa o token. Um verificador de e-mail que abra o endereço não
o invalida.

### Rate limits

- [ ] Com SMTP próprio, o limite de e-mails vai a 30 por hora; ajuste ao volume esperado
- [ ] Rever os de login, verificação e renovação de sessão. São por IP, e o Supabase vê o IP da hospedagem, não o de cada pessoa:
      a cota padrão é dividida por todos
- [ ] Avaliar **CAPTCHA** em Attack Protection. Exige mudança no app para enviar o `captchaToken`
- [ ] O app espera 60 segundos entre reenvios. Mantenha o intervalo mínimo por usuário do SMTP em até 60

## 5. Variáveis na Vercel

**Settings → Environment Variables**, em Production:

| Variável | Valor |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | `<SUPABASE_URL>` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `<SUPABASE_ANON_KEY>` |
| `NEXT_PUBLIC_SITE_URL` | `https://<DOMINIO_PRODUCAO>` |
| `NEXT_PUBLIC_AUTH_AZURE_ENABLED` | `true` |

- [ ] Criar `NEXT_PUBLIC_AUTH_AZURE_ENABLED` **antes** do deploy. Sem ela, o botão da Microsoft some
- [ ] Client secrets de Google, GitHub e Microsoft ficam só no Supabase, nunca na Vercel

---

# Bloco B: abertura

> [!danger] Migrations antes do deploy
> O código novo lê `membros_organizacao`. Publicado antes das migrations, **ninguém consegue entrar**. O contrário é seguro:
> o código publicado hoje funciona com o banco novo.

## 6. Aplicar as migrations

- [ ] Gerar backup do banco (Supabase → **Database → Backups**, ou `pg_dump`)
- [ ] Conferir os pré-requisitos no **SQL Editor**:

```sql
SHOW server_version;                             -- 15 ou superior
SELECT count(*) FROM public.configuracoes_taxas; -- 0 ou 1
```

Se houver mais de uma linha de taxas, apague as antigas: a quinta migration para, sem alterar nada, em vez de escolher.

- [ ] **SQL Editor:** executar o conteúdo dos cinco arquivos, um por vez, nesta ordem

| Ordem | Arquivo em `lancaqi-app/supabase/migrations/` | Conteúdo |
| --- | --- | --- |
| 1 | `20261222120000_usuarios_acesso_e_trigger.sql` | `status_acesso`, trigger de perfil, `tem_acesso()`, `definir_acesso_usuario()` |
| 2 | `20261222120100_rls_contas_liberadas.sql` | Todas as policies refeitas |
| 3 | `20261222120200_despesas_integridade.sql` | FK `RESTRICT` e trigger de valor e ciclo de vida |
| 4 | `20261222120300_clientes_interno.sql` | Coluna `clientes.interno` |
| 5 | `20261222130000_multi_tenant.sql` | Empresas, membros, convites e isolamento por empresa |

Cada arquivo é uma transação: se falhar, nada dele é aplicado. Rodar de novo é seguro, desde que na sequência completa:
depois da 5, não rode as anteriores isoladas, porque elas recriam policies antigas.

- [ ] Conferir o legado. Tudo fica na "Empresa inicial": admins como `OWNER`, contas Microsoft como `ANALISTA`, e qualquer
      outra conta desativada, para você avaliar:

```sql
SELECT m.role, m.ativo, count(*) FROM public.membros_organizacao m GROUP BY 1, 2;
SELECT u.email FROM public.membros_organizacao m JOIN public.usuarios u ON u.id = m.usuario_id WHERE NOT m.ativo;
SELECT count(*) FROM public.despesas WHERE organizacao_id IS NULL; -- 0
```

- [ ] Conferir que há pelo menos um `OWNER` ativo. Sem ele, ninguém convida nem aprova
- [ ] Dar o nome real à empresa. Não há tela para isso:

```sql
UPDATE public.organizacoes SET nome = '<NOME_DA_EMPRESA>' WHERE nome = 'Empresa inicial';
```

- [ ] Conferir que existe um trigger de perfil:

```sql
SELECT tgname FROM pg_trigger
WHERE tgrelid = 'auth.users'::regclass AND NOT tgisinternal;
```

## 7. Publicar e abrir

- [ ] Publicar o código: `git push` e merge em `main`
- [ ] Testar o login Microsoft de uma conta existente **antes** de seguir
- [ ] Convidar em `/admin/equipe` quem é da empresa e nunca entrou: conta nova não é mais vinculada sozinha
- [ ] Marcar os clientes internos em `/admin/clientes`, antes do próximo fechamento
- [ ] Supabase → Providers: ativar **Google** e **GitHub** com as credenciais guardadas; ativar **Email**
- [ ] Ligar **Allow new users to sign up**

Sem SMTP próprio, deixe **Email** desligado: Google e GitHub não dependem dele. O formulário continua na tela, mas
responde que os cadastros estão fechados.

## 8. Checklist de validação

**Acesso**

- [ ] Login Microsoft de uma conta existente abre o painel correto
- [ ] Google e GitHub concluem o login e voltam para o domínio de produção
- [ ] Cadastro por e-mail envia a mensagem, e o link confirma a conta
- [ ] Antes de confirmar, o login por senha é recusado com mensagem genérica
- [ ] Recuperação de senha chega em `/redefinir-senha` e a nova senha funciona

**Segurança**

- [ ] Conta nova cai em `/onboarding`, cria uma empresa e não vê cliente, despesa nem membro da empresa inicial
- [ ] Convite aberto por outro e-mail é recusado; pelo e-mail certo, entra com o papel do convite; na segunda vez, não funciona
- [ ] Membro desativado em `/admin/equipe` perde o acesso ao recarregar a página
- [ ] Toda conta tem perfil, e os gestores são os esperados:

```sql
SELECT count(*) AS contas_sem_perfil
FROM auth.users u LEFT JOIN public.usuarios p ON p.id = u.id
WHERE p.id IS NULL; -- esperado: 0

SELECT o.nome, u.email, m.role FROM public.membros_organizacao m
JOIN public.organizacoes o ON o.id = m.organizacao_id
JOIN public.usuarios u ON u.id = m.usuario_id
WHERE m.role <> 'ANALISTA' AND m.ativo;
```

- [ ] `/auth/callback?next=//example.com` não sai do domínio
- [ ] Login, cadastro e recuperação respondem igual para e-mail existente e inexistente

**Reversão:** desligue *Allow new users to sign up* e os provedores novos. Se precisar voltar o código, faça rollback na
Vercel; as migrations podem ficar.

---

# Plano de sunset: Microsoft Entra ID

## Antes do corte, com o acesso ainda ativo

- [ ] Garantir que **pelo menos um proprietário** entre por outro método. Sem isso, o painel fica sem administrador
- [ ] Pedir a cada pessoa que defina uma senha em `/esqueci-senha` enquanto ainda recebe o e-mail corporativo.
      Validar antes com uma conta de teste
- [ ] Quem for trocar de e-mail precisa ter a conta atualizada antes do corte; entrar com outro e-mail cria uma
      conta nova, sem o histórico

## No dia do corte

1. [ ] Vercel: `NEXT_PUBLIC_AUTH_AZURE_ENABLED` = `false` e **novo deploy**
2. [ ] Supabase → Providers → **Azure**: desativar e apagar o secret
3. [ ] Entra, se ainda houver acesso: remover o client secret e o app registration
4. [ ] Encerrar as sessões de quem não deve mais entrar: desativar o provider não derruba sessões abertas
5. [ ] Confirmar que `/login` não mostra a Microsoft e que os outros métodos funcionam

## Preservar o histórico

- Para remover o acesso de alguém, use **Desativar** em `/admin/equipe`. O efeito é imediato, mesmo com sessão aberta.
- Para suspender uma conta em toda a plataforma: `UPDATE public.usuarios SET status_acesso = 'BLOQUEADO' WHERE email = '<EMAIL>';`
- Não exclua usuários em Authentication → Users. Com as migrations aplicadas, a exclusão de quem tem despesas falha; sem
  elas, apaga o histórico em cascata.
- Faça um backup antes do corte.
