"use client";

import { useActionState } from "react";
import { Copy, Loader2, UserPlus } from "lucide-react";
import { toast } from "sonner";

import { criarConvite } from "@/app/actions/equipe-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useRetomarTransicao } from "@/hooks/use-retomar-transicao";
import { ROTULO_PAPEL } from "@/lib/auth/papeis";

/**
 * Gera um link de convite. O app não envia e-mail: quem convida copia o link, que
 * aparece uma única vez. Só o proprietário pode convidar administradores.
 */
export function ConvidarForm({ podeConvidarAdmin }: { podeConvidarAdmin: boolean }) {
  const [estado, executar, enviando] = useActionState(criarConvite, null);
  useRetomarTransicao(enviando);
  const erro = estado && !estado.ok ? estado.error : null;

  async function copiar(link: string) {
    try {
      await navigator.clipboard.writeText(link);
      toast.success("Link copiado.");
    } catch {
      toast.error("Não foi possível copiar. Selecione o link e copie manualmente.");
    }
  }

  return (
    <div className="grid gap-4">
      <form
        action={executar}
        noValidate
        className="grid items-start gap-4 sm:grid-cols-[1fr_auto_auto]"
      >
        <div className="grid gap-2">
          <Label htmlFor="convite-email">E-mail</Label>
          <Input
            id="convite-email"
            name="email"
            type="email"
            defaultValue={estado && !estado.ok ? estado.email : ""}
            placeholder="pessoa@exemplo.com"
            autoComplete="off"
            className="h-11"
            aria-invalid={Boolean(erro)}
            aria-describedby={erro ? "convite-erro" : undefined}
          />
          {erro && (
            <p id="convite-erro" role="alert" className="text-sm text-destructive">
              {erro}
            </p>
          )}
        </div>
        <div className="grid gap-2">
          <Label htmlFor="convite-papel">Papel</Label>
          <Select name="papel" defaultValue="ANALISTA">
            <SelectTrigger
              id="convite-papel"
              className="w-full data-[size=default]:h-11 sm:w-44"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent position="popper">
              <SelectItem value="ANALISTA">{ROTULO_PAPEL.ANALISTA}</SelectItem>
              {podeConvidarAdmin && (
                <SelectItem value="ADMIN">{ROTULO_PAPEL.ADMIN}</SelectItem>
              )}
            </SelectContent>
          </Select>
        </div>
        <Button type="submit" disabled={enviando} className="h-11 sm:mt-5.5">
          {enviando ? <Loader2 className="animate-spin" /> : <UserPlus />}
          Gerar convite
        </Button>
      </form>

      {estado?.ok && (
        <div role="status" className="grid gap-2 rounded-lg bg-accent p-4 text-sm">
          <p>
            Envie este link para <strong className="break-all">{estado.email}</strong>. Ele
            vale por 7 dias, só funciona com esse e-mail e não será exibido de novo.
          </p>
          <div className="flex gap-2">
            <Input
              readOnly
              value={estado.link}
              aria-label="Link do convite"
              onFocus={(e) => e.target.select()}
              className="h-11 bg-card font-mono text-xs"
            />
            <Button
              type="button"
              variant="outline"
              className="h-11"
              onClick={() => copiar(estado.link)}
            >
              <Copy />
              Copiar
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
