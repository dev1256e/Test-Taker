"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, Eye, Hammer, Settings2, Users } from "lucide-react";
import { cn } from "@/lib/utils";

export function TestTabs({ testId }: { testId: string }) {
  const pathname = usePathname();
  const tabs = [
    { href: `/tutor/tests/${testId}/edit`, label: "Build", icon: Hammer },
    { href: `/tutor/tests/${testId}/settings`, label: "Settings", icon: Settings2 },
    { href: `/tutor/tests/${testId}/preview`, label: "Preview", icon: Eye },
    { href: `/tutor/tests/${testId}/assign`, label: "Students", icon: Users },
    { href: `/tutor/tests/${testId}/results`, label: "Results", icon: BarChart3 },
  ];
  return (
    <div className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0">
      <div className="inline-flex min-w-full gap-1 border-b border-stone-200">
        {tabs.map((t) => {
          const active = pathname.startsWith(t.href);
          return (
            <Link
              key={t.href}
              href={t.href}
              className={cn(
                "-mb-px flex shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium transition-colors sm:px-4",
                active ? "border-brand-600 text-brand-700" : "border-transparent text-stone-500 hover:border-stone-300 hover:text-stone-800",
              )}
            >
              <t.icon className="h-4 w-4" />
              {t.label}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
