"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { Check, Copy, Loader2, UserPlus } from "lucide-react";
import { toast } from "sonner";

import { criarConvite, type CriarConviteState } from "@/app/actions/equipe-actions";
import { useEmpresaExibida } from "@/components/EmpresaAtiva";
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
import { executarAcao } from "@/lib/acao-cliente";
import { ROTULO_PAPEL } from "@/lib/auth/papeis";

/**
 * Gera um link de convite. O app não envia e-mail: quem convida copia o link, que
 * aparece uma única vez. Só o proprietário pode convidar administradores.
 */
export function ConvidarForm({ podeConvidarAdmin }: { podeConvidarAdmin: boolean }) {
  const empresa = useEmpresaExibida();
  // Fora do select nativo do Radix: após cada envio o React limpa o formulário, e o
  // select voltaria a "Analista" com a tela ainda mostrando "Administrador".
  const [papel, setPapel] = useState("ANALISTA");
  const [linkCopiado, setLinkCopiado] = useState<string | null>(null);
  const campoEmail = useRef<HTMLInputElement>(null);
  const campoLink = useRef<HTMLInputElement>(null);

  const [estado, executar, enviando] = useActionState(
    async (anterior: CriarConviteState, formData: FormData): Promise<CriarConviteState> => {
      // `null` é só o estado inicial: a action sempre devolve um resultado.
      const resultado = await executarAcao(
        async () => (await criarConvite(anterior, formData))!,
      );
      if (resultado.ok) return resultado;
      return { ...resultado, email: String(formData.get("email") ?? "") };
    },
    null,
  );
  const erro = estado && !estado.ok ? estado.error : null;
  const convite = estado?.ok ? estado : null;
  const copiado = convite !== null && convite.link === linkCopiado;

  useEffect(() => {
    if (estado && !estado.ok) campoEmail.current?.focus();
  }, [estado]);

  async function copiar(link: string) {
    try {
      await navigator.clipboard.writeText(link);
      setLinkCopiado(link);
    } catch {
      // Sem o foco, nem todo navegador mostra a seleção nem copia com o teclado.
      campoLink.current?.focus();
      campoLink.current?.select();
      toast.error("Não foi possível copiar. Copie o link selecionado manualmente.");
    }
  }

  return (
    <div>
      <form
        action={executar}
        noValidate
        className="grid items-start gap-4 sm:grid-cols-[1fr_auto_auto]"
      >
        <input type="hidden" name="empresa" value={empresa.id} />
        <input type="hidden" name="papel" value={papel} />
        <div className="grid gap-2">
          <Label htmlFor="convite-email">E-mail</Label>
          <Input
            ref={campoEmail}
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
          <Select value={papel} onValueChange={setPapel}>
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

      <div className={convite ? "mt-4 grid gap-3 rounded-lg bg-accent p-4 text-sm" : undefined}>
        {/* A região existe antes do texto: o leitor de tela só anuncia o que muda nela. */}
        <div role="status" className="grid gap-1">
          {convite && (
            <>
              <p className="font-medium wrap-anywhere">Convite para {convite.empresa}</p>
              <p>
                Envie o link para <strong className="break-all">{convite.email}</strong>.
                Ele vale por 7 dias, funciona uma única vez e só com esse e-mail. Copie
                agora: o link não será exibido de novo.
              </p>
            </>
          )}
        </div>
        {convite && (
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              ref={campoLink}
              readOnly
              value={convite.link}
              aria-label="Link do convite"
              onFocus={(e) => e.target.select()}
              className="h-11 bg-card font-mono text-xs"
            />
            <Button
              type="button"
              variant="outline"
              className="h-11"
              onClick={() => copiar(convite.link)}
            >
              {copiado ? <Check /> : <Copy />}
              {copiado ? "Link copiado" : "Copiar link"}
            </Button>
          </div>
        )}
        <p role="status" className="sr-only">
          {copiado && "Link copiado."}
        </p>
      </div>
    </div>
  );
}
