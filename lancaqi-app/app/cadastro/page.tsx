import type { Metadata } from "next";
import Link from "next/link";

import { cadastrar } from "@/app/actions/auth-actions";
import { AuthForm } from "@/components/auth/AuthForm";
import { AuthShell, DivisorOu } from "@/components/auth/AuthShell";
import { OAuthButtons } from "@/components/auth/OAuthButtons";
import { SENHA_MINIMO } from "@/lib/auth/schemas";
import { caminhoDeConvite } from "@/lib/convites";

export const metadata: Metadata = { title: "Criar conta — LançaQi" };

/**
 * Cadastro. A conta nasce sem empresa: depois dele, a pessoa cria a própria ou aceita um
 * convite. `redirectTo` só interessa quando é um convite.
 */
export default async function CadastroPage({
  searchParams,
}: {
  searchParams: Promise<{ redirectTo?: string | string[] }>;
}) {
  const { redirectTo } = await searchParams;
  const convite =
    caminhoDeConvite(typeof redirectTo === "string" ? redirectTo : null) ?? undefined;

  return (
    <AuthShell
      titulo="Criar conta"
      descricao={
        convite
          ? "Use o e-mail que recebeu o convite."
          : "Depois do cadastro, crie sua empresa ou entre com um convite."
      }
      rodape={
        <p>
          Já tem conta?{" "}
          <Link
            href={convite ? `/login?redirectTo=${encodeURIComponent(convite)}` : "/login"}
            className="font-medium text-primary hover:underline"
          >
            Entrar
          </Link>
        </p>
      }
    >
      <OAuthButtons next={convite} />
      <DivisorOu />
      <AuthForm
        acao={cadastrar}
        next={convite}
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
