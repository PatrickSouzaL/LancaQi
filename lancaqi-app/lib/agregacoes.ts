/**
 * Agregações puras sobre despesas já lidas. Sem banco nem sessão: a página ou a rota lê
 * uma vez e deriva tudo da mesma lista, então resumo, gráficos e linhas de um mesmo
 * relatório nunca divergem entre si.
 */
import { arredondar } from "@/lib/calculo";
import { SEM_CLIENTE_ID } from "@/lib/clientes-fechamento";
import { categoriaDe, TODOS_TIPOS } from "@/lib/despesas-tipos";
import type {
  Cliente,
  DashboardKpis,
  Despesa,
  DistribuicaoTipo,
  GastoDiario,
  GastoDiarioTotal,
  ResumoAnalista,
  ResumoFechamentoCliente,
  ResumoFechamentoUsuario,
} from "@/lib/types";

/** Soma em centavos, sem acumular resíduo de ponto flutuante. */
export function somar<T>(itens: readonly T[], valor: (item: T) => number): number {
  return arredondar(itens.reduce((soma, item) => soma + valor(item), 0));
}

/**
 * Variação percentual com 1 casa. `null` quando não há base: sair de zero não é "+100%".
 */
export function variacaoPct(atual: number, anterior: number): number | null {
  if (anterior === 0) return atual === 0 ? 0 : null;
  const variacao = Math.round(((atual - anterior) / anterior) * 1000) / 10;
  // Evita o "-0" de quedas menores que 0,05%.
  return variacao === 0 ? 0 : variacao;
}

/** Indicadores do topo do dashboard, sobre despesas aprovadas ou pagas. */
export function calcularKpis(
  atual: readonly Despesa[],
  anterior: readonly Despesa[],
  fila: { pendentes: number; deQuinzenasAnteriores: number },
): DashboardKpis {
  const totalGasto = somar(atual, (d) => d.valor_calculado);
  const totalKm = somar(atual, (d) => d.quantidade_km);
  const pessoas = (lista: readonly Despesa[]) =>
    new Set(lista.map((d) => d.usuario_id)).size;

  return {
    totalGasto,
    variacaoGastoPct: variacaoPct(totalGasto, somar(anterior, (d) => d.valor_calculado)),
    totalKm,
    variacaoKmPct: variacaoPct(totalKm, somar(anterior, (d) => d.quantidade_km)),
    despesasPendentes: fila.pendentes,
    pendentesAnteriores: fila.deQuinzenasAnteriores,
    analistasAtivos: pessoas(atual),
    variacaoAnalistas: pessoas(atual) - pessoas(anterior),
  };
}

/**
 * Evolução diária: despesa agregada e deslocamento detalhado por tipo. O gráfico escolhe
 * entre mostrar o detalhe ou o agregado do dia.
 */
export function agruparPorDia(despesas: readonly Despesa[]): GastoDiario[] {
  const porDia = new Map<string, GastoDiario>();
  for (const d of despesas) {
    const dia = porDia.get(d.data) ?? {
      data: d.data,
      ESCRITORIO: 0,
      CARRO: 0,
      MOTO: 0,
      DESPESA: 0,
    };
    const chave =
      categoriaDe(d.tipo) === "DESPESA"
        ? "DESPESA"
        : (d.tipo as "ESCRITORIO" | "CARRO" | "MOTO");
    dia[chave] = arredondar(dia[chave] + d.valor_calculado);
    porDia.set(d.data, dia);
  }
  return [...porDia.values()].sort((a, b) => a.data.localeCompare(b.data));
}

/** Total por tipo, sem os tipos zerados (donut sem fatias vazias). */
export function distribuirPorTipo(despesas: readonly Despesa[]): DistribuicaoTipo[] {
  return TODOS_TIPOS.map((tipo) => ({
    tipo,
    valor: somar(
      despesas.filter((d) => d.tipo === tipo),
      (d) => d.valor_calculado,
    ),
  })).filter((d) => d.valor > 0);
}

