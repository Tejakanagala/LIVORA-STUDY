"use client";
import Image from "next/image";
import { avatarArt, petArt, type Expression } from "@/lib/characters";
import { getCharm } from "@/lib/rewards";
import { useReducedMotion } from "@/lib/pet";

/** The student's illustrated avatar. Height is reserved up front so nothing shifts while it loads. */
export function AvatarArt({ id, expr = "proud", height, priority, enter, sizes, className = "" }: { id: string; expr?: Expression; height: number | string; priority?: boolean; enter?: boolean; sizes?: string; className?: string }) {
  const reduced = useReducedMotion();
  const art = avatarArt(id, expr);
  return (
    <div className={`art ${enter && !reduced ? "enter-rise" : ""} ${className}`} style={{ height, aspectRatio: `${art.width} / ${art.height}` }} data-avatar={art.id} data-expr={expr}>
      <Image src={art.src} alt={art.alt} fill priority={priority} sizes={sizes ?? "220px"} style={{ objectFit: "contain", objectPosition: "bottom center" }} data-testid="avatar-image" />
    </div>
  );
}

/** The student's pet, optionally wearing its equipped charm (shown as a small token). */
export function PetArt({ id, expr = "proud", height, charmId, charmSize = 26, priority, hop, sizes, className = "" }: { id: string; expr?: Expression; height: number | string; charmId?: string | null; charmSize?: number; priority?: boolean; hop?: boolean; sizes?: string; className?: string }) {
  const reduced = useReducedMotion();
  const art = petArt(id, expr);
  const charm = getCharm(charmId);
  return (
    <div className={`art pet-art ${hop && !reduced ? "pet--hop-in" : ""} ${className}`} style={{ height, aspectRatio: `${art.width} / ${art.height}` }} data-pet={art.id} data-expr={expr}>
      <Image src={art.src} alt={art.alt} fill priority={priority} sizes={sizes ?? "160px"} style={{ objectFit: "contain", objectPosition: "bottom center" }} data-testid="pet-image" />
      {charm && <CharmToken charmId={charm.id} size={charmSize} className="charm-on-pet" />}
    </div>
  );
}

const CHARM_PATHS: Record<string, string> = {
  star: "M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z",
  book: "M4 6c2.5-1.3 5.5-1.3 8 0 2.5-1.3 5.5-1.3 8 0v12c-2.5-1.3-5.5-1.3-8 0-2.5-1.3-5.5-1.3-8 0zM12 6v12",
  leaf: "M5 19C5 10 11 5 20 5c0 9-5 15-14 14M5 19l8-8",
  sun: "M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4",
};

export function CharmToken({ charmId, size = 26, className = "" }: { charmId: string; size?: number; className?: string }) {
  const c = getCharm(charmId);
  if (!c) return null;
  return (
    <span className={`charm-token ${className}`} style={{ width: size, height: size, background: c.color }} title={c.name} data-charm={c.id}>
      <svg viewBox="0 0 24 24" width={size * 0.62} height={size * 0.62} fill={c.icon === "star" ? "#fff" : "none"} stroke="#fff" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
        <path d={CHARM_PATHS[c.icon]} />
      </svg>
      <span className="sr-only">{c.name}</span>
    </span>
  );
}

export function BadgeMedal({ size = 34 }: { size?: number }) {
  return (
    <span className="badge-medal-sm" style={{ width: size, height: size, fontSize: size * 0.45 }} aria-hidden="true">
      ★
    </span>
  );
}

/** Small round head-and-shoulders avatar, e.g. next to a name on the leaderboard. Works without client state. */
export function MiniAvatar({ id, expr = "proud", size = 36, label }: { id: string | null | undefined; expr?: Expression; size?: number; label?: string }) {
  const art = avatarArt(id, expr);
  return (
    <span className="mini-avatar" style={{ width: size, height: size }} data-avatar={art.id} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={art.src} alt="" loading="lazy" decoding="async" />
    </span>
  );
}
