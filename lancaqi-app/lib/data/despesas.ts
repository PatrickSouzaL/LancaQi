import "server-only";

import { requireAdmin } from "@/lib/data/auth";
import {
  DESPESA_SELECT,
  DESPESA_SELECT_BUSCA,
  mapDespesaFromDb,
  type DespesaRow,
} from "@/lib/data/mappers";
import { lerTodas } from "@/lib/data/paginacao";
import { quinzenaAtual, type Periodo } from "@/lib/periodo";
import { createClient } from "@/lib/supabase/server";
import type { Despesa, StatusDespesa, TipoDespesa } from "@/lib/types";

/**
 * Leitura de despesas da área admin. Toda função deste módulo chama
 * `requireAdmin()`: layout e página renderizam em paralelo, então a guarda do
 * layout sozinha não impede a página de enviar dados. Toda consulta filtra a empresa
 * ativa; a RLS é a segunda barreira.
 * As despesas do próprio analista vêm de `lib/data/analista.ts`.
 *
 * Falha de leitura lança erro: lista vazia viraria "R$ 0,00" na tela e nos exports.
 */

/**
 * Estados que já passaram pelo gate de aprovação e, por isso, compõem o gasto
 * consolidado: `APROVADO` (a pagar) + `PAGO` (já quitado).
 */
export const STATUS_CONSOLIDADO: StatusDespesa[] = ["APROVADO", "PAGO"];

/** Despesas consolidadas (aprovadas e pagas) com data no período. */
export async function getDespesasConsolidadas(periodo: Periodo): Promise<Despesa[]> {
  return getDespesasFechamento(periodo, { incluirPagas: true });
}

/**
 * Base do Fechamento: só despesas já aprovadas por um gestor. `PENDENTE` e `NEGADO`
 * nunca entram, nem quando a quinzena vira.
 *
 * Regra de competência: a quinzena de uma despesa é a da sua **data**, não a da decisão.
 * Uma despesa da quinzena passada aprovada depois da virada soma no fechamento daquela
 * quinzena. `incluirPagas` acrescenta as já quitadas, para conferir um período fechado.
 * Ver `docs/04-guia-do-projeto/01-fluxo-reembolsos.md`.
 */
export async function getDespesasFechamento(
  periodo: Periodo,
  opts: { incluirPagas?: boolean } = {},
): Promise<Despesa[]> {
  const { organizacao } = await requireAdmin();
  const supabase = await createClient();
  const linhas = await lerTodas<DespesaRow>("getDespesasFechamento", ({ de, ate, comTotal }) =>
    supabase
      .from("despesas")
      .select(DESPESA_SELECT, { count: comTotal ? "exact" : undefined })
      .eq("organizacao_id", organizacao.id)
      .in("status", opts.incluirPagas ? STATUS_CONSOLIDADO : ["APROVADO"])
      .gte("data", periodo.inicio)
      .lte("data", periodo.fim)
      .order("data", { ascending: false })
      .order("criado_em", { ascending: false })
      .order("id")
      .range(de, ate),
  );
  return linhas.map(mapDespesaFromDb);
}

export interface AuditoriaFiltros {
  /** Busca por nome do analista (`ilike`, case-insensitive). */
  termo?: string;
  /** Filtra por cliente (FK `cliente_id`). */
  clienteId?: string;
  tipo?: TipoDespesa;
  /** Data inicial do período (inclusiva, ISO `YYYY-MM-DD`). */
  dataInicio?: string;
  /** Data final do período (inclusiva, ISO `YYYY-MM-DD`). */
  dataFim?: string;
}

/**
 * Auditoria (relatório) com filtros combináveis no servidor. O filtro por analista exige
 * o join `!inner` para restringir as linhas-pai.
 */
