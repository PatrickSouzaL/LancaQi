import { Workbook } from "exceljs";

import { MAX_LINHAS } from "./ambiente/constantes";
import { datas, lancarMuitas, povoar, sql, type Empresa } from "./cenario";
import { aviso, expect, linha, reais, test, type Page } from "./base";

/** Baixa pelo link da tela e devolve o conteúdo. */
export async function baixar(page: Page, link: ReturnType<Page["getByRole"]>) {
  const [download] = await Promise.all([page.waitForEvent("download"), link.click()]);
  const partes: Buffer[] = [];
  for await (const parte of await download.createReadStream()) partes.push(parte as Buffer);
  return { nome: download.suggestedFilename(), conteudo: Buffer.concat(partes) };
}

/** Linhas do CSV, sem o cabeçalho. Nenhum texto do cenário tem o separador. */
const linhasCsv = (conteudo: Buffer) =>
  conteudo.toString("utf8").trim().split("\r\n").slice(1).map((l) => l.split(";"));

/** Soma em centavos inteiros: em ponto flutuante a comparação esconderia ou inventaria diferença. */
const somarCsv = (linhas: string[][]) =>
  linhas.reduce((soma, campos) => soma + Number(campos[6].replace(",", "")), 0);

async function totalNoBanco(empresa: Empresa, status: string[], inicio: string, fim: string) {
  const [r] = await sql<{ linhas: number; centavos: number }>(
    `SELECT count(*)::int AS linhas, COALESCE(sum(valor_calculado) * 100, 0)::int AS centavos FROM public.despesas
     WHERE organizacao_id = $1 AND status = ANY($2) AND data BETWEEN $3 AND $4`,
    [empresa.id, status, inicio, fim],
  );
  return r;
}

const FIM = "2100-01-01";

test("pagar em lote: marca só as escolhidas, e cada arquivo soma o mesmo que o banco", async ({ abrirComo, c }) => {
  const ids = await povoar(c);
  const { inicioAtual } = datas();
  const page = await abrirComo(c.heitor);
  await page.goto("/admin/fechamento");

  const antes = await totalNoBanco(c.aurora, ["APROVADO"], inicioAtual, FIM);
  expect(antes).toEqual({ linhas: 2, centavos: 14053 });

  const csv = linhasCsv((await baixar(page, page.getByRole("link", { name: "Exportar CSV" }))).conteudo);
  expect({ linhas: csv.length, centavos: somarCsv(csv) }).toEqual(antes);

  for (const [indice, base] of ["resumo-analistas", "resumo-clientes"].entries()) {
    const arquivo = await baixar(page, page.getByRole("link", { name: "Exportar Excel" }).nth(indice));
    expect(arquivo.nome).toContain(base);
    const planilha = new Workbook();
    await planilha.xlsx.load(arquivo.conteudo as unknown as ArrayBuffer);
    const resumo = planilha.worksheets[0];
    let total = Number.NaN;
    resumo.eachRow((l) => {
      if (l.getCell(1).value === "Total") total = Number(l.getCell(resumo.columnCount).value);
    });
    expect(Math.round(total * 100), base).toBe(antes.centavos);

    const pdf = await baixar(page, page.getByRole("link", { name: "Exportar PDF" }).nth(indice));
    expect(pdf.nome).toMatch(/\.pdf$/);
    expect(pdf.conteudo.subarray(0, 5).toString()).toBe("%PDF-");
  }

  const pagar = page.getByRole("button", { name: "Marcar como pagas" });
  await expect(pagar).toBeDisabled();
  await linha(page, reais(134.9)).getByRole("checkbox").click();
  await pagar.click();
  const dialogo = page.getByRole("alertdialog", { name: "Marcar 1 despesa como paga?" });
  await expect(dialogo).toContainText(reais(134.9));
  await dialogo.getByRole("button", { name: "Marcar como pagas" }).click();
  await expect(aviso(page, "1 despesa marcada como paga.")).toBeVisible();
  await expect(page.getByText("Despesas Aprovadas", { exact: true })).toBeFocused();

  const situacao = await sql<{ id: string; status: string }>("SELECT id, status FROM public.despesas WHERE organizacao_id = $1", [c.aurora.id]);
  const statusDe = Object.fromEntries(situacao.map((d) => [d.id, d.status]));
  expect(statusDe[ids.aprovadaBruno]).toBe("PAGO");
  expect(statusDe[ids.aprovadaAna]).toBe("APROVADO");
  expect(statusDe[ids.pendenteAna]).toBe("PENDENTE");

  const depois = linhasCsv((await baixar(page, page.getByRole("link", { name: "Exportar CSV" }))).conteudo);
  expect(somarCsv(depois)).toBe(563);
});

test("quinzena anterior traz as pagas, e atrasadas só o que falta pagar", async ({ abrirComo, c }) => {
  await povoar(c);
  const page = await abrirComo(c.heitor);
  for (const [aba, centavos] of [["Quinzena anterior", 23745], [/^Atrasadas/, 9620]] as const) {
    await page.goto("/admin/fechamento");
    await page.getByRole("navigation", { name: "Período do fechamento" }).getByRole("link", { name: aba }).click();
    await expect(page.getByRole("link", { name: aba, exact: true }).first()).toHaveAttribute("aria-current", "page");
    const csv = linhasCsv((await baixar(page, page.getByRole("link", { name: "Exportar CSV" }))).conteudo);
    expect(somarCsv(csv), String(aba)).toBe(centavos);
  }
});

test(`mais de ${MAX_LINHAS} despesas: tela, arquivo e pagamento cobrem todas`, async ({ abrirComo, c }) => {
  test.slow();
  const quantas = MAX_LINHAS + 205;
  const { hoje, inicioAtual } = datas();
  await lancarMuitas(c.aurora, c.ana, hoje, quantas);
  const banco = await totalNoBanco(c.aurora, ["APROVADO"], inicioAtual, FIM);
  expect(banco.linhas).toBe(quantas);
  const total = reais(banco.centavos / 100);

  const page = await abrirComo(c.heitor);
  await page.goto("/admin/fechamento");
  await expect(page.getByText(`${quantas} aprovadas`)).toBeVisible();
  await expect(page.getByText(`Mostrando 100 de ${quantas}.`)).toBeVisible();

  const csv = linhasCsv((await baixar(page, page.getByRole("link", { name: "Exportar CSV" }))).conteudo);
  expect({ linhas: csv.length, centavos: somarCsv(csv) }).toEqual(banco);

  await page.getByRole("checkbox", { name: "Selecionar todas" }).click();
  await page.getByRole("button", { name: "Marcar como pagas" }).click();
  const dialogo = page.getByRole("alertdialog", { name: `Marcar ${quantas} despesas como pagas?` });
  await expect(dialogo).toContainText(total);
  await dialogo.getByRole("button", { name: "Marcar como pagas" }).click();
  await expect(aviso(page, `${quantas} despesas marcadas como pagas.`)).toBeVisible({ timeout: 30_000 });
  expect(await totalNoBanco(c.aurora, ["PAGO"], inicioAtual, FIM)).toEqual(banco);
});
