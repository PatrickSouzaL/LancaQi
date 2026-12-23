import type { ConfiguracoesTaxas, TipoDespesa } from "@/lib/types";

/** Tudo aqui é fictício: empresa, pessoas, trajetos, taxas e valores. */

export const EMPRESA_DEMO = "Aurora Serviços de Campo";

export const TAXAS_DEMO: ConfiguracoesTaxas = {
  id: 0,
  valor_fixo_escritorio: 35,
  taxa_km_moto: 0.65,
  taxa_km_carro: 1.2,
};

export interface LancamentoDemo {
  id: string;
  pessoa: string;
  tipo: TipoDespesa;
  /** Trajeto ou descrição, como apareceria na fila. */
  detalhe: string;
  km: number;
  valorDeclarado: number;
}

/** Fila de aprovação da prévia do topo. */
export const FILA_DEMO: LancamentoDemo[] = [
  {
    id: "carro",
    pessoa: "Lia Monteiro",
    tipo: "CARRO",
    detalhe: "Padaria Horizonte → Clínica Vale Verde",
    km: 42.5,
    valorDeclarado: 0,
  },
  {
    id: "pedagio",
    pessoa: "Lia Monteiro",
    tipo: "PEDAGIO",
    detalhe: "Ida e volta pela rodovia",
    km: 0,
    valorDeclarado: 18.6,
  },
  {
    id: "moto",
    pessoa: "Téo Andrade",
    tipo: "MOTO",
    detalhe: "Escritório → Mercado Primavera",
    km: 17.8,
    valorDeclarado: 0,
  },
];

/** Já aprovado na quinzena antes de a demonstração começar. */
export const APROVADO_ANTES = 1284.4;

export const FECHAMENTO_DEMO = [
  { pessoa: "Lia Monteiro", lancamentos: 11, km: 318.5, total: 612.8 },
  { pessoa: "Téo Andrade", lancamentos: 9, km: 204.2, total: 437.75 },
  { pessoa: "Rui Sampaio", lancamentos: 6, km: 96, total: 233.85 },
];

export const TRILHA_DEMO = [
  { acao: "Aprovada", quem: "Nina Prado", quando: "12/03 às 09:14" },
  { acao: "Revertida", quem: "Nina Prado", quando: "12/03 às 09:16" },
  { acao: "Negada", quem: "Caio Reis", quando: "12/03 às 11:02", motivo: "KM acima do trajeto" },
];

/** Seções alcançáveis pelo menu. O `id` é a âncora na página. */
export const SECOES = [
  { id: "recursos", rotulo: "Recursos" },
  { id: "como-funciona", rotulo: "Como funciona" },
  { id: "perfis", rotulo: "Perfis" },
  { id: "seguranca", rotulo: "Segurança" },
] as const;
