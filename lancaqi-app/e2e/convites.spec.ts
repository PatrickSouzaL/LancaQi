import { criarPessoa, SENHA, sql } from "./cenario";
import { aviso, expect, linha, test, titulo, type Page } from "./base";

/** Gera o convite pela tela da equipe e devolve o link, que só aparece nessa hora. */
async function convidar(gestao: Page, email: string, papel?: "Administrador") {
  await gestao.goto("/admin/equipe");
  await gestao.getByLabel("E-mail").fill(email);
  if (papel) {
    await gestao.getByLabel("Papel").click();
    await gestao.getByRole("option", { name: papel }).click();
  }
  await gestao.getByRole("button", { name: "Gerar convite" }).click();
  const campo = gestao.getByLabel("Link do convite");
  await expect(campo).toHaveValue(/\/convite\/[\w-]{43}$/);
  return campo.inputValue();
}

const papeis = (email: string) =>
  sql<{ nome: string; role: string }>(
    `SELECT o.nome, m.role FROM public.membros_organizacao m JOIN public.organizacoes o ON o.id = m.organizacao_id
     JOIN public.usuarios u ON u.id = m.usuario_id WHERE u.email = $1 AND m.ativo`,
    [email],
  );

test("aceitar: quem não tem conta se cadastra pelo link e cai na empresa", async ({ page, abrirComo, c }) => {
  const email = `convidada.${c.sufixo}@exemplo.test`;
  const link = await convidar(await abrirComo(c.heitor), email);

  await page.goto(link);
  await expect(page).toHaveURL(/\/login\?redirectTo=%2Fconvite%2F/);
  await page.getByRole("link", { name: "Criar conta" }).click();
  await page.getByLabel("Nome").fill("Íris Convidada");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha", { exact: true }).fill(SENHA);
  await page.getByLabel("Confirmar senha").fill(SENHA);
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(titulo(page)).toHaveText("Confira seu e-mail");

  const [{ token_hash }] = await sql<{ token_hash: string }>("SELECT token_hash FROM auth.emails WHERE email = $1", [email]);
  await page.goto(`/auth/confirm?token_hash=${token_hash}&type=signup`);
  await page.getByRole("button", { name: "Confirmar e-mail" }).click();
  // O convite esperou a confirmação do e-mail.
  await expect(titulo(page)).toHaveText(`Entrar em ${c.aurora.nome}`);
  expect(await papeis(email)).toEqual([]);

  await page.getByRole("button", { name: "Aceitar convite" }).click();
  await expect(page).toHaveURL("/analista/dashboard");
  expect(await papeis(email)).toEqual([{ nome: c.aurora.nome, role: "ANALISTA" }]);
});

test("reusar: o link aceito não serve de novo", async ({ abrirComo, c }) => {
  const convidado = await criarPessoa("Rui Convidado", `rui.${c.sufixo}@exemplo.test`);
  const link = await convidar(await abrirComo(c.olivia), convidado.email, "Administrador");

  const page = await abrirComo(convidado);
  await page.goto(link);
  await page.getByRole("button", { name: "Aceitar convite" }).click();
  await expect(page).toHaveURL("/admin/dashboard");
  expect(await papeis(convidado.email)).toEqual([{ nome: c.aurora.nome, role: "ADMIN" }]);

  await page.goto(link);
  await expect(titulo(page)).toHaveText("Convite indisponível");
  await expect(page.getByRole("button", { name: "Aceitar convite" })).toHaveCount(0);
});

test("outro e-mail: a página não diz de qual empresa é e o convite continua valendo", async ({ abrirComo, c }) => {
  const convidado = await criarPessoa("Rui Convidado", `rui.${c.sufixo}@exemplo.test`);
  const link = await convidar(await abrirComo(c.heitor), convidado.email);

  const intruso = await abrirComo(c.caio);
  await intruso.goto(link);
  await expect(titulo(intruso)).toHaveText("Convite para outro e-mail");
  await expect(intruso.getByRole("main")).not.toContainText(c.aurora.nome);
  await expect(intruso.getByRole("button", { name: "Aceitar convite" })).toHaveCount(0);
  expect(await papeis(c.caio.email)).toEqual([{ nome: c.boreal.nome, role: "ANALISTA" }]);

  const certo = await abrirComo(convidado);
  await certo.goto(link);
  await expect(certo.getByRole("button", { name: "Aceitar convite" })).toBeVisible();
});

test("revogar: o link para de valer, mesmo com a página do convite já aberta", async ({ abrirComo, c }) => {
  const convidado = await criarPessoa("Rui Convidado", `rui.${c.sufixo}@exemplo.test`);
  const gestao = await abrirComo(c.heitor);
  const link = await convidar(gestao, convidado.email);
  const page = await abrirComo(convidado);
  await page.goto(link);
  await expect(page.getByRole("button", { name: "Aceitar convite" })).toBeVisible();

  await linha(gestao, convidado.email).getByRole("button", { name: `Revogar ${convidado.email}` }).click();
  await gestao.getByRole("alertdialog").getByRole("button", { name: "Revogar" }).click();
  await expect(aviso(gestao, "Convite revogado.")).toBeVisible();
  await expect(linha(gestao, convidado.email)).toHaveCount(0);
  await expect(titulo(gestao)).toBeFocused();

  await page.getByRole("button", { name: "Aceitar convite" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Convite inválido, expirado ou já utilizado." })).toBeVisible();
  await page.reload();
  await expect(titulo(page)).toHaveText("Convite indisponível");
  expect(await papeis(convidado.email)).toEqual([]);
});
