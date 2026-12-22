import type { PapelOrganizacao } from "@/lib/types";

/** Gestão da empresa. Espelha `public.organizacoes_geridas()`. */
export function ehGestor(papel: PapelOrganizacao): boolean {
  return papel === "OWNER" || papel === "ADMIN";
}

export const ROTULO_PAPEL: Record<PapelOrganizacao, string> = {
  OWNER: "Proprietário",
  ADMIN: "Administrador",
  ANALISTA: "Analista",
};
