import { getSessionUser } from "@/lib/auth";
import { sql } from "@/server/db";

// Serves a school banner image to signed-in users of the same school.
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getSessionUser();
  if (!user) return new Response("Sign in required", { status: 401 });
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Not found", { status: 404 });
  const rows = await sql`select mime, image from school_banners where id = ${id} and school_id = ${user.schoolId}`;
  if (!rows.length) return new Response("Not found", { status: 404 });
  const body = rows[0].image as Uint8Array;
  return new Response(new Uint8Array(body), {
    headers: { "content-type": rows[0].mime, "cache-control": "private, max-age=86400, immutable", "x-content-type-options": "nosniff" },
  });
}
