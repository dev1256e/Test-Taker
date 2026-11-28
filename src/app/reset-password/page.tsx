import Link from "next/link";
import { AuthShell } from "@/components/auth/auth-shell";
import { ResetPasswordForm } from "@/components/auth/auth-forms";
import { RESET_CODE_TTL_MINUTES } from "@/lib/password";

export default function ResetPasswordPage() {
  return (
    <AuthShell
      title="Reset your password"
      subtitle={`Ask your tutor for a one-time reset code. It works once and expires after ${RESET_CODE_TTL_MINUTES} minutes.`}
      footer={
        <Link href="/login" className="font-medium text-brand-600 hover:underline">
          ← Back to sign in
        </Link>
      }
    >
      <ResetPasswordForm />
    </AuthShell>
  );
}
