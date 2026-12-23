import { povoar, sql } from "./cenario";
import { expect, reais, test, titulo } from "./base";

const TELAS = ["dashboard", "aprovacoes", "auditoria", "clientes", "equipe", "fechamento", "lancamento"];
const EXPORTS = [
  "auditoria/export",
  "fechamento/export",
  "fechamento/export/analistas",
  "fechamento/export/analistas/pdf",
  "fechamento/export/clientes",
  "fechamento/export/clientes/pdf",
];

/** Tudo o que só existe na Boreal. Vale para o HTML inteiro, inclusive os dados embutidos. */
const DA_BOREAL = (nomes: string[]) => [...nomes, "Livraria Lua", "Rota Boreal", "Garagem Boreal", "7777.71", "8888.82", "7.777,71", "8.888,82"];

test("gestor de uma empresa não vê nem exporta dados da outra", async ({ abrirComo, c }) => {
  await povoar(c);
  const page = await abrirComo(c.heitor);
  const proibidos = DA_BOREAL([c.boreal.nome, c.boreal.id, c.caio.nome, c.caio.email]);

  for (const tela of TELAS) {
    const resposta = await page.goto(`/admin/${tela}`);
    const html = await resposta!.text();
    for (const texto of proibidos) expect(html.includes(texto), `${texto} em ${tela}`).toBe(false);
  }

  for (const rota of EXPORTS) {
    // Pedir a outra empresa é recusado, e o arquivo da própria não traz nada dela.
    const alheia = await page.request.get(`/admin/${rota}?empresa=${c.boreal.id}`);
    expect(alheia.status(), rota).toBe(409);
    const propria = await page.request.get(`/admin/${rota}?empresa=${c.aurora.id}`);
    expect(propria.status(), rota).toBe(200);
  }
  const csv = await (await page.request.get(`/admin/auditoria/export?empresa=${c.aurora.id}`)).text();
  expect(csv).toContain(c.ana.nome);
  for (const texto of proibidos) expect(csv).not.toContain(texto);
});

test("quem gere as duas só vê a empresa ativa, e a tela antiga não exporta depois da troca", async ({ abrirComo, c }) => {
  await povoar(c);
  const page = await abrirComo(c.olivia);
  const antiga = await page.context().newPage();
  await antiga.goto("/admin/auditoria");
  const linkAntigo = await antiga.getByRole("link", { name: "Exportar CSV" }).getAttribute("href");

  for (const tela of TELAS) {
    const html = await (await page.goto(`/admin/${tela}`))!.text();
    // O nome da outra empresa aparece no menu de troca; os dados dela, não.
    for (const texto of DA_BOREAL([c.caio.nome, c.caio.email])) {
      expect(html.includes(texto), `${texto} em ${tela}`).toBe(false);
    }
  }

  await page.getByRole("button", { name: new RegExp(c.olivia.nome) }).click();
  await page.getByRole("menuitem", { name: `Trocar para ${c.boreal.nome}` }).click();
  await expect(page.getByLabel("Menu lateral")).toContainText(c.boreal.nome);
  await expect(page).toHaveURL("/admin/dashboard");

  await page.goto("/admin/auditoria");
  await expect(page.getByRole("table")).toContainText(reais(7777.71));
  await expect(page.getByRole("table")).not.toContainText(c.ana.nome);
  const csv = await (await page.request.get(`/admin/auditoria/export?empresa=${c.boreal.id}`)).text();
  expect(csv).toContain("7777,71");
  expect(csv).not.toContain(c.ana.nome);

  expect((await page.request.get(linkAntigo!)).status()).toBe(409);
});

test("analista só vê o que lançou e não alcança a gestão nem os exports", async ({ abrirComo, c }) => {
  await povoar(c);
  const page = await abrirComo(c.ana);
  for (const tela of ["dashboard", "historico"]) {
    const html = await (await page.goto(`/analista/${tela}`))!.text();
    await expect(titulo(page)).toBeVisible();
    for (const texto of [c.bruno.nome, "134.9", "12345.67", ...DA_BOREAL([c.caio.nome])]) {
      expect(html.includes(texto), `${texto} em ${tela}`).toBe(false);
    }
  }
  for (const rota of EXPORTS) {
    expect((await page.request.get(`/admin/${rota}?empresa=${c.aurora.id}`)).status(), rota).toBe(403);
  }
  for (const tela of TELAS) {
    await page.goto(`/admin/${tela}`);
    await expect(page, tela).toHaveURL("/analista/dashboard");
  }
});

test("despesa de outra empresa não muda nem com o id dela na requisição", async ({ abrirComo, c }) => {
  const ids = await povoar(c);
  const page = await abrirComo(c.heitor);
  await page.goto("/admin/aprovacoes");
  // Reenvia a aprovação da própria tela, trocando a despesa pela da Boreal.
  await page.route("**/admin/aprovacoes", async (rota) => {
    const corpo = rota.request().postData();
    if (!corpo?.includes(ids.pendenteAna)) return rota.continue();
    await rota.continue({
      postData: corpo.replace(ids.pendenteAna, ids.borealPendente).replace("5.66", "7777.71"),
    });
  });
  await page.getByRole("row").filter({ hasText: reais(5.66) }).getByRole("button", { name: "Aprovar despesa" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Aprovar", exact: true }).click();
  await expect(page.locator("[data-sonner-toast]")).toContainText("A despesa mudou ou já foi decidida.");
  const linhas = await sql("SELECT status FROM public.despesas WHERE id = ANY($1)", [[ids.pendenteAna, ids.borealPendente]]);
  expect(linhas).toEqual([{ status: "PENDENTE" }, { status: "PENDENTE" }]);
});
