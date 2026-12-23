import { SEM_CLIENTE_ID } from "@/lib/clientes-fechamento";
import {
  agruparDespesas,
  descreverRecorte,
  lerFechamento,
  responderExport,
  separarInternos,
  totalizar,
} from "@/lib/exportacao";
import { formatarBRL, formatarData, formatarKm, labelStatus, labelTipo } from "@/lib/format";
import { gerarPdfFechamento, MIME_PDF, type SecaoPdf } from "@/lib/pdf";

// pdfkit usa APIs de Node — força o runtime nodejs (e fica em serverExternalPackages).
export const runtime = "nodejs";

/**
 * Exporta o Resumo por Cliente em PDF (Fechamento) — espelho do XLSX.
 *
 * Seção "Resumo": consolidado por cliente (inclui "Sem cliente"); uma seção por
 * cliente com suas despesas discriminadas e subtotal. Quando o recorte inclui
 * pagas, as seções ganham a coluna "Status". `?internos=1` inclui clientes
 * internos; sem ele, o cabeçalho informa quanto ficou de fora.
 */
export async function GET(request: Request) {
  return responderExport(request, async (params, empresa) => {
    const { recorte, despesas, porCliente } = await lerFechamento(params);
    const { resumo, omitido } = separarInternos(porCliente, params);
    const despesasDe = agruparDespesas(
      despesas,
      (d) => d.cliente_id ?? SEM_CLIENTE_ID,
    );
    const geral = totalizar(resumo);

    // Seção 1 — Resumo consolidado.
    const resumoSecao: SecaoPdf = {
      colunas: [
        { titulo: "Cliente", peso: 4 },
        { titulo: "Lançamentos", peso: 2, alinhar: "right" },
        { titulo: "KM", peso: 2, alinhar: "right" },
        { titulo: "Total (R$)", peso: 2, alinhar: "right" },
      ],
      linhas: resumo.map((r) => [
        r.cliente_nome,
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

    // Uma seção por cliente (maior total primeiro; "Sem cliente" por último).
    const secoes = resumo.map((r): SecaoPdf => ({
      titulo: r.cliente_nome,
      colunas: [
        { titulo: "Analista", peso: 3 },
        { titulo: "Data", peso: 2.3 },
        { titulo: "Tipo", peso: 3 },
        { titulo: "Origem", peso: 3 },
        { titulo: "Destino", peso: 3 },
        { titulo: "KM", peso: 2, alinhar: "right" },
        { titulo: "Valor (R$)", peso: 3, alinhar: "right" },
        ...(recorte.incluirPagas ? [{ titulo: "Status", peso: 2 }] : []),
      ],
      linhas: (despesasDe.get(r.cliente_id) ?? []).map((d) => [
        d.usuario_nome,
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
        "",
        formatarKm(r.totalKm),
        formatarBRL(r.totalPendente),
        ...(recorte.incluirPagas ? [""] : []),
      ],
    }));

    const buffer = await gerarPdfFechamento({
      titulo: "Fechamento: Resumo por Cliente",
      empresa,
      periodo: recorte.titulo,
      observacao: omitido
        ? `${descreverRecorte(recorte)} Clientes internos não incluídos: ${formatarBRL(omitido.total)}.`
        : descreverRecorte(recorte),
      resumo: resumoSecao,
      secoes,
    });

    return {
      base: "resumo-clientes",
      recorte: recorte.arquivo,
      extensao: "pdf",
      tipo: MIME_PDF,
      corpo: new Uint8Array(buffer),
    };
  });
}
