import { ActionForm } from "@/components/ActionForm";
import { requireRole } from "@/lib/auth";
import { sql } from "@/server/db";
import { MAX_BANNERS } from "@/server/banners";
import { deleteBanner } from "../actions";
import { BannerUpload } from "./BannerUpload";

const d = (x: unknown) => String(x instanceof Date ? x.toISOString() : x).slice(0, 10);

export default async function BannersPage() {
  const a = await requireRole("admin");
  const rows = await sql`select id, title, link_href, grades, ends_on, created_at, octet_length(image) as bytes from school_banners where school_id = ${a.schoolId} order by sort, created_at desc`;
  return (
    <div>
      <div className="page-head"><h1>Home banners</h1><span className="small muted">Pictures for upcoming events or announcements, shown at the top of every student&apos;s Home. Up to {MAX_BANNERS}.</span></div>
      <div className="split">
        <section className="card">
          <h2>Add a banner</h2>
          <BannerUpload />
        </section>
        <section className="card" data-testid="banner-list">
          <h2>Live banners ({rows.length})</h2>
          {rows.length ? (
            <ul className="list">
              {rows.map((b) => (
                <li key={b.id} className="stack-form" data-testid="banner-row">
                  <div className="banner-frame">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/api/banners/${b.id}`} alt={b.title} />
                  </div>
                  <div className="row-between">
                    <span>
                      <strong>{b.title}</strong>
                      <span className="xs muted" style={{ display: "block" }}>
                        {b.grades ? `Classes ${(b.grades as number[]).join(", ")}` : "Whole school"}
                        {b.ends_on ? ` · until ${d(b.ends_on)}` : ""}
                        {b.link_href ? ` · opens ${b.link_href}` : ""} · {Math.round(b.bytes / 1024)} KB
                      </span>
                    </span>
                    <ActionForm action={deleteBanner} submitLabel="Delete" confirmLabel="Confirm delete" danger small>
                      <input type="hidden" name="id" value={b.id} />
                    </ActionForm>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="small muted">No banners yet. Students see their Home without one.</p>
          )}
        </section>
      </div>
    </div>
  );
}
