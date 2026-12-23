import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { aceitarConvite } from "@/app/actions/empresa-actions";
import { AuthForm } from "@/components/auth/AuthForm";
import { AuthShell } from "@/components/auth/AuthShell";
import { ContaAtual } from "@/components/auth/ContaAtual";
import { Button } from "@/components/ui/button";
import { ROTA_ONBOARDING } from "@/lib/auth/destino";
import { ROTULO_PAPEL } from "@/lib/auth/papeis";
import { rotaConvite, tokenValido } from "@/lib/convites";
import { getSessao } from "@/lib/data/auth";
import { rotaInicialPorPapel } from "@/lib/navegacao";
import { createClient } from "@/lib/supabase/server";
import type { PapelOrganizacao } from "@/lib/types";

export const metadata: Metadata = {
  title: "Convite",
  robots: { index: false, follow: false },
};

type Convite =
  | { situacao: "OUTRO_EMAIL"; organizacao_nome: null; papel: null }
  | { situacao: "VALIDO" | "JA_MEMBRO"; organizacao_nome: string; papel: PapelOrganizacao };

/** `null` para convite inexistente, vencido, usado ou revogado: a tela não diz qual. */
async function consultar(token: string): Promise<Convite | null> {
  if (!tokenValido(token)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("consultar_convite", { p_token: token });
  if (error) {
    console.error("consultar convite: falha na RPC.", error.message);
    throw new Error("Falha ao consultar o convite.");
  }
  return (data as Convite[])[0] ?? null;
}

/**
 * Aceite de convite. Sem sessão, o proxy já mandou para o login com o retorno para cá.
 * Abrir a página não consome o convite; o vínculo só nasce no botão.
 */
export default async function ConvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const sessao = await getSessao();
  if (sessao.estado === "anonimo") {
    redirect(`/login?redirectTo=${encodeURIComponent(rotaConvite(token))}`);
  }
  if (sessao.estado === "sem_perfil") redirect("/login?error=perfil_ausente");
  if (sessao.estado === "suspensa") redirect(ROTA_ONBOARDING);

  const convite = await consultar(token);
  const { email } = sessao.conta;

  if (convite?.situacao === "VALIDO") {
    return (
      <AuthShell
        titulo={`Entrar em ${convite.organizacao_nome}`}
        descricao={`Você foi convidado para a equipe como ${ROTULO_PAPEL[convite.papel].toLowerCase()}.`}
      >
        <AuthForm
          acao={aceitarConvite.bind(null, token)}
          botao="Aceitar convite"
          enviando="Entrando..."
          campos={[]}
        />
        <ContaAtual email={email} />
      </AuthShell>
    );
  }

  const [titulo, descricao] = !convite
    ? [
        "Convite indisponível",
        "Este convite é inválido, expirou ou já foi utilizado. Peça um novo a quem convidou você.",
      ]
    : convite.situacao === "OUTRO_EMAIL"
      ? [
          "Convite para outro e-mail",
          "Saia e abra o link de novo, entrando com a conta que recebeu o convite.",
        ]
      : ["Você já faz parte", `Sua conta já está na equipe de ${convite.organizacao_nome}.`];

  return (
    <AuthShell titulo={titulo} descricao={descricao}>
      <Button asChild className="h-11 w-full">
        {/* Quem já tem empresa não deve cair no formulário de criar outra. */}
        {sessao.estado === "ok" ? (
          <Link href={rotaInicialPorPapel(sessao.organizacoes[0].papel)}>Ir para o painel</Link>
        ) : (
          <Link href={ROTA_ONBOARDING}>Continuar</Link>
        )}
      </Button>
      <ContaAtual email={email} />
    </AuthShell>
  );
}
