import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { TestForm } from "@/components/test-builder/test-form";
import { requireTutor } from "@/lib/permissions";

export default async function NewTestPage() {
  await requireTutor();
  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/tutor/tests" className="mb-3 inline-flex items-center gap-1.5 text-sm text-stone-500 hover:text-stone-800">
        <ArrowLeft className="h-4 w-4" /> All tests
      </Link>
      <PageHeader title="New test" subtitle="Pick the type, set the schedule and choose the instructions. You'll add questions next." />
      <TestForm />
    </div>
  );
}
