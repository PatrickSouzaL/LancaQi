import { z } from "zod";

import { erroDaSenha } from "@/lib/auth/senha";

/** Validação dos formulários de autenticação. A política de senha está em `senha.ts`. */

export const EmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254, "E-mail muito longo.")
  .pipe(z.email("Informe um e-mail válido."));

const senhaNova = z.string().superRefine((senha, ctx) => {
  const erro = erroDaSenha(senha);
  if (erro) ctx.addIssue({ code: "custom", message: erro });
});

const confere = (d: { senha: string; confirmacao: string }) =>
  d.senha === d.confirmacao;
const REFINE_CONFIRMACAO = {
  path: ["confirmacao"],
  message: "As senhas não coincidem.",
};

export const EntrarSchema = z.object({
  email: EmailSchema,
  // Sem política aqui: senhas antigas continuam entrando.
  senha: z.string().min(1, "Informe a senha.").max(200, "Senha muito longa."),
});

export const CadastroSchema = z
  .object({
    nome: z.string().trim().min(2, "Informe seu nome.").max(120, "Nome muito longo."),
    email: EmailSchema,
    senha: senhaNova,
    confirmacao: z.string(),
  })
  .refine(confere, REFINE_CONFIRMACAO);

export const RecuperacaoSchema = z.object({ email: EmailSchema });

export const RedefinirSchema = z
  .object({ senha: senhaNova, confirmacao: z.string() })
  .refine(confere, REFINE_CONFIRMACAO);

/** Query de `/auth/confirm` (links dos e-mails do Supabase). */
export const ConfirmacaoSchema = z.object({
  token_hash: z.string().min(1).max(512),
  type: z.enum(["signup", "email", "recovery"]),
});
