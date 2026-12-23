"use client";

import { useTransition } from "react";
import { Loader2, LogOut } from "lucide-react";

import { sair } from "@/app/actions/auth-actions";
import { EmpresasMenu, useTrocarEmpresa } from "@/components/EmpresasMenu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { avisarErro, executarAcao } from "@/lib/acao-cliente";
import { ROTULO_PAPEL } from "@/lib/auth/papeis";
import { iniciais } from "@/lib/format";
import type { Usuario } from "@/lib/types";

/**
 * Identidade do analista na topbar com menu de conta (empresas e Sair).
 *
 * As transições de trocar de empresa e de sair vivem aqui, e não nos itens: o menu fecha
 * no clique e os desmonta antes da resposta do servidor.
 */
export function AnalistaUserMenu({ usuario }: { usuario: Usuario }) {
  const { nome, email, organizacao, organizacoes } = usuario;
  const { trocando, trocar } = useTrocarEmpresa();
  const [saindo, startSaida] = useTransition();
  const ocupado = trocando || saindo;

  function encerrarSessao() {
    startSaida(async () => {
      const resultado = await executarAcao(async () => {
        await sair();
        return { ok: true as const };
      });
      if (!resultado.ok) avisarErro(resultado.error);
    });
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          disabled={ocupado}
          aria-busy={ocupado}
          className="flex shrink-0 items-center gap-2 rounded-lg p-1 transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/75"
        >
          {/* No celular só as iniciais aparecem: o nome do botão não pode depender do que se vê. */}
          <span className="sr-only">
            Conta de {nome}, {ROTULO_PAPEL[organizacao.papel]}
          </span>
          <div aria-hidden className="hidden max-w-40 text-right sm:block">
            <p className="truncate text-sm font-medium">{nome}</p>
            <p className="text-xs text-muted-foreground">
              {ROTULO_PAPEL[organizacao.papel]}
            </p>
          </div>
          <Avatar aria-hidden className="size-9">
            <AvatarFallback className="bg-primary/10 text-sm text-primary">
              {ocupado ? <Loader2 className="size-4 animate-spin" /> : iniciais(nome)}
            </AvatarFallback>
          </Avatar>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="min-w-56" align="end">
        <DropdownMenuLabel className="font-normal">
          <div className="flex flex-col wrap-anywhere">
            <span className="text-sm font-medium">{nome}</span>
            <span className="text-xs text-muted-foreground">{email}</span>
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <EmpresasMenu
          ativa={organizacao}
          organizacoes={organizacoes}
          trocando={trocando}
          onTrocar={trocar}
        />
        <DropdownMenuItem
          className="min-h-11 cursor-pointer sm:min-h-8"
          onSelect={encerrarSessao}
        >
          <LogOut />
          Sair
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
