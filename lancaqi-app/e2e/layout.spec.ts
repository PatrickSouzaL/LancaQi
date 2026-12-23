import { povoar } from "./cenario";
import { expect, test, type Page } from "./base";
import { percorrer, PUBLICOS, type Publico } from "./telas";

/** Largura que sobra para o lado, na página e dentro de cada tabela, que tem rolagem própria. */
const sobras = (page: Page) =>
  page.evaluate(() => {
    const raiz = document.documentElement;
    const tabelas = [...document.querySelectorAll<HTMLElement>('[data-slot="table-container"]')];
    return {
      pagina: raiz.scrollWidth - raiz.clientWidth,
      tabelas: tabelas.map((t) => t.scrollWidth - t.clientWidth),
    };
  });

/** Rola só na vertical: `scrollIntoView` esconderia o defeito rolando a tabela para o lado. */
async function centralizar(botao: ReturnType<Page["getByRole"]>) {
  await botao.evaluate((e) => {
    const { top } = e.getBoundingClientRect();
    window.scrollBy({ top: top - window.innerHeight / 2, behavior: "instant" });
  });
}

for (const largura of [360, 768, 1280, 1440]) {
  test.describe(`${largura} px`, () => {
    for (const publico of Object.keys(PUBLICOS) as Publico[]) {
      test(`nada rola para o lado nas telas de ${publico}`, async ({ abrirComo, c }) => {
        await povoar(c);
        await percorrer(abrirComo, c, publico, largura, async (page, rota) => {
          const { pagina, tabelas } = await sobras(page);
          expect.soft(pagina, `rolagem da página em ${rota}`).toBeLessThanOrEqual(0);
          for (const sobra of tabelas) {
            expect.soft(sobra, `rolagem de tabela em ${rota}`).toBeLessThanOrEqual(0);
          }
        });
      });
    }

    test("Aprovar e Negar aparecem inteiros em toda linha", async ({ abrirComo, c }) => {
      await povoar(c);
      const page = await abrirComo(c.heitor);
      await page.setViewportSize({ width: largura, height: 800 });
      await page.goto("/admin/aprovacoes");
      const linhas = page.locator("tbody").getByRole("row");
      await expect(linhas).toHaveCount(4);
      for (const linha of await linhas.all()) {
        for (const acao of ["Aprovar", "Negar"]) {
          const botao = linha.getByRole("button", { name: `${acao} despesa` });
          await centralizar(botao);
          await expect.soft(botao, `${acao} fora da tela`).toBeInViewport({ ratio: 0.99, timeout: 1000 });
        }
      }
    });
  });
}
