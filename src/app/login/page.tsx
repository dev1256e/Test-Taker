import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/auth-forms";
import { getSessionUser } from "@/lib/permissions";

export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ reset?: string }> }) {
  const user = await getSessionUser();
  if (user) redirect(user.role === "TUTOR" ? "/tutor" : "/student");
  const { reset } = await searchParams;

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in to see your tests."
      footer={
        <>
          New here?{" "}
          <Link href="/signup" className="font-medium text-brand-600 hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <LoginForm notice={reset ? "Your password has been changed. Sign in with your new password." : undefined} />
      <div className="mt-4 text-center text-sm">
        <Link href="/reset-password" className="text-sage-700 hover:text-brand-600 hover:underline">
          Forgot your password?
        </Link>
      </div>
    </AuthShell>
  );
}
