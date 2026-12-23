import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { confirmarLink } from "@/app/actions/auth-actions";
import { AuthForm } from "@/components/auth/AuthForm";
import { AuthShell } from "@/components/auth/AuthShell";
import { rotaComConvite } from "@/lib/auth/destino";
import { ConfirmacaoSchema } from "@/lib/auth/schemas";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Confirmar link",
  robots: { index: false, follow: false },
};

const CONFIRMAR_EMAIL = {
  titulo: "Confirmar e-mail",
  descricao: "Falta um passo para ativar sua conta no LançaQi.",
  botao: "Confirmar e-mail",
  enviando: "Confirmando...",
};

const TEXTOS = {
  signup: CONFIRMAR_EMAIL,
  email: CONFIRMAR_EMAIL,
  recovery: {
    titulo: "Redefinir senha",
    descricao: "Continue para criar uma nova senha no LançaQi.",
    botao: "Continuar",
    enviando: "Abrindo...",
  },
};

/**
 * Links dos e-mails do Supabase (confirmação de cadastro e recuperação de senha). Abrir a
 * página não consome o token; quem o verifica é `confirmarLink`, no botão. O link não diz
 * de quem é a conta, então quem já tem sessão é avisado de que pode trocar de conta.
 */
export default async function ConfirmarLinkPage({
  searchParams,
}: {
  searchParams: Promise<{ token_hash?: string | string[]; type?: string | string[] }>;
}) {
  const parsed = ConfirmacaoSchema.safeParse(await searchParams);
  if (!parsed.success) redirect(rotaComConvite("/login", null, "link_invalido"));

  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  // Sem saber se há sessão aberta, o aviso de troca de conta não pode ser omitido.
  if (error?.name === "AuthRetryableFetchError") {
    throw new Error("Falha ao carregar a sessão.");
  }

  const { token_hash, type } = parsed.data;
  const { titulo, descricao, botao, enviando } = TEXTOS[type];

  return (
    <AuthShell titulo={titulo} descricao={descricao}>
      {user && (
        <p className="rounded-lg bg-accent px-3 py-2 text-sm">
          Você está usando a conta <strong>{user.email}</strong> neste navegador. Se este
          link for de outra conta, continuar troca de conta.
        </p>
      )}
      <AuthForm
        acao={confirmarLink.bind(null, token_hash, type)}
        botao={botao}
        enviando={enviando}
        campos={[]}
      />
      <p className="text-center text-sm text-muted-foreground">
        Não pediu este link? Feche esta página.
      </p>
    </AuthShell>
  );
}
