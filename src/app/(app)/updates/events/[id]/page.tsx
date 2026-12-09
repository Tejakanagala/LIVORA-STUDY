import Link from "next/link";
import { notFound } from "next/navigation";
import { ScienceFairBanner } from "@/components/EventBanner";
import { updatesFor } from "@/server/updates";
import { requireRole, toStudent } from "@/lib/auth";
import { formatLong } from "@/lib/dates";

export default async function EventPage({ params }: { params: Promise<{ id: string }> }) {
  const u = await requireRole("student");
  const s = toStudent(u);
  const { id } = await params;
  const e = (await updatesFor(u)).events.find((x) => x.id === id);
  if (!e) notFound();
  return (
    <div>
      <Link href="/home" className="small">← Home</Link>
      <article className="card" style={{ marginTop: 10 }} data-testid="event-detail">
        {e.banner === "science-fair" && <ScienceFairBanner />}
        <h1 style={{ marginTop: 12 }}>{e.title}</h1>
        <p className="small"><strong>{formatLong(e.date)}</strong>{e.time ? ` · ${e.time}` : ""}<br />{e.venue}</p>
        {e.details.map((d, i) => <p key={i}>{d}</p>)}
        <p className="xs muted">Sample event.</p>
      </article>
    </div>
  );
}
