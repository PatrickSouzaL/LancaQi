import { PageHeadingSkeleton, TableCardSkeleton } from "@/components/Skeletons";

export default function EquipeLoading() {
  return (
    <>
      <PageHeadingSkeleton />
      <TableCardSkeleton linhas={1} colunas={3} />
      <TableCardSkeleton linhas={6} colunas={6} />
    </>
  );
}
