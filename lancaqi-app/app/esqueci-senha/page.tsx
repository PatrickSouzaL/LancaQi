import type { Metadata } from "next";
import Link from "next/link";

import { solicitarRecuperacao } from "@/app/actions/auth-actions";
import { AuthForm } from "@/components/auth/AuthForm";
import { AuthShell } from "@/components/auth/AuthShell";

export const metadata: Metadata = { title: "Recuperar senha — LançaQi" };

export default function EsqueciSenhaPage() {
  return (
    <AuthShell
      titulo="Recuperar senha"
      descricao="Enviaremos um link para você criar uma nova senha."
      rodape={
        <Link href="/login" className="font-medium text-primary hover:underline">
          Voltar ao login
        </Link>
      }
    >
      <AuthForm
        acao={solicitarRecuperacao}
        botao="Enviar link"
        enviando="Enviando..."
        campos={[
          { nome: "email", label: "E-mail", tipo: "email", autoComplete: "email" },
        ]}
      />
    </AuthShell>
  );
}
