import {
  gerarCsvDespesas,
  lerFechamento,
  MIME_CSV,
  responderExport,
} from "@/lib/exportacao";

/**
 * Exporta as despesas do Fechamento Quinzenal em CSV, no recorte da tela
 * (`periodo` e `ref`, ver `periodoFechamento`). PENDENTE e NEGADO nunca entram.
 */
export async function GET(request: Request) {
  return responderExport(request, async (params) => {
    const { recorte, despesas } = await lerFechamento(params);
    return {
      base: "despesas-aprovadas",
      recorte: recorte.arquivo,
      extensao: "csv",
      tipo: MIME_CSV,
      corpo: gerarCsvDespesas(despesas),
    };
  });
}
