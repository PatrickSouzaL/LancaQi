import "server-only";

import { cookies } from "next/headers";

import { caminhoDeConvite } from "@/lib/convites";

/**
 * Convite pendente durante o cadastro por e-mail. O link de confirmação não aceita
 * destino na URL, então o caminho do convite espera em um cookie que só a rota de
 * confirmação recebe. Aberto em outro navegador, a pessoa cai no onboarding e cola o link.
 */
const COOKIE = "lq_convite";
const ROTA = "/auth/confirm";

export async function guardarConvite(next: string): Promise<void> {
  const caminho = caminhoDeConvite(next);
  if (!caminho) return;
  (await cookies()).set(COOKIE, caminho, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: ROTA,
    maxAge: 24 * 60 * 60,
  });
}

/** Lê e descarta. O valor é revalidado: cookie também é entrada do cliente. */
export async function retirarConvite(): Promise<string | null> {
  const jar = await cookies();
  const caminho = caminhoDeConvite(jar.get(COOKIE)?.value);
  if (jar.has(COOKIE)) jar.set(COOKIE, "", { path: ROTA, maxAge: 0 });
  return caminho;
}
