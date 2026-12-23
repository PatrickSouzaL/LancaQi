import { Workbook } from "exceljs";

import { SEM_CLIENTE_ID } from "@/lib/clientes-fechamento";
import {
  agruparDespesas,
  lerFechamento,
  responderExport,
  separarInternos,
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
 * Exporta o Resumo por Cliente em XLSX (Fechamento), no recorte da tela.
 *
 * Aba "Resumo": consolidado por cliente (mesma agregação da tela), incluindo a
 * linha "Sem cliente". Uma aba por cliente: as despesas discriminadas (com o
 * analista de origem) cuja soma fecha o total daquele cliente. Quando o recorte
 * inclui pagas, as abas ganham a coluna "Status".
 *
 * `?internos=1` inclui clientes internos; sem ele, o Resumo informa quanto ficou
 * de fora.
 */
export async function GET(request: Request) {
  return responderExport(request, async (params) => {
    const { recorte, despesas, porCliente } = await lerFechamento(params);
    const { resumo, omitido } = separarInternos(porCliente, params);
    const despesasDe = agruparDespesas(
      despesas,
      (d) => d.cliente_id ?? SEM_CLIENTE_ID,
    );

    const workbook = new Workbook();
    workbook.creator = "LançaQi";

    // Aba 1 — Resumo consolidado (todos os clientes + "Sem cliente").
    const resumoSheet = workbook.addWorksheet("Resumo");
    resumoSheet.columns = [
      { header: "Cliente", key: "cliente", width: 32 },
      { header: "Lançamentos", key: "lancamentos", width: 14 },
      { header: "KM", key: "km", width: 12 },
      { header: "Total (R$)", key: "total", width: 16 },
    ];
    resumoSheet.getRow(1).font = { bold: true };
    for (const r of resumo) {
      const linha = resumoSheet.addRow({
        cliente: textoCelula(r.cliente_nome),
        lancamentos: r.quantidadeLancamentos,
        km: r.totalKm,
        total: r.totalPendente,
      });
      linha.getCell("km").numFmt = FMT_KM;
      linha.getCell("total").numFmt = FMT_BRL;
    }
    // Total geral do período (fecha a aba de resumo).
    const rodape = resumoSheet.addRow({ cliente: "Total", ...totalizar(resumo) });
    rodape.font = { bold: true };
    rodape.getCell("km").numFmt = FMT_KM;
    rodape.getCell("total").numFmt = FMT_BRL;
    if (omitido) {
      const nota = resumoSheet.addRow({
        cliente: "Clientes internos não incluídos",
        ...omitido,
      });
      nota.font = { italic: true };
      nota.getCell("km").numFmt = FMT_KM;
      nota.getCell("total").numFmt = FMT_BRL;
    }

    // Uma aba por cliente (na ordem do resumo — maior total primeiro, "Sem
    // cliente" por último).
    const usados = new Set<string>(["resumo"]);
    for (const r of resumo) {
      const sheet = workbook.addWorksheet(
        nomeAbaSeguro(r.cliente_nome, usados, "Cliente"),
      );
      sheet.columns = [
        { header: "Analista", key: "analista", width: 28 },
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
      ];
      sheet.getRow(1).font = { bold: true };

      for (const d of despesasDe.get(r.cliente_id) ?? []) {
        const linha = sheet.addRow({
          analista: textoCelula(d.usuario_nome),
          data: formatarData(d.data),
          tipo: labelTipo(d.tipo),
          origem: textoCelula(d.origem),
          destino: textoCelula(d.destino),
          km: d.quantidade_km,
          valor: d.valor_calculado,
          ...(recorte.incluirPagas ? { status: labelStatus(d.status) } : {}),
        });
        linha.getCell("km").numFmt = FMT_KM;
        linha.getCell("valor").numFmt = FMT_BRL;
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
      base: "resumo-clientes",
      recorte: recorte.arquivo,
      extensao: "xlsx",
      tipo: MIME_XLSX,
      corpo: await workbook.xlsx.writeBuffer(),
    };
  });
}
