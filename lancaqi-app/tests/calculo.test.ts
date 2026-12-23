import assert from "node:assert/strict";
import { test } from "node:test";

import { arredondar, calcularPrevia, passaDeDuasCasas, valorPorKm } from "@/lib/calculo";
import { TIPOS_DESPESA } from "@/lib/despesas-tipos";
import { paraBusca } from "@/lib/format";

const TAXAS = { id: 1, valor_fixo_escritorio: 35, taxa_km_moto: 0.65, taxa_km_carro: 1.2 };

test("km × taxa arredonda o centavo como o banco, não como o ponto flutuante", () => {
  // Em ponto flutuante: 8.7 * 0.65 = 5.654999999999999, que viraria 5,65.
  assert.equal(valorPorKm(8.7, 0.65), 5.66);
  assert.equal(valorPorKm(1.1, 0.05), 0.06);
  assert.equal(valorPorKm(42.5, 1.2), 51);
  assert.equal(valorPorKm(0.01, 0.49), 0);
  assert.equal(valorPorKm(0.01, 0.5), 0.01);
});

test("cada tipo usa a própria regra e ignora o que não é dele", () => {
  assert.equal(calcularPrevia("ESCRITORIO", 999, TAXAS, 999), 35);
  assert.equal(calcularPrevia("MOTO", 10, TAXAS, 999), 6.5);
  assert.equal(calcularPrevia("CARRO", 10, TAXAS, 999), 12);
  for (const tipo of TIPOS_DESPESA) {
    assert.equal(calcularPrevia(tipo, 999, TAXAS, 18.6), 18.6, tipo);
  }
  assert.equal(calcularPrevia("PEDAGIO", 0, TAXAS), 0);
});

test("ponto de milhar não vira decimal: 1.500 é recusado, não lido como 1,50", () => {
  for (const texto of ["1.500", "1.50000", "1.23456", "12.345", "0.004"]) {
    assert.equal(passaDeDuasCasas(texto), true, texto);
  }
  for (const texto of ["1500", "1500.5", "1500.55", "8.7", "0.01", "99999999.99"]) {
    assert.equal(passaDeDuasCasas(texto), false, texto);
  }
});

test("busca ignora acento, maiúscula e espaço nas pontas", () => {
  assert.equal(paraBusca("  Clínica São João "), "clinica sao joao");
});

test("somas de centavos não carregam resíduo", () => {
  assert.equal(arredondar(0.1 + 0.2), 0.3);
  assert.equal(arredondar(1284.4 + 51 + 18.6 + 11.57), 1365.57);
});
