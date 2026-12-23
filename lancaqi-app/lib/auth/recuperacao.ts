import "server-only";

import { cookies } from "next/headers";

/**
 * Marca de que a sessão nasceu de um link de recuperação. Sem ela, qualquer
 * sessão aberta (ex.: computador destravado) poderia trocar a senha pela tela.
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
