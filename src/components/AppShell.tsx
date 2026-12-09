"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { CharacterSetup } from "./CharacterSetup";
import { CharacterContext } from "@/lib/character-context";
import { MiniAvatar } from "./Characters";
import { Tour } from "./Tour";
import type { Notice, SessionStudent } from "@/content/school/types";
import { setStudentNamespace } from "@/lib/storage/store";
import { ensureProfile, updatePreferences, useProfile, useReadNotices, useSettings } from "@/lib/storage/repos";

// Exactly four tabs, in this order.
export const TABS = [
  { href: "/home", label: "Home", icon: "M4 11.5 12 5l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z" },
  { href: "/learn", label: "Learn", icon: "M4 6.5C6.5 5 9.5 5 12 6.5 14.5 5 17.5 5 20 6.5V19c-2.5-1.5-5.5-1.5-8 0-2.5-1.5-5.5-1.5-8 0zM12 6.5V19" },
  { href: "/subjects", label: "Subjects", icon: "M12 4 3 8.5 12 13l9-4.5zM3 12.5 12 17l9-4.5M3 16.5 12 21l9-4.5" },
  { href: "/profile", label: "Profile", icon: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20c1.2-3.6 4-5.5 7.5-5.5s6.3 1.9 7.5 5.5" },
] as const;

const TITLES: [RegExp, string][] = [
  [/^\/home/, "Home"],
  [/^\/learn/, "Learn"],
  [/^\/subjects/, "Subjects"],
  [/^\/profile/, "Profile"],
  [/^\/rewards/, "Rewards"],
  [/^\/notifications/, "Notifications"],
  [/^\/updates\/events/, "School events"],
  [/^\/updates\/results/, "Results"],
  [/^\/updates\/calendar/, "Exam calendar"],
];

export function AppShell({ student, notices, children }: { student: SessionStudent; notices: Notice[]; children: React.ReactNode }) {
  setStudentNamespace(student.studentId); // per-student storage, before any reads below
  const pathname = usePathname();
  const profile = useProfile();
  const settings = useSettings();
  const read = useReadNotices();

  const [character, setCharacter] = useState(student.character);
  useEffect(() => setCharacter(student.character), [student.character]);
  const ctx = useMemo(() => ({ character, setCharacter }), [character]);

  useEffect(() => {
    if (profile === null || (profile && profile.studentId !== student.studentId)) ensureProfile(student);
  }, [profile, student]);
  // The server is the source of truth for avatar + pet (classmates see them); mirror it on this device.
  useEffect(() => {
    if (!profile || profile.studentId !== student.studentId) return;
    const patch: { avatarId?: string; petId?: string } = {};
    if (character.avatarId && character.avatarId !== profile.avatarId) patch.avatarId = character.avatarId;
    if (character.petId && character.petId !== profile.petId) patch.petId = character.petId;
    if (patch.avatarId || patch.petId) updatePreferences(patch);
  }, [profile, character, student.studentId]);

  const activeTab =
    TABS.find((t) => pathname === t.href || pathname.startsWith(t.href + "/"))?.href ??
    (/^\/(rewards)/.test(pathname) ? "/profile" : /^\/(notifications|updates)/.test(pathname) ? "/home" : undefined);
  const title = TITLES.find(([re]) => re.test(pathname))?.[1] ?? "Livora Study";
  const unread = notices.filter((n) => !(read ?? []).includes(n.id)).length;

  if (!profile) return <p className="muted" style={{ padding: 24 }}>Loading…</p>;
  if (!character.avatarId || !character.petId)
    return (
      <CharacterContext.Provider value={ctx}>
        <CharacterSetup firstName={student.firstName} />
      </CharacterContext.Provider>
    );

  return (
    <CharacterContext.Provider value={ctx}>
    <div className="app">
      <header className="header">
        <div className="header-inner">
          <Link href="/profile" className="icon-btn profile-btn" aria-label="Open profile" data-testid="profile-button">
            {profile.photo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={profile.photo} alt="" className="profile-photo" data-testid="header-photo" />
            ) : (
              <span data-testid="header-avatar"><MiniAvatar id={profile.avatarId} size={36} /></span>
            )}
          </Link>
          <h1 className="header-title">{title}</h1>
          <Link href="/notifications" className="icon-btn bell-btn" aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"} data-testid="bell">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0" />
            </svg>
            {unread > 0 && (
              <span className="bell-dot" data-testid="bell-unread">
                {unread}
              </span>
            )}
          </Link>
        </div>
      </header>

      <main className="main" id="main">
        {children}
      </main>

      <nav className="tabbar" aria-label="Main">
        <ul>
          {TABS.map((t) => (
            <li key={t.href}>
              <Link href={t.href} aria-current={activeTab === t.href ? "page" : undefined} data-testid={`tab-${t.label}`}>
                <span className="tab-icon">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
                    <path d={t.icon} />
                  </svg>
                </span>
                {t.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {settings?.tour === "pending" && pathname === "/home" && <Tour profile={profile} />}
    </div>
    </CharacterContext.Provider>
  );
}
