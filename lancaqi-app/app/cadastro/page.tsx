import type { Metadata } from "next";
import Link from "next/link";

import { cadastrar } from "@/app/actions/auth-actions";
import { AuthForm } from "@/components/auth/AuthForm";
import { AuthShell, DivisorOu } from "@/components/auth/AuthShell";
import { OAuthButtons } from "@/components/auth/OAuthButtons";
import { SENHA_MINIMO } from "@/lib/auth/schemas";

export const metadata: Metadata = { title: "Criar conta — LançaQi" };

/** Cadastro. Toda conta nova fica pendente até a liberação de um administrador. */
export default function CadastroPage() {
  return (
    <AuthShell
      titulo="Criar conta"
      descricao="Um administrador libera o acesso depois do cadastro."
      rodape={
        <p>
          Já tem conta?{" "}
          <Link href="/login" className="font-medium text-primary hover:underline">
            Entrar
          </Link>
        </p>
      }
    >
      <OAuthButtons />
      <DivisorOu />
      <AuthForm
        acao={cadastrar}
        botao="Criar conta"
        enviando="Criando conta..."
        campos={[
          { nome: "nome", label: "Nome", tipo: "text", autoComplete: "name" },
          { nome: "email", label: "E-mail", tipo: "email", autoComplete: "email" },
          {
            nome: "senha",
            label: "Senha",
            tipo: "password",
            autoComplete: "new-password",
            ajuda: `Pelo menos ${SENHA_MINIMO} caracteres, com maiúscula, minúscula, número e símbolo.`,
          },
          {
            nome: "confirmacao",
            label: "Confirmar senha",
            tipo: "password",
            autoComplete: "new-password",
          },
        ]}
      />
    </AuthShell>
  );
}
