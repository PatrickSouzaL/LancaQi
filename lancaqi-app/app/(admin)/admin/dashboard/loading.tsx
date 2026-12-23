import {
  ChartCardSkeleton,
  PageHeadingSkeleton,
  SummaryCardsSkeleton,
  TableCardSkeleton,
} from "@/components/Skeletons";

export default function DashboardLoading() {
  return (
    <>
      <PageHeadingSkeleton />
      <SummaryCardsSkeleton />
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <ChartCardSkeleton altura="h-64 xl:h-96" className="xl:col-span-2" />
        <ChartCardSkeleton altura="h-[28rem] lg:h-64 xl:h-[28rem]" />
      </div>
      <TableCardSkeleton linhas={5} colunas={5} />
    </>
  );
}
