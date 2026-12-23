import assert from "node:assert/strict";
import { test } from "node:test";

import { escaparCampoCsv, gerarCsv } from "@/lib/csv";
import { gerarCsvDespesas, nomeArquivo, separarInternos } from "@/lib/exportacao";
import { nomeAbaSeguro } from "@/lib/xlsx";

import { despesa } from "@/tests/apoio";

test("CSV: texto que vira fórmula é neutralizado, número negativo não", () => {
  for (const ruim of ["=1+1", "+55", "-2+3", "@SOMA(A1)", "\tx", "\rx"]) {
    assert.ok(escaparCampoCsv(ruim).replace(/^"/, "").startsWith("'"), JSON.stringify(ruim));
  }
  assert.equal(escaparCampoCsv("-12,50"), "-12,50");
  assert.equal(escaparCampoCsv("Clínica = Vale"), "Clínica = Vale");
  // No Excel em inglês a vírgula separa colunas: sem aspas, "=1+2" viraria uma célula.
  assert.equal(escaparCampoCsv("A,=1+2,B"), '"A,=1+2,B"');
  assert.equal(escaparCampoCsv("12,50"), "12,50");
});

test("CSV: separador, aspas e quebra de linha não criam colunas nem linhas", () => {
  const csv = gerarCsv(["a", "b"], [['diz "oi"; tchau', "linha 1\nlinha 2"]]);
  assert.equal(csv, '\uFEFFa;b\r\n"diz ""oi""; tchau";"linha 1\nlinha 2"');
});

test("CSV de despesas usa vírgula decimal e o nome não injeta fórmula", () => {
  const [, linha] = gerarCsvDespesas([
    despesa({ usuario_nome: "=HYPERLINK(1)", quantidade_km: 8.75, valor_calculado: 10.5 }),
  ]).split("\r\n");
  assert.equal(
    linha,
    "'=HYPERLINK(1);10/12/2026;Carro;Escritório;Clínica Vale Verde;8,75;10,50;Aprovado",
  );
});

test("nome de arquivo leva só a-z, 0-9 e hífen da empresa", () => {
  const base = { base: "resumo", recorte: "2026-12-01_2026-12-15", extensao: "pdf" } as const;
  assert.equal(
    nomeArquivo(base, 'Ação & Cia"\r\nX-Evil: 1'),
    "resumo-acao-cia-x-evil-1-2026-12-01_2026-12-15.pdf",
  );
  assert.equal(nomeArquivo(base, "日本"), "resumo-2026-12-01_2026-12-15.pdf");
  assert.match(nomeArquivo(base, "a".repeat(200)), /^resumo-a{40}-2026/);
});

test("nome de aba: proibidos, limite de 31, repetição e nome reservado", () => {
  const usados = new Set<string>();
  assert.equal(nomeAbaSeguro("A/B:C*[D]?", usados), "A B C D");
  assert.equal(nomeAbaSeguro("a b c d", usados), "a b c d (2)");
  assert.equal(nomeAbaSeguro("'Sítio'", usados), "Sítio");
  assert.equal(nomeAbaSeguro("///", usados, "Cliente"), "Cliente");
  assert.notEqual(nomeAbaSeguro("History", usados).toLowerCase(), "history");
  const longo = nomeAbaSeguro("x".repeat(40), usados);
  assert.equal(longo.length, 31);
  assert.ok(nomeAbaSeguro("x".repeat(40), usados).length <= 31);
  // Corte no meio de um emoji não pode deixar meio caractere.
  assert.ok(nomeAbaSeguro("y".repeat(30) + "🚗", usados).isWellFormed());
});

test("clientes internos ocultos são declarados no total", () => {
  const linha = (id: string, interno: boolean, totalPendente: number) => ({
    cliente_id: id, cliente_nome: id, totalKm: 1.5, totalPendente, quantidadeLancamentos: 1, interno,
  });
  const lista = [linha("a", false, 10), linha("b", true, 0.1), linha("c", true, 0.2)];
  const oculto = separarInternos(lista, new URLSearchParams());
  assert.deepEqual(oculto.resumo.map((r) => r.cliente_id), ["a"]);
  assert.deepEqual(oculto.omitido, { lancamentos: 2, km: 3, total: 0.3 });
  assert.equal(separarInternos(lista, new URLSearchParams("internos=1")).omitido, null);
});
