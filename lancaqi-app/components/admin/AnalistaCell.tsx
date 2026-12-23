import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { iniciais } from "@/lib/format";

/**
 * Avatar e nome do analista. `children` são os dados das colunas que somem quando a tabela
 * é estreita (ver `components/ui/table.tsx`): aparecem só nesse caso, sob o nome.
 */
export function AnalistaCell({
  nome,
  children,
}: {
  nome: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-2">
      <Avatar className="hidden size-7 @4xl/tabela:flex">
        <AvatarFallback className="bg-primary/10 text-xs text-primary">
          {iniciais(nome)}
        </AvatarFallback>
      </Avatar>
      <CelulaPrincipal titulo={nome}>{children}</CelulaPrincipal>
    </div>
  );
}

/** Título da linha e, na tabela estreita, o resumo das colunas escondidas. */
export function CelulaPrincipal({
  titulo,
  children,
}: {
  titulo: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="min-w-0">
      <span
        title={titulo}
        className="block font-medium wrap-anywhere whitespace-normal @4xl/tabela:max-w-44 @4xl/tabela:truncate @7xl/tabela:max-w-72"
      >
        {titulo}
      </span>
      {children && (
        // O selo quebra linha: "Licença de software" inteiro tira os botões da tela em 360 px.
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground tabular-nums *:data-[slot=badge]:h-auto *:data-[slot=badge]:justify-start *:data-[slot=badge]:whitespace-normal @4xl/tabela:hidden">
          {children}
        </div>
      )}
    </div>
  );
}
