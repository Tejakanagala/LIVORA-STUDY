import { StaffShell } from "@/components/StaffShell";
import { requireRole } from "@/lib/auth";

export const metadata = { title: "Teacher · Livora Study" };

export default async function TeacherLayout({ children }: { children: React.ReactNode }) {
  const t = await requireRole("teacher");
  return (
    <StaffShell role="Teacher" name={t.name} school={`${t.schoolName} · ${t.schoolCode}`} nav={[{ href: "/teacher", label: "My classes" }]}>
      {children}
    </StaffShell>
  );
}
