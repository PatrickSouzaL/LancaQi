---
title: Fluxo de reembolsos
type: guia
status: ativo
updated: 2026-12-23
tags: [lancaqi, guia, negocio, reembolso]
---

# Fluxo de reembolsos

## Papéis

O papel vale dentro de uma empresa. A mesma pessoa pode ser proprietária de uma e analista em outra.

- **Analista:** lança despesas, acompanha o status e vê os próprios totais.
- **Administrador:** decide, audita, fecha a quinzena, cuida de clientes, taxas e analistas. Também pode lançar despesas próprias.
- **Proprietário:** quem criou a empresa. Faz tudo do administrador e também gerencia administradores.

Abaixo, "admin" significa administrador ou proprietário.

## Acesso

1. Conta nova cai em `/onboarding`: cria a própria empresa, com taxas padrão, ou usa um convite.
2. Em `/admin/equipe`, o gestor gera um link por e-mail e papel. O app não envia mensagem: a pessoa que convida manda o link.
3. O convite vale 7 dias, uma vez, e só para aquele e-mail. Gerar outro para o mesmo e-mail cancela o anterior.
4. Desativar um membro corta o acesso na hora e mantém o histórico. Dá para reativar.
5. Quem está em mais de uma empresa troca pelo menu da conta. Os dados nunca se misturam.

## Ciclo de vida

```mermaid
stateDiagram-v2
  [*] --> PENDENTE: lançamento
  PENDENTE --> APROVADO: admin aprova
  PENDENTE --> NEGADO: admin nega com motivo
  APROVADO --> PENDENTE: admin reverte
  APROVADO --> PAGO: fechamento
  NEGADO --> [*]
  PAGO --> [*]
```

| Status | Significado | Quem altera |
| --- | --- | --- |
| `PENDENTE` | Aguarda decisão | Dono edita ou exclui; admin edita, decide ou exclui |
| `APROVADO` | Entra no fechamento | Admin reverte ou paga |
| `NEGADO` | Encerrada, com motivo visível ao analista | Nenhuma transição de status |
| `PAGO` | Quitada | Nenhuma transição de status |

O admin pode **excluir** despesa em qualquer status. A exclusão remove também a trilha de decisões.

## Tipos e valor

| Categoria | Tipos | Valor |
| --- | --- | --- |
| Deslocamento | Escritório | Valor fixo por dia presencial |
| Deslocamento | Moto, Carro | KM × taxa do veículo |
| Despesa | Pedágio, Estacionamento, Alimentação, Almoço com cliente, Licença de software, Equipamento, Hospedagem, Passagem, Outros | Valor declarado |

O servidor lê as taxas vigentes da empresa e recalcula o valor ao criar e ao editar, e o banco repete o cálculo. O número exibido no formulário é só
uma prévia. Mudar as taxas não altera despesas já gravadas; editar uma pendente recalcula com a taxa atual.

## Regras de preenchimento

- Data não pode ser futura. Na criação, no máximo 3 dias atrás; na edição, até 1 ano.
- Moto e Carro exigem KM maior que zero. Origem e destino usam o nome oficial do cadastro de clientes.
- Tipos da categoria Despesa exigem valor maior que zero e descrição.
- KM, valores e taxas aceitam até duas casas decimais.
- Almoço com cliente exige o cliente.

## Quinzena e competência

- 1ª quinzena: dias 1 a 15. 2ª quinzena: dia 16 ao último dia do mês. Fuso de São Paulo.
- Vale a **data da despesa**, não a da aprovação. Aprovada depois da virada, ela soma na quinzena de origem, na aba
  **Quinzena anterior**. Se for ainda mais antiga, vai para **Atrasadas**, até ser paga.
- A fila de aprovação marca o que é de quinzena passada, para o gestor saber onde vai cair.
- `PENDENTE` e `NEGADO` nunca entram no fechamento.

## Rotina do admin

1. **Aprovações:** decidir a fila, individualmente ou em lote. Negar exige motivo. Se o valor mudou desde que a tela abriu, a
   aprovação é recusada e a lista se atualiza.
2. **Auditoria:** filtrar por analista, cliente, tipo e período; exportar CSV.
3. **Fechamento:** conferir os resumos por analista e por cliente e marcar o lote como pago. Um diálogo mostra quantidade e total
   antes, porque pagamento não tem reversão.
4. **Exports:** CSV da lista; XLSX e PDF por analista ou por cliente.
   - Quinzena vigente e atrasadas: só `APROVADO`. Quinzena anterior: `APROVADO` e `PAGO`, com `-com-pagas` no nome do arquivo.
   - O arquivo cobre a quinzena e a empresa que estavam na tela. Se a empresa mudou em outra aba, o export é recusado.
   - Clientes marcados como internos no cadastro ficam fora do resumo por cliente, salvo opção contrária.

## Trilha de auditoria

Aprovar, negar e reverter gravam em `despesas_aprovacoes` quem decidiu e quando. O registro acontece depois da
mudança de status e não a desfaz se falhar: o app tenta de novo e, persistindo, avisa o gestor. O pagamento em lote ainda não
gera registro; a solução proposta está em [[01-arquitetura/adrs/ADR-004-trilha-no-banco|ADR-004]].

Relacionados: [[01-arquitetura/banco-e-rls|Banco e RLS]], [[01-arquitetura/visao-geral|Visão geral]].
