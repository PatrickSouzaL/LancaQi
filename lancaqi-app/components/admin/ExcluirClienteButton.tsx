"use client";

import { useState, useTransition } from "react";
import { Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { excluirCliente } from "@/app/actions/clientes-actions";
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
 * Exclusão de cliente com confirmação (AlertDialog). A autorização efetiva é da
 * RLS (apenas admin). O diálogo só fecha após a action concluir (spinner no
 * botão durante a transição). No banco, a exclusão só zera o `cliente_id` das despesas.
 */
export function ExcluirClienteButton({
  id,
  nome,
}: {
  id: string;
  nome: string;
}) {
  const empresa = useEmpresaExibida();
  const [aberto, setAberto] = useState(false);
  const [excluindo, startTransition] = useTransition();

  function onOpenChange(next: boolean) {
    // Fechar com a exclusão em andamento pareceria cancelá-la.
    if (!next && excluindo) return;
    setAberto(next);
  }

  function confirmar(e: React.MouseEvent) {
    e.preventDefault();
    startTransition(async () => {
      const resultado = await executarAcao(() => excluirCliente(id, empresa.id));
      if (resultado.ok) {
        toast.success("Cliente excluído.");
        setAberto(false);
      } else {
        avisarErro(resultado.error);
      }
    });
  }

  return (
    <AlertDialog open={aberto} onOpenChange={onOpenChange}>
      <AlertDialogTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="size-11 text-muted-foreground hover:text-destructive md:size-8"
          aria-label={`Excluir ${nome}`}
        >
          <Trash2 className="size-4" />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Excluir cliente?</AlertDialogTitle>
          <AlertDialogDescription>
            <span className="font-medium text-foreground">{nome}</span> sai do
            cadastro, sem volta. As despesas já lançadas são mantidas, mas perdem o
            vínculo com o cliente e passam a somar em “Sem cliente” no fechamento.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={excluindo} className="h-11 md:h-8">
            Cancelar
          </AlertDialogCancel>
          <AlertDialogAction
            onClick={confirmar}
            disabled={excluindo}
            className="h-11 bg-destructive text-white hover:bg-destructive/90 md:h-8"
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
