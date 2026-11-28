import { redirect } from "next/navigation";

export default async function TestIndex({ params }: { params: Promise<{ testId: string }> }) {
  const { testId } = await params;
  redirect(`/tutor/tests/${testId}/edit`);
}
