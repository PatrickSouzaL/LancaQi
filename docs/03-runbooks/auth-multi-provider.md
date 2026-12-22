---
title: "Runbook: autenticação multi-provedor"
type: runbook
status: ativo
updated: 2026-12-22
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
| **B. Abertura** | Depois das migrations e do deploy da Fase 2 | 6 e 7 |

> [!danger] Não abra cadastros antes do bloco B
> Com as policies atuais, qualquer conta nova consegue ler o cadastro de clientes pela API.

---

# Bloco A: preparação

## 0. Fechar novos cadastros

Supabase → **Authentication → Sign In / Providers**:

- [ ] **Allow new users to sign up**: desligado
- [ ] **Allow anonymous sign-ins**: desligado
- [ ] Conferir em **Authentication → Users** se há contas que você não reconhece. Não exclua: exclusão apaga
      as despesas em cascata. Investigue primeiro.

Quem já tem conta continua entrando. Um colaborador novo só conseguirá o primeiro acesso após o bloco B.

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

A rota `/auth/confirm` só existe após a Fase 2.

### Rate limits

- [ ] Com SMTP próprio, o limite de e-mails vai a 30 por hora; ajuste ao volume esperado
- [ ] Manter os demais nos valores padrão

## 5. Variáveis na Vercel

**Settings → Environment Variables**, em Production:

| Variável | Valor |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | `<SUPABASE_URL>` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `<SUPABASE_ANON_KEY>` |
| `NEXT_PUBLIC_SITE_URL` | `https://<DOMINIO_PRODUCAO>` |
| `NEXT_PUBLIC_AUTH_AZURE_ENABLED` | `true` |

- [ ] Criar `NEXT_PUBLIC_AUTH_AZURE_ENABLED` **antes** do deploy da Fase 2. Sem ela, o botão da Microsoft some.
      No código atual a variável ainda não é lida
- [ ] Client secrets de Google, GitHub e Microsoft ficam só no Supabase, nunca na Vercel

---

# Bloco B: abertura

Pré-requisito: migrations da Fase 2 revisadas e prontas.

## 6. Aplicar e publicar

- [ ] Gerar backup do banco
- [ ] No SQL Editor, listar os triggers existentes em `auth.users`:

```sql
SELECT tgname, pg_get_triggerdef(oid)
FROM pg_trigger
WHERE tgrelid = 'auth.users'::regclass AND NOT tgisinternal;
```

- [ ] Aplicar as migrations da Fase 2, na ordem do nome do arquivo
- [ ] Publicar o código da Fase 2
- [ ] Marcar os clientes internos em `/admin/clientes`
- [ ] Supabase → Providers: ativar **Google** e **GitHub** com as credenciais guardadas; ativar **Email**
- [ ] Ligar **Allow new users to sign up**

## 7. Checklist de validação

**Acesso**

- [ ] Login Microsoft de uma conta existente abre o painel correto
- [ ] Google e GitHub concluem o login e voltam para o domínio de produção
- [ ] Cadastro por e-mail envia a mensagem, e o link confirma a conta
- [ ] Antes de confirmar, o login por senha é recusado com mensagem genérica
- [ ] Recuperação de senha chega em `/redefinir-senha` e a nova senha funciona

**Segurança**

- [ ] Conta nova não vê clientes, taxas nem despesas de terceiros
- [ ] Conta nova tem `is_admin = false`:

```sql
SELECT count(*) AS contas_sem_perfil
FROM auth.users u LEFT JOIN public.usuarios p ON p.id = u.id
WHERE p.id IS NULL; -- esperado: 0

SELECT id, is_admin FROM public.usuarios WHERE is_admin; -- somente admins conhecidos
```

- [ ] `/auth/callback?next=//example.com` não sai do domínio
- [ ] Login, cadastro e recuperação respondem igual para e-mail existente e inexistente

**Reversão:** desligue *Allow new users to sign up* e os provedores novos. O login Microsoft não é afetado.

---

# Plano de sunset: Microsoft Entra ID

## Antes do corte, com o acesso ainda ativo

- [ ] Garantir que **pelo menos um admin** entre por outro método. Sem isso, o painel fica sem administrador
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

- **Não exclua usuários** em Authentication → Users. A exclusão apaga despesas e aprovações em cascata.
- Para remover o acesso de alguém, bloqueie a conta ou desligue `acesso_liberado` (Fase 2).
- Faça um backup antes do corte.
