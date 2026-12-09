"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AvatarArt, BadgeMedal, CharmToken, PetArt } from "@/components/Characters";
import type { HomeAction } from "@/lib/analysis";
import { getPet, type Expression } from "@/lib/characters";
import { formatDay, localDate } from "@/lib/dates";
import { useReducedMotion } from "@/lib/pet";
import { getBadge, getCharm } from "@/lib/rewards";
import { getRewards, markCelebrated, type Profile, type Rewards } from "@/lib/storage/repos";

const HOP_MS = 450;

/**
 * Home companion card: one card, two areas.
 *  1) Scene — the chosen avatar and pet. The pet is a button with a fixed,
 *     reserved box; tapping it plays one short hop (CSS transform only) and
 *     takes the same shortcut as the primary button.
 *  2) Text — greeting, today's completion, one contextual message, one
 *     primary button, and a compact row of earned badges + the equipped charm.
 */
/**
 * Which drawing to show on Home:
 *  - every daily quiz done today → big cheer (celebrate)
 *  - has badges → holding the star trophy (award)
 *  - otherwise → waving hello (cheer)
 */
export function homeExpression(action: HomeAction, badgeCount: number): { avatar: Expression; pet: Expression; mood: string } {
  if (action.kind === "review" && action.available > 0) return { avatar: "celebrate", pet: "celebrate", mood: "all-done" };
  if (badgeCount > 0) return { avatar: "award", pet: "award", mood: "badges" };
  return { avatar: "cheer", pet: "cheer", mood: "hello" };
}

export function CompanionCard({ profile, rewards, action, hidePet, preparing = false }: { profile: Profile; rewards: Rewards; action: HomeAction; hidePet: boolean; preparing?: boolean }) {
  const router = useRouter();
  const reduced = useReducedMotion();
  const [hopping, setHopping] = useState(false);
  const [badgeId, setBadgeId] = useState<string | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const pet = getPet(profile.petId);
  const charm = getCharm(rewards.equippedCharm);
  const earned = [...rewards.badges].sort((a, b) => a.earnedAt.localeCompare(b.earnedAt));
  const look = homeExpression(action, earned.length);
  const petExpr: Expression = preparing && look.mood === "hello" ? "think" : look.pet;

  useEffect(() => {
    router.prefetch(action.href);
    return () => window.clearTimeout(timer.current);
  }, [router, action.href]);

  const tapPet = () => {
    if (hopping) return;
    if (reduced) return router.push(action.href);
    setHopping(true);
    timer.current = window.setTimeout(() => router.push(action.href), HOP_MS);
  };

  return (
    <section className="companion2" aria-labelledby="companion-title" data-testid="companion-card" data-action={action.kind} data-mood={look.mood}>
      {/* Area 1: the scene */}
      <div className="scene">
        <div className="scene-avatar">
          <AvatarArt id={profile.avatarId} expr={look.avatar} height="100%" enter priority sizes="(max-width: 600px) 45vw, 220px" />
        </div>
        {!hidePet && (
          <button
            type="button"
            className="pet-tap"
            onClick={tapPet}
            aria-label={`${pet.name}: ${action.label}`}
            data-testid="pet-button"
            data-hopping={hopping ? "true" : "false"}
          >
            <span className={`pet-motion ${hopping && !reduced ? "pet--hop" : ""}`}>
              <PetArt id={profile.petId} expr={petExpr} height="100%" charmId={rewards.equippedCharm} hop priority sizes="(max-width: 600px) 32vw, 160px" />
            </span>
          </button>
        )}
      </div>

      {/* Area 2: greeting, message, one button, rewards row */}
      <div className="companion-text">
        <h2 id="companion-title" className="companion-hello">Hi, {profile.firstName}!</h2>
        <div className="today-line" data-testid="home-completion">
          <span className="small">
            <strong>{action.done} of {action.available || 3}</strong> daily quizzes done
          </span>
          <span className="bar" aria-hidden="true">
            <span style={{ width: `${action.available ? (action.done / action.available) * 100 : 0}%` }} />
          </span>
        </div>
        <p className="companion-msg" data-testid="home-message" aria-live="polite">
          <span className="msg-from">{hidePet ? "Today" : `${pet.name} says`}</span>
          {action.message}
        </p>
        <Link href={action.href} className="btn btn-primary btn-block" data-testid="home-primary">
          {action.label}
        </Link>

        <div className="award-strip" data-testid="award-strip">
          {earned.length ? (
            <>
              <span className="xs muted">Badges</span>
              <ul className="medal-row" aria-label="Your badges">
                {earned.map((b) => {
                  const badge = getBadge(b.id);
                  return (
                    <li key={b.id}>
                      <button type="button" className="medal-btn" onClick={() => setBadgeId(b.id)} aria-label={`${badge?.name} badge — open details`} title={badge?.name} data-testid={`badge-${b.id}`}>
                        <BadgeMedal size={30} />
                      </button>
                    </li>
                  );
                })}
              </ul>
              {charm && (
                <Link href="/profile#wardrobe" className="charm-link" aria-label={`${charm.name}, worn by your ${pet.name.toLowerCase()} — open wardrobe`} data-testid="charm-link">
                  <CharmToken charmId={charm.id} size={30} />
                </Link>
              )}
            </>
          ) : (
            <span className="xs muted">No badges yet — finish and review a quiz to earn your first badge and a charm for your {pet.name.toLowerCase()}.</span>
          )}
        </div>
      </div>

      {badgeId && <BadgeDialog badgeId={badgeId} rewards={rewards} onClose={() => setBadgeId(null)} />}
    </section>
  );
}

