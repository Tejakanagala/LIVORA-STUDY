"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";

export function StaffShell({
  role,
  name,
  school,
  nav,
  children,
}: {
  role: "Admin" | "Teacher";
  name: string;
  school: string;
  nav: { href: string; label: string }[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <div className="staff">
      <header className="staff-top">
        <div className="staff-top-inner">
          <div className="staff-brand">
            <span className="brand-mark" aria-hidden="true">L</span>
            <span>
              <strong>Livora {role}</strong>
              <span className="xs muted" style={{ display: "block" }}>{school}</span>
            </span>
          </div>
          <div className="row" style={{ gap: 8 }}>
            <span className="small muted staff-user">{name}</span>
            <button
              className="btn btn-sm"
              disabled={busy}
              data-testid="staff-sign-out"
              onClick={async () => {
                setBusy(true);
                await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
                router.replace("/login");
                router.refresh();
              }}
            >
              Sign out
            </button>
          </div>
        </div>
        <nav className="staff-nav" aria-label={`${role} sections`}>
          {nav.map((n) => {
            const active = n.href === pathname || (n.href !== nav[0].href && pathname.startsWith(n.href));
            return (
              <Link key={n.href} href={n.href} aria-current={active ? "page" : undefined}>
                {n.label}
              </Link>
            );
          })}
        </nav>
      </header>
      <main className="staff-main">{children}</main>
    </div>
  );
}
