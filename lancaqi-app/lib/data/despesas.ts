import "server-only";

import { requireAdmin } from "@/lib/data/auth";
import {
  DESPESA_SELECT,
  DESPESA_SELECT_BUSCA,
  mapDespesaFromDb,
  type DespesaRow,
} from "@/lib/data/mappers";
import { createClient } from "@/lib/supabase/server";
import type { Periodo } from "@/lib/periodo";
import type { Despesa, StatusDespesa, TipoDespesa } from "@/lib/types";

/**
 * Leitura de despesas da área admin. Toda função deste módulo chama
 * `requireAdmin()`: layout e página renderizam em paralelo, então a guarda do
 * layout sozinha não impede a página de enviar dados. Toda consulta filtra a empresa
 * ativa; a RLS é a segunda barreira.
 * As despesas do próprio analista vêm de `lib/data/analista.ts`.
 *
 * O filtro opcional de `periodo` restringe por intervalo de datas (quinzena),
 * aplicado server-side sobre a coluna `data` (DATE). O filtro opcional de
 * `status` restringe o ciclo de vida, também server-side: um único estado
 * (`.eq`) ou um conjunto (`.in`, ex.: `["APROVADO", "PAGO"]` — tudo que já
 * passou pelo gate de aprovação, incluindo quinzenas passadas já pagas).
 */
export async function getDespesas(
  periodo?: Periodo,
  status?: StatusDespesa | StatusDespesa[],
): Promise<Despesa[]> {
  const { organizacao } = await requireAdmin();
  const supabase = await createClient();
  let query = supabase
    .from("despesas")
    .select(DESPESA_SELECT)
    .eq("organizacao_id", organizacao.id)
    .order("data", { ascending: false })
    .order("criado_em", { ascending: false });

  if (periodo) {
    query = query.gte("data", periodo.inicio).lte("data", periodo.fim);
  }
  if (status) {
    query = Array.isArray(status)
      ? query.in("status", status)
      : query.eq("status", status);
  }

  const { data, error } = await query;

  if (error) {
    console.error("getDespesas: falha ao ler despesas.", error.message);
    return [];
  }
  return (data as unknown as DespesaRow[]).map(mapDespesaFromDb);
}

export interface AuditoriaFiltros {
  /** Busca por nome do analista (`ilike`, case-insensitive). */
  termo?: string;
  /** Filtra por cliente (FK `cliente_id`). */
  clienteId?: string;
  /** Filtra por tipo de deslocamento. */
  tipo?: TipoDespesa;
  /** Data inicial do período (inclusiva, ISO `YYYY-MM-DD`). */
  dataInicio?: string;
  /** Data final do período (inclusiva, ISO `YYYY-MM-DD`). */
  dataFim?: string;
}

/**
 * Auditoria (relatório) com filtros server-side combináveis: analista (`ilike`
 * no nome), cliente (`cliente_id`), tipo e período (intervalo de `data`). Tudo
 * restrito à empresa ativa. O filtro por analista exige o join `!inner`
 * para restringir as linhas-pai.
 */
export async function getDespesasParaAuditoria(
  filtros: AuditoriaFiltros = {},
): Promise<Despesa[]> {
  const { organizacao } = await requireAdmin();
  const supabase = await createClient();
  const busca = filtros.termo?.trim();

  let query = supabase
    .from("despesas")
    .select(busca ? DESPESA_SELECT_BUSCA : DESPESA_SELECT)
    .eq("organizacao_id", organizacao.id)
    .order("data", { ascending: false })
    .order("criado_em", { ascending: false });

  if (busca) {
    // `%` e `,` quebrariam o filtro do PostgREST — neutraliza-os.
    query = query.ilike("usuarios.nome", `%${busca.replace(/[%,]/g, " ")}%`);
  }
  if (filtros.clienteId) {
    query = query.eq("cliente_id", filtros.clienteId);
  }
  if (filtros.tipo) {
    query = query.eq("tipo", filtros.tipo);
  }
  if (filtros.dataInicio) {
    query = query.gte("data", filtros.dataInicio);
  }
  if (filtros.dataFim) {
    query = query.lte("data", filtros.dataFim);
  }

  const { data, error } = await query;

  if (error) {
    console.error(
      "getDespesasParaAuditoria: falha ao buscar despesas.",
      error.message,
    );
    return [];
  }
  return (data as unknown as DespesaRow[]).map(mapDespesaFromDb);
}