function useDialogFocus(onClose: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      opener?.focus?.();
    };
  }, [onClose]);
  return ref;
}

function BadgeDialog({ badgeId, rewards, onClose }: { badgeId: string; rewards: Rewards; onClose: () => void }) {
  const ref = useDialogFocus(onClose);
  const badge = getBadge(badgeId)!;
  const owned = rewards.badges.find((b) => b.id === badgeId);
  const charm = getCharm(badge.charmId);
  return (
    <div className="overlay" role="presentation" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="badge-title" tabIndex={-1} ref={ref} data-testid="badge-dialog">
        <div className="row">
          <BadgeMedal size={52} />
          <div>
            <div className="eyebrow">Badge</div>
            <h2 id="badge-title" style={{ margin: 0 }}>{badge.name}</h2>
          </div>
        </div>
        <p style={{ marginTop: 12 }}>{badge.description}</p>
        {owned && <p className="small muted">Earned {formatDay(localDate(new Date(owned.earnedAt)), { day: "numeric", month: "long", year: "numeric" })}.</p>}
        {charm && (
          <p className="row small" style={{ gap: 8 }}>
            <CharmToken charmId={charm.id} size={24} /> Unlocks the {charm.name.toLowerCase()} for your pet.
          </p>
        )}
        <div className="quiz-nav">
          <Link href="/profile#wardrobe" className="btn">Open wardrobe</Link>
          <button type="button" className="btn btn-primary" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}

/**
 * Celebrates each newly earned charm exactly once — even if the app was
 * refreshed or closed before the rewards screen was seen. Marked as
 * celebrated as soon as it is shown, so reopening results never replays it.
 */
export function PendingCelebration({ profile }: { profile: Profile }) {
  const reduced = useReducedMotion();
  const [pending, setPending] = useState<string[] | null>(null);
  const close = () => setPending(null);
  useEffect(() => {
    const r = getRewards();
    const ids = r.badges.filter((b) => !r.celebrated.includes(b.id)).map((b) => b.id);
    if (ids.length) {
      markCelebrated(ids);
      setPending(ids);
    }
  }, []);
  if (!pending) return null;
  return <CelebrationDialog ids={pending} profile={profile} reduced={reduced} onClose={close} />;
}

function CelebrationDialog({ ids, profile, reduced, onClose }: { ids: string[]; profile: Profile; reduced: boolean; onClose: () => void }) {
  const ref = useDialogFocus(onClose);
  const badges = ids.map(getBadge).filter((b) => !!b);
  const pet = getPet(profile.petId);
  return (
    <div className="overlay" role="presentation">
      <div className="dialog reward-hero" role="dialog" aria-modal="true" aria-labelledby="celebrate-title" tabIndex={-1} ref={ref} data-testid="celebration">
        {!reduced && (
          <div className="confetti" aria-hidden="true">
            {Array.from({ length: 14 }, (_, i) => (
              <i key={i} style={{ left: `${(i * 37) % 100}%`, background: ["#F2C94C", "#7B61FF", "#4CB85A", "#E7745F"][i % 4], animationDelay: `${(i % 5) * 0.08}s` }} />
            ))}
          </div>
        )}
        <div className="celebrate-scene">
          <AvatarArt id={profile.avatarId} expr="celebrate" height={130} enter sizes="120px" />
          <PetArt id={profile.petId} expr="celebrate" height={80} hop sizes="90px" />
        </div>
        <h2 id="celebrate-title">{badges.length > 1 ? `${badges.length} new charms!` : "New charm unlocked!"}</h2>
        <ul className="reward-list">
          {badges.map((b) => {
            const c = getCharm(b.charmId);
            return (
              <li key={b.id}>
                {c && <CharmToken charmId={c.id} size={28} />}
                <span>
                  Your {pet.name.toLowerCase()} earned the <strong>{c?.name.toLowerCase()}</strong> with the <strong>{b.name}</strong> badge.
                </span>
              </li>
            );
          })}
        </ul>
        <div className="quiz-nav">
          <Link href="/profile#wardrobe" className="btn">Open wardrobe</Link>
          <button type="button" className="btn btn-primary" onClick={onClose}>Back to Home</button>
        </div>
      </div>
    </div>
  );
}

