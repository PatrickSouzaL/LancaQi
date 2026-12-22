import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LogOut, RotateCw } from "lucide-react";

import { sair } from "@/app/actions/auth-actions";
import { AuthShell } from "@/components/auth/AuthShell";
import { Button } from "@/components/ui/button";
import { ROTA_AGUARDANDO, temAcesso } from "@/lib/auth/destino";
import { getSessao } from "@/lib/data/auth";
import { rotaInicialPorPapel } from "@/lib/navegacao";

export const metadata: Metadata = { title: "Aguardando liberação — LançaQi" };

/**
 * Tela das contas autenticadas sem acesso (pendentes ou bloqueadas). Não lê nada
 * além do próprio perfil. Quem já foi liberado segue direto para a sua área.
 */
export default async function AguardandoAprovacaoPage() {
  const sessao = await getSessao();
  if (sessao.estado === "anonimo") redirect("/login");
  if (sessao.estado === "sem_perfil") redirect("/login?error=perfil_ausente");

  const { perfil } = sessao;
  if (temAcesso(perfil)) redirect(rotaInicialPorPapel(perfil.is_admin));
  const bloqueada = perfil.status_acesso === "BLOQUEADO";

  return (
    <AuthShell
      titulo={bloqueada ? "Acesso bloqueado" : "Aguardando liberação"}
      descricao={
        bloqueada
          ? "Um administrador bloqueou o acesso desta conta. Fale com ele se achar que é um engano."
          : "Sua conta foi criada. Um administrador precisa liberar o acesso antes do primeiro uso."
      }
    >
      <p className="text-center text-sm text-muted-foreground">
        Conta:{" "}
        <span className="font-medium break-all text-foreground">{perfil.email}</span>
      </p>
      <div className="grid gap-2">
        {!bloqueada && (
          <Button asChild className="h-11 w-full">
            {/* Recarga completa: o status precisa vir do servidor, não do cache. */}
            <a href={ROTA_AGUARDANDO}>
              <RotateCw />
              Verificar novamente
            </a>
          </Button>
        )}
        <form action={sair}>
          <Button type="submit" variant="outline" className="h-11 w-full">
            <LogOut />
            Sair
          </Button>
        </form>
      </div>
    </AuthShell>
  );
}
