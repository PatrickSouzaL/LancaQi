import { getDespesasParaAuditoria } from "@/lib/data/despesas";
import { exigirAdmin } from "@/lib/data/guards";
import { formatarData, labelStatus, labelTipo } from "@/lib/format";
import { gerarCsv } from "@/lib/csv";
import { lerFiltrosAuditoria } from "@/lib/auditoria-filtros";

/**
 * Exporta o relatório de Auditoria em CSV, respeitando os MESMOS filtros da
 * tela (analista `q`, `cliente`, `tipo`) — eles chegam como query params.
 * Server-side: getUser → is_admin → leitura via RLS (`is_admin()`) → CSV.
 */
export async function GET(request: Request) {
  const contexto = await exigirAdmin();
  if (!contexto.ok) {
    return new Response(contexto.error, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const despesas = await getDespesasParaAuditoria(
    lerFiltrosAuditoria(Object.fromEntries(searchParams)),
  );

  const cabecalho = [
    "Analista",
    "Data",
    "Tipo",
    "Origem",
    "Destino",
    "KM",
    "Valor (R$)",
    "Status",
  ];

  const linhas = despesas.map((d) => [
    d.usuario_nome,
    formatarData(d.data),
    labelTipo(d.tipo),
    d.origem,
    d.destino,
    String(d.quantidade_km).replace(".", ","),
    d.valor_calculado.toFixed(2).replace(".", ","),
    labelStatus(d.status),
  ]);

  const hoje = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
  }).format(new Date());

  return new Response(gerarCsv(cabecalho, linhas), {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="auditoria-${hoje}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
