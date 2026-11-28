import { AppHeader } from "@/components/app-header";
import { requireStudent } from "@/lib/permissions";

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  const user = await requireStudent();
  return (
    <>
      <AppHeader user={user} links={[{ href: "/student", label: "My tests", exact: true }]} />
      <main className="mx-auto max-w-5xl px-4 py-8">{children}</main>
    </>
  );
}
