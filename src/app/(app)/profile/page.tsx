"use client";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AvatarArt, BadgeMedal, CharmToken, PetArt } from "@/components/Characters";
import { chooseCharacter } from "../character-actions";
import { useCharacter } from "@/lib/character-context";
import { ACTIVITY_LABELS } from "@/content/types";
import { PETS, avatarArt, avatarsFor, getPet, petArt, type Art, type Character } from "@/lib/characters";
import { formatDay, localDate } from "@/lib/dates";
import { BADGES, getCharm } from "@/lib/rewards";
import { resetStudentData } from "@/lib/storage/store";
import { equipCharm, updatePreferences, updateSettings, useAttempts, useProfile, useRewards, useSettings } from "@/lib/storage/repos";

/** Resize a chosen photo to a small square JPEG so it fits in device storage. */
async function toSquareDataUrl(file: File, size = 192): Promise<string> {
  const bmp = await createImageBitmap(file);
  const s = Math.min(bmp.width, bmp.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  canvas.getContext("2d")!.drawImage(bmp, (bmp.width - s) / 2, (bmp.height - s) / 2, s, s, 0, 0, size, size);
  return canvas.toDataURL("image/jpeg", 0.85);
}

function Picker({ label, items, value, expr, locked, onPick, testPrefix }: { label: string; items: Character[]; value: string; expr: (id: string, on: boolean) => Art; locked: boolean; onPick: (id: string) => void; testPrefix: string }) {
  return (
    <div className="picker" role="radiogroup" aria-label={label} data-locked={locked ? "true" : "false"}>
      {items.map((it) => {
        const on = value === it.id;
        return (
          <button key={it.id} type="button" role="radio" aria-checked={on} aria-disabled={locked && !on} className="picker-item" onClick={() => !locked && !on && onPick(it.id)} data-testid={`${testPrefix}-${it.id}`}>
            <span className="picker-thumb">
              <Image src={expr(it.id, on).src} alt="" fill sizes="96px" style={{ objectFit: "contain", objectPosition: "bottom center" }} />
            </span>
            <span className="picker-name">{it.name}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Avatar or pet chooser: the first pick was made at sign-in; one change is allowed after that. */
function CharacterChooser({ kind }: { kind: "avatar" | "pet" }) {
  const { character, setCharacter } = useCharacter();
  const [pending, setPending] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const isAvatar = kind === "avatar";
  const current = (isAvatar ? character.avatarId : character.petId) ?? "";
  const left = isAvatar ? character.avatarChangesLeft : character.petChangesLeft;
  const items = isAvatar ? avatarsFor(character.gender) : PETS;
  const name = (id: string) => items.find((x) => x.id === id)?.name ?? id;

  const confirm = async () => {
    if (!pending) return;
    setBusy(true);
    try {
      const r = await chooseCharacter(isAvatar ? { avatarId: pending } : { petId: pending });
      if (!r.ok) return setMsg({ ok: false, text: r.error });
      setCharacter(r.character);
      updatePreferences(isAvatar ? { avatarId: r.character.avatarId! } : { petId: r.character.petId! });
      setMsg({ ok: true, text: `Done! Say hello to your new ${isAvatar ? "look" : name(pending).toLowerCase()}.` });
      setPending(null);
    } catch {
      setMsg({ ok: false, text: "Couldn't save. Check your connection and try again." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="section" data-testid={`${kind}-chooser`}>
      <div className="section-head">
        <h2>{isAvatar ? "Your avatar" : "Your pet"}</h2>
        <span className={`chip ${left ? "" : "chip-warn"}`} data-testid={`${kind}-changes-left`}>{left ? "1 change left" : "Locked"}</span>
      </div>
      <Picker
        label={isAvatar ? "Avatar" : "Pet"}
        items={items}
        value={pending ?? current}
        expr={(id, on) => (isAvatar ? avatarArt(id, on ? "cheer" : "proud") : petArt(id, on ? "cheer" : "smile"))}
        locked={!left || busy}
        onPick={(id) => { setMsg(null); setPending(id === current ? null : id); }}
        testPrefix={`pick-${kind}`}
      />
      {pending && (
        <div className="confirm-bar" role="alertdialog" aria-label={`Change ${kind}`} data-testid={`${kind}-confirm`}>
          <span className="small">Change to <strong>{name(pending)}</strong>? You can only change your {kind} <strong>once</strong>.</span>
          <span className="row" style={{ gap: 6 }}>
            <button className="btn btn-sm" onClick={() => setPending(null)} disabled={busy}>Cancel</button>
            <button className="btn btn-sm btn-primary" onClick={confirm} disabled={busy} data-testid={`${kind}-confirm-yes`}>{busy ? "Saving…" : "Yes, change"}</button>
          </span>
        </div>
      )}
      {!left && !pending && <p className="xs muted" style={{ margin: "6px 2px 0" }}>You&apos;ve used your one change. Ask your school admin if you need to change it again.</p>}
      {left > 0 && !pending && !msg && <p className="xs muted" style={{ margin: "6px 2px 0" }}>{isAvatar ? `Showing ${character.gender === "female" ? "girl" : "boy"} avatars. ` : ""}Tap another to change — you can do this once.</p>}
      {msg && <p className={`small ${msg.ok ? "ok-text" : "bad-text"}`} role="status" data-testid={`${kind}-message`}>{msg.text}</p>}
    </section>
  );
}

export default function ProfilePage() {
  const router = useRouter();
  const profile = useProfile();
  const settings = useSettings();
  const rewards = useRewards();
  const attempts = useAttempts();
  const fileRef = useRef<HTMLInputElement>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const ready = !!(profile && settings && rewards && attempts);

  // Arriving from Home's charm button: bring the wardrobe into view and focus it.
  useEffect(() => {
    if (!ready || window.location.hash !== "#wardrobe") return;
    const el = document.getElementById("wardrobe");
    el?.scrollIntoView({ block: "start" });
    el?.focus({ preventScroll: true });
  }, [ready]);

  if (!profile || !settings || !rewards || !attempts) return <p className="muted">Loading…</p>;
  const history = Object.values(attempts)
    .filter((a) => a.studentId === profile.studentId)
    .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
  const petName = getPet(profile.petId).name;

  const signOut = async () => {
    setSigningOut(true);
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    router.replace("/login");
    router.refresh();
  };

  return (
    <div>
      {/* Account + profile photo */}
      <section className="card row" aria-label="Your account">
        <div className="photo-circle" data-testid="profile-photo-preview">
          {profile.photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={profile.photo} alt="Your profile photo" />
          ) : (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-label="No profile photo">
              <circle cx="12" cy="8.5" r="4" />
              <path d="M4.5 20.5c1.3-3.8 4.2-5.8 7.5-5.8s6.2 2 7.5 5.8" />
            </svg>
          )}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <h1 style={{ marginBottom: 2 }}>{profile.name}</h1>
          <div className="small muted">
            {profile.schoolName} · Class {profile.grade}-{profile.section}
          </div>
          <div className="xs muted">Student ID {profile.studentId}</div>
          <div className="row wrap" style={{ gap: 6, marginTop: 8 }}>
            <button className="btn btn-sm" onClick={() => fileRef.current?.click()} data-testid="add-photo">
              {profile.photo ? "Change photo" : "Add photo"}
            </button>
            {profile.photo && (
              <button className="btn btn-sm" onClick={() => updatePreferences({ photo: null })} data-testid="remove-photo">
                Remove
              </button>
            )}
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              hidden
              data-testid="photo-input"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (!f) return;
                try {
                  setPhotoError(null);
                  updatePreferences({ photo: await toSquareDataUrl(f) });
                } catch {
                  setPhotoError("That file couldn't be used as a photo. Try a JPG or PNG.");
                }
              }}
            />
          </div>
          {photoError && <p className="xs" style={{ color: "var(--bad)", margin: "6px 0 0" }} role="alert">{photoError}</p>}
        </div>
      </section>
      <p className="xs muted" style={{ margin: "6px 4px 0" }}>
        Your profile photo only appears on your profile button. It's separate from your illustrated avatar and stays on this device.
      </p>

      {/* Avatar + pet: shown proudly, each changeable once */}
      <div className="profile-scene" aria-hidden="true">
        <AvatarArt id={profile.avatarId} expr="proud" height={150} sizes="140px" />
        <PetArt id={profile.petId} expr="proud" height={84} sizes="96px" />
      </div>
      <CharacterChooser kind="avatar" />
      <CharacterChooser kind="pet" />

      {/* Badges */}
      <section className="section">
        <h2>Badges</h2>
        <div className="card" data-testid="badges">
          <ul className="list">
            {BADGES.map((b) => {
              const owned = rewards.badges.find((x) => x.id === b.id);
              return (
                <li key={b.id} className="row" style={{ opacity: owned ? 1 : 0.55 }} data-testid={owned ? "owned-badge" : undefined}>
                  <BadgeMedal size={36} />
                  <div style={{ flex: 1 }}>
                    <strong>{b.name}</strong>
                    <div className="small muted">{owned ? `Earned ${formatDay(localDate(new Date(owned.earnedAt)))}` : b.hint}</div>
                  </div>
                  {!owned && <span className="chip">Locked</span>}
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* Pet wardrobe (Home's charm button links here) */}
      <section className="section" id="wardrobe" aria-label="Pet wardrobe" tabIndex={-1}>
        <h2>{petName} wardrobe</h2>
        <div className="wardrobe" data-testid="wardrobe">
          <button className="wardrobe-item" data-equipped={!rewards.equippedCharm} aria-pressed={!rewards.equippedCharm} onClick={() => equipCharm(null)}>
            <span className="charm-none" aria-hidden="true">—</span>
            <div className="small">No charm</div>
          </button>
          {BADGES.map((b) => {
            const c = getCharm(b.charmId)!;
            const owned = rewards.charms.some((x) => x.id === c.id);
            const on = rewards.equippedCharm === c.id;
            return (
              <button key={c.id} className="wardrobe-item" data-equipped={on} data-locked={!owned} disabled={!owned} aria-pressed={on} onClick={() => equipCharm(c.id)} data-testid={`charm-${c.id}`}>
                <CharmToken charmId={c.id} size={36} />
                <div className="small"><strong>{c.name}</strong></div>
                <div className="xs muted">{owned ? (on ? "Wearing" : "Tap to wear") : "Locked"}</div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Quiz history */}
      <section className="section">
        <h2>Quiz history</h2>
        <div className="card">
          {history.length ? (
            <ul className="list small">
              {history.map((a) => (
                <li key={a.quizId} className="row-between">
                  <span>
                    {ACTIVITY_LABELS[a.kind]} · {formatDay(a.date)}
                  </span>
                  <Link href={`/learn/${a.quizId}`}>
                    {a.score}/{a.total}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="small muted" style={{ margin: 0 }}>No submitted quizzes yet.</p>
          )}
        </div>
      </section>

      {/* Settings */}
      <section className="section">
        <h2>Settings</h2>
        <div className="card">
          <div className="toggle">
            <label htmlFor="motion">Motion</label>
            <select id="motion" value={settings.motion} onChange={(e) => updateSettings({ motion: e.target.value as typeof settings.motion })} data-testid="motion-select">
              <option value="system">Follow device setting</option>
              <option value="reduce">Reduce motion</option>
              <option value="full">Allow animations</option>
            </select>
          </div>
          <div className="toggle">
            <label htmlFor="hide-pet">Hide pet</label>
            <input id="hide-pet" type="checkbox" checked={settings.hidePet} onChange={(e) => updateSettings({ hidePet: e.target.checked })} data-testid="hide-pet" />
          </div>
          <div className="toggle">
            <span>App tour</span>
            <button
              className="btn btn-sm"
              onClick={() => {
                updateSettings({ tour: "pending" });
                router.push("/home");
              }}
              data-testid="replay-tour"
            >
              Replay tour
            </button>
          </div>
        </div>
      </section>

      <section className="section">
        <button className="btn btn-block" onClick={signOut} disabled={signingOut} data-testid="sign-out">
          {signingOut ? "Signing out…" : "Sign out"}
        </button>
        <div className="card small" style={{ marginTop: 12 }}>
          <strong>Demo.</strong> Your choices, answers, progress and rewards are saved on this device only.
          <div style={{ marginTop: 10 }}>
            {!confirmReset ? (
              <button className="btn btn-sm" onClick={() => setConfirmReset(true)}>Reset my demo data</button>
            ) : (
              <span className="row wrap">
                <span>Erase your demo data on this device?</span>
                <button className="btn btn-sm" style={{ borderColor: "var(--bad)", color: "var(--bad)" }} onClick={() => { resetStudentData(); router.replace("/home"); }}>
                  Erase
                </button>
                <button className="btn btn-sm" onClick={() => setConfirmReset(false)}>Cancel</button>
              </span>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
