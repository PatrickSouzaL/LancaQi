import type { TipoDespesa } from "../lib/types";
import { datas, sql } from "./cenario";
import { expect, reais, test, type Page } from "./base";

interface Caso {
  tipo: TipoDespesa;
  categoria: "Deslocamento" | "Despesa";
  opcao: string;
  km?: string;
  valor?: string;
  /** Calculado à mão com as taxas da Aurora: 32,50 fixo, 0,45 moto e 0,65 carro. */
  esperado: number;
  cliente?: true;
  texto?: true;
}

const CASOS: Caso[] = [
  { tipo: "ESCRITORIO", categoria: "Deslocamento", opcao: "Escritório (presencial)", esperado: 32.5 },
  { tipo: "MOTO", categoria: "Deslocamento", opcao: "Cliente (moto)", km: "12.5", esperado: 5.63 },
  { tipo: "CARRO", categoria: "Deslocamento", opcao: "Cliente (carro)", km: "8.7", esperado: 5.66 },
  { tipo: "PEDAGIO", categoria: "Despesa", opcao: "Pedágio", valor: "18.4", esperado: 18.4, texto: true },
  { tipo: "ESTACIONAMENTO", categoria: "Despesa", opcao: "Estacionamento", valor: "25", esperado: 25, texto: true },
  { tipo: "ALIMENTACAO_EXTERNA", categoria: "Despesa", opcao: "Alimentação (externa)", valor: "42.35", esperado: 42.35 },
  { tipo: "ALMOCO_CLIENTE", categoria: "Despesa", opcao: "Almoço com cliente", valor: "134.9", esperado: 134.9, cliente: true },
  { tipo: "LICENCA_SOFTWARE", categoria: "Despesa", opcao: "Licença de software", valor: "1299.99", esperado: 1299.99 },
  { tipo: "EQUIPAMENTO", categoria: "Despesa", opcao: "Equipamento", valor: "0.01", esperado: 0.01 },
  { tipo: "HOSPEDAGEM", categoria: "Despesa", opcao: "Hospedagem", valor: "389.9", esperado: 389.9, cliente: true },
  { tipo: "PASSAGEM", categoria: "Despesa", opcao: "Passagem", valor: "1500", esperado: 1500, texto: true },
  { tipo: "OUTROS", categoria: "Despesa", opcao: "Outros", valor: "7.77", esperado: 7.77 },
];

async function escolherCliente(page: Page, campo: string | RegExp, nome: string) {
  await page.getByRole("combobox", { name: campo }).click();
  await page.getByLabel("Pesquisar cliente").fill(nome.slice(0, 6));
  await page.getByRole("option", { name: nome }).click();
  // A lista devolve o foco ao campo dela ao fechar. Digitar em outro antes disso perde teclas.
  await expect(page.getByRole("combobox", { name: campo })).toBeFocused();
}

async function escolherTipo(page: Page, categoria: string, opcao: string) {
  // O calendário abre com o foco no dia de hoje.
  const hoje = String(Number(datas().hoje.slice(8)));
  await page.getByRole("button", { name: "Data" }).click();
  await expect(page.locator("button[name=day]:focus")).toHaveText(hoje);
  await page.keyboard.press("Enter");
  await page.getByLabel("Categoria").click();
  await page.getByRole("option", { name: categoria, exact: true }).click();
  await page.getByLabel("Tipo").click();
  await page.getByRole("option", { name: opcao, exact: true }).click();
}

const doBanco = (autor: string) =>
  sql("SELECT *, valor_calculado::float AS valor, data::text AS dia FROM public.despesas WHERE usuario_id = $1", [autor]);

for (const caso of CASOS) {
  test(`${caso.tipo}: o valor gravado é o da prévia`, async ({ abrirComo, c }) => {
    const { padaria, mercado } = c.clientes;
    const page = await abrirComo(c.ana);
    await page.goto("/analista/lancamento");
    await escolherTipo(page, caso.categoria, caso.opcao);

    if (caso.km) {
      await escolherCliente(page, "Origem", padaria.nome);
      await escolherCliente(page, /^Cliente/, mercado.nome);
      await page.getByLabel("Quilometragem (KM)").fill(caso.km);
    }
    if (caso.texto) {
      await page.getByLabel("Origem (opcional)").fill("Centro");
      await page.getByLabel("Destino (opcional)").fill("Bairro Novo");
    }
    if (caso.cliente) await escolherCliente(page, /^Cliente/, padaria.nome);
    if (caso.valor) {
      await page.getByLabel("Valor (R$)").fill(caso.valor);
      await page.getByLabel("Descrição").fill(`Teste de ${caso.tipo}`);
    }

    await expect(page.getByText(reais(caso.esperado), { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Registrar Lançamento" }).click();
    await expect(page.getByRole("alertdialog", { name: "Adicionar outra despesa?" })).toBeVisible();

    expect(await doBanco(c.ana.id)).toEqual([
      expect.objectContaining({
        organizacao_id: c.aurora.id,
        tipo: caso.tipo,
        dia: datas().hoje,
        valor: caso.esperado,
        status: "PENDENTE",
        origem: caso.km ? padaria.nome : caso.texto ? "Centro" : null,
        destino: caso.km ? mercado.nome : caso.texto ? "Bairro Novo" : null,
        cliente_id: caso.km ? mercado.id : caso.cliente ? padaria.id : null,
      }),
    ]);

    await page.getByRole("button", { name: "Não, voltar" }).click();
    await expect(page).toHaveURL("/analista/dashboard");
  });
}

test('"1.500" é recusado no valor e na quilometragem, em vez de virar 1,50', async ({ abrirComo, c }) => {
  const page = await abrirComo(c.ana);
  await page.goto("/analista/lancamento");
  const mensagem = "Use no máximo duas casas decimais, sem ponto de milhar.";

  await escolherTipo(page, "Despesa", "Hospedagem");
  await page.getByLabel("Descrição").fill("Hotel");
  const valor = page.getByLabel("Valor (R$)");
  await valor.pressSequentially("1.500");
  await expect(valor).toHaveValue("1.500");
  await page.getByRole("button", { name: "Registrar Lançamento" }).click();
  await expect(page.getByRole("alert").filter({ hasText: mensagem })).toBeVisible();
  await expect(valor).toBeFocused();
  await expect(valor).toHaveAttribute("aria-invalid", "true");

  await page.getByLabel("Categoria").click();
  await page.getByRole("option", { name: "Deslocamento", exact: true }).click();
  await page.getByLabel("Tipo").click();
  await page.getByRole("option", { name: "Cliente (carro)" }).click();
  await escolherCliente(page, "Origem", c.clientes.padaria.nome);
  await escolherCliente(page, /^Cliente/, c.clientes.mercado.nome);
  const km = page.getByLabel("Quilometragem (KM)");
  await km.pressSequentially("1.500");
  await expect(km).toHaveValue("1.500");
  await page.getByRole("button", { name: "Registrar Lançamento" }).click();
  await expect(page.getByRole("alert").filter({ hasText: mensagem })).toBeVisible();
  await expect(km).toBeFocused();

  expect(await doBanco(c.ana.id)).toEqual([]);
});
