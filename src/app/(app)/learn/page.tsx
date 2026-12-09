import { getPublishedSummaries } from "@/content/catalog";
import { requireRole } from "@/lib/auth";
import { dailyPreparing, ensureDailySetsSoon } from "@/server/daily";
import { LearnView } from "./LearnView";

export default async function LearnPage() {
  const user = await requireRole("student");
  ensureDailySetsSoon(user.grade!);
  const [summaries, preparing] = await Promise.all([getPublishedSummaries(user.grade!, user.schoolId), dailyPreparing(user.grade!)]);
  return <LearnView summaries={summaries} preparing={preparing} />;
}
