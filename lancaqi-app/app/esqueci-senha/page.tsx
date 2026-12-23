import type { Metadata } from "next";
import Link from "next/link";

import { solicitarRecuperacao } from "@/app/actions/auth-actions";
import { FluxoPorEmail } from "@/components/auth/FluxoPorEmail";
import { rotaComConvite } from "@/lib/auth/destino";
import { caminhoDeConvite } from "@/lib/convites";

export const metadata: Metadata = { title: "Recuperar senha" };

/** Pedido do link de nova senha. `redirectTo` só interessa quando é um convite. */
export default async function EsqueciSenhaPage({
  searchParams,
}: {
  searchParams: Promise<{ redirectTo?: string | string[] }>;
}) {
  const { redirectTo } = await searchParams;
  const convite =
    caminhoDeConvite(typeof redirectTo === "string" ? redirectTo : null) ?? undefined;

  return (
    <FluxoPorEmail
      tipo="recuperacao"
      titulo="Recuperar senha"
      descricao="Informe o e-mail da conta para receber um link e criar uma nova senha."
      rodape={
        <Link
          href={rotaComConvite("/login", convite)}
          className="font-medium text-primary underline underline-offset-4"
        >
          Voltar ao login
        </Link>
      }
      acao={solicitarRecuperacao}
      next={convite}
      botao="Enviar link"
      enviando="Enviando..."
      campos={[{ nome: "email", label: "E-mail", tipo: "email", autoComplete: "email" }]}
    />
  );
}
