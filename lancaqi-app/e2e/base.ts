import { test as basico, expect, type BrowserContext, type Page } from "@playwright/test";
import { createServerClient } from "@supabase/ssr";

import { CHAVE_ANONIMA, URL_APP, URL_SUPABASE } from "./ambiente/constantes";
import { criarCenario, SENHA, type Cenario, type Pessoa } from "./cenario";

export { expect };
export type { Page };

/** Defeitos que não aparecem como falha de nenhum passo: exceção na página, CSP e hidratação. */
const DEFEITO = /Content Security Policy|hydrat|Minified React error/i;

function vigiar(contexto: BrowserContext, defeitos: string[]) {
  contexto.on("weberror", (e) => defeitos.push(String(e.error())));
  contexto.on("console", (m) => {
    if (m.type() === "error" && DEFEITO.test(m.text())) defeitos.push(m.text());
  });
}

/** Abre a sessão sem passar pela tela, que tem testes próprios. Os cookies são os do `@supabase/ssr`. */
export async function autenticar(contexto: BrowserContext, pessoa: Pessoa) {
  const jar = new Map<string, string>();
  const supabase = createServerClient(URL_SUPABASE, CHAVE_ANONIMA, {
    cookies: {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: (novos) => novos.forEach(({ name, value }) => jar.set(name, value)),
    },
  });
  const { error } = await supabase.auth.signInWithPassword({ email: pessoa.email, password: SENHA });
  if (error) throw error;
  await contexto.addCookies([...jar].map(([name, value]) => ({ name, value, url: URL_APP })));
}

interface Recursos {
  /** Empresas e pessoas só deste teste. */
  c: Cenario;
  /** Outra pessoa, ou a mesma em outro aparelho: contexto separado, já com sessão. */
  abrirComo: (pessoa: Pessoa | null) => Promise<Page>;
}

export const test = basico.extend<Recursos & { vigia: string[] }>({
  // O Playwright exige desestruturar o primeiro argumento, mesmo sem usar nada dele.
  c: async ({}, usar) => usar(await criarCenario()),

  vigia: [
    async ({ context }, usar) => {
      const defeitos: string[] = [];
      vigiar(context, defeitos);
      await usar(defeitos);
      expect(defeitos, "erros no console ou na página").toEqual([]);
    },
    { auto: true },
  ],

  abrirComo: async ({ browser, vigia }, usar) => {
    const contextos: BrowserContext[] = [];
    await usar(async (pessoa) => {
      const contexto = await browser.newContext();
      contextos.push(contexto);
      vigiar(contexto, vigia);
      if (pessoa) await autenticar(contexto, pessoa);
      return contexto.newPage();
    });
    for (const contexto of contextos) await contexto.close();
  },
});

export const reais = (valor: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(valor);

/** Aviso flutuante (Sonner). */
export const aviso = (page: Page, texto: string | RegExp) =>
  page.locator("[data-sonner-toast]").filter({ hasText: texto });

export const titulo = (page: Page) => page.getByRole("heading", { level: 1 });

/** Linha de tabela que contém todos os textos. */
export function linha(page: Page, ...textos: string[]) {
  return textos.reduce(
    (l, texto) => l.filter({ hasText: texto }),
    page.locator("tbody").getByRole("row"),
  );
}
