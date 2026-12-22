"use client";

import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import { definirAcesso } from "@/app/actions/usuarios-actions";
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

const TEXTOS = {
  APROVADO: {
    botao: "Liberar",
    titulo: "Liberar acesso?",
    descricao: "poderá lançar despesas e verá o cadastro de clientes e as taxas.",
    sucesso: "Acesso liberado.",
  },
  BLOQUEADO: {
    botao: "Bloquear",
    titulo: "Bloquear acesso?",
    descricao: "deixará de acessar o app. O histórico de despesas é mantido.",
    sucesso: "Acesso bloqueado.",
  },
} as const;

/** Libera ou bloqueia uma conta, com confirmação. A autorização real é do banco. */
export function AcessoUsuarioButton({
  id,
  nome,
  status,
}: {
  id: string;
  nome: string;
  status: "APROVADO" | "BLOQUEADO";
}) {
  const [aberto, setAberto] = useState(false);
  const [salvando, startTransition] = useTransition();
  const t = TEXTOS[status];

  function confirmar(e: React.MouseEvent) {
    e.preventDefault();
    startTransition(async () => {
      const resultado = await definirAcesso(id, status);
      if (resultado.ok) {
        toast.success(t.sucesso);
        setAberto(false);
      } else {
        toast.error(resultado.error);
      }
    });
  }

  return (
    <AlertDialog open={aberto} onOpenChange={setAberto}>
      <AlertDialogTrigger asChild>
        <Button
          size="sm"
          variant={status === "APROVADO" ? "default" : "outline"}
          aria-label={`${t.botao} ${nome}`}
        >
          {t.botao}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t.titulo}</AlertDialogTitle>
          <AlertDialogDescription>
            <span className="font-medium text-foreground">{nome}</span> {t.descricao}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={salvando}>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            onClick={confirmar}
            disabled={salvando}
            className={
              status === "BLOQUEADO"
                ? "bg-destructive text-white hover:bg-destructive/90"
                : undefined
            }
          >
            {salvando && <Loader2 className="size-4 animate-spin" />}
            {t.botao}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
