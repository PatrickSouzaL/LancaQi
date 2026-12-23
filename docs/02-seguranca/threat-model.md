---
title: Threat model
type: seguranca
status: ativo
updated: 2026-12-23
tags: [lancaqi, seguranca, threat-model, rls, auth]
---

# Threat model

## Escopo e premissas

- **Ativos:** valores de reembolso, trilha de aprovação, cadastro de clientes, contas, vínculos e papéis por empresa.
- **Atores:** visitante, conta sem empresa, analista, gestor (`OWNER` ou `ADMIN`), **gestor de outra empresa**, terceiro com
  link de convite ou malicioso.
- **Premissa central:** a URL e a chave anônima do Supabase são públicas por natureza. Todo autenticado pode
  chamar a API REST sem passar pelo app, então a RLS precisa se sustentar sozinha.
- O repositório é público. Aqui ficam a lacuna e a correção, sem roteiro de exploração.

## Resumo

**Corrigido** significa implementado e testado localmente. As cinco migrations estão em produção, segundo quem administra o
projeto; o que depende de portal está no [[03-runbooks/auth-multi-provider|runbook]], bloco B.

| ID | Ameaça | Situação |
| --- | --- | --- |
| T1 | Open Redirect | Corrigido; allowlist no Supabase é HITL |
| T2 | Escalação pelo cadastro ou perfil | Corrigido |
| T3 | Pre-account takeover e login forçado | Mitigado; depende de *Confirm email* e do Entra ID (HITL) |
| T4 | Enumeração de contas | Corrigido no app; aberto na API pública e no tempo de resposta |
| T5 | Exposição de dados internos | Corrigido |
| T6 | Bypass de regra via RLS | Corrigido, exceto cliente e data da despesa |
| T7 | Perda de histórico | Parcial: conta coberta; excluir despesa apaga a trilha, e o pagamento não entra nela |
| T8 | Injeção de fórmula em exports | Corrigido |
| T9 | Vazamento entre empresas (IDOR) | Corrigido |
| T10 | Reuso ou sequestro de convite | Corrigido |
| T11 | Escalação de papel entre empresas | Corrigido |
| T12 | Injeção de script (XSS) | Mitigado por escape do React e CSP com nonce |
| T13 | Bloqueio por limite compartilhado | Aberto: ajuste no painel (HITL) |

## T1: Open Redirect (CWE-601)

**Vetor:** `next` ou `redirectTo` manipulado para levar a pessoa a outro site após o login.

