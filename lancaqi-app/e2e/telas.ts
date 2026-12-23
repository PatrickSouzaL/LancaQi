import type { Cenario, Pessoa } from "./cenario";
import type { Page } from "./base";

/** Todas as telas do app, por quem as abre. Usado nos testes de layout e de acessibilidade. */
const PUBLICAS = ["/", "/login", "/cadastro", "/esqueci-senha", "/login?error=link_invalido", "/nao-existe"];
const DA_GESTAO = [
  "/admin/dashboard",
  "/admin/lancamento",
  "/admin/aprovacoes",
  "/admin/auditoria",
  "/admin/clientes",
  "/admin/equipe",
  "/admin/fechamento",
  "/admin/fechamento?periodo=anterior",
  "/admin/fechamento?periodo=atrasadas",
  "/admin/configuracoes",
  "/onboarding",
  `/convite/${"x".repeat(43)}`,
];
const DO_ANALISTA = ["/analista/dashboard", "/analista/historico", "/analista/lancamento"];

export const PUBLICOS = {
  visitante: { rotas: PUBLICAS, quem: () => null },
  gestão: { rotas: DA_GESTAO, quem: (c: Cenario) => c.olivia },
  analista: { rotas: DO_ANALISTA, quem: (c: Cenario) => c.bruno },
};
export type Publico = keyof typeof PUBLICOS;

/** Percorre as telas de um público, com a sessão dele. */
export async function percorrer(
  abrirComo: (pessoa: Pessoa | null) => Promise<Page>,
  c: Cenario,
  publico: Publico,
  largura: number,
  conferir: (page: Page, rota: string) => Promise<void>,
) {
  const { rotas, quem } = PUBLICOS[publico];
  const page = await abrirComo(quem(c));
  await page.setViewportSize({ width: largura, height: 800 });
  for (const rota of rotas) {
    await page.goto(rota);
    await page.getByRole("heading", { level: 1 }).first().waitFor();
    await conferir(page, rota);
  }
}
