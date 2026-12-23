import { mock } from "node:test";

import type { Despesa } from "@/lib/types";

/**
 * Congela o relógio durante `fn`. O horário é o de Brasília, para o teste dizer o que
 * a pessoa veria no calendário dela.
 */
export function em<T>(brasilia: string, fn: () => T): T {
  mock.timers.enable({ apis: ["Date"], now: new Date(`${brasilia}-03:00`) });
  try {
    return fn();
  } finally {
    mock.timers.reset();
  }
}

let sequencia = 0;

/** Despesa de carro aprovada, com o que o teste quiser trocar. */
export function despesa(extra: Partial<Despesa> = {}): Despesa {
  sequencia += 1;
  return {
    id: `d${sequencia}`,
    usuario_id: "u1",
    usuario_nome: "Lia Monteiro",
    data: "2026-12-10",
    hora: "14:32",
    origem: "Escritório",
    destino: "Clínica Vale Verde",
    tipo: "CARRO",
    quantidade_km: 10,
    valor_calculado: 12,
    valor_declarado: null,
    descricao: null,
    status: "APROVADO",
    cliente_id: null,
    aprovador_id: null,
    decidido_em: null,
    motivo_negacao: null,
    criado_em: "2026-12-10T17:32:00Z",
    ...extra,
  };
}
