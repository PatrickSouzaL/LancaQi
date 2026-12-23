"use client";

import { useTransition } from "react";
import { Loader2, LogOut } from "lucide-react";

import { sair } from "@/app/actions/auth-actions";
import { Button } from "@/components/ui/button";
import { avisarErro, executarAcao } from "@/lib/acao-cliente";

/** Conta em uso e saída, nas telas de quem está autenticado fora do painel. */
export function ContaAtual({ email }: { email: string }) {
  const [saindo, iniciarSaida] = useTransition();

  function encerrarSessao() {
    iniciarSaida(async () => {
      const resultado = await executarAcao(async () => {
        await sair();
        return { ok: true as const };
      });
      if (!resultado.ok) avisarErro(resultado.error);
    });
  }

  return (
    <div className="flex items-center justify-between gap-2 border-t pt-4 text-sm text-muted-foreground">
      <span className="min-w-0 truncate" title={email}>
        {email}
      </span>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={saindo}
        onClick={encerrarSessao}
        className="h-11 sm:h-7"
      >
        {saindo ? <Loader2 className="animate-spin" aria-hidden /> : <LogOut aria-hidden />}
        {saindo ? "Saindo..." : "Sair"}
      </Button>
    </div>
  );
}
