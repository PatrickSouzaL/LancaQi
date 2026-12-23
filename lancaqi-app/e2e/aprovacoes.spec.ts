import { addDias } from "../lib/datas";
import { datas, lancar, povoar, sql } from "./cenario";
import { aviso, expect, linha, reais, test, titulo, type Page } from "./base";

const despesa = async (id: string) =>
  (
    await sql(
      `SELECT d.status, d.valor_calculado::float AS valor, d.motivo_negacao AS motivo, u.nome AS decisor,
         (SELECT array_agg(a.acao || COALESCE(': ' || a.motivo, '')) FROM public.despesas_aprovacoes a
          WHERE a.despesa_id = d.id) AS trilha
       FROM public.despesas d LEFT JOIN public.usuarios u ON u.id = d.aprovador_id WHERE d.id = $1`,
      [id],
    )
  )[0];

const confirmar = (page: Page, botao: string) =>
  page.getByRole("alertdialog").getByRole("button", { name: botao, exact: true }).click();

test("aprovar: grava decisão e trilha, tira a linha e leva o foco ao título", async ({ abrirComo, c }) => {
  const ids = await povoar(c);
  const page = await abrirComo(c.heitor);
  await page.goto("/admin/aprovacoes");
  const alvo = linha(page, c.ana.nome, reais(5.66));
  await alvo.getByRole("button", { name: "Aprovar despesa" }).click();
  await expect(page.getByRole("alertdialog")).toContainText(reais(5.66));
  await confirmar(page, "Aprovar");

  await expect(aviso(page, "Despesa aprovada.")).toBeVisible();
  await expect(alvo).toHaveCount(0);
  await expect(titulo(page)).toBeFocused();
  expect(await despesa(ids.pendenteAna)).toEqual({
    status: "APROVADO", valor: 5.66, motivo: null, decisor: c.heitor.nome, trilha: ["APROVADA"],
  });
});

test("negar: exige motivo, e o analista o lê no histórico", async ({ abrirComo, c }) => {
  const ids = await povoar(c);
  const page = await abrirComo(c.olivia);
  await page.goto("/admin/aprovacoes");
  const alvo = linha(page, c.bruno.nome, reais(18.4));
  await alvo.getByRole("button", { name: "Negar despesa" }).click();
  await confirmar(page, "Negar despesa");
  const motivo = page.getByLabel("Motivo da negação");
  await expect(motivo).toBeFocused();
  await expect(page.getByRole("alertdialog")).toContainText("Informe o motivo da negação.");

  const texto = "Faltou o <b>recibo</b>.";
  await motivo.fill(texto);
  await confirmar(page, "Negar despesa");
  await expect(aviso(page, "Despesa negada.")).toBeVisible();
  await expect(alvo).toHaveCount(0);
  await expect(titulo(page)).toBeFocused();
  expect(await despesa(ids.pendenteBruno)).toMatchObject({ status: "NEGADO", motivo: texto, trilha: [`NEGADA: ${texto}`] });

  const analista = await abrirComo(c.bruno);
  await analista.goto("/analista/historico");
  await linha(analista, "Estacionamento", "Negado").getByRole("button", { name: /^Ver motivo/ }).click();
  await expect(analista.getByRole("alertdialog")).toContainText(texto);
});

