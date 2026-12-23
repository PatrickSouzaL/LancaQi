import { FileSpreadsheet, FileText, Table2 } from "lucide-react";

import { TipoBadge } from "@/components/admin/StatusBadges";
import { CalculadoraKm } from "@/components/landing/CalculadoraKm";
import { FECHAMENTO_DEMO, TRILHA_DEMO } from "@/components/landing/dados";
import { Reveal } from "@/components/landing/Motion";
import { Secao } from "@/components/landing/Secao";
import { TODOS_TIPOS } from "@/lib/despesas-tipos";
import { formatarBRL, formatarKm } from "@/lib/format";
import { cn } from "@/lib/utils";

function Bloco({
  titulo,
  texto,
  atraso,
  className,
  children,
}: {
  titulo: string;
  texto: string;
  atraso?: number;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Reveal atraso={atraso} className={cn("min-w-0", className)}>
      <article className="flex h-full flex-col rounded-2xl border bg-card p-5 sm:p-6">
        <h3 className="text-lg font-semibold tracking-tight">{titulo}</h3>
        <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{texto}</p>
        <div className="mt-6 flex flex-1 flex-col justify-end">{children}</div>
      </article>
    </Reveal>
  );
}

const FORMATOS = [
  { nome: "Excel", icone: FileSpreadsheet, detalhe: "Uma aba por pessoa ou cliente" },
  { nome: "PDF", icone: FileText, detalhe: "Pronto para arquivar" },
  { nome: "CSV", icone: Table2, detalhe: "Para importar em outro sistema" },
];

export function Recursos() {
  return (
    <Secao
      id="recursos"
      titulo="O trabalho chato fica com o sistema"
      descricao="Conta de quilometragem, soma por pessoa, separação por cliente: tudo sai do lançamento, sem redigitar."
    >
      <div className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-6">
        <Bloco
          titulo="Valor por km sem conta de cabeça"
          texto="Você define as taxas de carro, moto e dia de escritório. O valor é recalculado no servidor, então ninguém digita quanto vai receber pelo trajeto."
          className="lg:col-span-3"
        >
          <CalculadoraKm />
        </Bloco>

        <Bloco
          titulo="Fechamento por analista e por cliente"
          texto="Cada quinzena já vem somada. Despesa pendente ou negada não entra no total."
          atraso={0.06}
          className="lg:col-span-3"
        >
          <table className="w-full text-sm">
            <caption className="sr-only">Exemplo de fechamento com dados fictícios</caption>
            <thead>
              <tr className="border-b text-left text-xs text-muted-foreground">
                <th scope="col" className="pb-2 font-medium">Analista</th>
                <th scope="col" className="pb-2 text-right font-medium">KM</th>
                <th scope="col" className="pb-2 text-right font-medium">Total</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {FECHAMENTO_DEMO.map((l) => (
                <tr key={l.pessoa} className="border-b">
                  <th scope="row" className="py-3 text-left font-medium">{l.pessoa}</th>
                  <td className="py-3 text-right text-muted-foreground">{formatarKm(l.km)}</td>
                  <td className="py-3 text-right font-medium">{formatarBRL(l.total)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot className="font-semibold tabular-nums">
              <tr>
                <th scope="row" className="pt-3 text-left">Quinzena</th>
                <td className="pt-3 text-right">
                  {formatarKm(FECHAMENTO_DEMO.reduce((s, l) => s + l.km, 0))}
                </td>
                <td className="pt-3 text-right">
                  {formatarBRL(FECHAMENTO_DEMO.reduce((s, l) => s + l.total, 0))}
                </td>
              </tr>
            </tfoot>
          </table>
        </Bloco>

        <Bloco
          titulo="Mais que deslocamento"
          texto="Doze tipos de despesa, cada um pedindo só os campos que fazem sentido."
          className="lg:col-span-2"
        >
          <ul className="flex flex-wrap gap-2">
            {TODOS_TIPOS.map((tipo) => (
              <li key={tipo}>
                <TipoBadge tipo={tipo} />
              </li>
            ))}
          </ul>
        </Bloco>

        <Bloco
          titulo="Relatório no formato que o financeiro usa"
          texto="Baixe o fechamento exatamente como está na tela."
          atraso={0.06}
          className="lg:col-span-2"
        >
          <ul className="space-y-3">
            {FORMATOS.map(({ nome, icone: Icone, detalhe }) => (
              <li key={nome} className="flex items-center gap-3">
                <Icone className="size-5 shrink-0 text-primary" aria-hidden />
                <span className="text-sm">
                  <span className="font-medium">{nome}</span>
                  <span className="block text-xs text-muted-foreground">{detalhe}</span>
                </span>
              </li>
            ))}
          </ul>
        </Bloco>

        <Bloco
          titulo="Quem decidiu, e quando"
          texto="Aprovação, negação e reversão ficam registradas com autor e horário."
          atraso={0.12}
          className="md:col-span-2 lg:col-span-2"
        >
          <ol className="space-y-3 border-l pl-4">
            {TRILHA_DEMO.map((t) => (
              <li key={`${t.acao}${t.quando}`} className="relative text-sm">
                <span
                  aria-hidden
                  className="absolute top-1.5 -left-[1.32rem] size-2 rounded-full bg-primary ring-4 ring-card"
                />
                <span className="font-medium">{t.acao}</span> por {t.quem}
                <span className="block text-xs text-muted-foreground">
                  {t.quando}
                  {t.motivo && ` · ${t.motivo}`}
                </span>
              </li>
            ))}
          </ol>
        </Bloco>
      </div>
    </Secao>
  );
}
