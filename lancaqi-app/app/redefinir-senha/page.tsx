import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { redefinirSenha } from "@/app/actions/auth-actions";
import { AuthForm } from "@/components/auth/AuthForm";
import { AuthShell } from "@/components/auth/AuthShell";
import { rotaComConvite } from "@/lib/auth/destino";
import { recuperacaoAtiva } from "@/lib/auth/recuperacao";
import { caminhoDeConvite } from "@/lib/convites";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Nova senha" };

/**
 * Nova senha. Só abre com a sessão criada por um link de recuperação
 * (`/auth/confirm?type=recovery`); a action repete a verificação. `redirectTo` só interessa
 * quando é um convite.
 */
export default async function RedefinirSenhaPage({
  searchParams,
}: {
  searchParams: Promise<{ redirectTo?: string | string[] }>;
}) {
  const { redirectTo } = await searchParams;
  const convite =
    caminhoDeConvite(typeof redirectTo === "string" ? redirectTo : null) ?? undefined;

  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  // O link já foi usado: com o serviço fora do ar, recarregar resolve; voltar ao login, não.
  if (error?.name === "AuthRetryableFetchError") {
    throw new Error("Falha ao carregar a sessão.");
  }
  if (!user || !(await recuperacaoAtiva(user.id))) {
    redirect(rotaComConvite("/login", convite, "link_invalido"));
  }

  return (
    <AuthShell
      titulo="Nova senha"
      descricao="Ao salvar, as sessões abertas em outros aparelhos são encerradas."
    >
      <AuthForm
        acao={redefinirSenha}
        next={convite}
        usuario={user.email}
        botao="Salvar nova senha"
        enviando="Salvando..."
        campos={[
          {
            nome: "senha",
            label: "Nova senha",
            tipo: "password",
            autoComplete: "new-password",
            requisitos: true,
          },
          {
            nome: "confirmacao",
            label: "Confirmar nova senha",
            tipo: "password",
            autoComplete: "new-password",
          },
        ]}
      />
    </AuthShell>
  );
}
