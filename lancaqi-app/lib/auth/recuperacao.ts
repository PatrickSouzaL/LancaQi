import "server-only";

import { cookies } from "next/headers";

/**
 * Marca de que a sessão nasceu de um link de recuperação. Evita que `/redefinir-senha`
 * abra em uma sessão comum, mas não é barreira de segurança: o valor não é assinado, e
 * quem controla o navegador (ou chama a API do Supabase com a sessão aberta) a contorna.
 * Amarrada ao id do usuário para não valer em outra conta.
 */
const COOKIE = "lq_recuperacao";
const ROTA = "/redefinir-senha";

export async function marcarRecuperacao(userId: string): Promise<void> {
  (await cookies()).set(COOKIE, userId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: ROTA,
    maxAge: 15 * 60,
  });
}

export async function recuperacaoAtiva(userId: string): Promise<boolean> {
  return (await cookies()).get(COOKIE)?.value === userId;
}

export async function limparRecuperacao(): Promise<void> {
  (await cookies()).set(COOKIE, "", { path: ROTA, maxAge: 0 });
}
