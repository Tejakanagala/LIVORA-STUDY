import Link from "next/link";
import { updatesFor } from "@/server/updates";
import { requireRole, toStudent } from "@/lib/auth";
import { formatDay } from "@/lib/dates";

export default async function EventsPage() {
  const u = await requireRole("student");
  const s = toStudent(u);
  const { events } = (await updatesFor(u));
  return (
    <div>
      <Link href="/home" className="small">← Home</Link>
      <h1 style={{ marginTop: 8 }}>Upcoming school events</h1>
      <ul className="notice-list">
        {events.map((e) => (
          <li key={e.id}>
            <Link href={`/updates/events/${e.id}`} className="notice-item">
              <strong>{e.title}</strong>
              <span className="xs muted">{formatDay(e.date, { weekday: "short", day: "numeric", month: "short" })} · {e.venue}</span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="demo-note">Sample events for the demo.</p>
    </div>
  );
}
