import Link from "next/link";
import { LogOut } from "lucide-react";
import { logoutAction } from "@/actions/auth";
import { APP_NAME, Logo } from "@/components/logo";
import { NavLinks } from "@/components/nav-links";
import type { SessionUser } from "@/lib/permissions";

export function initials(name: string | null | undefined, email: string): string {
  const src = (name ?? "").trim() || email;
  const parts = src.split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || "?";
}

export function AppHeader({
  user,
  links,
}: {
  user: SessionUser;
  links: { href: string; label: string; exact?: boolean }[];
}) {
  return (
    <header className="sticky top-0 z-20 bg-brand-600 text-cream shadow-sm">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-3 sm:gap-6 sm:px-4">
        <Link href="/" className="flex shrink-0 items-center gap-2.5 font-semibold tracking-tight" aria-label={APP_NAME}>
          <Logo size={36} className="ring-1 ring-white/20" />
          <span className="hidden md:inline">{APP_NAME}</span>
        </Link>
        <NavLinks links={links} />
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <div className="hidden text-right text-xs leading-tight lg:block">
            <div className="font-medium">{user.name ?? user.email}</div>
            <div className="text-sage-200">{user.role === "TUTOR" ? "Tutor" : "Student"}</div>
          </div>
          <div
            className="flex h-9 w-9 items-center justify-center rounded-full bg-sand-400 text-xs font-semibold text-brand-700"
            title={`${user.name ?? user.email} (${user.role === "TUTOR" ? "Tutor" : "Student"})`}
          >
            {initials(user.name, user.email)}
          </div>
          <form action={logoutAction}>
            <button
              className="flex items-center gap-1.5 rounded-md px-2 py-1.5 text-sm text-sage-100 hover:bg-white/10 hover:text-white"
              aria-label="Sign out"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}
