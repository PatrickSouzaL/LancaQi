/**
 * Geração de CSV para os exports (Fechamento, Auditoria).
 *
 * Separador `;` e BOM (﻿) para o Excel pt-BR reconhecer acentuação e
 * colunas corretamente. Campos com separador/aspas/quebra são escapados.
 */

/**
 * Escapa um campo: aspas se contiver separador, aspas ou quebra de linha. A vírgula entra
 * porque é o separador do Excel em inglês: sem aspas, `A,=1+2` viraria duas células, e a
 * segunda seria fórmula. Número com vírgula decimal fica sem aspas.
 *
 * Texto iniciado por `=`, `+`, `-`, `@`, tab ou CR seria executado como fórmula ao
 * abrir a planilha (CWE-1236): recebe um apóstrofo na frente. Origem, destino e nome
 * são digitados por usuários. Número puro (ex.: `-12,50`) não é fórmula e passa intacto.
 */
export function escaparCampoCsv(bruto: string): string {
  const formula = /^[=+\-@\t\r]/.test(bruto) && !/^-\d+(,\d+)?$/.test(bruto);
  const valor = formula ? `'${bruto}` : bruto;
  if (/[";\r\n]/.test(valor) || (valor.includes(",") && !/^-?\d+,\d+$/.test(valor))) {
    return `"${valor.replace(/"/g, '""')}"`;
  }
  return valor;
}

/** Monta o conteúdo CSV (com BOM) a partir do cabeçalho e das linhas. */
export function gerarCsv(cabecalho: string[], linhas: string[][]): string {
  const corpo = [cabecalho, ...linhas]
    .map((campos) => campos.map(escaparCampoCsv).join(";"))
    .join("\r\n");
  return `﻿${corpo}`;
}
