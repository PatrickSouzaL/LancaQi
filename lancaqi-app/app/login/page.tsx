import type { Metadata } from "next";
import Link from "next/link";

import { entrarComSenha } from "@/app/actions/auth-actions";
import { AuthForm } from "@/components/auth/AuthForm";
import { AuthShell, DivisorOu } from "@/components/auth/AuthShell";
import { OAuthButtons } from "@/components/auth/OAuthButtons";
import { rotaComConvite } from "@/lib/auth/destino";
import { mensagemErroLogin } from "@/lib/auth/mensagens";
import { caminhoDeConvite } from "@/lib/convites";

export const metadata: Metadata = { title: "Entrar" };

/** Search param pode vir repetido (array): só a forma simples interessa. */
const unico = (v?: string | string[]) => (typeof v === "string" ? v : undefined);

/**
 * Tela de login. Recebe `redirectTo` (origem da tentativa de acesso, setado
 * pelo proxy), repassado como `next`, e `error` (código de `lib/auth/mensagens`).
 */
export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ redirectTo?: string | string[]; error?: string | string[] }>;
}) {
  const params = await searchParams;
  const next = unico(params.redirectTo);
  const erro = mensagemErroLogin(unico(params.error));
  const convite = caminhoDeConvite(next);

  return (
    <AuthShell
      titulo="LançaQi"
      descricao={
        convite
          ? "Entre ou crie uma conta com o e-mail que recebeu o convite."
          : "Entre para gerenciar suas despesas e deslocamentos."
      }
      rodape={
        <p>
          Ainda não tem conta?{" "}
          <Link
            href={rotaComConvite("/cadastro", convite)}
            className="font-medium text-primary underline underline-offset-4"
          >
            Criar conta
          </Link>
        </p>
      }
    >
      {erro && (
        <p
          role="alert"
          className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {erro}
        </p>
      )}
      <OAuthButtons next={next} />
      <DivisorOu />
      <AuthForm
        acao={entrarComSenha}
        next={next}
        botao="Entrar"
        enviando="Entrando..."
        campos={[
          { nome: "email", label: "E-mail", tipo: "email", autoComplete: "email" },
          {
            nome: "senha",
            label: "Senha",
            tipo: "password",
            autoComplete: "current-password",
            extra: (
              <Link
                href={rotaComConvite("/esqueci-senha", convite)}
                className="py-1 text-xs text-primary underline underline-offset-4"
              >
                Esqueci minha senha
              </Link>
            ),
          },
        ]}
      />
    </AuthShell>
  );
}
