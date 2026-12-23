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
  acao: () => Promise<{ ok: true } | { ok: false; error: string }>;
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

  function confirmar(e: React.MouseEvent) {
    e.preventDefault();
    startTransition(async () => {
      const resultado = await acao();
      if (resultado.ok) {
        toast.success(sucesso);
        setAberto(false);
      } else {
        toast.error(resultado.error);
      }
    });
  }

  return (
    <AlertDialog open={aberto} onOpenChange={setAberto}>
      <AlertDialogTrigger asChild>
        <Button size="sm" variant="outline" aria-label={`${rotulo} ${alvo}`}>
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
          <AlertDialogCancel disabled={salvando}>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            onClick={confirmar}
            disabled={salvando}
            className={
              destrutiva
                ? "bg-destructive text-white hover:bg-destructive/90"
                : undefined
            }
          >
            {salvando && <Loader2 className="size-4 animate-spin" />}
            {rotulo}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
