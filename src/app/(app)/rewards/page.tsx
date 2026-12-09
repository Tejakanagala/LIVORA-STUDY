"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AvatarArt, BadgeMedal, CharmToken, PetArt } from "@/components/Characters";
import { getPet } from "@/lib/characters";
import { useReducedMotion } from "@/lib/pet";
import { getBadge, getCharm } from "@/lib/rewards";
import { getRewards, markCelebrated, useProfile, useRewards } from "@/lib/storage/repos";

const COLORS = ["#F2C94C", "#7B61FF", "#4CB85A", "#E7745F", "#33479E"];

/** Shows newly earned rewards exactly once; ownership stays in Profile and on Home. */
export default function RewardsPage() {
  const rewards = useRewards();
  const profile = useProfile();
  const reduced = useReducedMotion();
  const [showing, setShowing] = useState<string[] | undefined>(undefined);
  const started = useRef(false);

  useEffect(() => {
    if (started.current || !rewards) return;
    started.current = true;
    const r = getRewards();
    const pending = r.badges.filter((b) => !r.celebrated.includes(b.id)).map((b) => b.id);
    setShowing(pending);
    if (pending.length) markCelebrated(pending);
  }, [rewards]);

  if (!rewards || !profile || showing === undefined) return <p className="muted">Loading…</p>;

  if (!showing.length)
    return (
      <div className="card" data-testid="rewards-none">
        <h1>No new rewards</h1>
        <p className="small muted">Your badges and charms are kept in Profile and shown on Home.</p>
        <Link href="/profile" className="btn">Open Profile</Link>
      </div>
    );

  const badges = showing.map(getBadge).filter((b) => !!b);
  const petName = getPet(profile.petId).name;
  return (
    <div className="card reward-hero" data-testid="reward-celebration">
      {!reduced && (
        <div className="confetti" aria-hidden="true">
          {Array.from({ length: 18 }, (_, i) => (
            <i key={i} style={{ left: `${(i * 53) % 100}%`, background: COLORS[i % COLORS.length], animationDelay: `${(i % 6) * 0.08}s` }} />
          ))}
        </div>
      )}
      <div className="reward-banner">
        <AvatarArt id={profile.avatarId} expr={rewards.badges.length ? "trophy" : "encourage"} height={180} enter priority sizes="170px" />
        <PetArt id={profile.petId} expr={rewards.badges.length ? "trophy" : "encourage"} height={100} charmId={rewards.equippedCharm} hop sizes="120px" className="reward-pet" />
      </div>
      <div className="eyebrow" style={{ marginTop: 14 }}>
        {badges.length > 1 ? "Well done" : "New badge"}
      </div>
      <h1 data-testid="badge-name">{badges.length > 1 ? `${badges.length} new badges` : badges[0]?.name}</h1>
      <ul className="reward-list">
        {badges.map((b) => {
          const charm = getCharm(b.charmId);
          return (
            <li key={b.id}>
              <BadgeMedal size={32} />
              <span>
                <strong>{b.name}</strong> — {b.description}
                {charm && (
                  <span className="row small" style={{ gap: 6, marginTop: 4 }}>
                    <CharmToken charmId={charm.id} size={20} /> Your {petName.toLowerCase()} earned the {charm.name.toLowerCase()}.
                  </span>
                )}
              </span>
            </li>
          );
        })}
      </ul>
      <p className="xs muted" style={{ marginTop: 10 }}>Badges count after you finish and review a set — whatever your score.</p>
      <div className="row wrap" style={{ justifyContent: "center", marginTop: 12 }}>
        <Link href="/home" className="btn btn-primary">Back to Home</Link>
        <Link href="/profile" className="btn">See in Profile</Link>
      </div>
    </div>
  );
}
