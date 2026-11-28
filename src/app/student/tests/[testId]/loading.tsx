import { ListSkeleton, PageHeaderSkeleton, StatRowSkeleton } from "@/components/skeletons";

export default function Loading() {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeaderSkeleton />
      <StatRowSkeleton />
      <ListSkeleton rows={2} />
    </div>
  );
}