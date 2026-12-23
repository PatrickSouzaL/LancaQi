"use client";

import { useState, useTransition } from "react";
import { Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { excluirDespesa } from "@/app/actions/despesas-actions";
import { useEmpresaExibida } from "@/components/EmpresaAtiva";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { avisarErro, executarAcao } from "@/lib/acao-cliente";
import { cn } from "@/lib/utils";

/**
 * Botão de exclusão de despesa com confirmação (AlertDialog). A autorização é
 * da RLS (analista: própria + PENDENTE; admin: qualquer). `onExcluido` permite
 * ao container reagir (ex.: fechar um Sheet aberto).
 */
export function ExcluirDespesaButton({
  id,
  alvo,
  onExcluido,
  rotulo = "Excluir",
  somenteIcone = false,
  className,
}: {
  id: string;
  /** Identifica a despesa no nome acessível, ex.: "20/12/2026, R$ 120,00". */
  alvo?: string;
  onExcluido?: () => void;
  rotulo?: string;
  somenteIcone?: boolean;
  className?: string;
}) {
  const [aberto, setAberto] = useState(false);
  const [excluindo, startTransition] = useTransition();
  const empresa = useEmpresaExibida();
  const nomeAcessivel = alvo ? `Excluir despesa de ${alvo}` : "Excluir despesa";

  function confirmar(e: React.MouseEvent) {
    // Impede o fechamento automático do AlertDialog até a action concluir.
    e.preventDefault();
    startTransition(async () => {
      const resultado = await executarAcao(() => excluirDespesa(id, empresa.id));
      if (resultado.ok) {
        toast.success("Despesa excluída.");
        setAberto(false);
        onExcluido?.();
      } else {
        avisarErro(resultado.error);
      }
    });
  }

  return (
    <AlertDialog
      open={aberto}
      onOpenChange={(abrir) => {
        // Fechar no meio pareceria cancelar uma exclusão que segue em andamento.
        if (excluindo) return;
        setAberto(abrir);
      }}
    >
      <AlertDialogTrigger asChild>
        {somenteIcone ? (
          <Button
            variant="ghost"
            size="icon"
            className={cn("text-muted-foreground hover:text-destructive", className)}
            aria-label={nomeAcessivel}
          >
            <Trash2 className="size-4" />
          </Button>
        ) : (
          <Button
            variant="outline"
            className={className}
            aria-label={alvo && nomeAcessivel}
          >
            <Trash2 className="size-4" />
            {rotulo}
          </Button>
        )}
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Excluir despesa?</AlertDialogTitle>
          <AlertDialogDescription>
            Esta ação não pode ser desfeita. O lançamento será removido
            permanentemente.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={excluindo} className="h-11 sm:h-8">
            Cancelar
          </AlertDialogCancel>
          <AlertDialogAction
            onClick={confirmar}
            disabled={excluindo}
            className="h-11 bg-destructive text-white hover:bg-destructive/90 sm:h-8"
          >
            {excluindo ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Excluindo...
              </>
            ) : (
              "Excluir"
            )}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
