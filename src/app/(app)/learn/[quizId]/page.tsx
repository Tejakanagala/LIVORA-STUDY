import { notFound } from "next/navigation";
import { getPublicSet } from "@/content/catalog";
import { QuizRunner } from "@/components/QuizRunner";
import { requireRole } from "@/lib/auth";

export default async function QuizPage({ params }: { params: Promise<{ quizId: string }> }) {
  const user = await requireRole("student");
  const { quizId } = await params;
  const set = await getPublicSet(quizId, user); // only sets for this student's grade (and school)
  if (!set) notFound();
  return <QuizRunner set={set} />;
}
