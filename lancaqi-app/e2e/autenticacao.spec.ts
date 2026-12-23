import { criarPessoa, SENHA, sql } from "./cenario";
import { expect, test, titulo, type Page } from "./base";

const NOVA_SENHA = "Outra-ficticia-2";

async function entrarPelaTela(page: Page, email: string, senha: string) {
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha", { exact: true }).fill(senha);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
}

/** Caminho do link no último e-mail, no formato do modelo configurado no Supabase. */
async function linkDoEmail(email: string, tipo: "signup" | "recovery") {
  const linhas = await sql<{ token_hash: string }>(
    "SELECT token_hash FROM auth.emails WHERE email = $1 AND tipo = $2 ORDER BY id DESC LIMIT 1",
    [email, tipo],
  );
  expect(linhas, `e-mail de ${tipo}`).toHaveLength(1);
  return `/auth/confirm?token_hash=${linhas[0].token_hash}&type=${tipo}`;
}

test.describe("login", () => {
  test("leva cada papel à sua área e respeita a página pedida", async ({ page, abrirComo, c }) => {
    await page.goto("/login");
    await entrarPelaTela(page, c.heitor.email, SENHA);
    await expect(page).toHaveURL("/admin/dashboard");

    const analista = await abrirComo(null);
    await analista.goto("/analista/historico");
    await expect(analista).toHaveURL(/\/login\?redirectTo=%2Fanalista%2Fhistorico$/);
    await entrarPelaTela(analista, c.ana.email, SENHA);
    await expect(analista).toHaveURL("/analista/historico");

    // Analista que digita o endereço da gestão volta para a própria área.
    await analista.goto("/admin/aprovacoes");
    await expect(analista).toHaveURL("/analista/dashboard");
  });

  test("recusa com a mesma mensagem para senha errada e conta inexistente", async ({ page, c }) => {
    const mensagem = "E-mail ou senha incorretos, ou e-mail ainda não confirmado.";
    await page.goto("/login");
    for (const email of [c.ana.email, `ninguem.${c.sufixo}@exemplo.test`]) {
      await entrarPelaTela(page, email, "senha-errada");
      const alerta = page.getByRole("alert").filter({ hasText: mensagem });
      await expect(alerta).toBeFocused();
      await expect(page.getByLabel("E-mail")).toHaveValue(email);
    }
    await expect(page).toHaveURL("/login");
  });
});

test("cadastro: só entra depois de confirmar, e o link vale uma vez", async ({ page, c }) => {
  const email = `nova.${c.sufixo}@exemplo.test`;
  await page.goto("/cadastro");
  await page.getByLabel("Nome").fill("Nina Rocha");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha", { exact: true }).fill(SENHA);
  await page.getByLabel("Confirmar senha").fill(SENHA);
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(titulo(page)).toHaveText("Confira seu e-mail");
  await expect(titulo(page)).toBeFocused();

  await page.goto("/login");
  await entrarPelaTela(page, email, SENHA);
  await expect(page.getByRole("alert").filter({ hasText: "ainda não confirmado" })).toBeVisible();

  const link = await linkDoEmail(email, "signup");
  // Um verificador de links só abre a página: não pode gastar o link.
  await page.request.get(link);
  await page.goto(link);
  await page.getByRole("button", { name: "Confirmar e-mail" }).click();
  await expect(page).toHaveURL("/onboarding");

  const empresa = `Ateliê Novo ${c.sufixo}`;
  await page.getByLabel("Nome da empresa").fill(empresa);
  await page.getByRole("button", { name: "Criar empresa" }).click();
  await expect(page).toHaveURL("/admin/dashboard");
  const [vinculo] = await sql(
    `SELECT m.role, o.nome FROM public.membros_organizacao m JOIN public.organizacoes o ON o.id = m.organizacao_id
     JOIN public.usuarios u ON u.id = m.usuario_id WHERE u.email = $1`,
    [email],
  );
  expect(vinculo).toEqual({ role: "OWNER", nome: empresa });

  await page.goto(link);
  await page.getByRole("button", { name: "Confirmar e-mail" }).click();
  await expect(page).toHaveURL("/login?error=link_invalido");
});

