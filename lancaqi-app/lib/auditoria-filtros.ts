import { z } from "zod";

import { ehTipoValido } from "@/lib/despesas-tipos";
import { isoDate } from "@/lib/periodo";
import type { TipoDespesa } from "@/lib/types";

/**
 * Filtros da Auditoria vindos da URL, compartilhados pela tela e pelo export para
 * não divergirem. Cada campo inválido é descartado sozinho (`catch`), sem derrubar
 * os demais nem levar valor cru à consulta.
 */
const AuditoriaParamsSchema = z.object({
  q: z.string().trim().max(120).optional().catch(undefined),
  cliente: z.uuid().optional().catch(undefined),
  tipo: z
    .custom<TipoDespesa>((v) => typeof v === "string" && ehTipoValido(v))
    .optional()
    .catch(undefined),
  de: isoDate.optional().catch(undefined),
  ate: isoDate.optional().catch(undefined),
});

/**
 * Aceita os `searchParams` da página ou os da rota de export. Chave repetida é descartada
 * nos dois casos: na página ela chega como lista, e na rota só o primeiro ou o último
 * valor sobraria.
 */
export function lerFiltrosAuditoria(
  params: URLSearchParams | Record<string, string | string[] | undefined>,
) {
  const { q, cliente, tipo, de, ate } = AuditoriaParamsSchema.parse(
    params instanceof URLSearchParams ? semRepetidos(params) : params,
  );
  return { termo: q, clienteId: cliente, tipo, dataInicio: de, dataFim: ate };
}

function semRepetidos(params: URLSearchParams): Record<string, string> {
  return Object.fromEntries(
    [...params].filter(([chave]) => params.getAll(chave).length === 1),
  );
}
