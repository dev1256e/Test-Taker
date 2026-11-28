"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export function TestTabs({ testId }: { testId: string }) {
  const pathname = usePathname();
  const tabs = [
    { href: `/tutor/tests/${testId}/edit`, label: "Build" },
    { href: `/tutor/tests/${testId}/preview`, label: "Preview" },
    { href: `/tutor/tests/${testId}/assign`, label: "Assign students" },
    { href: `/tutor/tests/${testId}/results`, label: "Results & grading" },
  ];
  return (
    <div className="-mx-4 flex gap-1 overflow-x-auto border-b border-stone-200 px-4 [scrollbar-width:none] sm:mx-0 sm:px-0">
      {tabs.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          className={cn(
            "-mb-px shrink-0 whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium sm:px-4",
            pathname.startsWith(t.href)
              ? "border-brand-600 text-brand-700"
              : "border-transparent text-stone-500 hover:text-stone-800",
          )}
        >
          {t.label}
        </Link>
      ))}
    </div>
  );
}
