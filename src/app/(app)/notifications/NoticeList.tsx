"use client";
import Link from "next/link";
import type { Notice } from "@/content/school/types";
import { formatDay } from "@/lib/dates";
import { useReadNotices } from "@/lib/storage/repos";

const KIND: Record<Notice["kind"], string> = { announcement: "Announcement", exam: "Exam date", result: "Results" };

export function NoticeList({ notices }: { notices: Notice[] }) {
  const read = useReadNotices();
  if (!read) return <p className="muted">Loading…</p>;
  return (
    <div>
      <Link href="/home" className="small">← Home</Link>
      <h1 style={{ marginTop: 8 }}>Notifications</h1>
      {notices.length === 0 ? (
        <div className="card small muted">No notices for your class.</div>
      ) : (
        <ul className="notice-list" data-testid="notice-list">
          {notices.map((n) => {
            const unread = !read.includes(n.id);
            return (
              <li key={n.id}>
                <Link href={`/notifications/${n.id}`} className={`notice-item ${unread ? "unread" : ""}`} data-testid={`notice-${n.id}`} data-unread={unread}>
                  <span className={`notice-kind kind-${n.kind}`}>{KIND[n.kind]}</span>
                  <strong>{n.title}</strong>
                  <span className="xs muted">
                    {formatDay(n.date, { weekday: "short", day: "numeric", month: "short" })}
                    {unread && <span className="unread-dot" aria-label="Unread" />}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      <p className="demo-note">Sample school notices for the demo.</p>
    </div>
  );
}
