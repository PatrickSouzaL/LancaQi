import AxeBuilder from "@axe-core/playwright";

import { datas, lancar, povoar } from "./cenario";
import { aviso, expect, linha, reais, test, titulo, type Page } from "./base";
import { percorrer, PUBLICOS, type Publico } from "./telas";

async function semViolacoes(page: Page, onde: string) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  const resumo = violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`);
  expect.soft(resumo, `axe em ${onde}`).toEqual([]);
}

for (const [aparelho, largura] of [["computador", 1280], ["celular", 360]] as const) {
  for (const publico of Object.keys(PUBLICOS) as Publico[]) {
    test(`axe sem violações nas telas de ${publico}, no ${aparelho}`, async ({ abrirComo, c }) => {
      test.slow();
      await povoar(c);
      await percorrer(abrirComo, c, publico, largura, semViolacoes);
    });
  }
}

test("axe sem violações com diálogos, painéis e listas abertos", async ({ abrirComo, c }) => {
  await povoar(c);
  const gestao = await abrirComo(c.olivia);
  await gestao.goto("/admin/aprovacoes");
  const alvo = linha(gestao, reais(18.4));
  for (const acao of ["Ver detalhes da despesa", "Aprovar despesa", "Negar despesa"]) {
    await alvo.getByRole("button", { name: acao }).click();
    await expect(gestao.getByRole("alertdialog")).toBeVisible();
    await semViolacoes(gestao, acao);
    await gestao.keyboard.press("Escape");
    // Fechar sem decidir devolve o foco ao botão.
    await expect(alvo.getByRole("button", { name: acao })).toBeFocused();
  }

  const analista = await abrirComo(c.ana);
  await analista.goto("/analista/historico");
  await linha(analista, reais(5.66)).getByRole("button", { name: /^Editar/ }).click();
  await expect(analista.getByRole("dialog")).toBeVisible();
  await semViolacoes(analista, "edição do lançamento");
  await analista.getByRole("combobox", { name: "Origem" }).click();
  await expect(analista.getByRole("listbox")).toBeVisible();
  await semViolacoes(analista, "lista de clientes");
});

test("o foco vai ao título quando a linha some na auditoria e no histórico", async ({ abrirComo, c }) => {
  await povoar(c);
  const { hoje } = datas();
  await lancar({ empresa: c.aurora, autor: c.ana, data: hoje, tipo: "OUTROS", valor: 61.1, descricao: "Extra" });
  await lancar({ empresa: c.aurora, autor: c.ana, data: hoje, tipo: "OUTROS", valor: 62.2, descricao: "Extra" });

  for (const [pessoa, rota, valor] of [[c.heitor, "/admin/auditoria", 61.1], [c.ana, "/analista/historico", 62.2]] as const) {
    const page = await abrirComo(pessoa);
    await page.goto(rota);
    const alvo = linha(page, reais(valor));
    await alvo.getByRole("button", { name: /^Excluir/ }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Excluir" }).click();
    await expect(aviso(page, "Despesa excluída.")).toBeVisible();
    await expect(alvo).toHaveCount(0);
    await expect(titulo(page), rota).toBeFocused();
  }
});