export async function getDespesasParaAuditoria(
  filtros: AuditoriaFiltros = {},
): Promise<Despesa[]> {
  const { organizacao } = await requireAdmin();
  const supabase = await createClient();
  const busca = filtros.termo?.trim();

  const linhas = await lerTodas<DespesaRow>("getDespesasParaAuditoria", ({ de, ate, comTotal }) => {
    let query = supabase
      .from("despesas")
      .select(busca ? DESPESA_SELECT_BUSCA : DESPESA_SELECT, {
        count: comTotal ? "exact" : undefined,
      })
      .eq("organizacao_id", organizacao.id);

    if (busca) query = query.ilike("usuarios.nome", `%${escaparLike(busca)}%`);
    if (filtros.clienteId) query = query.eq("cliente_id", filtros.clienteId);
    if (filtros.tipo) query = query.eq("tipo", filtros.tipo);
    if (filtros.dataInicio) query = query.gte("data", filtros.dataInicio);
    if (filtros.dataFim) query = query.lte("data", filtros.dataFim);

    return query
      .order("data", { ascending: false })
      .order("criado_em", { ascending: false })
      .order("id")
      .range(de, ate);
  });
  return linhas.map(mapDespesaFromDb);
}

/** `%`, `_`, `\` e `*` (curinga do PostgREST) digitados na busca valem como texto. */
function escaparLike(termo: string): string {
  return termo.replace(/[\\%_]/g, "\\$&").replace(/\*/g, "_");
}

/**
 * Últimas movimentações de qualquer status e período. Ordena pela data da despesa, com
 * `criado_em` como desempate para lançamentos do mesmo dia.
 */
export async function getDespesasRecentes(limite = 5): Promise<Despesa[]> {
  const { organizacao } = await requireAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("despesas")
    .select(DESPESA_SELECT)
    .eq("organizacao_id", organizacao.id)
    .order("data", { ascending: false })
    .order("criado_em", { ascending: false })
    .limit(limite);

  if (error) {
    console.error("getDespesasRecentes: falha ao ler despesas.", error.message);
    throw new Error("Falha ao carregar as despesas.");
  }
  return (data as unknown as DespesaRow[]).map(mapDespesaFromDb);
}

/**
 * Fila de aprovações: toda despesa `PENDENTE` da empresa, de qualquer quinzena, da mais
 * antiga para a mais nova.
 */
export async function getDespesasParaAprovacao(): Promise<Despesa[]> {
  const { organizacao } = await requireAdmin();
  const supabase = await createClient();
  const linhas = await lerTodas<DespesaRow>("getDespesasParaAprovacao", ({ de, ate, comTotal }) =>
    supabase
      .from("despesas")
      .select(DESPESA_SELECT, { count: comTotal ? "exact" : undefined })
      .eq("organizacao_id", organizacao.id)
      .eq("status", "PENDENTE")
      .order("data", { ascending: true })
      .order("criado_em", { ascending: true })
      .order("id")
      .range(de, ate),
  );
  return linhas.map(mapDespesaFromDb);
}

/** Tamanho da fila de aprovações, sem ler as linhas. */
export async function contarPendentes(): Promise<{
  pendentes: number;
  deQuinzenasAnteriores: number;
}> {
  const { inicio } = quinzenaAtual();
  const [pendentes, deQuinzenasAnteriores] = await Promise.all([
    contar({ status: "PENDENTE" }),
    contar({ status: "PENDENTE", antesDe: inicio }),
  ]);
  return { pendentes, deQuinzenasAnteriores };
}

/** Quantas despesas aprovadas são anteriores à data e seguem sem pagamento. */
export async function contarAprovadasAntesDe(antesDe: string): Promise<number> {
  return contar({ status: "APROVADO", antesDe });
}

async function contar(filtro: { status: StatusDespesa; antesDe?: string }): Promise<number> {
  const { organizacao } = await requireAdmin();
  const supabase = await createClient();
  let query = supabase
    .from("despesas")
    .select("id", { count: "exact", head: true })
    .eq("organizacao_id", organizacao.id)
    .eq("status", filtro.status);
  if (filtro.antesDe) query = query.lt("data", filtro.antesDe);

  const { count, error } = await query;
  if (error || count === null) {
    console.error("contar: falha ao contar despesas.", error?.message);
    throw new Error("Falha ao carregar as despesas.");
  }
  return count;
}