test("lote: aprova só as marcadas, e o cabeçalho distingue parte de todas", async ({ abrirComo, c }) => {
  const ids = await povoar(c);
  const page = await abrirComo(c.heitor);
  await page.goto("/admin/aprovacoes");
  const todas = page.getByRole("checkbox", { name: "Selecionar todas" });
  const aprovar = page.getByRole("button", { name: "Aprovar selecionadas" });
  await expect(aprovar).toBeDisabled();

  await linha(page, reais(5.66)).getByRole("checkbox").click();
  await linha(page, reais(18.4)).getByRole("checkbox").click();
  await expect(todas).toHaveAttribute("aria-checked", "mixed");
  await expect(page.getByText(`2 selecionadas (${reais(24.06)})`)).toBeVisible();
  await aprovar.click();
  await expect(aviso(page, "2 despesas aprovadas.")).toBeVisible();
  await expect(titulo(page)).toBeFocused();

  for (const id of [ids.pendenteAna, ids.pendenteBruno]) {
    expect(await despesa(id)).toMatchObject({ status: "APROVADO", trilha: ["APROVADA"] });
  }
  expect(await despesa(ids.pendenteAnterior)).toMatchObject({ status: "PENDENTE", trilha: null });

  await todas.click();
  await expect(todas).toHaveAttribute("aria-checked", "true");
  await aprovar.click();
  await expect(page.getByText("Nenhuma despesa pendente de aprovação.")).toBeVisible();
  // A da outra empresa dela não entrou no "todas".
  expect(await despesa(ids.borealPendente)).toMatchObject({ status: "PENDENTE" });
});

/** O analista muda a própria despesa pela tela dele, com a fila do gestor já aberta. */
async function editar(analista: Page, valorAtual: number, mudar: (painel: Page) => Promise<void>) {
  await analista.goto("/analista/historico");
  await linha(analista, reais(valorAtual)).getByRole("button", { name: /^Editar/ }).click();
  await mudar(analista);
  await analista.getByRole("button", { name: "Salvar Alterações" }).click();
  await expect(aviso(analista, "Despesa atualizada.")).toBeVisible();
}

const diaDoMes = (iso: string) => String(Number(iso.slice(8)));

const mudarValor = async (p: Page) => p.getByLabel("Valor (R$)").fill("900");

/** De hoje para ontem, pelo teclado: só a data muda. */
const mudarData = async (p: Page) => {
  await p.getByRole("dialog").getByRole("button", { name: "Data" }).click();
  const { hoje } = datas();
  const focado = p.locator("button[name=day]:focus");
  await expect(focado).toHaveText(diaDoMes(hoje));
  await p.keyboard.press("ArrowLeft");
  await expect(focado).toHaveText(diaDoMes(addDias(hoje, -1)));
  await p.keyboard.press("Enter");
};

for (const [oQue, mudar] of [["valor", mudarValor], ["data", mudarData]] as const) {
  test(`${oQue} mudou em outra sessão: a aprovação é recusada, uma a uma e em lote`, async ({ abrirComo, c }) => {
    const { hoje } = datas();
    const base = { empresa: c.aurora, autor: c.ana, data: hoje, tipo: "OUTROS", descricao: "Compra" } as const;
    const uma = await lancar({ ...base, valor: 31.1 });
    const emLote = await lancar({ ...base, valor: 32.2 });
    const intacta = await lancar({ ...base, valor: 33.3 });

    const gestao = await abrirComo(c.heitor);
    await gestao.goto("/admin/aprovacoes");
    await linha(gestao, reais(31.1)).getByRole("button", { name: "Aprovar despesa" }).click();

    const analista = await abrirComo(c.ana);
    await editar(analista, 31.1, mudar);
    await confirmar(gestao, "Aprovar");
    await expect(aviso(gestao, "A despesa mudou ou já foi decidida.")).toBeVisible();
    expect(await despesa(uma)).toMatchObject({ status: "PENDENTE", trilha: null });

    await linha(gestao, reais(32.2)).getByRole("checkbox").click();
    await linha(gestao, reais(33.3)).getByRole("checkbox").click();
    await editar(analista, 32.2, mudar);
    await gestao.getByRole("button", { name: "Aprovar selecionadas" }).click();
    await expect(aviso(gestao, "Aprovadas: 1 de 2 despesas.")).toBeVisible();
    expect(await despesa(emLote)).toMatchObject({ status: "PENDENTE", trilha: null });
    expect(await despesa(intacta)).toMatchObject({ status: "APROVADO", trilha: ["APROVADA"] });
  });
}
