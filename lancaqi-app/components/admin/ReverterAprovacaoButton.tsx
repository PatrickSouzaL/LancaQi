"use client";

import { useState, useTransition } from "react";
import { Loader2, Undo2 } from "lucide-react";
import { toast } from "sonner";

import { reverterAprovacao } from "@/app/actions/admin-actions";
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

/**
 * Reverte uma aprovação feita por engano (status APROVADO → PENDENTE): a despesa
 * volta para a fila de Aprovações e sai do Fechamento. Autorização real na RLS;
 * a action só transiciona quem está APROVADO. Confirmação com
 * spinner; o diálogo só fecha após a conclusão.
 */
export function ReverterAprovacaoButton({
  id,
  nome,
}: {
  id: string;
  nome: string;
}) {
  const empresa = useEmpresaExibida();
  const [aberto, setAberto] = useState(false);
  const [revertendo, startTransition] = useTransition();

  function confirmar(e: React.MouseEvent) {
    e.preventDefault();
    startTransition(async () => {
      const resultado = await executarAcao(() =>
        reverterAprovacao(id, empresa.id),
      );
      setAberto(false);
      if (!resultado.ok) avisarErro(resultado.error);
      else if (resultado.aviso) toast.warning(resultado.aviso);
      else toast.success(resultado.message ?? "Aprovação revertida.");
    });
  }

  return (
    <AlertDialog
      open={aberto}
      onOpenChange={(proximo) => {
        if (!revertendo) setAberto(proximo);
      }}
    >
      <AlertDialogTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="size-11 text-muted-foreground hover:text-amber-700 sm:size-8"
          aria-label={`Reverter aprovação da despesa de ${nome}`}
        >
          <Undo2 className="size-4" />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Reverter aprovação?</AlertDialogTitle>
          <AlertDialogDescription>
            A despesa de{" "}
            <span className="font-medium text-foreground">{nome}</span> voltará
            para <span className="font-medium">pendente</span> e sairá do
            fechamento, podendo ser aprovada ou negada novamente.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={revertendo} className="h-11 sm:h-8">
            Cancelar
          </AlertDialogCancel>
          <AlertDialogAction
            onClick={confirmar}
            disabled={revertendo}
            className="h-11 bg-amber-700 text-white hover:bg-amber-800 sm:h-8"
          >
            {revertendo ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Revertendo...
              </>
            ) : (
              "Reverter"
            )}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
