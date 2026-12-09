"use client";
import { useEffect, useRef, useState } from "react";
import { AvatarArt, PetArt } from "./Characters";
import { TOUR_SAMPLE } from "@/content/grade8/curriculum";
import type { OptionId } from "@/content/types";
import { getPet } from "@/lib/characters";
import { petReact } from "@/lib/pet";
import { updateSettings, type Profile } from "@/lib/storage/repos";

// Three-step tour with the student's chosen avatar and pet. Skippable and
// replayable from Profile. The sample question is unscored and never stored.

export function Tour({ profile }: { profile: Profile }) {
  const [step, setStep] = useState(0);
  const [picked, setPicked] = useState<OptionId | null>(null);
  const [checked, setChecked] = useState(false);
  const [hop, setHop] = useState(0);
  const dialogRef = useRef<HTMLDivElement>(null);
  const petName = getPet(profile.petId).name.toLowerCase();

  useEffect(() => {
    dialogRef.current?.focus();
  }, [step]);

  const finish = (how: "done" | "skipped") => updateSettings({ tour: how });
  const ok = picked === TOUR_SAMPLE.correctOptionId;

  const lines = [
    { bubble: "Welcome to Home!", title: "Your day starts on Home", body: "Your avatar and study buddy live here with your badges. Below them you'll find today's quizzes, the class leaderboard, your analysis and school updates." },
    { bubble: "Let's try one", title: "Try a sample question", body: "This one is just for practice — it isn't scored." },
    { bubble: `Meet your ${petName}`, title: `Meet your ${petName}`, body: `Your ${petName} sits beside the progress bar in quizzes. It stays still while you answer and cheers when results come in. Change your avatar or pet any time in Profile.` },
  ];
  const line = lines[step];

  return (
    <div className="overlay" role="presentation">
      <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="tour-title" tabIndex={-1} ref={dialogRef} data-testid="tour" onKeyDown={(e) => e.key === "Escape" && finish("skipped")}>
        <div className="row-between" style={{ marginBottom: 10 }}>
          <div className="steps" aria-label={`Step ${step + 1} of 3`}>
            {lines.map((_, i) => (
              <span key={i} className={i <= step ? "on" : ""} />
            ))}
          </div>
          <button className="btn btn-ghost btn-sm" onClick={() => finish("skipped")}>
            Skip tour
          </button>
        </div>
        <div className="tour-banner">
          <AvatarArt id={profile.avatarId} expr={step === 0 ? "cheer" : step === 1 ? "smile" : "encourage"} height={150} enter priority sizes="140px" />
          <div className="tour-banner-side">
            <div className="speech speech--tail" aria-hidden="true">
              {line.bubble}
            </div>
            <PetArt key={hop} id={profile.petId} expr={step === 2 ? "celebrate" : "cheer"} height={step === 2 ? 78 : 60} hop sizes="100px" />
          </div>
        </div>
        <h2 id="tour-title" style={{ marginTop: 14 }}>
          {line.title}
        </h2>
        <p className="small" style={{ margin: 0 }}>
          {line.body}
        </p>

        {step === 1 && (
          <div style={{ marginTop: 14 }} data-testid="tour-sample">
            <p className="q-prompt">{TOUR_SAMPLE.prompt}</p>
            <div className="options" role="radiogroup" aria-label="Sample answer">
              {TOUR_SAMPLE.options.map((o) => {
                const state = checked ? (o.id === TOUR_SAMPLE.correctOptionId ? "is-correct" : o.id === picked ? "is-wrong" : "") : "";
                return (
                  <button key={o.id} role="radio" aria-checked={picked === o.id} className={`option ${state}`} disabled={checked} onClick={() => setPicked(o.id)}>
                    <span className="letter">{o.id.toUpperCase()}</span>
                    {o.text}
                  </button>
                );
              })}
            </div>
            {!checked ? (
              <button
                className="btn btn-primary"
                style={{ marginTop: 12 }}
                disabled={!picked}
                onClick={() => {
                  setChecked(true);
                  if (ok) setHop((h) => h + 1); // unscored: the pet can react straight away
                  petReact(ok ? "hop" : "tilt");
                }}
              >
                Check answer
              </button>
            ) : (
              <div className={`notice ${ok ? "notice-ok" : "notice-warn"}`} style={{ marginTop: 12 }} role="status">
                <strong>{ok ? "Correct. " : "Not quite. "}</strong>
                {TOUR_SAMPLE.explanation}
              </div>
            )}
          </div>
        )}

        <div className="quiz-nav">
          <button className="btn" onClick={() => setStep((s) => s - 1)} disabled={step === 0}>
            Back
          </button>
          {step < 2 ? (
            <button className="btn btn-primary" onClick={() => setStep((s) => s + 1)}>
              Next
            </button>
          ) : (
            <button className="btn btn-primary" onClick={() => finish("done")}>
              Finish tour
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
