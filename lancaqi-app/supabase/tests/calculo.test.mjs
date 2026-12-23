/**
 * A prévia da tela (`lib/calculo.ts`) e o trigger `despesas_garantir_integridade` fazem a
 * mesma conta em linguagens diferentes. Este teste grava despesas e compara os centavos.
 */
import "../../tests/alias.mjs";

import assert from "node:assert/strict";
import { before, test } from "node:test";

import { como, ID, orgInicial, prepararBanco, sql } from "./apoio.mjs";

const { calcularPrevia } = await import("../../lib/calculo.ts");

before(prepararBanco);

test("prévia e trigger chegam ao mesmo centavo", async () => {
  const org = await orgInicial();
  // KMs que o ponto flutuante arredonda para o lado errado, e uma varredura regular.
  const kms = [8.7, 1.1, 0.01, 0.3, 17.85, 1234.55, 99999.99];
  for (let i = 1; i <= 300; i++) kms.push(Math.round(i * 137.37) / 100);

  for (const [moto, carro] of [[0.65, 1.2], [0.05, 0.33], [1.15, 2.675]]) {
    await sql(`UPDATE public.configuracoes_taxas SET taxa_km_moto = ${moto}, taxa_km_carro = ${carro} WHERE organizacao_id = '${org}'`);
    const [t] = await sql(`SELECT * FROM public.configuracoes_taxas WHERE organizacao_id = '${org}'`);
    const taxas = {
      id: t.id,
      valor_fixo_escritorio: Number(t.valor_fixo_escritorio),
      taxa_km_moto: Number(t.taxa_km_moto),
      taxa_km_carro: Number(t.taxa_km_carro),
    };
    for (const tipo of ["MOTO", "CARRO"]) {
      const linhas = kms.map((km) => `('${ID.ana}', '${org}', '2026-12-20', '${tipo}', ${km}, 1)`);
      const { rows } = await como(
        "ana",
        `INSERT INTO public.despesas (usuario_id, organizacao_id, data, tipo, quantidade_km, valor_calculado)
         VALUES ${linhas} RETURNING quantidade_km, valor_calculado`,
      );
      assert.equal(rows.length, kms.length);
      for (const r of rows) {
        const km = Number(r.quantidade_km);
        assert.equal(Number(r.valor_calculado), calcularPrevia(tipo, km, taxas), `${tipo} ${km} km`);
      }
    }
  }
});
