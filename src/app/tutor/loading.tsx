import { ListSkeleton, PageHeaderSkeleton, StatRowSkeleton } from "@/components/skeletons";

export default function Loading() {
  return (
    <>
      <PageHeaderSkeleton />
      <StatRowSkeleton />
      <ListSkeleton rows={3} />
    </>
  );
}