"use client";

import { useEffect, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Building2, Check, Plus } from "lucide-react";
import { toast } from "sonner";

import { trocarEmpresa } from "@/app/actions/empresa-actions";
import {
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { avisarErro, executarAcao } from "@/lib/acao-cliente";
import { ROTA_ONBOARDING } from "@/lib/auth/destino";
import type { VinculoOrganizacao } from "@/lib/types";

/**
 * Troca da empresa ativa. Chame em um componente que persiste no layout: o menu fecha no
 * clique e desmonta os itens, e a transição iria junto.
 */
export function useTrocarEmpresa() {
  const router = useRouter();
  const [trocando, startTransition] = useTransition();

  // O menu já fechou: sem este aviso, nada na tela diz que a troca está em andamento.
  useEffect(() => {
    if (!trocando) return;
    const aviso = toast.loading("Trocando de empresa...");
    return () => {
      toast.dismiss(aviso);
    };
  }, [trocando]);

  function trocar(id: string) {
    const formData = new FormData();
    formData.set("id", id);
    startTransition(async () => {
      let houveResposta = false;
      const resultado = await executarAcao(async () => {
        const recusa = await trocarEmpresa(formData);
        houveResposta = true;
        return recusa ?? { ok: true as const };
      });
      if (resultado.ok) return;
      avisarErro(resultado.error);
      // Sem rede, o refresh vira navegação do navegador e troca a tela pela de erro dele.
      if (houveResposta) router.refresh();
    });
  }

  return { trocando, trocar };
}

/**
 * Itens de empresa do menu de conta: a ativa, as demais (trocam ao clicar) e o atalho
 * para acrescentar outra. Compartilhado pelas áreas de gestão e do analista.
 */
export function EmpresasMenu({
  ativa,
  organizacoes,
  trocando,
  onTrocar,
}: {
  ativa: Pick<VinculoOrganizacao, "id" | "nome">;
  organizacoes: VinculoOrganizacao[];
  trocando: boolean;
  onTrocar: (id: string) => void;
}) {
  const outras = organizacoes.filter((o) => o.id !== ativa.id);

  return (
    <>
      <DropdownMenuLabel className="flex items-center gap-2 text-xs font-normal text-muted-foreground">
        <Check className="size-4 shrink-0" aria-hidden />
        <span className="truncate">
          <span className="sr-only">Empresa ativa: </span>
          {ativa.nome}
        </span>
      </DropdownMenuLabel>
      {outras.map((o) => (
        <DropdownMenuItem
          key={o.id}
          disabled={trocando}
          onSelect={() => onTrocar(o.id)}
          className="min-h-11 cursor-pointer sm:min-h-8"
          aria-label={`Trocar para ${o.nome}`}
        >
          <Building2 />
          <span className="truncate">{o.nome}</span>
        </DropdownMenuItem>
      ))}
      <DropdownMenuItem asChild className="min-h-11 sm:min-h-8">
        <Link href={ROTA_ONBOARDING}>
          <Plus />
          Adicionar empresa
        </Link>
      </DropdownMenuItem>
      <DropdownMenuSeparator />
    </>
  );
}
