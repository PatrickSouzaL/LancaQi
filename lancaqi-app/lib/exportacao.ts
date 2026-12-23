import "server-only";

import { unstable_rethrow } from "next/navigation";

import { somar } from "@/lib/agregacoes";
import { gerarCsv } from "@/lib/csv";
import { getFechamento } from "@/lib/data/dashboard";
import { exigirAdmin } from "@/lib/data/guards";
import { formatarData, labelStatus, labelTipo } from "@/lib/format";
import { periodoFechamento, type RecorteFechamento } from "@/lib/periodo";
import type { Despesa, ResumoFechamentoCliente } from "@/lib/types";

/**
 * O que as rotas de export (Fechamento e Auditoria) têm em comum: guarda, tratamento de
 * falha, cabeçalhos, nome do arquivo e recorte. Cada rota só monta o conteúdo.
 */

export interface ArquivoExportado {
  /** Início do nome, ex.: "resumo-analistas". */
  base: string;
  /** Recorte coberto, ex.: "2026-12-01_2026-12-15". */
  recorte: string;
  extensao: "csv" | "pdf" | "xlsx";
  /** MIME do conteúdo. */
  tipo: string;
  corpo: BodyInit;
}

/**
 * Responde um export autenticado (cookies de sessão). A URL traz em `empresa` a empresa
 * da tela de origem: se a ativa for outra, nada é gerado.
 */
export async function responderExport(
  request: Request,
  gerar: (params: URLSearchParams, empresaNome: string) => Promise<ArquivoExportado>,
): Promise<Response> {
  const params = new URL(request.url).searchParams;
  const empresa = params.get("empresa");
  try {
    const antes = await exigirAdmin(empresa);
    if (!antes.ok) return responderTexto(antes.error, antes.status);

    const arquivo = await gerar(params, antes.organizacaoNome);

    // As leituras resolvem a empresa ativa por conta própria. Se ela mudou durante a
    // geração, o conteúdo pode ser da outra empresa.
    const depois = await exigirAdmin(empresa);
    if (!depois.ok) return responderTexto(depois.error, depois.status);

    return new Response(arquivo.corpo, {
      status: 200,
      headers: {
        "Content-Type": arquivo.tipo,
        "Content-Disposition": `attachment; filename="${nomeArquivo(arquivo, antes.organizacaoNome)}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (erro) {
    // O redirect() das leituras também chega aqui e precisa seguir adiante.
    unstable_rethrow(erro);
    console.error(
      "responderExport: falha ao gerar o arquivo.",
      erro instanceof Error ? erro.message : erro,
    );
    return responderTexto(
      "Não foi possível gerar o arquivo. Tente novamente em instantes.",
      503,
    );
  }
}

function responderTexto(mensagem: string, status: number): Response {
  return new Response(mensagem, {
    status,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

/**
 * O nome da empresa é texto do usuário e vai para um header: só passam `a-z`, `0-9` e
 * hífen. Nome sem nenhum desses caracteres fica de fora.
 */
export function nomeArquivo(
  { base, recorte, extensao }: Pick<ArquivoExportado, "base" | "recorte" | "extensao">,
  empresa: string,
): string {
  const slug = empresa
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-/, "")
    .slice(0, 40)
    .replace(/-$/, "");
  return `${[base, slug, recorte].filter(Boolean).join("-")}.${extensao}`;
}

/** Recorte e dados do Fechamento pedidos na URL, de uma única leitura. */
export async function lerFechamento(params: URLSearchParams) {
  const recorte = periodoFechamento({
    periodo: params.get("periodo"),
    ref: params.get("ref"),
  });
  return { recorte, ...(await getFechamento(recorte)) };
}

/** Quais despesas entram no recorte, para quem recebe só o arquivo. */
export function descreverRecorte({ modo }: RecorteFechamento): string {
  switch (modo) {
    case "anterior":
      return "Somente despesas aprovadas do período (APROVADO + PAGO).";
    case "atrasadas":
      return "Despesas aprovadas de quinzenas anteriores, ainda não pagas.";
    case "atual":
      return "Despesas aprovadas, pendentes de pagamento.";
  }
}

/**
 * Clientes internos só entram com `internos=1`, como na tela. `omitido` é a soma do que
 * ficou de fora (`null` quando nada ficou), para o total poder ser conciliado.
 */
export function separarInternos(
  porCliente: ResumoFechamentoCliente[],
  params: URLSearchParams,
) {
  if (params.get("internos") === "1") return { resumo: porCliente, omitido: null };
  const internos = porCliente.filter((r) => r.interno);
  return {
    resumo: porCliente.filter((r) => !r.interno),
    omitido: internos.length > 0 ? totalizar(internos) : null,
  };
}

/** Linha de total de um resumo. */
export function totalizar(
  resumo: readonly {
    quantidadeLancamentos: number;
    totalKm: number;
    totalPendente: number;
  }[],
) {
  return {
    lancamentos: somar(resumo, (r) => r.quantidadeLancamentos),
    km: somar(resumo, (r) => r.totalKm),
    total: somar(resumo, (r) => r.totalPendente),
  };
}

/** Despesas por chave, na ordem de leitura. */
export function agruparDespesas(
  despesas: readonly Despesa[],
  chaveDe: (d: Despesa) => string,
): Map<string, Despesa[]> {
  const grupos = new Map<string, Despesa[]>();
  for (const d of despesas) {
    const chave = chaveDe(d);
    const grupo = grupos.get(chave);
    if (grupo) grupo.push(d);
    else grupos.set(chave, [d]);
  }
  return grupos;
}

export const MIME_CSV = "text/csv; charset=utf-8";

/** Uma linha por despesa. Números com vírgula decimal, para o Excel pt-BR reconhecer. */
export function gerarCsvDespesas(despesas: readonly Despesa[]): string {
  return gerarCsv(
    ["Analista", "Data", "Tipo", "Origem", "Destino", "KM", "Valor (R$)", "Status"],
    despesas.map((d) => [
      d.usuario_nome,
      formatarData(d.data),
      labelTipo(d.tipo),
      d.origem,
      d.destino,
      String(d.quantidade_km).replace(".", ","),
      d.valor_calculado.toFixed(2).replace(".", ","),
      labelStatus(d.status),
    ]),
  );
}
