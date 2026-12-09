import { redirect } from "next/navigation";
import { getSessionUser, homeFor } from "@/lib/auth";
import { LoginForm } from "./LoginForm";

export const metadata = { title: "School Login · Livora Study" };

export default async function LoginPage() {
  const u = await getSessionUser();
  if (u) redirect(homeFor(u.role));
  return <LoginForm />;
}
