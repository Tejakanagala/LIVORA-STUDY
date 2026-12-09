"use client";
import Image from "next/image";
import { useState } from "react";
import { chooseCharacter } from "@/app/(app)/character-actions";
import { PETS, avatarArt, avatarsFor, getPet, petArt, type Gender } from "@/lib/characters";
import { useCharacter } from "@/lib/character-context";
import { updatePreferences } from "@/lib/storage/repos";

/**
 * First sign-in: pick boy/girl (only if the school hasn't set it), then an
 * avatar of that gender, then a pet. Saved on the server in one step.
 */
export function CharacterSetup({ firstName }: { firstName: string }) {
  const { character, setCharacter } = useCharacter();
  const [gender, setGender] = useState<Gender | null>(character.gender);
  const [step, setStep] = useState<"gender" | "avatar" | "pet">(character.gender ? "avatar" : "gender");
  const [avatarId, setAvatarId] = useState<string | null>(null);
  const [petId, setPetId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    if (!gender || !avatarId || !petId) return;
    setBusy(true);
    setError(null);
    try {
      const r = await chooseCharacter({ gender: character.gender ? undefined : gender, avatarId, petId });
      if (!r.ok) return setError(r.error);
      updatePreferences({ avatarId: r.character.avatarId!, petId: r.character.petId! });
      setCharacter(r.character);
    } catch {
      setError("Couldn't save. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="setup" data-testid="character-setup">
      <div className="setup-card">
        <div className="eyebrow">Welcome, {firstName}!</div>
        {step === "gender" && (
          <>
            <h1 className="setup-title">Are you a boy or a girl?</h1>
            <p className="small muted">This decides which avatars you can choose from.</p>
            <div className="gender-pick" role="radiogroup" aria-label="Boy or girl">
              {(["male", "female"] as Gender[]).map((g) => (
                <button key={g} type="button" role="radio" aria-checked={gender === g} className="picker-item" onClick={() => setGender(g)} data-testid={`setup-gender-${g}`}>
                  <span className="picker-thumb picker-thumb--tall">
                    <Image src={avatarArt(g === "male" ? "avatar-02" : "avatar-07", "cheer").src} alt="" fill sizes="140px" style={{ objectFit: "contain", objectPosition: "bottom center" }} />
                  </span>
                  <span className="picker-name">{g === "male" ? "Boy" : "Girl"}</span>
                </button>
              ))}
            </div>
            <button className="btn btn-primary btn-block" disabled={!gender} onClick={() => setStep("avatar")} data-testid="setup-next">Next</button>
          </>
        )}
        {step === "avatar" && gender && (
          <>
            <h1 className="setup-title">Choose your avatar</h1>
            <p className="small muted">Your classmates see it next to your name on the leaderboard.</p>
            <div className="picker picker--4" role="radiogroup" aria-label="Avatar">
              {avatarsFor(gender).map((a) => (
                <button key={a.id} type="button" role="radio" aria-checked={avatarId === a.id} className="picker-item" onClick={() => setAvatarId(a.id)} data-testid={`setup-avatar-${a.id}`}>
                  <span className="picker-thumb">
                    <Image src={avatarArt(a.id, avatarId === a.id ? "cheer" : "proud").src} alt="" fill sizes="110px" style={{ objectFit: "contain", objectPosition: "bottom center" }} />
                  </span>
                  <span className="picker-name">{a.name}</span>
                </button>
              ))}
            </div>
            <div className="row" style={{ gap: 8 }}>
              {!character.gender && <button className="btn" onClick={() => setStep("gender")}>Back</button>}
              <button className="btn btn-primary" style={{ flex: 1 }} disabled={!avatarId} onClick={() => setStep("pet")} data-testid="setup-next">Next</button>
            </div>
          </>
        )}
        {step === "pet" && (
          <>
            <h1 className="setup-title">Pick your study buddy</h1>
            <p className="small muted">Your pet cheers you on and wears the charms you earn.</p>
            <div className="picker" role="radiogroup" aria-label="Pet">
              {PETS.map((p) => (
                <button key={p.id} type="button" role="radio" aria-checked={petId === p.id} className="picker-item" onClick={() => setPetId(p.id)} data-testid={`setup-pet-${p.id}`}>
                  <span className="picker-thumb">
                    <Image src={petArt(p.id, petId === p.id ? "cheer" : "smile").src} alt="" fill sizes="96px" style={{ objectFit: "contain", objectPosition: "bottom center" }} />
                  </span>
                  <span className="picker-name">{p.name}</span>
                </button>
              ))}
            </div>
            {avatarId && petId && (
              <div className="setup-preview" aria-hidden="true">
                <Image src={avatarArt(avatarId, "cheer").src} alt="" width={avatarArt(avatarId, "cheer").width} height={avatarArt(avatarId, "cheer").height} style={{ height: 150, width: "auto" }} />
                <Image src={petArt(petId, "cheer").src} alt="" width={petArt(petId, "cheer").width} height={petArt(petId, "cheer").height} style={{ height: 90, width: "auto" }} />
              </div>
            )}
            <p className="xs muted">You can change your avatar and your pet <strong>once</strong> later, in Profile.</p>
            {error && <p className="small bad-text" role="alert">{error}</p>}
            <div className="row" style={{ gap: 8 }}>
              <button className="btn" onClick={() => setStep("avatar")}>Back</button>
              <button className="btn btn-primary" style={{ flex: 1 }} disabled={!petId || busy} onClick={save} data-testid="setup-done">
                {busy ? "Saving…" : petId ? `Let's go with ${getPet(petId).name}!` : "Let's go!"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
