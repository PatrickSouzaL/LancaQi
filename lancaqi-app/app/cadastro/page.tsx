import type { Metadata } from "next";
import Link from "next/link";

import { cadastrar } from "@/app/actions/auth-actions";
import { DivisorOu } from "@/components/auth/AuthShell";
import { FluxoPorEmail } from "@/components/auth/FluxoPorEmail";
import { OAuthButtons } from "@/components/auth/OAuthButtons";
import { rotaComConvite } from "@/lib/auth/destino";
import { caminhoDeConvite } from "@/lib/convites";

export const metadata: Metadata = { title: "Criar conta" };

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
    <FluxoPorEmail
      tipo="cadastro"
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
            href={rotaComConvite("/login", convite)}
            className="font-medium text-primary underline underline-offset-4"
          >
            Entrar
          </Link>
        </p>
      }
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
          requisitos: true,
        },
        {
          nome: "confirmacao",
          label: "Confirmar senha",
          tipo: "password",
          autoComplete: "new-password",
        },
      ]}
    >
      <OAuthButtons next={convite} />
      <DivisorOu />
    </FluxoPorEmail>
  );
}
