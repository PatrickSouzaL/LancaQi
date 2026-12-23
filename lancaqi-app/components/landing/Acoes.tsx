import Link from "next/link";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Botões de entrada. Quem já tem sessão vê só o caminho para o próprio painel; `painel` é
 * a rota calculada no servidor, ou `null` para visitantes.
 */
export function Acoes({
  painel,
  className,
}: {
  painel: string | null;
  className?: string;
}) {
  if (painel) {
    return (
      <Button asChild className={className}>
        <Link href={painel} prefetch={false}>
          Acessar painel
        </Link>
      </Button>
    );
  }
  return (
    <>
      <Button asChild variant="outline" className={cn("order-2 md:order-1", className)}>
        <Link href="/login">Entrar</Link>
      </Button>
      <Button asChild className={cn("order-1 md:order-2", className)}>
        <Link href="/cadastro">Criar conta</Link>
      </Button>
    </>
  );
}
