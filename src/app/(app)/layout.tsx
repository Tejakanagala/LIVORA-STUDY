import { AppShell } from "@/components/AppShell";
import { requireRole, toStudent } from "@/lib/auth";
import { updatesFor } from "@/server/updates";

/** Every tab requires a valid student session; signed-out students go to School Login. */
export default async function TabsLayout({ children }: { children: React.ReactNode }) {
  const user = await requireRole("student"); // teachers/admins go to their own portals
  const student = toStudent(user);
  const { notices } = await updatesFor(user);
  return (
    <AppShell student={student} notices={notices}>
      {children}
    </AppShell>
  );
}
