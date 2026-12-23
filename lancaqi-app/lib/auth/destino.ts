import type { CodigoErroLogin } from "@/lib/auth/mensagens";
import { ehGestor } from "@/lib/auth/papeis";
import type { Acesso } from "@/lib/auth/perfil";
import { caminhoDeConvite } from "@/lib/convites";
import { rotaInicialPorPapel } from "@/lib/navegacao";
import type { PapelOrganizacao } from "@/lib/types";

/** Rota das contas autenticadas sem empresa: criar uma ou usar um convite. */
export const ROTA_ONBOARDING = "/onboarding";

const BASE_INTERNA = "http://interno.invalid";

/**
 * Destino interno seguro (CWE-601). Só aceita caminho relativo dentro da área do
 * papel, comparando o segmento inteiro (`/administrador` não é `/admin`). Qualquer
 * outra entrada cai na rota inicial.
 */
export function destinoSeguro(
  next: string | null | undefined,
  papel: PapelOrganizacao,
): string {
  const padrao = rotaInicialPorPapel(papel);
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

  const area = ehGestor(papel) ? "/admin" : "/analista";
  return url.pathname === area || url.pathname.startsWith(`${area}/`)
    ? `${url.pathname}${url.search}`
    : padrao;
}

/**
 * Tela de autenticação que ainda devolve a pessoa ao convite. Só o caminho exato de um
 * convite passa adiante; qualquer outro destino é descartado.
 */
export function rotaComConvite(
  rota: "/login" | "/cadastro" | "/esqueci-senha" | "/redefinir-senha",
  next?: string | null,
  erro?: CodigoErroLogin,
): string {
  const params = new URLSearchParams();
  if (erro) params.set("error", erro);
  const convite = caminhoDeConvite(next);
  if (convite) params.set("redirectTo", convite);
  const query = params.toString();
  return query ? `${rota}?${query}` : rota;
}

/**
 * Destino após qualquer login. Um convite em `next` vale para toda conta, com ou sem
 * empresa; sem ele, quem não tem empresa (ou está suspenso) vai para o onboarding.
 */
export function destinoPosLogin(acesso: Acesso, next?: string | null): string {
  switch (acesso.estado) {
    case "erro":
      return rotaComConvite("/login", next, "auth_callback");
    case "sem_perfil":
      return "/login?error=perfil_ausente";
    case "suspensa":
      return ROTA_ONBOARDING;
    case "sem_empresa":
      return caminhoDeConvite(next) ?? ROTA_ONBOARDING;
    case "ok":
      return caminhoDeConvite(next) ?? destinoSeguro(next, acesso.organizacoes[0].papel);
  }
}
