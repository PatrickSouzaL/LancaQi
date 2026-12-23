/**
 * Política de senha, fonte única da tela e do servidor (`schemas.ts` deriva daqui). Sem
 * Zod, para não levá-lo ao navegador. Espelha a do painel do Supabase (ver
 * docs/03-runbooks/auth-multi-provider.md): mudou aqui, mude lá.
 */
export const SENHA_MINIMO = 12;

export interface RegraSenha {
  id: string;
  rotulo: string;
  testa: (senha: string) => boolean;
}

export const REGRAS_SENHA: readonly RegraSenha[] = [
  {
    id: "tamanho",
    rotulo: `Pelo menos ${SENHA_MINIMO} caracteres`,
    testa: (s) => s.length >= SENHA_MINIMO,
  },
  // Letra acentuada não conta: o Supabase Auth só reconhece as do alfabeto básico.
  { id: "minuscula", rotulo: "Uma letra minúscula (a-z)", testa: (s) => /[a-z]/.test(s) },
  { id: "maiuscula", rotulo: "Uma letra maiúscula (A-Z)", testa: (s) => /[A-Z]/.test(s) },
  { id: "numero", rotulo: "Um número", testa: (s) => /[0-9]/.test(s) },
  {
    id: "simbolo",
    rotulo: "Um símbolo (como ! ou #)",
    // Mesma lista de símbolos aceita pelo Supabase Auth.
    testa: (s) => /[!@#$%^&*()_+\-=[\]{};'\\:"|<>?,./`~]/.test(s),
  },
];

/** Limite do bcrypt, usado pelo Supabase Auth, em bytes. */
const SENHA_MAXIMO_BYTES = 72;

export const ERRO_SENHA_LONGA = `Senha muito longa. Use até ${SENHA_MAXIMO_BYTES} caracteres; acentos contam mais de um.`;

export const senhaLonga = (senha: string) =>
  new TextEncoder().encode(senha).length > SENHA_MAXIMO_BYTES;

/** Tudo o que falta de uma vez, ou `null` se a senha serve. */
export function erroDaSenha(senha: string): string | null {
  if (!senha) return "Informe a senha.";
  const faltam = REGRAS_SENHA.filter((r) => !r.testa(senha)).map(
    ({ rotulo }) => rotulo[0].toLowerCase() + rotulo.slice(1),
  );
  if (faltam.length > 0) return `Faltou na senha: ${faltam.join(", ")}.`;
  return senhaLonga(senha) ? ERRO_SENHA_LONGA : null;
}
