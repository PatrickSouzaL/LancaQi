"use client";

import { useState, useTransition } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { aprovarDespesa } from "@/app/actions/admin-actions";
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
import { formatarBRL, formatarData } from "@/lib/format";
import type { Despesa } from "@/lib/types";

/**
 * Aprova uma despesa (status PENDENTE → APROVADO) com confirmação. Autorização
 * real na RLS; a action `aprovarDespesa` só transiciona pendentes
 * com o valor e a data exibidos aqui e registra a decisão na trilha de auditoria. O diálogo só
 * fecha após a conclusão (spinner no botão durante a transição). Aprovar libera a
 * despesa para o Fechamento Quinzenal; o pagamento em si acontece lá.
 */
export function AprovarDespesaButton({ despesa }: { despesa: Despesa }) {
  const empresa = useEmpresaExibida();
  const [aberto, setAberto] = useState(false);
  const [aprovando, startTransition] = useTransition();

  function confirmar(e: React.MouseEvent) {
    e.preventDefault();
    startTransition(async () => {
      const resultado = await executarAcao(() =>
        aprovarDespesa(
          { id: despesa.id, valor: despesa.valor_calculado, data: despesa.data },
          empresa.id,
        ),
      );
      setAberto(false);
      if (!resultado.ok) avisarErro(resultado.error);
      else if (resultado.aviso) toast.warning(resultado.aviso);
      else toast.success(resultado.message ?? "Despesa aprovada.");
    });
  }

  return (
    <AlertDialog
      open={aberto}
      onOpenChange={(proximo) => {
        if (!aprovando) setAberto(proximo);
      }}
    >
      <AlertDialogTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="size-11 text-muted-foreground hover:text-emerald-700 sm:size-8"
          aria-label={`Aprovar despesa de ${despesa.usuario_nome}`}
        >
          <CheckCircle2 className="size-4" />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Aprovar despesa?</AlertDialogTitle>
          <AlertDialogDescription>
            A despesa de{" "}
            <span className="font-medium text-foreground">
              {despesa.usuario_nome}
            </span>
            , no valor de{" "}
            <span className="font-medium text-foreground tabular-nums">
              {formatarBRL(despesa.valor_calculado)}
            </span>
            , será marcada como <span className="font-medium">aprovada</span> e
            entrará no fechamento pela data dela ({formatarData(despesa.data)}). O
            analista não poderá mais editá-la.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={aprovando} className="h-11 sm:h-8">
            Cancelar
          </AlertDialogCancel>
          <AlertDialogAction
            onClick={confirmar}
            disabled={aprovando}
            className="h-11 bg-emerald-700 text-white hover:bg-emerald-800 sm:h-8"
          >
            {aprovando ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Aprovando...
              </>
            ) : (
              "Aprovar"
            )}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
