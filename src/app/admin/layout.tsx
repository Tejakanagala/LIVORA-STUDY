import { StaffShell } from "@/components/StaffShell";
import { requireRole } from "@/lib/auth";

export const metadata = { title: "Admin · Livora Study" };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const a = await requireRole("admin");
  return (
    <StaffShell
      role="Admin"
      name={a.name}
      school={`${a.schoolName} · ${a.schoolCode}`}
      nav={[
        { href: "/admin", label: "Overview" },
        { href: "/admin/teachers", label: "Teachers" },
        { href: "/admin/students", label: "Students" },
        { href: "/admin/subjects", label: "Subjects" },
        { href: "/admin/daily", label: "Daily AI sets" },
        { href: "/admin/updates", label: "School updates" },
        { href: "/admin/banners", label: "Home banners" },
      ]}
    >
      {children}
    </StaffShell>
  );
}
