import { APP_NAME, Logo } from "@/components/logo";

/** Two-panel layout for the sign-in, sign-up and reset pages. */
export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      <section className="relative hidden flex-col justify-between overflow-hidden bg-brand-600 p-12 text-cream lg:flex">
        <div className="flex items-center gap-3">
          <Logo size={40} />
          <span className="text-lg font-semibold tracking-tight">{APP_NAME}</span>
        </div>
        <div className="relative z-10 max-w-md">
          <Logo size={160} className="mb-8 rounded-3xl shadow-2xl shadow-black/30" />
          <h2 className="text-3xl font-semibold leading-tight">Practice, attempt and improve, one test at a time.</h2>
          <p className="mt-4 text-sage-200">
            Timed sections, multiple-choice questions and coding problems, all in one place. Your tutor reviews every answer.
          </p>
        </div>
        <div className="text-sm text-sage-300">© {new Date().getFullYear()} {APP_NAME}</div>
        <div className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full bg-sage-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-40 -left-20 h-96 w-96 rounded-full bg-sand-400/20 blur-3xl" />
      </section>

      <section className="flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex flex-col items-center text-center lg:hidden">
            <Logo size={72} className="rounded-2xl" />
            <div className="mt-3 text-lg font-semibold text-brand-600">{APP_NAME}</div>
          </div>
          <h1 className="text-2xl font-semibold text-brand-600">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-stone-600">{subtitle}</p>}
          <div className="mt-6">{children}</div>
          {footer && <div className="mt-6 text-center text-sm text-stone-600">{footer}</div>}
        </div>
      </section>
    </main>
  );
}
