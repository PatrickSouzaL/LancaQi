/**
 * Badges de `tipo` e `status`.
 *
 * O texto sobre o fundo tem no mínimo 4,5:1 em todas as cores; o tom 700 do amber e do
 * yellow fica no limite, por isso o 800. Server Components puros.
 */
import { Badge } from "@/components/ui/badge";
import { labelStatus, labelTipo } from "@/lib/format";
import type { StatusDespesa, TipoDespesa } from "@/lib/types";

const ESTILO_TIPO: Record<TipoDespesa, string> = {
  // Deslocamentos
  ESCRITORIO: "bg-slate-100 text-slate-700",
  CARRO: "bg-blue-100 text-blue-700",
  MOTO: "bg-sky-100 text-sky-700",
  // Despesas gerais
  PEDAGIO: "bg-orange-100 text-orange-700",
  ESTACIONAMENTO: "bg-yellow-100 text-yellow-800",
  ALIMENTACAO_EXTERNA: "bg-rose-100 text-rose-700",
  ALMOCO_CLIENTE: "bg-pink-100 text-pink-700",
  LICENCA_SOFTWARE: "bg-violet-100 text-violet-700",
  EQUIPAMENTO: "bg-indigo-100 text-indigo-700",
  HOSPEDAGEM: "bg-teal-100 text-teal-700",
  PASSAGEM: "bg-cyan-100 text-cyan-700",
  OUTROS: "bg-gray-100 text-gray-700",
};

const ESTILO_STATUS: Record<StatusDespesa, string> = {
  PENDENTE: "bg-amber-100 text-amber-800",
  APROVADO: "bg-sky-100 text-sky-700",
  NEGADO: "bg-rose-100 text-rose-700",
  PAGO: "bg-emerald-100 text-emerald-700",
};

export function TipoBadge({ tipo }: { tipo: TipoDespesa }) {
  return (
    <Badge variant="secondary" className={ESTILO_TIPO[tipo]}>
      {labelTipo(tipo)}
    </Badge>
  );
}

export function StatusBadge({ status }: { status: StatusDespesa }) {
  return (
    <Badge variant="secondary" className={ESTILO_STATUS[status]}>
      {labelStatus(status)}
    </Badge>
  );
}
