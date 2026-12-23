import assert from "node:assert/strict";
import { test } from "node:test";

import {
  agruparPorDia,
  calcularKpis,
  distribuirPorTipo,
  resumirDoAnalista,
  resumirPorAnalista,
  resumirPorCliente,
  totalizarPorDia,
  variacaoPct,
} from "@/lib/agregacoes";
import { SEM_CLIENTE_ID } from "@/lib/clientes-fechamento";
import type { Cliente } from "@/lib/types";

import { despesa } from "@/tests/apoio";

test("variação não inventa percentual quando a base é zero", () => {
  assert.equal(variacaoPct(150, 100), 50);
  assert.equal(variacaoPct(100, 0), null);
  assert.equal(variacaoPct(0, 0), 0);
  assert.ok(Object.is(variacaoPct(99.99, 100), 0), "queda mínima não pode virar -0");
});

test("KPIs contam pessoas distintas e repassam a fila inteira", () => {
  const kpis = calcularKpis(
    [despesa(), despesa(), despesa({ usuario_id: "u2", valor_calculado: 0.1 })],
    [despesa({ valor_calculado: 24.1 })],
    { pendentes: 4, deQuinzenasAnteriores: 1 },
  );
  assert.deepEqual(kpis, {
    totalGasto: 24.1,
    variacaoGastoPct: 0,
    totalKm: 30,
    variacaoKmPct: 200,
    despesasPendentes: 4,
    pendentesAnteriores: 1,
    analistasAtivos: 2,
    variacaoAnalistas: 1,
  });
});

test("resumos por analista, cliente, tipo e dia somam o mesmo total", () => {
  const cliente = { id: "c1", nome: "Clínica Vale Verde", interno: false } as Cliente;
  const interno = { id: "c2", nome: "Matriz", interno: true } as Cliente;
  const lista = [
    despesa({ cliente_id: "c1", valor_calculado: 10.1 }),
    despesa({ cliente_id: "c2", valor_calculado: 20.2, usuario_id: "u2" }),
    despesa({ cliente_id: "removido", valor_calculado: 5.05, data: "2026-12-09" }),
    despesa({ tipo: "PEDAGIO", quantidade_km: 0, valor_calculado: 99.9 }),
  ];
  const total = (itens: number[]) => Math.round(itens.reduce((s, v) => s + v, 0) * 100) / 100;
  const porCliente = resumirPorCliente(lista, [cliente, interno]);

  assert.equal(total(resumirPorAnalista(lista).map((r) => r.totalPendente)), 135.25);
  assert.equal(total(porCliente.map((r) => r.totalPendente)), 135.25);
  assert.equal(total(distribuirPorTipo(lista).map((r) => r.valor)), 135.25);
  assert.equal(
    total(agruparPorDia(lista).flatMap((d) => [d.CARRO, d.MOTO, d.ESCRITORIO, d.DESPESA])),
    135.25,
  );

  // "Sem cliente" fecha a lista mesmo com o maior total.
  assert.equal(porCliente.at(-1)?.cliente_id, SEM_CLIENTE_ID);
  assert.equal(porCliente.find((r) => r.cliente_id === "c2")?.interno, true);
  assert.equal(porCliente.find((r) => r.cliente_id === "removido")?.cliente_nome, "Cliente removido");
});

test("analista: negada não entra em total nenhum, só na contagem", () => {
  const lista = [
    despesa({ status: "PENDENTE", valor_calculado: 10 }),
    despesa({ status: "APROVADO", valor_calculado: 20 }),
    despesa({ status: "PAGO", valor_calculado: 30 }),
    despesa({ status: "NEGADO", valor_calculado: 1000, data: "2026-12-11" }),
  ];
  assert.deepEqual(resumirDoAnalista(lista), {
    totalQuinzena: 60,
    totalPendente: 30,
    totalPago: 30,
    quantidade: 3,
    negadas: 1,
  });
  assert.deepEqual(totalizarPorDia(lista), [{ data: "2026-12-10", total: 60 }]);
});
