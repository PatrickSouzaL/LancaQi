import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeadingSkeleton, TableCardSkeleton } from "@/components/Skeletons";

export default function AnalistaDashboardLoading() {
  return (
    <>
      <PageHeadingSkeleton />
      {/* Hero metric — só descrição + valor (sem a linha de contagem). */}
      <Card className="shadow-sm">
        <CardHeader className="space-y-3">
          <Skeleton className="h-4 w-48" />
          <Skeleton className="h-12 w-56" />
        </CardHeader>
      </Card>
      {/* Mesma grade da tela: gráfico (3/5) + coluna direita (2/5) com reembolso e
          mini-card, ancorada à altura do gráfico. */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <Card className="shadow-sm lg:col-span-3">
          <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-4 space-y-0">
            <div className="space-y-2">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3 w-56" />
            </div>
            <Skeleton className="h-12 w-44 rounded-lg sm:h-7" />
          </CardHeader>
          <CardContent>
            <Skeleton className="aspect-video w-full sm:aspect-[21/9] lg:aspect-[3/1]" />
          </CardContent>
        </Card>
        <div className="flex flex-col gap-4 lg:col-span-2">
          {/* Já reembolsado (fit-content) */}
          <Card className="gap-1 shadow-sm">
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-12 w-44 rounded-lg sm:h-7" />
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              <div className="space-y-1">
                <Skeleton className="h-9 w-32" />
                <Skeleton className="h-4 w-28" />
              </div>
              <div className="flex items-center justify-between border-t border-border pt-2">
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-3 w-16" />
              </div>
            </CardContent>
          </Card>
          {/* Mini-card de lançamentos (cresce até a base do gráfico) */}
          <Card className="flex flex-1 flex-col justify-center shadow-sm">
            <CardHeader className="space-y-2">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-8 w-16" />
              <Skeleton className="h-3 w-36" />
            </CardHeader>
          </Card>
        </div>
      </div>
      <TableCardSkeleton linhas={5} colunas={5} />
    </>
  );
}
