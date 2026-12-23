---
title: "ADR-003: Arquitetura multi-tenant"
type: adr
status: aceito
updated: 2026-12-22
tags: [lancaqi, adr, multi-tenant, rls, convites]
---

# ADR-003: Arquitetura multi-tenant

Substitui a aprovação global de contas do [[01-arquitetura/adrs/ADR-001-auth-multi-provider|ADR-001]]. Os métodos de login
não mudam.

## Contexto

O LançaQi nasceu para uma única empresa: `usuarios.is_admin` valia para o banco inteiro, e toda conta nova esperava a
liberação de um admin. Com cadastro público, qualquer pessoa precisa criar a própria empresa e convidar a equipe, sem ver
nada das outras.

## Decisão

Um banco, um schema, isolamento por `organizacao_id` com RLS. O papel deixa de ser da conta e passa a ser do **vínculo**
entre conta e empresa.

### Modelo

| Tabela | Conteúdo |
| --- | --- |
| `organizacoes` | A empresa |
| `membros_organizacao` | Conta × empresa: `role` (`OWNER`, `ADMIN`, `ANALISTA`), `ativo`, `selecionada_em` |
| `convites_organizacao` | E-mail, papel, SHA-256 do token, validade, aceite e revogação |

`clientes`, `configuracoes_taxas`, `despesas` e `despesas_aprovacoes` ganham `organizacao_id NOT NULL`. FKs compostas
(`organizacao_id` + id) impedem que uma despesa aponte para cliente de outra empresa, até em SQL administrativo.

### Papéis

| Ação | OWNER | ADMIN | ANALISTA |
| --- | --- | --- | --- |
| Lançar e ver as próprias despesas | sim | sim | sim |
| Aprovar, fechar, clientes, taxas, exports | sim | sim | não |
| Convidar e desativar analista | sim | sim | não |
| Convidar e desativar ADMIN | sim | não | não |

Ninguém altera o próprio acesso nem o de um OWNER. Para mudar o papel de alguém, desative e envie outro convite.

### Empresa ativa

Uma conta pode ter várias empresas. A ativa é o vínculo ativo com `selecionada_em` mais recente; a troca passa por
`definir_organizacao_ativa()`. O dado fica no vínculo, e não em `usuarios`, para que um gestor não descubra as outras
empresas de um membro.

O servidor lê a empresa do banco a cada requisição. O id que o navegador envia ao trocar de empresa só vale se houver
vínculo.

### Isolamento

1. **RLS:** as policies usam `minhas_organizacoes()` e `organizacoes_geridas()`, `SECURITY DEFINER` para não recorrer na
   própria tabela de membros.
2. **App:** cada consulta filtra também pela empresa ativa. Quem tem duas empresas passaria pela RLS nas duas; o filtro evita
   misturá-las na tela.
3. **Escrita:** as três tabelas novas não têm policy de escrita. Empresa, equipe e convite só mudam por funções do banco,
   que conferem conta e papel. `organizacao_id` não é alterável pela API.

### Convites

- Token de 32 bytes aleatórios, exibido uma vez. O banco guarda só o SHA-256 e recebe o token para comparar, então quem
  lesse a tabela não conseguiria usá-la.
- Vale 7 dias, uma vez, e só para o e-mail convidado e confirmado.
- Abrir o link não consome o convite: o aceite é um `POST`.
- Convite novo para o mesmo e-mail substitui o anterior. Desativar um membro revoga os convites em aberto que ele criou ou
  recebeu.
- O app não envia e-mail: quem convida copia o link. Isso evita depender de SMTP e usar o domínio para spam.

### Dados legados

- Tudo vai para uma empresa inicial, sem excluir usuário nem despesa.

| Conta antes | Vínculo na empresa inicial |
| --- | --- |
| Admin | `OWNER`. Eram pares, e nenhum critério elegeria só um |
| Aprovada | `ANALISTA` ativo |
| Pendente | `ANALISTA` desativado, reativável em `/admin/equipe` |
| Bloqueada | Vínculo desativado, e a conta segue suspensa até ser liberada por SQL |

- `usuarios.is_admin` continua na tabela, mas não autoriza nada. `is_admin()`, `tem_acesso()` e
  `definir_acesso_usuario()` foram removidas.
- `status_acesso = 'BLOQUEADO'` passa a ser suspensão da conta em toda a plataforma, só por SQL administrativo.
- `organizacao_id` tem como padrão a empresa ativa de quem grava. Assim o código anterior funciona entre a migration e o
  deploy, e em um rollback.

### Telas

| Rota | Papel |
| --- | --- |
| `/onboarding` | Criar empresa ou usar convite. Substitui `/aguardando-aprovacao` |
| `/convite/[token]` | Aceite. Sem sessão, passa pelo login ou cadastro e volta |
| `/admin/equipe` | Membros e convites. Substitui `/admin/usuarios` |

O retorno ao convite só aceita `/convite/<token>` com formato exato. No cadastro por e-mail ele fica em um cookie `httpOnly`
até a confirmação.

## Alternativas

| Opção | Por que não |
| --- | --- |
| Um schema ou banco por empresa | Migration e operação multiplicadas, sem ganho nesta escala |
| `organizacao_id` no JWT | Desativar alguém só valeria quando o token expirasse |
| Manter `is_admin` como superadmin | Uma conta comprometida exporia todas as empresas |
| Empresa ativa em cookie ou URL | Mais uma entrada do cliente para validar |
| Convite aberto, sem e-mail | Link vazado daria acesso a qualquer pessoa |

## Consequências

- Funcionário da empresa inicial que nunca entrou agora precisa de convite.
- Requer PostgreSQL 15, por causa de `ON DELETE SET NULL (cliente_id)`.
- Toda tabela de domínio nova nasce com `organizacao_id`, FK composta, policy e filtro na DAL.
- Não rode de novo, isoladas, as migrations da Fase 2 depois desta: a segunda recriaria policies antigas.
- Limite de 5 empresas por proprietário, contra abuso.
- Sem tela para renomear empresa, transferir propriedade ou sair dela. Ver [[00-orquestracao/BACKLOG|Backlog]].

## Validação

26 testes de banco em `supabase/tests/` e fluxos no navegador contra PostgreSQL 15 e PostgREST reais, com o Auth simulado.
Detalhes em [[00-orquestracao/SESSION-LOG|Registro de sessões]].
