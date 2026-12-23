"use client";

import { Check } from "lucide-react";
import { Tabs } from "radix-ui";

import { StatusBadge, TipoBadge } from "@/components/admin/StatusBadges";
import { FECHAMENTO_DEMO, TAXAS_DEMO } from "@/components/landing/dados";
import { calcularPrevia } from "@/lib/calculo";
import { formatarBRL, formatarKm } from "@/lib/format";
import type { StatusDespesa, TipoDespesa } from "@/lib/types";

interface Perfil {
  valor: string;
  rotulo: string;
  titulo: string;
  itens: string[];
  tela: React.ReactNode;
}

const LANCAMENTOS: { tipo: TipoDespesa; km: number; valor: number; status: StatusDespesa }[] = [
  { tipo: "CARRO", km: 28.4, valor: 0, status: "PAGO" },
  { tipo: "ESTACIONAMENTO", km: 0, valor: 22, status: "APROVADO" },
  { tipo: "MOTO", km: 12, valor: 0, status: "PENDENTE" },
];

function TelaAnalista() {
  return (
    <ul className="divide-y">
      {LANCAMENTOS.map((l) => (
        <li key={l.tipo} className="flex items-center justify-between gap-3 py-4">
          <span className="flex flex-wrap items-center gap-2">
            <TipoBadge tipo={l.tipo} />
            {l.km > 0 && (
              <span className="text-xs text-muted-foreground tabular-nums">
                {formatarKm(l.km)}
              </span>
            )}
          </span>
          <span className="flex items-center gap-3">
            <span className="text-sm font-medium tabular-nums">
              {formatarBRL(calcularPrevia(l.tipo, l.km, TAXAS_DEMO, l.valor))}
            </span>
            <span className="flex w-20 justify-end">
              <StatusBadge status={l.status} />
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}

function TelaGestor() {
  const maior = Math.max(...FECHAMENTO_DEMO.map((l) => l.total));
  return (
    <ul className="space-y-5 py-4">
      {FECHAMENTO_DEMO.map((l) => (
        <li key={l.pessoa}>
          <span className="flex items-baseline justify-between gap-3 text-sm">
            <span className="font-medium">{l.pessoa}</span>
            <span className="tabular-nums">{formatarBRL(l.total)}</span>
          </span>
          <span aria-hidden className="mt-2 block h-2 rounded-full bg-muted">
            <span
              className="block h-full rounded-full bg-primary"
              style={{ width: `${(l.total / maior) * 100}%` }}
            />
          </span>
          <span className="mt-1.5 block text-xs text-muted-foreground">
            {l.lancamentos} lançamentos aprovados
          </span>
        </li>
      ))}
    </ul>
  );
}

const PERFIS: Perfil[] = [
  {
    valor: "analista",
    rotulo: "Analista",
    titulo: "Lança e acompanha, do celular ou do computador",
    itens: [
      "Vê o valor antes de enviar",
      "Corrige enquanto a despesa está pendente",
      "Sabe o que foi aprovado, negado e pago",
      "Enxerga só os próprios lançamentos",
    ],
    tela: <TelaAnalista />,
  },
  {
    valor: "gestor",
    rotulo: "Gestor",
    titulo: "Decide a fila e fecha a quinzena",
    itens: [
      "Aprova em lote ou nega com motivo",
      "Define as taxas por km da empresa",
      "Convida a equipe por link e desativa quem saiu",
      "Filtra o histórico por pessoa, cliente, tipo e período",
    ],
    tela: <TelaGestor />,
  },
];

/** Os dois painéis ficam no HTML; o inativo só é escondido. */
export function Perfis() {
  return (
    <Tabs.Root defaultValue="analista" className="mt-10">
      <Tabs.List
        aria-label="Perfil"
        className="inline-flex rounded-xl border bg-background p-1"
      >
        {PERFIS.map((p) => (
          <Tabs.Trigger
            key={p.valor}
            value={p.valor}
            className="min-h-11 rounded-lg px-6 text-sm font-medium text-muted-foreground transition-colors data-active:bg-primary data-active:text-primary-foreground"
          >
            {p.rotulo}
          </Tabs.Trigger>
        ))}
      </Tabs.List>

      {PERFIS.map((p) => (
        <Tabs.Content
          key={p.valor}
          value={p.valor}
          forceMount
          className="mt-8 grid items-center gap-10 rounded-lg data-closed:hidden data-[state=inactive]:hidden motion-safe:animate-in motion-safe:fade-in motion-safe:duration-300 lg:grid-cols-2 lg:gap-16"
        >
          <div>
            <h3 className="text-2xl font-semibold tracking-tight text-balance">{p.titulo}</h3>
            <ul className="mt-6 space-y-3.5">
              {p.itens.map((item) => (
                <li key={item} className="flex gap-3 text-base">
                  <Check className="mt-1 size-4 shrink-0 text-primary" aria-hidden />
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <div className="min-w-0 rounded-2xl border bg-background px-5 py-3">
            {p.tela}
            <p className="border-t py-3 text-xs text-muted-foreground">Dados fictícios</p>
          </div>
        </Tabs.Content>
      ))}
    </Tabs.Root>
  );
}