**Controle:** `destinoSeguro()` em `lib/auth/destino.ts`, usada no callback e no login por senha, rejeita `//`, `\` e URL
absoluta e compara o segmento exato do papel. A única exceção é `/convite/<token>`, com formato exato. `/auth/confirm` não
aceita destino da URL: o retorno ao convite vem de um cookie `httpOnly`, gravado no cadastro ou na recuperação de senha, e passa
pela mesma checagem. Vale só o último pedido, então um convite antigo não desvia um cadastro novo.

**Resta:** definir `NEXT_PUBLIC_SITE_URL` em produção (sem ela, a base vem de `x-forwarded-host`) e manter allowlist exata
no Supabase.

## T2: Escalação de privilégio (CWE-269)

**Vetor:** definir papel, empresa ou `is_admin` no cadastro, nos metadados ou por update direto.

**Controle:** nenhuma policy de escrita em `usuarios`; o trigger cria só o perfil, sem empresa. `is_admin` ficou na tabela por
histórico e não autoriza nada. Papel só nasce ao criar uma empresa ou aceitar um convite. Ver T11.

## T3: Pre-account takeover e vínculo de contas

**Vetor:** alguém cadastra o e-mail da vítima com senha própria e espera ela entrar por Google ou GitHub; ou um
provedor informa e-mail não verificado e assume a conta de outra pessoa.

**Correção:**

- Confirmação de e-mail obrigatória. Ao vincular, o Supabase remove identidades não confirmadas.
- No Entra ID, app *single-tenant* e claim opcional `xms_edov`.
- Vínculo manual só com a pessoa autenticada.
- Se *Confirm email* estiver desligado, a action de cadastro descarta a sessão e registra o erro no log. É um alarme, não
  uma proteção: a API pública continuaria aceitando o cadastro.

**Login forçado:** alguém envia o próprio link de confirmação para a vítima, que passa a usar a conta do atacante. O link agora
abre uma página com botão e, se já houver sessão, mostra o e-mail conectado e avisa da troca de conta. Quem está deslogado
ainda pode confirmar um link alheio; o e-mail da conta aparece no menu.

## T4: Enumeração de contas (CWE-204)

**Vetor:** comparar respostas de login, cadastro e recuperação para descobrir quem tem conta.

**Controle:** login, cadastro, recuperação e reenvio devolvem o mesmo texto para e-mail existente e inexistente; o motivo vai só
para o log, sem e-mail. Cadastro fechado, falta total de resposta do serviço e limite de tentativas por IP são informados, pois
independem da conta. Não são informados o limite de envio de e-mail, que é por endereço, nem o erro 5xx no envio, que só ocorre
quando havia para quem enviar.

**Aberto:** o Supabase demora mais quando de fato envia o e-mail, e a API pública dele responde sem passar pelo texto do app.
Mitigação no painel: CAPTCHA e limites.

## T5: Exposição de dados internos

**Vetores e situação:**

| Origem | Situação | Correção |
| --- | --- | --- |
| Leitura de `clientes` e taxas por qualquer conta autenticada | Corrigido | Policies por vínculo com a empresa (T9) |
| Página enviava dados antes do redirect do layout | Corrigido | Guarda em cada leitura de `lib/data/*` |
| Nome corporativo em código e comentários | Corrigido | Coluna `clientes.interno` |
| `supabase/.temp/` versionado (identificadores, sem senha) | Corrigido | Fora do índice e ignorado |
| E-mail pessoal em log de acesso negado | Corrigido | Só o ID |
| Prints e dados reais na landing | Preventivo | Somente dados fictícios |

O histórico do Git preserva o que já foi publicado. Identificador de projeto não é segredo, mas não há motivo
para divulgá-lo.

> [!warning] Condição para abrir cadastros
> Manter **Allow new users to sign up** desligado no Supabase até as cinco migrations estarem em produção. Esconder a
> tela de cadastro não basta: o endpoint de cadastro do Supabase é público.

## T6: Bypass de regra de negócio via RLS (CWE-863)

**Vetor:** gravar direto na API, sem a Server Action.

**Controle:** `WITH CHECK` fixa `PENDENTE` e campos de decisão nulos; o trigger `despesas_integridade` recalcula o valor,
trava dono e conteúdo já decidido, valida as transições e carimba autor e horário da decisão. A trilha só aceita registro
assinado pelo próprio gestor. Vale também para o gestor. Pelo app, a aprovação ainda exige que o valor e a data
sejam os que estavam na tela.

**Aberto, só pela API:** um gestor pode trocar o `cliente_id` de uma despesa decidida, e um analista pode lançar com data fora dos
limites. A despesa ainda passa pela aprovação. Pelo app, tipo, cliente e textos editados
enquanto o gestor lê a fila não são conferidos; isso pede uma coluna de versão ([[00-orquestracao/BACKLOG|backlog]]). Correção do primeiro em [[01-arquitetura/adrs/ADR-004-trilha-no-banco|ADR-004]].

**Atenção:** a regra de valor existe em `lib/calculo.ts` e no trigger. Mudou em um, mude no outro.

## T7: Perda de histórico

**Vetor:** excluir um usuário no Supabase Auth apagava despesas e aprovações em cascata.

**Controle:** `ON DELETE RESTRICT` em `despesas.usuario_id`. Para cortar o acesso, desative em `/admin/equipe`.

**Aberto:** quando um gestor exclui uma despesa, a trilha de decisões dela também é removida, e o pagamento em lote não gera
registro. Se o registro de uma decisão falhar, o app tenta de novo e avisa o gestor. Solução definitiva, no banco:
[[01-arquitetura/adrs/ADR-004-trilha-no-banco|ADR-004]].

## T8: Injeção de fórmula em exports (CWE-1236)

**Vetor:** origem ou destino iniciado por `=`, `+`, `-` ou `@` é interpretado como fórmula ao abrir o CSV.

**Controle:** `escaparCampoCsv()` prefixa esses valores com apóstrofo e põe aspas em todo texto com vírgula, separador do
Excel em inglês. No XLSX, os textos são gravados como texto, nunca como
fórmula.

## T9: Vazamento entre empresas (CWE-639)

**Vetor:** gestor de uma empresa informa o id de cliente, despesa, membro ou convite de outra, pelo app ou direto na API; ou
uma consulta esquece o filtro e mistura empresas.

**Controle:**

- Policies de todas as tabelas exigem vínculo ativo com a empresa da linha; as de gestão, papel `OWNER` ou `ADMIN`.
- `organizacao_id` não é alterável pela API, e FKs compostas recusam referência a outra empresa.
- A empresa ativa é lida do banco. Cada consulta da DAL e cada action filtra por ela, além da RLS.
- Actions e exports recebem a empresa exibida na tela e recusam se a ativa mudou em outra aba. O valor nunca escolhe a empresa.
- Um membro não descobre outras empresas dos colegas.

**Atenção:** tabela nova sem policy por empresa reabre a falha. Ver convenções em [[01-arquitetura/banco-e-rls|Banco e RLS]].

## T10: Reuso ou sequestro de convite (CWE-294)

**Vetor:** link encaminhado, vazado em histórico ou aberto por um leitor de prévias; tabela de convites lida por terceiros;
pessoa desligada que volta por um convite antigo.

**Controle:**

- Token de 256 bits; no banco, só o SHA-256, e a coluna não é legível pela API.
- Uso único, 7 dias, preso ao e-mail convidado e confirmado. Outra conta com o link não vê nem o nome da empresa.
- O aceite é `POST`: abrir o link não consome nada.
- Convite inválido, vencido, usado ou revogado dá a mesma resposta.
- Desativar um membro revoga os convites em aberto que ele criou ou recebeu.
- O `Referrer-Policy` não envia o caminho a outros sites.

**Resta:** depende de *Confirm email* ligado no Supabase, como em T3. O token aparece na URL e, portanto, nos logs de acesso
da hospedagem; sem a conta do e-mail convidado, não serve.

## T11: Escalação de papel entre empresas (CWE-269)

**Vetor:** `OWNER` de uma empresa própria tenta agir como gestor em outra; `ADMIN` convida outro `ADMIN` ou desativa o dono;
analista altera o próprio vínculo.

**Controle:** o papel é do vínculo, nunca da conta. As três tabelas de empresa não têm policy de escrita: só funções
`SECURITY DEFINER`, com `search_path` fixo, que conferem o papel de quem chama **naquela** empresa. `ADMIN` só gerencia
analistas, `OWNER` não é alterável, e ninguém muda o próprio acesso.

## T12: Injeção de script (CWE-79)

**Vetor:** texto de despesa, cliente ou nome levado à página como HTML, ou dependência comprometida que injeta script.

**Controle:** o React escapa todo texto e não há `dangerouslySetInnerHTML` com dado de usuário. A CSP só executa script com o nonce
da requisição (`strict-dynamic`), restringe `connect-src` ao app e ao Supabase, e proíbe frames, workers e plugins.

**Aceito:** `style-src` tem `'unsafe-inline'`, porque Radix, Sonner e os gráficos criam estilos em execução, sem suporte a nonce.
Um estilo injetado não tem para onde enviar dados: `img-src`, `font-src` e `connect-src` são restritos.

## T13: Bloqueio por limite compartilhado (CWE-770)

**Vetor:** login, cadastro e renovação partem do servidor, então o Supabase vê o IP da hospedagem. Quem repete o formulário de
login pode esgotar a cota de todos.

**Aberto:** ajustar os limites no painel e avaliar CAPTCHA. Ver HITL-004.

## Controles já ativos

- Zod nas Server Actions que recebem entrada; valor financeiro refeito no servidor.
- Transições de status condicionadas ao estado de origem.
- RLS habilitada em todas as tabelas; trilha de aprovação sem `UPDATE` nem `DELETE` direto.
- Membro desativado ou conta suspensa perde o acesso na requisição seguinte, mesmo com sessão aberta.
- CSP com nonce por requisição, HSTS de dois anos, `nosniff`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, COOP e
  CORP. Conferidos em `npm run test:http`.
- Cookies de sessão e de fluxo com `Secure` em produção. "Sair" limpa o navegador mesmo se o Supabase Auth não responder.
- Exports verificam o papel na empresa ativa e respondem com `Cache-Control: no-store`.
- `.gitignore` cobre `.env*`, chaves, planilhas e dumps.

- CI com permissão só de leitura, actions fixadas por SHA, testes de RLS, `npm audit` e varredura de segredos nos
  arquivos e em cada commit novo.

Oportunidades: [[00-orquestracao/BACKLOG|Backlog]].
