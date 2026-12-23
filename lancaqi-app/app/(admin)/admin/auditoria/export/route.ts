import { lerFiltrosAuditoria } from "@/lib/auditoria-filtros";
import { getDespesasParaAuditoria } from "@/lib/data/despesas";
import { gerarCsvDespesas, MIME_CSV, responderExport } from "@/lib/exportacao";
import { hojeISO } from "@/lib/datas";

/**
 * Exporta o relatório de Auditoria em CSV, respeitando os MESMOS filtros da
 * tela (analista `q`, `cliente`, `tipo`, período): eles chegam como query params.
 */
export async function GET(request: Request) {
  return responderExport(request, async (params) => ({
    base: "auditoria",
    recorte: hojeISO(),
    extensao: "csv",
    tipo: MIME_CSV,
    corpo: gerarCsvDespesas(
      await getDespesasParaAuditoria(lerFiltrosAuditoria(params)),
    ),
  }));
}
