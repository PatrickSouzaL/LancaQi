import type { Metadata } from "next";

import { PageHeading } from "@/components/PageHeading";
import { AprovacoesClient } from "@/components/admin/AprovacoesClient";
import { getDespesasParaAprovacao } from "@/lib/data/despesas";
import { quinzenaAnterior, quinzenaAtual } from "@/lib/periodo";

export const metadata: Metadata = { title: "Aprovações" };

/**
 * Aprovações: gate do Admin sobre os lançamentos dos analistas. Lista TODAS as
 * despesas PENDENTES (independente da quinzena), pois a decisão precede o
 * fechamento. Restrito à gestão da empresa ativa.
 *
 * A virada da quinzena não descarta nem adota nada: o que continua PENDENTE
 * segue nesta fila e, ao ser aprovado, soma no fechamento da quinzena da sua
 * DATA: aba "Quinzena anterior" ou "Atrasadas" do Fechamento. O início das duas
 * quinzenas é resolvido no servidor e desce como prop para a fila sinalizar essas linhas
 * sem depender do relógio do navegador.
 */
export default async function AprovacoesPage() {
  const pendentes = await getDespesasParaAprovacao();
  const atual = quinzenaAtual();

  return (
    <>
      <PageHeading
        titulo="Aprovações"
        descricao="Revise os lançamentos enviados pelos analistas. Aprove para incluir no fechamento ou negue com um motivo."
      />
      <AprovacoesClient
        pendentes={pendentes}
        inicioQuinzenaAtual={atual.inicio}
        inicioQuinzenaAnterior={quinzenaAnterior(atual).inicio}
      />
    </>
  );
}
