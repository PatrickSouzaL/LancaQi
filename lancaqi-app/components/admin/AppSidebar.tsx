"use client";

import { useTransition } from "react";
import { ChevronsUpDown, Loader2, LogOut } from "lucide-react";

import { sair } from "@/app/actions/auth-actions";
import { BrandMark } from "@/components/BrandMark";
import { EmpresasMenu, useTrocarEmpresa } from "@/components/EmpresasMenu";
import { SidebarNavLinks } from "@/components/admin/SidebarNavLinks";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import { avisarErro, executarAcao } from "@/lib/acao-cliente";
import { ROTULO_PAPEL } from "@/lib/auth/papeis";
import { iniciais } from "@/lib/format";
import type { Usuario } from "@/lib/types";

/**
 * Casca de navegação estável (não re-renderiza ao trocar de feature).
 * `"use client"` por: estado colapsável da Sidebar, `usePathname` (nos links)
 * e o DropdownMenu de perfil. As transições de troca de empresa e de saída vivem aqui
 * porque os itens do menu desmontam no clique.
 */
export function AppSidebar({ usuario }: { usuario: Usuario }) {
  const { setOpenMobile } = useSidebar();
  const { trocando, trocar } = useTrocarEmpresa();
  const [saindo, iniciarSaida] = useTransition();
  const ocupado = trocando || saindo;

  function onTrocar(id: string) {
    // No celular o menu lateral cobre a página e sobrevive à navegação.
    setOpenMobile(false);
    trocar(id);
  }

  function onSair() {
    iniciarSaida(async () => {
      const resultado = await executarAcao(async () => {
        await sair();
        return { ok: true as const };
      });
      if (!resultado.ok) avisarErro(resultado.error);
    });
  }

  return (
    <Sidebar collapsible="icon" role="complementary" aria-label="Menu lateral">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild>
              <div>
                <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                  <BrandMark className="size-4" />
                </div>
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-semibold">LançaQi</span>
                  <span className="truncate text-xs text-muted-foreground">
                    {usuario.organizacao.nome}
                  </span>
                </div>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Navegação</SidebarGroupLabel>
          <SidebarNavLinks />
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger asChild disabled={ocupado}>
                <SidebarMenuButton
                  size="lg"
                  aria-busy={ocupado}
                  className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
                >
                  <Avatar className="size-8 rounded-lg">
                    <AvatarFallback className="rounded-lg bg-primary/10 text-primary">
                      {iniciais(usuario.nome)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="grid flex-1 text-left text-sm leading-tight">
                    <span className="truncate font-medium">
                      {usuario.nome}
                    </span>
                    <span className="truncate text-xs text-muted-foreground">
                      {usuario.email}
                    </span>
                  </div>
                  {ocupado ? (
                    <Loader2 className="ml-auto size-4 animate-spin" />
                  ) : (
                    <ChevronsUpDown className="ml-auto size-4" />
                  )}
                </SidebarMenuButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                className="w-(--radix-dropdown-menu-trigger-width) min-w-56"
                side="top"
                align="end"
              >
                <DropdownMenuLabel className="font-normal">
                  <div className="flex flex-col">
                    <span className="text-sm font-medium">{usuario.nome}</span>
                    <span className="text-xs text-muted-foreground">
                      {ROTULO_PAPEL[usuario.organizacao.papel]}
                    </span>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <EmpresasMenu
                  ativa={usuario.organizacao}
                  organizacoes={usuario.organizacoes}
                  trocando={trocando}
                  onTrocar={onTrocar}
                />
                <DropdownMenuItem
                  onSelect={onSair}
                  className="min-h-11 cursor-pointer sm:min-h-8"
                >
                  <LogOut />
                  Sair
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  );
}
