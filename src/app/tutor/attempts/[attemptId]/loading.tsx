import { PageHeaderSkeleton, TwoColumnSkeleton } from "@/components/skeletons";

export default function Loading() {
  return (
    <>
      <PageHeaderSkeleton />
      <TwoColumnSkeleton />
    </>
  );
}