"use client";

// Client por `usePathname` (rota ativa) e para fechar o menu do celular ao navegar.
import Link from "next/link";
import { usePathname } from "next/navigation";

import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { NAV_ADMIN } from "@/lib/navegacao";
import { cn } from "@/lib/utils";

export function SidebarNavLinks() {
  const pathname = usePathname();
  const { setOpenMobile } = useSidebar();

  return (
    <nav aria-label="Navegação principal">
      <SidebarMenu>
        {NAV_ADMIN.map((item) => {
          const ativo =
            pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icone = item.icone;
          return (
            <SidebarMenuItem key={item.href}>
              <SidebarMenuButton
                asChild
                isActive={ativo}
                tooltip={item.titulo}
                // Ativo: fundo azul suave + texto/ícone na cor primária.
                // Inativo: texto em muted. `!` para vencer o estilo padrão (sidebar-accent).
                className={cn(
                  "max-md:h-11 data-active:bg-primary/10! data-active:font-medium data-active:text-primary!",
                  !ativo && "text-muted-foreground",
                )}
              >
                <Link
                  href={item.href}
                  aria-current={ativo ? "page" : undefined}
                  onClick={() => setOpenMobile(false)}
                >
                  <Icone />
                  <span>{item.titulo}</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          );
        })}
      </SidebarMenu>
    </nav>
  );
}
