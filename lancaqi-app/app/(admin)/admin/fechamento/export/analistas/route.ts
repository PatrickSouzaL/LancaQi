import { Workbook } from "exceljs";

import {
  agruparDespesas,
  lerFechamento,
  responderExport,
  totalizar,
} from "@/lib/exportacao";
import { formatarData, labelStatus, labelTipo } from "@/lib/format";
import {
  FMT_BRL,
  FMT_KM,
  MIME_XLSX,
  nomeAbaSeguro,
  textoCelula,
} from "@/lib/xlsx";

// exceljs precisa de APIs de Node (zip/stream) — força o runtime nodejs.
export const runtime = "nodejs";

/**
 * Exporta o Resumo por Analista em XLSX (Fechamento), no recorte da tela.
 *
 * Aba "Resumo": consolidado de todos os analistas (mesma agregação da tela).
 * Uma aba por analista: as despesas discriminadas cuja soma fecha o total
 * daquele analista. Quando o recorte inclui pagas, as abas ganham a coluna
 * "Status". PENDENTE/NEGADO nunca entram no fechamento.
 */
export async function GET(request: Request) {
  return responderExport(request, async (params) => {
    const { recorte, despesas, porAnalista: resumo } = await lerFechamento(params);
    const despesasDe = agruparDespesas(despesas, (d) => d.usuario_id);

    const workbook = new Workbook();
    workbook.creator = "LançaQi";

    // Aba 1 — Resumo consolidado (todos os analistas).
    const resumoSheet = workbook.addWorksheet("Resumo");
    resumoSheet.columns = [
      { header: "Analista", key: "analista", width: 32 },
      { header: "Lançamentos", key: "lancamentos", width: 14 },
      { header: "KM", key: "km", width: 12 },
      { header: "Total (R$)", key: "total", width: 16 },
    ];
    resumoSheet.getRow(1).font = { bold: true };
    for (const r of resumo) {
      const linha = resumoSheet.addRow({
        analista: textoCelula(r.usuario_nome),
        lancamentos: r.quantidadeLancamentos,
        km: r.totalKm,
        total: r.totalPendente,
      });
      linha.getCell("km").numFmt = FMT_KM;
      linha.getCell("total").numFmt = FMT_BRL;
    }
    // Total geral do período (fecha a aba de resumo).
    const rodape = resumoSheet.addRow({ analista: "Total", ...totalizar(resumo) });
    rodape.font = { bold: true };
    rodape.getCell("km").numFmt = FMT_KM;
    rodape.getCell("total").numFmt = FMT_BRL;

    // Uma aba por analista (na ordem do resumo — maior total primeiro).
    const usados = new Set<string>(["resumo"]);
    for (const r of resumo) {
      const sheet = workbook.addWorksheet(
        nomeAbaSeguro(r.usuario_nome, usados, "Analista"),
      );
      sheet.columns = [
        { header: "Data", key: "data", width: 12 },
        { header: "Tipo", key: "tipo", width: 22 },
        { header: "Origem", key: "origem", width: 24 },
        { header: "Destino", key: "destino", width: 24 },
        { header: "KM", key: "km", width: 12 },
        { header: "Valor (R$)", key: "valor", width: 16 },
        // Com pagas no recorte há status misto — a coluna diferencia PAGO de APROVADO.
        ...(recorte.incluirPagas
          ? [{ header: "Status", key: "status", width: 12 }]
          : []),
        { header: "Descrição", key: "descricao", width: 40 },
      ];
      sheet.getRow(1).font = { bold: true };

      for (const d of despesasDe.get(r.usuario_id) ?? []) {
        const linha = sheet.addRow({
          data: formatarData(d.data),
          tipo: labelTipo(d.tipo),
          origem: textoCelula(d.origem),
          destino: textoCelula(d.destino),
          km: d.quantidade_km,
          valor: d.valor_calculado,
          ...(recorte.incluirPagas ? { status: labelStatus(d.status) } : {}),
          descricao: textoCelula(d.descricao ?? ""),
        });
        linha.getCell("km").numFmt = FMT_KM;
        linha.getCell("valor").numFmt = FMT_BRL;
        linha.getCell("descricao").alignment = { wrapText: true };
      }

      // Linha de total — soma que confere com o Resumo.
      const total = sheet.addRow({
        destino: "Total",
        km: r.totalKm,
        valor: r.totalPendente,
      });
      total.font = { bold: true };
      total.getCell("km").numFmt = FMT_KM;
      total.getCell("valor").numFmt = FMT_BRL;
    }

    return {
      base: "resumo-analistas",
      recorte: recorte.arquivo,
      extensao: "xlsx",
      tipo: MIME_XLSX,
      corpo: await workbook.xlsx.writeBuffer(),
    };
  });
}
