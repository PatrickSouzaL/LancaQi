import "server-only";

import {
  agruparPorDia,
  calcularKpis,
  distribuirPorTipo,
  resumirPorAnalista,
  resumirPorCliente,
} from "@/lib/agregacoes";
import { getClientes } from "@/lib/data/clientes";
import {
  contarPendentes,
  getDespesasConsolidadas,
  getDespesasFechamento,
} from "@/lib/data/despesas";
import type { Periodo, RecorteFechamento } from "@/lib/periodo";

/**
 * Leituras compostas do dashboard e do Fechamento. Cada uma lê as despesas uma única vez
 * e deriva o resto com `lib/agregacoes.ts`. A autorização está nas leituras de
 * `lib/data/despesas.ts` (`requireAdmin()`).
 */

/** KPIs e gráficos do dashboard, com a base de comparação do período. */
export async function getDadosDashboard(periodo: Periodo, periodoAnterior: Periodo) {
  const [atual, anterior, fila] = await Promise.all([
    getDespesasConsolidadas(periodo),
    getDespesasConsolidadas(periodoAnterior),
    contarPendentes(),
  ]);
  return {
    kpis: calcularKpis(atual, anterior, fila),
    gastosPorDia: agruparPorDia(atual),
    distribuicao: distribuirPorTipo(atual),
  };
}

/** Linhas do Fechamento e os dois resumos, todos da mesma leitura. */
export async function getFechamento(recorte: RecorteFechamento) {
  const [despesas, clientes] = await Promise.all([
    getDespesasFechamento(recorte.periodo, { incluirPagas: recorte.incluirPagas }),
    getClientes(),
  ]);
  return {
    despesas,
    porAnalista: resumirPorAnalista(despesas),
    porCliente: resumirPorCliente(despesas, clientes),
  };
}
