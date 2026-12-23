/**
 * Datas-calendário como texto ISO ("YYYY-MM-DD"), o formato da coluna `despesas.data`.
 * Comparar como texto ordena certo, sem fuso. Módulo sem dependências, para o formulário
 * usar no navegador as mesmas regras do servidor.
 */

/** Data de hoje no fuso America/Sao_Paulo, como "YYYY-MM-DD". */
export function hojeISO(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
  }).format(new Date());
}

/** Último dia do mês (mes 1-based). */
export function ultimoDiaDoMes(ano: number, mes: number): number {
  return new Date(Date.UTC(ano, mes, 0)).getUTCDate();
}

/** Monta "YYYY-MM-DD" (mes 1-based). */
export function montarISO(ano: number, mes: number, dia: number): string {
  const aaaa = String(ano).padStart(4, "0");
  return `${aaaa}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
}

/** Aritmética de dias-calendário em UTC (sem fuso; a data já vem resolvida). */
export function addDias(iso: string, delta: number): string {
  const [ano, mes, dia] = iso.split("-").map(Number);
  const d = new Date(Date.UTC(ano, mes - 1, dia));
  d.setUTCDate(d.getUTCDate() + delta);
  return montarISO(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

export interface LimitesDataDespesa {
  /** Último dia aceito. */
  hoje: string;
  /** Primeiro dia aceito em um lançamento novo. */
  minCriacao: string;
  /** Primeiro dia aceito ao editar um lançamento pendente. */
  minEdicao: string;
}

/** Dias para trás aceitos em um lançamento novo. */
export const DIAS_RETROATIVOS = 3;

/**
 * Janela de datas do lançamento, igual no formulário e no servidor. Compare como
 * texto: datas ISO ordenam certo, e assim nenhum fuso entra na conta.
 */
export function limitesDataDespesa(hoje: string = hojeISO()): LimitesDataDespesa {
  const [ano, mes, dia] = hoje.split("-").map(Number);
  return {
    hoje,
    minCriacao: addDias(hoje, -DIAS_RETROATIVOS),
    minEdicao: montarISO(ano - 1, mes, Math.min(dia, ultimoDiaDoMes(ano - 1, mes))),
  };
}
