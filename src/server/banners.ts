import "server-only";
import { sql } from "./db";
import { todayIn } from "./daily";
import type { SessionUser } from "@/lib/auth";

export interface Banner {
  id: string;
  title: string;
  href: string | null;
  src: string;
}
export const MAX_BANNERS = 8;
export const MAX_BANNER_BYTES = 2_500_000;

/** Banners for this student's grade that haven't ended yet, newest first (or by sort). */
export async function bannersFor(u: SessionUser): Promise<Banner[]> {
  const grade = u.grade ?? -1;
  const rows = await sql`
    select id, title, link_href from school_banners
    where school_id = ${u.schoolId} and (grades is null or ${grade} = any(grades)) and (ends_on is null or ends_on >= ${todayIn()}::date)
    order by sort, created_at desc`;
  return rows.map((r) => ({ id: r.id, title: r.title, href: r.link_href ?? null, src: `/api/banners/${r.id}` }));
}

/** Detects the image type from its first bytes; only JPEG, PNG and WebP are accepted. */
export function sniffImage(b: Uint8Array): string | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return "image/webp";
  return null;
}
