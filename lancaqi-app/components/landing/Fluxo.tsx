import { BrandMark } from "@/components/BrandMark";
import { LinhaDeRota, Reveal } from "@/components/landing/Motion";
import { Secao } from "@/components/landing/Secao";

const ETAPAS = [
  {
    titulo: "Lançar",
    quem: "Analista",
    texto:
      "Escolhe o tipo, informa o trajeto ou o valor e vê na hora quanto vai receber. Dá para lançar até três dias depois.",
  },
  {
    titulo: "Aprovar",
    quem: "Gestor",
    texto:
      "Decide uma a uma ou em lote. Para negar, escreve o motivo, que aparece para quem lançou.",
  },
  {
    titulo: "Fechar",
    quem: "Gestor",
    texto:
      "A quinzena se consolida sozinha por analista e por cliente. Só entra o que foi aprovado.",
  },
  {
    titulo: "Pagar",
    quem: "Financeiro",
    texto:
      "Recebe o relatório em Excel, PDF ou CSV. O gestor marca o lote como pago e o analista acompanha.",
  },
];

/** As quatro etapas como paradas de uma rota, na mesma ordem em que acontecem. */
export function Fluxo() {
  return (
    <Secao
      id="como-funciona"
      titulo="Quatro paradas até o reembolso"
      descricao="O mesmo caminho para um pedágio avulso ou para a quinzena inteira de visitas."
      className="border-y bg-card"
    >
      <div className="relative mt-14">
        <LinhaDeRota className="absolute top-5.5 right-[calc(25%-1rem)] left-6 hidden lg:block" />
        <ol className="relative grid gap-0 sm:grid-cols-2 sm:gap-10 lg:grid-cols-4 lg:gap-8">
          {ETAPAS.map((etapa, i) => (
            <li
              key={etapa.titulo}
              className="relative pb-10 pl-16 last:pb-0 sm:pb-0 sm:pl-0"
            >
              {/* No celular a rota desce pela lateral. */}
              {i < ETAPAS.length - 1 && (
                <span
                  aria-hidden
                  className="absolute top-12 bottom-0 left-5.5 border-l-2 border-dashed border-primary/45 sm:hidden"
                />
              )}
              <Reveal atraso={i * 0.08}>
                <span className="absolute top-0 left-0 flex size-11 items-center justify-center rounded-full bg-primary text-primary-foreground ring-8 ring-card sm:relative">
                  <BrandMark className="size-5" />
                </span>
                <h3 className="text-xl font-semibold tracking-tight sm:mt-5">
                  {etapa.titulo}
                </h3>
                <p className="mt-0.5 text-sm font-medium text-primary">{etapa.quem}</p>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                  {etapa.texto}
                </p>
              </Reveal>
            </li>
          ))}
        </ol>
      </div>
    </Secao>
  );
}
