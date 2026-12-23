import assert from "node:assert/strict";
import { test } from "node:test";

import { destinoPosLogin, destinoSeguro, rotaComConvite } from "@/lib/auth/destino";
import { mensagemErroLogin } from "@/lib/auth/mensagens";
import type { Acesso } from "@/lib/auth/perfil";
import { CadastroSchema, ConfirmacaoSchema, EntrarSchema, RedefinirSchema } from "@/lib/auth/schemas";
import { erroDaSenha, REGRAS_SENHA } from "@/lib/auth/senha";
import { caminhoDeConvite, rotaConvite, tokenDoTexto, tokenValido } from "@/lib/convites";

const TOKEN = "aB3_-".repeat(8) + "xyz";
const CONVITE = rotaConvite(TOKEN);

test("destino nunca sai do app nem da área do papel", () => {
  const externos = [
    "https://mal.test", "//mal.test", "/\\mal.test", "\\/mal.test", "/\t/mal.test", "/\n/mal.test",
    "javascript:alert(1)", "admin", "", null, undefined,
    "/administrador", "/admin@mal.test", "/admin/../analista", "/admin/%2e%2e/onboarding", "/login", "/",
  ];
  for (const next of externos) {
    assert.equal(destinoSeguro(next, "ADMIN"), "/admin/dashboard", JSON.stringify(next));
  }
  assert.equal(destinoSeguro("/admin/auditoria?tipo=MOTO#x", "OWNER"), "/admin/auditoria?tipo=MOTO");
  assert.equal(destinoSeguro("/admin/equipe", "ANALISTA"), "/analista/dashboard");
  assert.equal(destinoSeguro("/analista/historico", "ANALISTA"), "/analista/historico");
});

test("após o login, convite vale para qualquer conta; o resto depende do acesso", () => {
  const ok = {
    estado: "ok",
    organizacoes: [{ id: "o1", nome: "Aurora", papel: "ANALISTA" }],
  } as unknown as Acesso;
  const semEmpresa = { estado: "sem_empresa" } as Acesso;

  assert.equal(destinoPosLogin(ok, CONVITE), CONVITE);
  assert.equal(destinoPosLogin(semEmpresa, CONVITE), CONVITE);
  assert.equal(destinoPosLogin(semEmpresa, "/admin/dashboard"), "/onboarding");
  assert.equal(destinoPosLogin(ok, "/admin/equipe"), "/analista/dashboard");
  assert.equal(destinoPosLogin({ estado: "suspensa" } as Acesso, CONVITE), "/onboarding");
  assert.equal(destinoPosLogin({ estado: "sem_perfil" } as Acesso), "/login?error=perfil_ausente");
});

test("telas de login só repassam o caminho exato de um convite", () => {
  assert.equal(rotaComConvite("/login", CONVITE), `/login?redirectTo=${encodeURIComponent(CONVITE)}`);
  assert.equal(rotaComConvite("/login", "https://mal.test"), "/login");
  assert.equal(rotaComConvite("/login", null, "link_invalido"), "/login?error=link_invalido");
});

test("convite: formato do token, do caminho e do texto colado", () => {
  assert.equal(TOKEN.length, 43);
  assert.ok(tokenValido(TOKEN));
  for (const ruim of [TOKEN.slice(1), `${TOKEN}a`, TOKEN.replace("a", "!"), ""]) {
    assert.ok(!tokenValido(ruim), ruim);
  }
  assert.equal(caminhoDeConvite(CONVITE), CONVITE);
  for (const ruim of [`${CONVITE}/x`, `${CONVITE}?a=1`, `/${CONVITE}`, `https://mal.test${CONVITE}`, null]) {
    assert.equal(caminhoDeConvite(ruim), null, String(ruim));
  }
  for (const colado of [TOKEN, ` ${TOKEN}\n`, `https://app.exemplo.test${CONVITE}`, `https://app.exemplo.test${CONVITE}/?utm=x#y`]) {
    assert.equal(tokenDoTexto(colado), TOKEN, colado);
  }
  assert.equal(tokenDoTexto("https://app.exemplo.test/login"), null);
});

test("política de senha: cada regra é cobrada, e a longa também", () => {
  const boa = "Rota-Segura-2026";
  assert.equal(erroDaSenha(boa), null);
  assert.ok(REGRAS_SENHA.every((r) => r.testa(boa)));
  const casos: Record<string, string> = {
    "Curta-2026": "tamanho",
    "rota-segura-2026": "maiuscula",
    "ROTA-SEGURA-2026": "minuscula",
    "Rota-Segura-Boa": "numero",
    RotaSegura2026: "simbolo",
  };
  for (const [senha, regra] of Object.entries(casos)) {
    assert.deepEqual(REGRAS_SENHA.filter((r) => !r.testa(senha)).map((r) => r.id), [regra], senha);
    assert.ok(erroDaSenha(senha), senha);
  }
  // O bcrypt corta em 72 bytes, e cada "ã" ocupa dois.
  assert.equal(erroDaSenha(`Aa1!${"x".repeat(68)}`), null);
  assert.ok(erroDaSenha(`Aa1!${"x".repeat(69)}`));
  assert.ok(erroDaSenha(`Aa1!${"ã".repeat(35)}`));
});

test("cadastro normaliza o e-mail e exige confirmação igual", () => {
  const base = { nome: " Lia ", email: " Lia@Exemplo.TEST ", senha: "Rota-Segura-2026", confirmacao: "Rota-Segura-2026" };
  const ok = CadastroSchema.parse(base);
  assert.deepEqual([ok.nome, ok.email], ["Lia", "lia@exemplo.test"]);

  const erro = CadastroSchema.safeParse({ ...base, confirmacao: "outra" });
  assert.deepEqual(erro.error?.issues.map((i) => i.path[0]), ["confirmacao"]);
  assert.ok(!RedefinirSchema.safeParse({ senha: "curta", confirmacao: "curta" }).success);
});

test("login não aplica a política nova a senhas antigas", () => {
  assert.ok(EntrarSchema.safeParse({ email: "a@exemplo.test", senha: "antiga" }).success);
  assert.ok(!EntrarSchema.safeParse({ email: "a@exemplo.test", senha: "" }).success);
  assert.ok(!EntrarSchema.safeParse({ email: "sem-arroba", senha: "antiga" }).success);
});

test("link de e-mail só aceita os tipos que o app trata", () => {
  assert.ok(ConfirmacaoSchema.safeParse({ token_hash: "x", type: "recovery" }).success);
  for (const type of ["magiclink", "invite", "email_change", undefined]) {
    assert.ok(!ConfirmacaoSchema.safeParse({ token_hash: "x", type }).success, String(type));
  }
});

test("mensagem de erro do login não ecoa texto da URL", () => {
  assert.equal(mensagemErroLogin(), null);
  const padrao = mensagemErroLogin("auth_callback");
  for (const codigo of ["<b>oi</b>", "constructor", "__proto__", "toString"]) {
    assert.equal(mensagemErroLogin(codigo), padrao, codigo);
  }
});
