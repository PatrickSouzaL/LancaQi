import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/**
 * Blocos de skeleton reaproveitáveis para os `loading.tsx`. Repetem a grade da tela para
 * o conteúdo não saltar quando chega.
 */

export function PageHeadingSkeleton() {
  return (
    <div className="space-y-2">
      <Skeleton className="h-7 w-48" />
      <Skeleton className="h-4 w-72" />
    </div>
  );
}

/** Linha de KPIs do Dashboard (4 cards). */
export function SummaryCardsSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {Array.from({ length: 4 }).map((_, i) => (
        <Card key={i} className="shadow-sm">
          <CardHeader className="space-y-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-7 w-32" />
            <Skeleton className="h-3 w-20" />
          </CardHeader>
        </Card>
      ))}
    </div>
  );
}

/** Card genérico contendo uma tabela com `linhas` linhas e `colunas` colunas. */
export function TableCardSkeleton({
  linhas = 6,
  colunas = 5,
  comBusca = false,
}: {
  linhas?: number;
  colunas?: number;
  comBusca?: boolean;
}) {
  return (
    <Card className="shadow-sm">
      <CardHeader className="space-y-3">
        <Skeleton className="h-5 w-40" />
        {comBusca && <Skeleton className="h-9 w-full max-w-sm" />}
      </CardHeader>
      <CardContent className="space-y-3">
        {Array.from({ length: linhas }).map((_, i) => (
          <div key={i} className="flex items-center gap-4">
            {Array.from({ length: colunas }).map((_, c) => (
              <Skeleton
                key={c}
                className={c === 0 ? "h-6 flex-[2]" : "h-6 flex-1"}
              />
            ))}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

/** Bloco de gráfico (altura fixa para não saltar). */
export function ChartCardSkeleton({
  altura = "h-72",
  className,
}: {
  altura?: string;
  className?: string;
}) {
  return (
    <Card className={cn("shadow-sm", className)}>
      <CardHeader>
        <Skeleton className="h-5 w-44" />
      </CardHeader>
      <CardContent>
        <Skeleton className={`w-full ${altura}`} />
      </CardContent>
    </Card>
  );
}

/** Card de formulário (rótulos + campos). */
export function FormCardSkeleton({ campos = 4 }: { campos?: number }) {
  return (
    <Card className="max-w-2xl shadow-sm">
      <CardHeader className="space-y-2">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-4 w-64" />
      </CardHeader>
      <CardContent className="space-y-6">
        {Array.from({ length: campos }).map((_, i) => (
          <div key={i} className="space-y-2">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-11 w-full" />
          </div>
        ))}
        <Skeleton className="h-11 w-40" />
      </CardContent>
    </Card>
  );
}
