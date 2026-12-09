import Link from "next/link";
import { updatesFor } from "@/server/updates";
import { requireRole, toStudent } from "@/lib/auth";
import { formatDay } from "@/lib/dates";

export default async function CalendarPage() {
  const u = await requireRole("student");
  const s = toStudent(u);
  const { exams } = (await updatesFor(u));
  const months = new Map<string, typeof exams>();
  for (const e of exams) {
    const m = formatDay(e.date, { month: "long", year: "numeric" });
    months.set(m, [...(months.get(m) ?? []), e]);
  }
  return (
    <div>
      <Link href="/home" className="small">← Home</Link>
      <h1 style={{ marginTop: 8 }}>Exam calendar</h1>
      <p className="small muted">Class {s.grade}-{s.section} · in date order</p>
      {[...months].map(([m, list]) => (
        <section key={m} className="card" style={{ marginTop: 10 }} data-testid="calendar-month">
          <h2>{m}</h2>
          <ul className="exam-list">
            {list.map((e) => (
              <li key={e.id} data-testid="calendar-exam">
                <span className="exam-date">{formatDay(e.date, { weekday: "short", day: "numeric", month: "short" })}</span>
                <span className="exam-subject">
                  {e.subject}
                  <span className="xs muted">{e.time ?? "Time to be announced"}{e.note ? ` · ${e.note}` : ""}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <p className="demo-note">Sample exam dates for the demo.</p>
    </div>
  );
}
