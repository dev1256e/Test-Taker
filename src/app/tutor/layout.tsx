import { AppHeader } from "@/components/app-header";
import { requireTutor } from "@/lib/permissions";

export default async function TutorLayout({ children }: { children: React.ReactNode }) {
  const user = await requireTutor();
  return (
    <>
      <AppHeader
        user={user}
        links={[
          { href: "/tutor", label: "Dashboard", exact: true },
          { href: "/tutor/tests", label: "Tests" },
          { href: "/tutor/students", label: "Students" },
        ]}
      />
      <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
    </>
  );
}
