import { LogOut } from "lucide-react";

import { sair } from "@/app/actions/auth-actions";
import { Button } from "@/components/ui/button";

/** Conta em uso e saída, nas telas de quem está autenticado fora do painel. */
export function ContaAtual({ email }: { email: string }) {
  return (
    <div className="flex items-center justify-between gap-2 border-t pt-4 text-sm text-muted-foreground">
      <span className="min-w-0 truncate" title={email}>
        {email}
      </span>
      <form action={sair}>
        <Button type="submit" variant="ghost" size="sm">
          <LogOut />
          Sair
        </Button>
      </form>
    </div>
  );
}
