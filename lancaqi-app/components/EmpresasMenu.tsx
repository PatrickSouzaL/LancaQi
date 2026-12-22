"use client";

import Link from "next/link";
import { Building2, Check, Plus } from "lucide-react";

import { trocarEmpresa } from "@/app/actions/empresa-actions";
import {
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { ROTA_ONBOARDING } from "@/lib/auth/destino";
import type { VinculoOrganizacao } from "@/lib/types";

/**
 * Itens de empresa do menu de conta: a ativa, as demais (trocam ao clicar) e o atalho
 * para acrescentar outra. Compartilhado pelas áreas de gestão e do analista.
 */
export function EmpresasMenu({ organizacoes }: { organizacoes: VinculoOrganizacao[] }) {
  const [ativa, ...outras] = organizacoes;

  return (
    <>
      <DropdownMenuLabel className="flex items-center gap-2 text-xs font-normal text-muted-foreground">
        <Check className="size-4 shrink-0" aria-hidden />
        <span className="truncate">{ativa.nome}</span>
      </DropdownMenuLabel>
      {outras.map((o) => (
        <form key={o.id} action={trocarEmpresa}>
          <input type="hidden" name="id" value={o.id} />
          <DropdownMenuItem asChild>
            <button
              type="submit"
              className="w-full cursor-pointer"
              aria-label={`Trocar para ${o.nome}`}
            >
              <Building2 />
              <span className="truncate">{o.nome}</span>
            </button>
          </DropdownMenuItem>
        </form>
      ))}
      <DropdownMenuItem asChild>
        <Link href={ROTA_ONBOARDING}>
          <Plus />
          Adicionar empresa
        </Link>
      </DropdownMenuItem>
      <DropdownMenuSeparator />
    </>
  );
}
