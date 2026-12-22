/**
 * Itens de navegação da área administrativa, compartilhados entre a Sidebar
 * (links + estado ativo) e o Header (título da seção/breadcrumb).
 *
 * Ícones e rótulos conforme Visao_Administrador.md → seção "Navegação".
 *
 * Visibilidade por papel: estas são telas de gestão (OWNER e ADMIN), protegidas no
 * servidor e pela RLS — esconder o menu nunca é a barreira de segurança.
 */
import {
  CalendarClock,
  ClipboardCheck,
  History,
  LayoutDashboard,
  PlusCircle,
  ShieldCheck,
  SlidersHorizontal,
  Users,
  UsersRound,
  type LucideIcon,
} from "lucide-react";

import { ehGestor } from "@/lib/auth/papeis";
import type { PapelOrganizacao } from "@/lib/types";

export interface ItemNavegacao {
  titulo: string;
  href: string;
  icone: LucideIcon;
}

export const NAV_ADMIN: ItemNavegacao[] = [
  { titulo: "Dashboard", href: "/admin/dashboard", icone: LayoutDashboard },
  { titulo: "Novo Lançamento", href: "/admin/lancamento", icone: PlusCircle },
  { titulo: "Aprovações", href: "/admin/aprovacoes", icone: ClipboardCheck },
  { titulo: "Auditoria", href: "/admin/auditoria", icone: ShieldCheck },
  { titulo: "Clientes", href: "/admin/clientes", icone: Users },
  { titulo: "Equipe", href: "/admin/equipe", icone: UsersRound },
  {
    titulo: "Fechamento Quinzenal",
    href: "/admin/fechamento",
    icone: CalendarClock,
  },
  {
    titulo: "Configurações de Taxas",
    href: "/admin/configuracoes",
    icone: SlidersHorizontal,
  },
];

/**
 * Navegação do Analista (usuário comum). Sob o prefixo `/analista/*` para
 * conviver com a área admin (que ocupa as rotas-raiz) sem colidir no roteador.
 */
export const NAV_ANALISTA: ItemNavegacao[] = [
  { titulo: "Dashboard", href: "/analista/dashboard", icone: LayoutDashboard },
  { titulo: "Histórico", href: "/analista/historico", icone: History },
];

/**
 * Rota inicial resolvida pelo papel na empresa ativa (`membros_organizacao.role`).
 * Fonte única de verdade do roteamento pós-login.
 */
export function rotaInicialPorPapel(papel: PapelOrganizacao): string {
  return ehGestor(papel) ? "/admin/dashboard" : "/analista/dashboard";
}

/** Resolve o título da seção atual a partir do pathname (match por prefixo). */
export function tituloDaRota(pathname: string): string {
  const item = [...NAV_ADMIN, ...NAV_ANALISTA].find(
    (i) => pathname === i.href || pathname.startsWith(`${i.href}/`),
  );
  return item?.titulo ?? "LançaQi";
}
