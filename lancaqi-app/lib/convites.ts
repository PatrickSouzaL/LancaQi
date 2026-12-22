/**
 * Formato do convite, usado no servidor e no navegador. O token são 32 bytes
 * aleatórios em base64url: 43 caracteres. O banco guarda só o SHA-256 dele.
 */
const TOKEN = /^[A-Za-z0-9_-]{43}$/;
const CAMINHO = /^\/convite\/([A-Za-z0-9_-]{43})$/;

export const rotaConvite = (token: string) => `/convite/${token}`;

export const tokenValido = (token: string) => TOKEN.test(token);

/** Aceita só o caminho exato de um convite; qualquer outra coisa vira `null`. */
export function caminhoDeConvite(caminho?: string | null): string | null {
  return caminho && CAMINHO.test(caminho) ? caminho : null;
}

/** Extrai o token do que a pessoa colou: o link inteiro ou só o código. */
export function tokenDoTexto(texto: string): string | null {
  const limpo = texto.trim().replace(/[?#].*$/, "").replace(/\/+$/, "");
  const token = limpo.slice(limpo.lastIndexOf("/") + 1);
  return tokenValido(token) ? token : null;
}
