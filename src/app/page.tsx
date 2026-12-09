import { redirect } from "next/navigation";
import { getSessionUser, homeFor } from "@/lib/auth";

/** Entry: a valid session goes to that role's home (student Home, teacher, admin), otherwise School Login. */
export default async function Entry() {
  const u = await getSessionUser();
  redirect(u ? homeFor(u.role) : "/login");
}