/** Resumo do fechamento por analista, do maior total para o menor. */
export function resumirPorAnalista(
  despesas: readonly Despesa[],
): ResumoFechamentoUsuario[] {
  const porUsuario = new Map<string, ResumoFechamentoUsuario>();
  for (const d of despesas) {
    const linha = porUsuario.get(d.usuario_id) ?? {
      usuario_id: d.usuario_id,
      usuario_nome: d.usuario_nome,
      totalKm: 0,
      totalPendente: 0,
      quantidadeLancamentos: 0,
    };
    acumular(linha, d);
    porUsuario.set(d.usuario_id, linha);
  }
  return [...porUsuario.values()].sort((a, b) => b.totalPendente - a.totalPendente);
}

/**
 * Resumo do fechamento por cliente, do maior total para o menor. Despesas sem cliente
 * somam em uma linha própria, sempre por último, para o total fechar com o do período.
 */
export function resumirPorCliente(
  despesas: readonly Despesa[],
  clientes: readonly Cliente[],
): ResumoFechamentoCliente[] {
  const cadastro = new Map(clientes.map((c) => [c.id, c]));
  const porCliente = new Map<string, ResumoFechamentoCliente>();
  for (const d of despesas) {
    const chave = d.cliente_id ?? SEM_CLIENTE_ID;
    const cliente = d.cliente_id ? cadastro.get(d.cliente_id) : undefined;
    const linha = porCliente.get(chave) ?? {
      cliente_id: chave,
      // Cliente excluído entre a leitura das despesas e a do cadastro.
      cliente_nome: d.cliente_id ? (cliente?.nome ?? "Cliente removido") : "Sem cliente",
      totalKm: 0,
      totalPendente: 0,
      quantidadeLancamentos: 0,
      interno: cliente?.interno ?? false,
    };
    acumular(linha, d);
    porCliente.set(chave, linha);
  }
  return [...porCliente.values()].sort((a, b) => {
    if (a.cliente_id === SEM_CLIENTE_ID) return 1;
    if (b.cliente_id === SEM_CLIENTE_ID) return -1;
    return b.totalPendente - a.totalPendente;
  });
}

function acumular(
  linha: { totalKm: number; totalPendente: number; quantidadeLancamentos: number },
  d: Despesa,
) {
  linha.totalKm = arredondar(linha.totalKm + d.quantidade_km);
  linha.totalPendente = arredondar(linha.totalPendente + d.valor_calculado);
  linha.quantidadeLancamentos += 1;
}

// ---------------------------------------------------------------------------
// Dashboard do analista
// ---------------------------------------------------------------------------

/**
 * Situação dos lançamentos do analista. Negadas não são valor a receber: ficam fora de
 * todos os totais e aparecem só na contagem `negadas`.
 */
export function resumirDoAnalista(despesas: readonly Despesa[]): ResumoAnalista {
  const validas = despesas.filter((d) => d.status !== "NEGADO");
  return {
    totalQuinzena: somar(validas, (d) => d.valor_calculado),
    // Aguardando aprovação ou pagamento: ambos ainda são "a receber".
    totalPendente: somar(
      validas.filter((d) => d.status !== "PAGO"),
      (d) => d.valor_calculado,
    ),
    totalPago: somarPagas(validas),
    quantidade: validas.length,
    negadas: despesas.length - validas.length,
  };
}

/** Total já reembolsado. */
export function somarPagas(despesas: readonly Despesa[]): number {
  return somar(
    despesas.filter((d) => d.status === "PAGO"),
    (d) => d.valor_calculado,
  );
}

/** Total por dia, sem as negadas. Dias sem valor não aparecem. */
export function totalizarPorDia(despesas: readonly Despesa[]): GastoDiarioTotal[] {
  const porDia = new Map<string, number>();
  for (const d of despesas) {
    if (d.status === "NEGADO") continue;
    porDia.set(d.data, arredondar((porDia.get(d.data) ?? 0) + d.valor_calculado));
  }
  return [...porDia.entries()]
    .map(([data, total]) => ({ data, total }))
    .sort((a, b) => a.data.localeCompare(b.data));
}