test("cadastro com e-mail que já tem conta mostra a mesma tela e não envia nada", async ({ page, c }) => {
  await page.goto("/cadastro");
  await page.getByLabel("Nome").fill("Alguém");
  await page.getByLabel("E-mail").fill(c.ana.email);
  await page.getByLabel("Senha", { exact: true }).fill(NOVA_SENHA);
  await page.getByLabel("Confirmar senha").fill(NOVA_SENHA);
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(titulo(page)).toHaveText("Confira seu e-mail");
  expect(await sql("SELECT 1 FROM auth.emails WHERE email = $1", [c.ana.email])).toHaveLength(0);
});

test("recuperação: troca a senha e derruba as outras sessões", async ({ page, abrirComo, c }) => {
  const outroAparelho = await abrirComo(c.ana);
  await outroAparelho.goto("/analista/dashboard");
  await expect(titulo(outroAparelho)).toBeVisible();

  await page.goto("/login");
  await page.getByRole("link", { name: "Esqueci minha senha" }).click();
  // As duas telas têm "E-mail": sem esperar, o preenchimento cairia no login.
  await expect(titulo(page)).toHaveText("Recuperar senha");
  await page.getByLabel("E-mail").fill(c.ana.email);
  await page.getByRole("button", { name: "Enviar link" }).click();
  await expect(titulo(page)).toHaveText("Confira seu e-mail");

  await page.goto(await linkDoEmail(c.ana.email, "recovery"));
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page).toHaveURL("/redefinir-senha");

  await page.getByLabel("Nova senha", { exact: true }).fill("curta");
  await page.getByLabel("Confirmar nova senha").fill("curta");
  await page.getByRole("button", { name: "Salvar nova senha" }).click();
  await expect(page.getByLabel("Nova senha", { exact: true })).toBeFocused();
  await expect(page.getByText(/^Faltou na senha:/)).toBeVisible();

  await page.getByLabel("Nova senha", { exact: true }).fill(NOVA_SENHA);
  await page.getByLabel("Confirmar nova senha").fill(NOVA_SENHA);
  await page.getByRole("button", { name: "Salvar nova senha" }).click();
  await expect(page).toHaveURL("/analista/dashboard");

  await outroAparelho.reload();
  await expect(outroAparelho).toHaveURL(/\/login/);
  await entrarPelaTela(outroAparelho, c.ana.email, SENHA);
  await expect(outroAparelho.getByRole("alert").filter({ hasText: "incorretos" })).toBeVisible();
  await entrarPelaTela(outroAparelho, c.ana.email, NOVA_SENHA);
  await expect(outroAparelho).toHaveURL("/analista/dashboard");
});

test("recuperação de conta inexistente mostra a mesma tela", async ({ page, c }) => {
  const email = `ninguem.${c.sufixo}@exemplo.test`;
  await page.goto("/esqueci-senha");
  await page.getByLabel("E-mail").fill(email);
  await page.getByRole("button", { name: "Enviar link" }).click();
  await expect(titulo(page)).toHaveText("Confira seu e-mail");
  expect(await sql("SELECT 1 FROM auth.emails WHERE email = $1", [email])).toHaveLength(0);
});

test("sair encerra a sessão na gestão, no analista e no onboarding", async ({ abrirComo, c }) => {
  const semEmpresa = await criarPessoa("Sem Empresa", `sem.${c.sufixo}@exemplo.test`);

  const gestao = await abrirComo(c.heitor);
  await gestao.goto("/admin/dashboard");
  await gestao.getByRole("button", { name: new RegExp(c.heitor.nome) }).click();
  await gestao.getByRole("menuitem", { name: "Sair" }).click();

  const analista = await abrirComo(c.ana);
  await analista.goto("/analista/dashboard");
  await analista.getByRole("button", { name: `Conta de ${c.ana.nome}` }).click();
  await analista.getByRole("menuitem", { name: "Sair" }).click();

  const onboarding = await abrirComo(semEmpresa);
  await onboarding.goto("/onboarding");
  await onboarding.getByRole("button", { name: "Sair" }).click();

  for (const [page, area] of [[gestao, "/admin/dashboard"], [analista, "/analista/dashboard"], [onboarding, "/onboarding"]] as const) {
    await expect(page).toHaveURL("/login");
    await page.goto(area);
    await expect(page).toHaveURL(/\/login\?redirectTo=/);
  }
});
