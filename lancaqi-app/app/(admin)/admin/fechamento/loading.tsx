import { PageHeadingSkeleton, TableCardSkeleton } from "@/components/Skeletons";
import { Skeleton } from "@/components/ui/skeleton";

export default function FechamentoLoading() {
  return (
    <>
      <PageHeadingSkeleton />
      <Skeleton className="h-12 w-full sm:h-9 sm:w-80" />
      <TableCardSkeleton linhas={4} colunas={4} />
      <TableCardSkeleton linhas={4} colunas={4} />
      <TableCardSkeleton linhas={6} colunas={6} />
    </>
  );
}
