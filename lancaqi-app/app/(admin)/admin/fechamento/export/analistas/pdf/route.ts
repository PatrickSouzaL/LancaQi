import {
  agruparDespesas,
  descreverRecorte,
  lerFechamento,
  responderExport,
  totalizar,
} from "@/lib/exportacao";
import { formatarBRL, formatarData, formatarKm, labelStatus, labelTipo } from "@/lib/format";
import { gerarPdfFechamento, MIME_PDF, type SecaoPdf } from "@/lib/pdf";

// pdfkit usa APIs de Node — força o runtime nodejs (e fica em serverExternalPackages).
export const runtime = "nodejs";

/**
 * Exporta o Resumo por Analista em PDF (Fechamento), com os mesmos valores do XLSX. A
 * descrição de cada despesa só sai no XLSX: não cabe na largura da página.
 *
 * Seção "Resumo": consolidado de todos os analistas; uma seção por analista com
 * suas despesas discriminadas e subtotal. Quando o recorte inclui pagas, as
 * seções ganham a coluna "Status".
 */
export async function GET(request: Request) {
  return responderExport(request, async (params, empresa) => {
    const { recorte, despesas, porAnalista: resumo } = await lerFechamento(params);
    const despesasDe = agruparDespesas(despesas, (d) => d.usuario_id);
    const geral = totalizar(resumo);

    // Seção 1 — Resumo consolidado.
    const resumoSecao: SecaoPdf = {
      colunas: [
        { titulo: "Analista", peso: 4 },
        { titulo: "Lançamentos", peso: 2, alinhar: "right" },
        { titulo: "KM", peso: 2, alinhar: "right" },
        { titulo: "Total (R$)", peso: 2, alinhar: "right" },
      ],
      linhas: resumo.map((r) => [
        r.usuario_nome,
        String(r.quantidadeLancamentos),
        formatarKm(r.totalKm),
        formatarBRL(r.totalPendente),
      ]),
      rodape: [
        "Total",
        String(geral.lancamentos),
        formatarKm(geral.km),
        formatarBRL(geral.total),
      ],
    };

    // Uma seção por analista (na ordem do resumo — maior total primeiro).
    const secoes = resumo.map((r): SecaoPdf => ({
      titulo: r.usuario_nome,
      colunas: [
        { titulo: "Data", peso: 2.3 },
        { titulo: "Tipo", peso: 3 },
        { titulo: "Origem", peso: 4 },
        { titulo: "Destino", peso: 4 },
        { titulo: "KM", peso: 2, alinhar: "right" },
        { titulo: "Valor (R$)", peso: 3, alinhar: "right" },
        ...(recorte.incluirPagas ? [{ titulo: "Status", peso: 2 }] : []),
      ],
      linhas: (despesasDe.get(r.usuario_id) ?? []).map((d) => [
        formatarData(d.data),
        labelTipo(d.tipo),
        d.origem,
        d.destino,
        formatarKm(d.quantidade_km),
        formatarBRL(d.valor_calculado),
        ...(recorte.incluirPagas ? [labelStatus(d.status)] : []),
      ]),
      rodape: [
        "Total",
        "",
        "",
        "",
        formatarKm(r.totalKm),
        formatarBRL(r.totalPendente),
        ...(recorte.incluirPagas ? [""] : []),
      ],
    }));

    const buffer = await gerarPdfFechamento({
      titulo: "Fechamento: Resumo por Analista",
      empresa,
      periodo: recorte.titulo,
      observacao: descreverRecorte(recorte),
      resumo: resumoSecao,
      secoes,
    });

    return {
      base: "resumo-analistas",
      recorte: recorte.arquivo,
      extensao: "pdf",
      tipo: MIME_PDF,
      corpo: new Uint8Array(buffer),
    };
  });
}
