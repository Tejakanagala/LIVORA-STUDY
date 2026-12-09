import Link from "next/link";
import { notFound } from "next/navigation";
import { ownResult } from "@/content/school/results";
import { updatesFor } from "@/server/updates";
import { requireRole, toStudent } from "@/lib/auth";
import { formatLong } from "@/lib/dates";
import { AvatarArt, PetArt } from "@/components/Characters";
import { TIER_EXPRESSION, resultTier, tierMessage } from "@/lib/characters";

// Rendered on the server from the session: a student only ever receives their own marks.
export default async function ResultPage({ params }: { params: Promise<{ id: string }> }) {
  const u = await requireRole("student");
  const s = toStudent(u);
  const { id } = await params;
  const ann = (await updatesFor(u)).results.find((r) => r.id === id);
  if (!ann) notFound();
  const mine = ownResult(s.studentId, id);
  const total = mine?.subjects.reduce((n, x) => n + x.marks, 0) ?? 0;
  const max = mine?.subjects.reduce((n, x) => n + x.max, 0) ?? 0;
  return (
    <div>
      <Link href="/home" className="small">← Home</Link>
      <article className="card" style={{ marginTop: 10 }} data-testid="result-detail">
        <div className="eyebrow">Published {formatLong(ann.publishedOn)}</div>
        <h1 style={{ marginTop: 4 }}>{ann.title}</h1>
        <p className="small muted">{s.name} · Class {s.grade}-{s.section}. Only you can see these marks.</p>
        {mine ? (
          <>
            {(() => {
              const tier = resultTier(total, max);
              const look = TIER_EXPRESSION[tier];
              return (
                <div className={`result-hero tier-${tier}`} data-testid="school-result-hero" data-tier={tier}>
                  <div className="result-hero-art" aria-hidden="true">
                    <AvatarArt id={u.character.avatarId ?? "avatar-01"} expr={look.avatar} height={120} sizes="110px" />
                    <PetArt id={u.character.petId ?? "gecko"} expr={look.pet} height={66} sizes="74px" />
                  </div>
                  <div className="result-hero-text">
                    <div className="stat-value">{Math.round((total / max) * 100)}%</div>
                    <p className="result-msg" data-testid="school-result-message">{tierMessage(tier, id + s.studentId)}</p>
                  </div>
                </div>
              );
            })()}
            <table className="marks">
              <thead>
                <tr><th scope="col">Subject</th><th scope="col">Marks</th><th scope="col">Grade</th></tr>
              </thead>
              <tbody>
                {mine.subjects.map((x) => (
                  <tr key={x.subject}><td>{x.subject}</td><td>{x.marks} / {x.max}</td><td>{x.grade}</td></tr>
                ))}
              </tbody>
              <tfoot>
                <tr><th scope="row">Total</th><td>{total} / {max}</td><td>{Math.round((total / max) * 100)}%</td></tr>
              </tfoot>
            </table>
            {mine.remark && <p className="small" style={{ marginTop: 10 }}><strong>Teacher&apos;s remark:</strong> {mine.remark}</p>}
          </>
        ) : (
          <p>Your marks for this test are not available yet.</p>
        )}
        <p className="xs muted">Sample results.</p>
      </article>
    </div>
  );
}
