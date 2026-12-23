import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { abrirConvite, criarEmpresa } from "@/app/actions/empresa-actions";
import { AuthForm } from "@/components/auth/AuthForm";
import { AuthShell, DivisorOu } from "@/components/auth/AuthShell";
import { ContaAtual } from "@/components/auth/ContaAtual";
import { getSessao } from "@/lib/data/auth";
import { rotaInicialPorPapel } from "@/lib/navegacao";

export const metadata: Metadata = { title: "Sua empresa" };

/**
 * Destino de quem entrou e ainda não tem empresa: criar a própria ou usar um convite.
 * Quem já tem uma também chega aqui, pelo menu, para acrescentar outra. Não lê nada
 * além do próprio perfil e vínculos.
 */
export default async function OnboardingPage() {
  const sessao = await getSessao();
  if (sessao.estado === "anonimo") redirect("/login");
  if (sessao.estado === "sem_perfil") redirect("/login?error=perfil_ausente");

  if (sessao.estado === "suspensa") {
    return (
      <AuthShell
        titulo="Conta suspensa"
        descricao="O acesso desta conta foi suspenso. Fale com o suporte se achar que é um engano."
      >
        <ContaAtual email={sessao.conta.email} />
      </AuthShell>
    );
  }

  const ativa = sessao.estado === "ok" ? sessao.organizacoes[0] : null;

  return (
    <AuthShell
      titulo={ativa ? "Adicionar empresa" : "Vamos começar"}
      descricao="Crie sua empresa para gerenciar despesas ou entre em uma que já convidou você."
      rodape={
        ativa && (
          <Link
            href={rotaInicialPorPapel(ativa.papel)}
            className="font-medium text-primary underline underline-offset-4"
          >
            Voltar para {ativa.nome}
          </Link>
        )
      }
    >
      <AuthForm
        acao={criarEmpresa}
        botao="Criar empresa"
        enviando="Criando..."
        campos={[
          {
            nome: "empresa",
            label: "Nome da empresa",
            tipo: "text",
            autoComplete: "organization",
            ajuda: "Você será o proprietário e poderá convidar sua equipe.",
          },
        ]}
      />
      <DivisorOu />
      <AuthForm
        acao={abrirConvite}
        botao="Usar convite"
        enviando="Abrindo..."
        variante="outline"
        campos={[
          {
            nome: "convite",
            label: "Link ou código do convite",
            tipo: "text",
            autoComplete: "off",
          },
        ]}
      />
      <ContaAtual email={sessao.conta.email} />
    </AuthShell>
  );
}
