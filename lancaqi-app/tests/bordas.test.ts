import assert from "node:assert/strict";
import { test } from "node:test";

import {
  agruparPorDia, distribuirPorTipo, resumirPorAnalista, resumirPorCliente, totalizarPorDia,
} from "@/lib/agregacoes";
import { lerFiltrosAuditoria } from "@/lib/auditoria-filtros";
import { destinoPosLogin } from "@/lib/auth/destino";
import type { Acesso } from "@/lib/auth/perfil";
import { ConfirmacaoSchema, RedefinirSchema } from "@/lib/auth/schemas";
import { erroDaSenha } from "@/lib/auth/senha";
import { calcularPrevia, VALOR_MAXIMO, valorPorKm } from "@/lib/calculo";
import { SEM_CLIENTE_ID } from "@/lib/clientes-fechamento";
import { escaparCampoCsv } from "@/lib/csv";
import { addDias, limitesDataDespesa } from "@/lib/datas";
import { agruparDespesas, descreverRecorte, gerarCsvDespesas, separarInternos } from "@/lib/exportacao";
import { periodoFechamento, quinzenaDe, resolverPeriodoDashboard } from "@/lib/periodo";
import type { Cliente } from "@/lib/types";
import { despesa, em } from "@/tests/apoio";

const faixa = (p: { inicio: string; fim: string }) => [p.inicio, p.fim];

test("taxa com resíduo de ponto flutuante não perde um centavo por km", () => {
  // 1.15 * 100 = 114.99999999999999
  assert.equal(valorPorKm(10, 1.15), 11.5);
  assert.equal(valorPorKm(100, 0.29), 29);
});

test("prévia: valor declarado sai em centavos e o teto é o da coluna numeric(10,2)", () => {
  const taxas = { id: 1, valor_fixo_escritorio: 35, taxa_km_moto: 0.65, taxa_km_carro: 1.2 };
  assert.equal(calcularPrevia("OUTROS", 0, taxas, 18.605), 18.61);
  assert.equal(VALOR_MAXIMO, 99_999_999.99);
});

test("edição: o limite de um ano atrás vale em qualquer dia do mês", () => {
  assert.equal(limitesDataDespesa("2026-12-31").minEdicao, "2025-12-31");
  assert.equal(addDias("0999-12-31", 1), "1000-01-01");
});

test("rótulo da quinzena usa o mês certo nos doze meses", () => {
  const meses = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  meses.forEach((mes, i) => {
    assert.equal(quinzenaDe(`2026-${String(i + 1).padStart(2, "0")}-01`).rotulo, `1–15 ${mes} 2026`);
  });
});

test("fechamento: nome do arquivo, título e piso das atrasadas", () => {
  em("2026-12-20T10:00:00", () => {
    const atual = periodoFechamento({});
    const anterior = periodoFechamento({ periodo: "anterior" });
    const atrasadas = periodoFechamento({ periodo: "atrasadas" });
    assert.equal(atual.arquivo, "2026-12-16_2026-12-31");
    assert.equal(anterior.arquivo, "2026-12-01_2026-12-15-com-pagas");
    assert.equal(atrasadas.arquivo, "atrasadas-ate-2026-11-30");
    assert.equal(atrasadas.titulo, "Aprovadas até 30 nov 2026");
    assert.equal(atrasadas.periodo.inicio, "2000-01-01");
    assert.match(descreverRecorte(anterior), /PAGO/);
    assert.match(descreverRecorte(atrasadas), /quinzenas anteriores/);
    assert.match(descreverRecorte(atual), /pendentes de pagamento/);
  });
});

test("dashboard: mês anterior traz o mês inteiro e compara com o mês antes dele", () => {
  em("2027-01-18T10:00:00", () => {
    const r = resolverPeriodoDashboard({ period: "mes-anterior" });
    assert.equal(r.chave, "mes-anterior");
    assert.deepEqual(faixa(r.periodo), ["2026-12-01", "2026-12-31"]);
    assert.deepEqual(faixa(r.periodoAnterior), ["2026-11-01", "2026-11-30"]);
  });
});

test("dashboard: um dia só, faixa futura demais, seletor pela metade e base curta", () => {
  em("2026-12-18T10:00:00", () => {
    const dia = resolverPeriodoDashboard({ period: "custom", from: "2026-11-10", to: "2026-11-10" });
    assert.deepEqual([faixa(dia.periodo), faixa(dia.periodoAnterior)], [["2026-11-10", "2026-11-10"], ["2026-11-09", "2026-11-09"]]);
    assert.equal(resolverPeriodoDashboard({ from: "2026-11-01", to: "9999-12-31" }).chave, "atual");
    const meio = resolverPeriodoDashboard({ period: "custom", from: "2026-11-10" });
    assert.deepEqual([meio.chave, meio.from, meio.to], ["custom", "2026-11-10", null]);
  });
  // Dia 14 de março: a quinzena anterior (16 a 28 de fevereiro) só tem 13 dias, e a base
  // não pode avançar sobre março.
  em("2027-03-14T10:00:00", () => {
    assert.deepEqual(faixa(resolverPeriodoDashboard({}).periodoAnterior), ["2027-02-16", "2027-02-28"]);
  });
  // Último dia da quinzena: compara com a anterior inteira.
  em("2027-01-15T10:00:00", () => {
    assert.deepEqual(faixa(resolverPeriodoDashboard({}).periodoAnterior), ["2026-12-16", "2026-12-31"]);
  });
});

