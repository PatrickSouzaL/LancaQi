import { redirect, unstable_rethrow } from "next/navigation";
import type { Metadata } from "next";

import { Confianca } from "@/components/landing/Confianca";
import { Fluxo } from "@/components/landing/Fluxo";
import { Hero } from "@/components/landing/Hero";
import { MotionProvider } from "@/components/landing/Motion";
import { Navbar } from "@/components/landing/Navbar";
import { Perfis } from "@/components/landing/Perfis";
import { Recursos } from "@/components/landing/Recursos";
import { ChamadaFinal, Rodape } from "@/components/landing/Rodape";
import { Secao } from "@/components/landing/Secao";
import { ROTA_ONBOARDING } from "@/lib/auth/destino";
import { getSessao } from "@/lib/data/auth";
import { rotaInicialPorPapel } from "@/lib/navegacao";

export const metadata: Metadata = { alternates: { canonical: "/" } };

/** Parâmetros que o Supabase devolve no fim de um login por provedor. */
const RETORNO_OAUTH = ["code", "next", "error", "error_code", "error_description"];

/**
 * Landing pública. O Supabase cai na raiz quando o `redirectTo` do OAuth não está na lista
 * permitida ou o `state` expirou: nesses casos segue para o callback, que conclui o login
 * ou explica a falha.
 */
export default async function LandingPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  if (params.code || params.error || params.error_code) {
    const retorno = new URLSearchParams();
    for (const chave of RETORNO_OAUTH) {
      const valor = params[chave];
      if (typeof valor === "string") retorno.set(chave, valor);
    }
    redirect(`/auth/callback?${retorno}`);
  }

  const painel = await rotaDoPainel();

  return (
    <MotionProvider>
      <a
        href="#conteudo"
        className="sr-only z-50 rounded-lg bg-primary px-4 py-3 text-sm font-medium text-primary-foreground focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Pular para o conteúdo
      </a>
      <Navbar painel={painel} />
      <main id="conteudo" tabIndex={-1} className="flex-1 outline-none">
        <Hero painel={painel} />
        <Fluxo />
        <Recursos />
        <Secao
          id="perfis"
          titulo="Cada pessoa vê o que precisa"
          descricao="Dois perfis, telas diferentes. Escolha um para comparar."
          className="border-y bg-card"
        >
          <Perfis />
        </Secao>
        <Confianca />
        <ChamadaFinal painel={painel} />
      </main>
      <Rodape />
    </MotionProvider>
  );
}

/**
 * Para onde levar quem já entrou, ou `null` para visitantes. A landing não depende da
 * sessão: se o Supabase falhar, a página abre como para um visitante.
 */
async function rotaDoPainel(): Promise<string | null> {
  try {
    const sessao = await getSessao();
    switch (sessao.estado) {
      case "ok":
        return rotaInicialPorPapel(sessao.organizacoes[0].papel);
      case "sem_empresa":
      case "suspensa":
        return ROTA_ONBOARDING;
      default:
        return null;
    }
  } catch (erro) {
    unstable_rethrow(erro);
    console.error("landing: sessão indisponível.", erro);
    return null;
  }
}