/**
 * Últimas N movimentações (Dashboard). Ordena pela DATA da despesa (mais nova
 * primeiro) — não pela ordem de criação no banco — com `criado_em` como
 * desempate para lançamentos do mesmo dia.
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
    return [];
  }
  return (data as unknown as DespesaRow[]).map(mapDespesaFromDb);
}

/**
 * Estados que já passaram pelo gate de aprovação e, por isso, compõem o
 * Fechamento: `APROVADO` (a pagar) + `PAGO` (já quitado). `PENDENTE` e `NEGADO`
 * **nunca** entram — nem no período vigente, nem quando a quinzena vira.
 */
export const STATUS_CONSOLIDADO: StatusDespesa[] = ["APROVADO", "PAGO"];

/**
 * Base do Fechamento Quinzenal — apenas despesas já **APROVADAS** pelo Admin
 * (o gate de aprovação precede o pagamento). Com `periodo`, restringe ao
 * intervalo de `data` da quinzena.
 *
 * Regra de competência: a quinzena de uma despesa é a da sua **data**, não a da
 * decisão. Uma despesa da quinzena passada aprovada depois da virada volta a
 * somar no fechamento daquela quinzena (consultável em `?periodo=anterior`); a
 * que continuar `PENDENTE` ou `NEGADO` não soma em fechamento nenhum — segue na
 * fila de `/admin/aprovacoes` até haver decisão.
 *
 * `incluirPagas` acrescenta as `PAGO` — usado na consulta da quinzena anterior,
 * onde o lote já foi quitado e o interesse é conferir o fechamento fechado. Na
 * quinzena vigente fica fora, para a fila de pagamento não repetir o já pago.
 * Ver `docs/04-guia-do-projeto/01-fluxo-reembolsos.md`.
 */
export async function getDespesasFechamento(
  periodo?: Periodo,
  opts: { incluirPagas?: boolean } = {},
): Promise<Despesa[]> {
  const { organizacao } = await requireAdmin();
  const supabase = await createClient();
  let query = supabase
    .from("despesas")
    .select(DESPESA_SELECT)
    .eq("organizacao_id", organizacao.id)
    .in("status", opts.incluirPagas ? STATUS_CONSOLIDADO : ["APROVADO"])
    .order("data", { ascending: false })
    .order("criado_em", { ascending: false });

  if (periodo) {
    query = query.gte("data", periodo.inicio).lte("data", periodo.fim);
  }

  const { data, error } = await query;

  if (error) {
    console.error(
      "getDespesasFechamento: falha ao ler despesas.",
      error.message,
    );
    return [];
  }
  return (data as unknown as DespesaRow[]).map(mapDespesaFromDb);
}

/**
 * Fila de Aprovações do Admin — despesas ainda **PENDENTES**, aguardando a
 * decisão (aprovar/negar). Com `periodo`, restringe à quinzena informada. Ordena
 * pelas mais antigas primeiro (`criado_em ASC`) para o Admin decidir por ordem
 * de chegada. Restrito à gestão da empresa ativa.
 */
export async function getDespesasParaAprovacao(
  periodo?: Periodo,
): Promise<Despesa[]> {
  const { organizacao } = await requireAdmin();
  const supabase = await createClient();
  let query = supabase
    .from("despesas")
    .select(DESPESA_SELECT)
    .eq("organizacao_id", organizacao.id)
    .eq("status", "PENDENTE")
    .order("data", { ascending: true })
    .order("criado_em", { ascending: true });

  if (periodo) {
    query = query.gte("data", periodo.inicio).lte("data", periodo.fim);
  }

  const { data, error } = await query;

  if (error) {
    console.error(
      "getDespesasParaAprovacao: falha ao ler despesas.",
      error.message,
    );
    return [];
  }
  return (data as unknown as DespesaRow[]).map(mapDespesaFromDb);
}
