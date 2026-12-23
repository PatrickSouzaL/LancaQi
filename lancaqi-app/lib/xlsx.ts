/**
 * Utilitários compartilhados dos exports em XLSX (Fechamento por analista e por
 * cliente). Centraliza o MIME, os formatos numéricos e o saneamento de nomes de
 * aba para os dois routes não divergirem.
 */

export const MIME_XLSX =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/** Formato de moeda (BRL) para células numéricas. */
export const FMT_BRL = '"R$" #,##0.00';
/** Formato de KM. Duas casas, como a coluna guarda: arredondar esconderia a conta. */
export const FMT_KM = "#,##0.00";

/** Máximo de caracteres que o Excel aceita em uma célula. */
const MAX_CELULA = 32_767;

/**
 * Texto digitado por usuário, pronto para uma célula. U+FFFE e U+FFFF não existem em XML
 * (o exceljs só tira os controles) e texto acima do limite também faz o Excel acusar
 * arquivo corrompido.
 */
export function textoCelula(texto: string): string {
  return texto
    .replace(/[\uFFFE\uFFFF]/g, "")
    .slice(0, MAX_CELULA)
    .replace(/[\uD800-\uDBFF]$/, "");
}

/**
 * Corta em `max` unidades UTF-16 (o limite do Excel) sem partir um emoji ao meio e tira
 * apóstrofos e espaços das pontas, que o Excel recusa em nome de aba.
 */
function cortarNomeAba(nome: string, max: number): string {
  return nome
    .slice(0, max)
    .replace(/[\uD800-\uDBFF]$/, "")
    .replace(/^['\s]+|['\s]+$/g, "");
}

/**
 * Sanitiza um nome de aba do Excel: remove os caracteres proibidos
 * (`\ / ? * [ ] :` e controles), colapsa espaços, limita a 31 chars e garante
 * unicidade (sufixo numérico). "History" é nome reservado e também ganha sufixo.
 * `usados` deve conter os nomes já usados em minúsculas.
 */
export function nomeAbaSeguro(
  nome: string,
  usados: Set<string>,
  fallback = "Item",
): string {
  const limpo = nome
    .normalize("NFC")
    .replace(/[\\/?*[\]:\p{Cc}\uFFFE\uFFFF]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
  const base = cortarNomeAba(limpo, 31) || fallback;

  let candidato = base;
  let n = 2;
  while (
    candidato.toLowerCase() === "history" ||
    usados.has(candidato.toLowerCase())
  ) {
    const sufixo = ` (${n})`;
    candidato = `${cortarNomeAba(base, 31 - sufixo.length)}${sufixo}`;
    n += 1;
  }
  usados.add(candidato.toLowerCase());
  return candidato;
}
