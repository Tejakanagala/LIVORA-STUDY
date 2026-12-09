import { notFound } from "next/navigation";
import { updatesFor } from "@/server/updates";
import { requireRole, toStudent } from "@/lib/auth";
import { NoticeDetail } from "./NoticeDetail";

export default async function NoticePage({ params }: { params: Promise<{ id: string }> }) {
  const u = await requireRole("student");
  const s = toStudent(u);
  const { id } = await params;
  const notice = (await updatesFor(u)).notices.find((n) => n.id === id);
  if (!notice) notFound();
  return <NoticeDetail notice={notice} />;
}
