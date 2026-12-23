"use client";

import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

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
 * Botão com confirmação para uma Server Action. A autorização real é da action e do
 * banco.
 */
export function ConfirmarAcaoButton({
  acao,
  rotulo,
  alvo,
  titulo,
  descricao,
  sucesso,
  destrutiva = false,
}: {
  acao: () => Promise<{ ok: true; aviso?: string } | { ok: false; error: string }>;
  rotulo: string;
  /** Nome do item, para o leitor de tela diferenciar botões iguais na tabela. */
  alvo: string;
  titulo: string;
  descricao: string;
  sucesso: string;
  destrutiva?: boolean;
}) {
  const [aberto, setAberto] = useState(false);
  const [salvando, startTransition] = useTransition();

  function onOpenChange(next: boolean) {
    // Fechar com a operação em andamento pareceria cancelá-la.
    if (!next && salvando) return;
    setAberto(next);
  }

  function confirmar(e: React.MouseEvent) {
    e.preventDefault();
    startTransition(async () => {
      const resultado = await executarAcao(acao);
      if (!resultado.ok) {
        avisarErro(resultado.error);
        return;
      }
      if (resultado.aviso) toast.warning(resultado.aviso);
      else toast.success(sucesso);
      setAberto(false);
    });
  }

  return (
    <AlertDialog open={aberto} onOpenChange={onOpenChange}>
      <AlertDialogTrigger asChild>
        <Button
          size="sm"
          variant="outline"
          className="h-11 md:h-8"
          aria-label={`${rotulo} ${alvo}`}
        >
          {rotulo}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{titulo}</AlertDialogTitle>
          <AlertDialogDescription>
            <span className="font-medium text-foreground">{alvo}</span> {descricao}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={salvando} className="h-11 md:h-8">
            Cancelar
          </AlertDialogCancel>
          <AlertDialogAction
            onClick={confirmar}
            disabled={salvando}
            className={cn(
              "h-11 md:h-8",
              destrutiva && "bg-destructive text-white hover:bg-destructive/90",
            )}
          >
            {salvando && <Loader2 className="size-4 animate-spin" />}
            {rotulo}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