test("resumos: ordem, quantidade, KM e linhas zeradas", () => {
  const cliente = { id: "c1", nome: "A", interno: false } as Cliente;
  const lista = [
    despesa({ valor_calculado: 999, data: "2026-12-12" }), // sem cliente, primeira e maior
    despesa({ cliente_id: "c1", usuario_id: "u2", valor_calculado: 5, quantidade_km: 1.5, data: "2026-12-11" }),
    despesa({ cliente_id: "c1", usuario_id: "u2", valor_calculado: 6, quantidade_km: 2.5, data: "2026-12-10" }),
    despesa({ cliente_id: "removido", usuario_id: "u3", valor_calculado: 20, data: "2026-12-09" }),
    despesa({ tipo: "OUTROS", usuario_id: "u4", valor_calculado: 0, data: "2026-12-08" }),
  ];
  const analistas = resumirPorAnalista(lista);
  assert.deepEqual(analistas.map((r) => r.usuario_id), ["u1", "u3", "u2", "u4"]);
  const u2 = analistas.find((r) => r.usuario_id === "u2");
  assert.deepEqual([u2?.quantidadeLancamentos, u2?.totalKm, u2?.totalPendente], [2, 4, 11]);

  const clientes = resumirPorCliente(lista, [cliente]);
  assert.deepEqual(clientes.map((r) => r.cliente_id), ["removido", "c1", SEM_CLIENTE_ID]);
  // Cliente removido não é interno: sairia do relatório sem aviso.
  assert.equal(clientes[0].interno, false);

  assert.deepEqual(distribuirPorTipo(lista).map((d) => d.tipo), ["CARRO"]);
  const dias = ["2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11", "2026-12-12"];
  assert.deepEqual(agruparPorDia(lista).map((d) => d.data), dias);
  assert.deepEqual(totalizarPorDia(lista).map((d) => d.data), dias);
});

test("relatório por pessoa mantém todas as despesas do grupo, na ordem", () => {
  const [a, b, c] = [despesa(), despesa({ usuario_id: "u2" }), despesa()];
  const grupos = agruparDespesas([a, b, c], (d) => d.usuario_id);
  assert.deepEqual(grupos.get("u1")?.map((d) => d.id), [a.id, c.id]);
  assert.deepEqual(grupos.get("u2")?.map((d) => d.id), [b.id]);
});

test("CSV: o cabeçalho nomeia a coluna certa e CR sozinho não quebra a linha", () => {
  const [cabecalho] = gerarCsvDespesas([]).split("\r\n");
  assert.equal(cabecalho, "\uFEFFAnalista;Data;Tipo;Origem;Destino;KM;Valor (R$);Status");
  assert.equal(escaparCampoCsv("a\rb"), '"a\rb"');
});

test("internos só entram com o valor exato que a tela envia", () => {
  const linha = { cliente_id: "b", cliente_nome: "b", totalKm: 1, totalPendente: 1, quantidadeLancamentos: 1, interno: true };
  assert.deepEqual(separarInternos([linha], new URLSearchParams("internos=0")).resumo, []);
});

test("auditoria: data final inexistente também é descartada", () => {
  assert.equal(lerFiltrosAuditoria({ ate: "2026-02-31" }).dataFim, undefined);
});

test("falha ao ler o acesso volta ao login, não convida a criar empresa", () => {
  assert.equal(destinoPosLogin({ estado: "erro" } as Acesso), "/login?error=auth_callback");
});

test("senha com exatamente 12 caracteres serve; link de confirmação aceita os três tipos", () => {
  assert.equal(erroDaSenha("Aa1!aaaaaaaa"), null);
  for (const type of ["signup", "email", "recovery"]) {
    assert.ok(ConfirmacaoSchema.safeParse({ token_hash: "x", type }).success, type);
  }
});

test("redefinir senha exige confirmação igual, mesmo com senha forte", () => {
  const senha = "Rota-Segura-2026";
  assert.ok(RedefinirSchema.safeParse({ senha, confirmacao: senha }).success);
  assert.ok(!RedefinirSchema.safeParse({ senha, confirmacao: "Outra-Senha-2026" }).success);
});
