/**
 * Cálculo do valor de reembolso, usado na prévia do formulário e na Server Action.
 *
 * ⚠️ A prévia do navegador é só feedback visual: a action refaz a conta com as taxas da
 * empresa e o trigger `despesas_garantir_integridade` a refaz no banco. As três camadas
 * precisam dar o mesmo centavo: mudou aqui, mude o trigger.
 *
 *   ESCRITORIO         → valor_fixo_escritorio (km ignorado)
 *   MOTO               → km × taxa_km_moto
 *   CARRO              → km × taxa_km_carro
 *   demais (DESPESA)   → valor declarado pelo usuário (sem taxa)
 */
import { usaValorDeclarado } from "@/lib/despesas-tipos";
import type { ConfiguracoesTaxas, TipoDespesa } from "@/lib/types";

/** Maior valor aceito pelas colunas `numeric(10,2)` de valores, taxas e KM. */
export const VALOR_MAXIMO = 99_999_999.99;

/** Arredonda para centavos. */
export function arredondar(valor: number): number {
  return Math.round(valor * 100) / 100;
}

/**
 * O texto de um campo numérico tem mais de duas casas? Olha o texto, não o número: quem
 * digita "1.500" quer mil e quinhentos, e o campo entende 1,5.
 */
export function passaDeDuasCasas(texto: string): boolean {
  return /[.,]\d{3}/.test(texto) || arredondar(Number(texto)) !== Number(texto);
}

/**
 * KM × taxa com o arredondamento de `round(km * taxa, 2)` do Postgres. A conta é feita
 * em centésimos inteiros: 8,7 × 0,65 em ponto flutuante dá 5,654999… e viraria 5,65 em
 * vez de 5,66.
 */
export function valorPorKm(quantidadeKm: number, taxa: number): number {
  const centesimos = Math.round(quantidadeKm * 100) * Math.round(taxa * 100);
  return Math.round(centesimos / 100) / 100;
}

export function calcularPrevia(
  tipo: TipoDespesa,
  quantidadeKm: number,
  taxas: ConfiguracoesTaxas,
  valorDeclarado = 0,
): number {
  switch (tipo) {
    case "ESCRITORIO":
      return taxas.valor_fixo_escritorio;
    case "MOTO":
      return valorPorKm(quantidadeKm, taxas.taxa_km_moto);
    case "CARRO":
      return valorPorKm(quantidadeKm, taxas.taxa_km_carro);
    default:
      return usaValorDeclarado(tipo) ? arredondar(valorDeclarado) : 0;
  }
}
