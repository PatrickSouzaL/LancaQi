import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { redefinirSenha } from "@/app/actions/auth-actions";
import { AuthForm } from "@/components/auth/AuthForm";
import { AuthShell } from "@/components/auth/AuthShell";
import { recuperacaoAtiva } from "@/lib/auth/recuperacao";
import { SENHA_MINIMO } from "@/lib/auth/schemas";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Nova senha — LançaQi" };

/**
 * Nova senha. Só abre com a sessão criada por um link de recuperação
 * (`/auth/confirm?type=recovery`); a action repete a verificação.
 */
export default async function RedefinirSenhaPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !(await recuperacaoAtiva(user.id))) {
    redirect("/login?error=link_invalido");
  }

  return (
    <AuthShell
      titulo="Nova senha"
      descricao="Ao salvar, as sessões abertas em outros aparelhos são encerradas."
    >
      <AuthForm
        acao={redefinirSenha}
        botao="Salvar nova senha"
        enviando="Salvando..."
        campos={[
          {
            nome: "senha",
            label: "Nova senha",
            tipo: "password",
            autoComplete: "new-password",
            ajuda: `Pelo menos ${SENHA_MINIMO} caracteres, com maiúscula, minúscula, número e símbolo.`,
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
