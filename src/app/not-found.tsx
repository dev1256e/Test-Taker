import { LinkButton } from "@/components/ui";
import { Logo } from "@/components/logo";

export default function NotFound() {
  return (
    <main className="flex min-h-[70vh] items-center justify-center px-4">
      <div className="max-w-md text-center">
        <Logo size={64} className="mx-auto rounded-2xl" />
        <h1 className="mt-6 text-xl font-semibold text-brand-600">Page not found</h1>
        <p className="mt-2 text-sm text-stone-600">This page doesn&apos;t exist, or you don&apos;t have access to it.</p>
        <LinkButton href="/" className="mt-6">
          Go home
        </LinkButton>
      </div>
    </main>
  );
}
