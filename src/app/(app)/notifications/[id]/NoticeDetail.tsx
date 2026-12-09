"use client";
import Link from "next/link";
import { useEffect } from "react";
import type { Notice } from "@/content/school/types";
import { formatLong } from "@/lib/dates";
import { markNoticeRead } from "@/lib/storage/repos";

export function NoticeDetail({ notice }: { notice: Notice }) {
  useEffect(() => markNoticeRead(notice.id), [notice.id]); // opening a notice marks it read
  return (
    <div>
      <Link href="/notifications" className="small">← Notifications</Link>
      <article className="card" style={{ marginTop: 10 }} data-testid="notice-detail">
        <div className="eyebrow">{formatLong(notice.date)}</div>
        <h1 style={{ marginTop: 4 }}>{notice.title}</h1>
        {notice.body.map((p, i) => (
          <p key={i}>{p}</p>
        ))}
        {notice.link && (
          <Link href={notice.link.href} className="btn btn-primary" data-testid="notice-link">
            {notice.link.label}
          </Link>
        )}
        <p className="xs muted" style={{ marginTop: 12 }}>Sample notice.</p>
      </article>
    </div>
  );
}
