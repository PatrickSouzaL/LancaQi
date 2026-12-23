import assert from "node:assert/strict";
import { test } from "node:test";

import { addDias, hojeISO, limitesDataDespesa } from "@/lib/datas";
import {
  isoDate,
  mesAnterior,
  periodoFechamento,
  quinzenaAnterior,
  quinzenaAtual,
  quinzenaDe,
  resolverPeriodoDashboard,
  ultimosDias,
} from "@/lib/periodo";
import { em } from "@/tests/apoio";

const faixa = (p: { inicio: string; fim: string }) => [p.inicio, p.fim];

test("quinzena: 1 a 15 e 16 ao fim do mês, com fevereiro e bissexto", () => {
  assert.deepEqual(faixa(quinzenaDe("2026-12-15")), ["2026-12-01", "2026-12-15"]);
  assert.deepEqual(faixa(quinzenaDe("2026-12-16")), ["2026-12-16", "2026-12-31"]);
  assert.deepEqual(faixa(quinzenaDe("2027-02-28")), ["2027-02-16", "2027-02-28"]);
  assert.deepEqual(faixa(quinzenaDe("2028-02-16")), ["2028-02-16", "2028-02-29"]);
  assert.equal(quinzenaDe("2026-06-20").rotulo, "16–30 jun 2026");
});

test("quinzena e mês anteriores atravessam o ano", () => {
  assert.deepEqual(faixa(quinzenaAnterior(quinzenaDe("2027-01-10"))), ["2026-12-16", "2026-12-31"]);
  assert.deepEqual(faixa(quinzenaAnterior(quinzenaDe("2027-01-20"))), ["2027-01-01", "2027-01-15"]);
  assert.deepEqual(faixa(mesAnterior("2027-01-10")), ["2026-12-01", "2026-12-31"]);
});

test("hoje é o dia de São Paulo, não o de Londres", () => {
  // 23h30 em Brasília já é o dia seguinte em UTC.
  em("2026-12-15T23:30:00", () => {
    assert.equal(hojeISO(), "2026-12-15");
    assert.deepEqual(faixa(quinzenaAtual()), ["2026-12-01", "2026-12-15"]);
  });
  em("2026-12-16T00:00:01", () => {
    assert.deepEqual(faixa(quinzenaAtual()), ["2026-12-16", "2026-12-31"]);
  });
});

test("soma de dias atravessa mês, ano e bissexto", () => {
  assert.equal(addDias("2026-12-31", 1), "2027-01-01");
  assert.equal(addDias("2028-03-01", -1), "2028-02-29");
  assert.deepEqual(faixa(ultimosDias(7, "2027-01-03")), ["2026-12-28", "2027-01-03"]);
});

test("isoDate recusa data que não existe", () => {
  for (const ok of ["2026-12-31", "2028-02-29"]) assert.ok(isoDate.safeParse(ok).success, ok);
  for (const ruim of ["2026-02-31", "2027-02-29", "2026-13-01", "2026-1-1", "31/12/2026", "", null, 5, ["2026-12-01"]]) {
    assert.ok(!isoDate.safeParse(ruim).success, String(ruim));
  }
});

test("lançamento aceita hoje e os três dias anteriores; edição, até um ano", () => {
  assert.deepEqual(limitesDataDespesa("2027-01-02"), {
    hoje: "2027-01-02",
    minCriacao: "2026-12-30",
    minEdicao: "2026-01-02",
  });
  // 29 de fevereiro não existe no ano anterior.
  assert.equal(limitesDataDespesa("2028-02-29").minEdicao, "2027-02-28");
});

test("fechamento: os três recortes cobrem o tempo sem buraco nem sobreposição", () => {
  em("2026-12-20T10:00:00", () => {
    const atual = periodoFechamento({});
    const anterior = periodoFechamento({ periodo: "anterior" });
    const atrasadas = periodoFechamento({ periodo: "atrasadas" });
    assert.deepEqual(faixa(atual.periodo), ["2026-12-16", "2026-12-31"]);
    assert.deepEqual(faixa(anterior.periodo), ["2026-12-01", "2026-12-15"]);
    assert.equal(atrasadas.periodo.fim, "2026-11-30");
    assert.equal(addDias(atrasadas.periodo.fim, 1), anterior.periodo.inicio);
    assert.equal(addDias(anterior.periodo.fim, 1), atual.periodo.inicio);
    assert.deepEqual([atual, anterior, atrasadas].map((r) => r.incluirPagas), [false, true, false]);
  });
});

test("fechamento: o link de export mantém o recorte depois da virada da quinzena", () => {
  for (const periodo of ["atual", "anterior", "atrasadas"]) {
    const naTela = em("2026-12-31T23:50:00", () => periodoFechamento({ periodo }));
    const noDownload = em("2027-01-01T00:10:00", () =>
      periodoFechamento(Object.fromEntries(new URLSearchParams(naTela.query))),
    );
    assert.deepEqual(noDownload, naTela, periodo);
  }
});

test("fechamento: parâmetro inválido cai na quinzena atual", () => {
  em("2026-12-20T10:00:00", () => {
    for (const params of [{ periodo: "tudo" }, { ref: "2026-02-31" }, { ref: ["2026-01-01"] }, { periodo: ["anterior"] }]) {
      assert.deepEqual(faixa(periodoFechamento(params).periodo), ["2026-12-16", "2026-12-31"]);
    }
  });
});

test("dashboard: compara dias decorridos com o mesmo número de dias da base", () => {
  em("2026-12-18T10:00:00", () => {
    const r = resolverPeriodoDashboard({});
    assert.deepEqual(faixa(r.periodo), ["2026-12-16", "2026-12-31"]);
    assert.deepEqual(faixa(r.periodoAnterior), ["2026-12-01", "2026-12-03"]);
  });
  // Período encerrado se compara com a base inteira.
  em("2026-12-18T10:00:00", () => {
    const r = resolverPeriodoDashboard({ period: "anterior" });
    assert.deepEqual(faixa(r.periodoAnterior), ["2026-11-16", "2026-11-30"]);
  });
});

test("dashboard: intervalo personalizado só vale completo, ordenado e em faixa real", () => {
  em("2026-12-18T10:00:00", () => {
    const ok = resolverPeriodoDashboard({ period: "custom", from: "2026-11-01", to: "2026-11-10" });
    assert.deepEqual([ok.chave, ...faixa(ok.periodo)], ["custom", "2026-11-01", "2026-11-10"]);
    assert.deepEqual(faixa(ok.periodoAnterior), ["2026-10-22", "2026-10-31"]);

    const quinzena = ["2026-12-16", "2026-12-31"];
    for (const params of [
      { period: "custom", from: "2026-11-10", to: "2026-11-01" },
      { period: "custom", from: "2026-11-10" },
      { period: "custom", from: "0001-01-01", to: "9999-12-31" },
      { period: ["anterior", "custom"] },
    ]) {
      assert.deepEqual(faixa(resolverPeriodoDashboard(params).periodo), quinzena, JSON.stringify(params));
    }
  });
});
