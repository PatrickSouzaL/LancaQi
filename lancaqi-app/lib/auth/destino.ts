import { rotaInicialPorPapel } from "@/lib/navegacao";
import type { StatusAcesso } from "@/lib/types";

/** Rota das contas autenticadas que ainda não podem usar o app. */
export const ROTA_AGUARDANDO = "/aguardando-aprovacao";

interface PerfilAcesso {
  is_admin: boolean;
  status_acesso: StatusAcesso;
}

/**
 * Espelha `public.tem_acesso()` no banco: admin entra salvo se bloqueado; os
 * demais precisam estar aprovados. Aqui é roteamento e UX; a barreira é a RLS.
 */
export function temAcesso(perfil: PerfilAcesso): boolean {
  return perfil.is_admin
    ? perfil.status_acesso !== "BLOQUEADO"
    : perfil.status_acesso === "APROVADO";
}

const BASE_INTERNA = "http://interno.invalid";

/**
 * Destino interno seguro (CWE-601). Só aceita caminho relativo dentro da área do
 * papel, comparando o segmento inteiro (`/administrador` não é `/admin`). Qualquer
 * outra entrada cai na rota inicial.
 */
export function destinoSeguro(
  next: string | null | undefined,
  isAdmin: boolean,
): string {
  const padrao = rotaInicialPorPapel(isAdmin);
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) {
    return padrao;
  }

  let url: URL;
  try {
    url = new URL(next, BASE_INTERNA);
  } catch {
    return padrao;
  }
  if (url.origin !== BASE_INTERNA) return padrao;

  const area = isAdmin ? "/admin" : "/analista";
  return url.pathname === area || url.pathname.startsWith(`${area}/`)
    ? `${url.pathname}${url.search}`
    : padrao;
}

/** Destino após qualquer login: contas sem acesso vão para a tela de espera. */
export function destinoPosLogin(
  perfil: PerfilAcesso,
  next?: string | null,
): string {
  return temAcesso(perfil) ? destinoSeguro(next, perfil.is_admin) : ROTA_AGUARDANDO;
}
