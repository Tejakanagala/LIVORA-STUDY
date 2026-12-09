import { getPublishedSummaries } from "@/content/catalog";
import { requireRole } from "@/lib/auth";
import { bannersFor } from "@/server/banners";
import { gradeLeaderboard } from "@/server/leaderboard";
import { updatesFor } from "@/server/updates";
import { dailyPreparing, ensureDailySetsSoon } from "@/server/daily";
import { HomeView } from "./HomeView";

export default async function HomePage() {
  const user = await requireRole("student");
  ensureDailySetsSoon(user.grade!); // automatic daily AI sets for this grade (runs after the response)
  const [{ events, exams, results }, summaries, preparing, banners, leaderboard] = await Promise.all([
    updatesFor(user),
    getPublishedSummaries(user.grade!, user.schoolId),
    dailyPreparing(user.grade!),
    bannersFor(user),
    gradeLeaderboard(user),
  ]);
  return <HomeView preparing={preparing} summaries={summaries} events={events} exams={exams} results={results} leaderboard={leaderboard} banners={banners} grade={user.grade!} />;
}
