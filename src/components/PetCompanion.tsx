"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { PetArt } from "./Characters";
import type { Expression } from "@/lib/characters";
import { usePetEvents, useReducedMotion, type PetEvent, type PetReaction } from "@/lib/pet";
import { useProfile, useRewards, useSettings } from "@/lib/storage/repos";

const DURATION: Record<PetReaction, number> = { hop: 600, tilt: 900, celebrate: 1600, neutral: 0 };

/** Small pet in its own spot beside the quiz progress bar. Still while reading and answering. */
export function PetCompanion({ resting = "think" }: { resting?: Expression }) {
  const settings = useSettings();
  const profile = useProfile();
  const rewards = useRewards();
  const reduced = useReducedMotion();
  const [anim, setAnim] = useState<PetReaction | null>(null);
  const [bubble, setBubble] = useState<string | null>(null);
  const [mood, setMood] = useState<Expression | null>(null);
  const timers = useRef<number[]>([]);

  const play = useCallback(
    ({ reaction, message }: PetEvent) => {
      timers.current.forEach(clearTimeout);
      timers.current = [];
      if (reaction !== "neutral") {
        setMood(reaction === "celebrate" ? "celebrate" : reaction === "tilt" ? "support" : "encourage");
        timers.current.push(window.setTimeout(() => setMood(null), 2600));
      }
      if (!reduced && reaction !== "neutral") {
        setAnim(null);
        requestAnimationFrame(() => setAnim(reaction));
        timers.current.push(window.setTimeout(() => setAnim(null), DURATION[reaction]));
      }
      if (message) {
        setBubble(message);
        timers.current.push(window.setTimeout(() => setBubble(null), 2600));
      }
    },
    [reduced],
  );
  usePetEvents(play);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  if (!settings || !profile || settings.hidePet) return <div className="pet-inline" aria-hidden="true" />;
  return (
    <div className="pet-inline" data-testid="quiz-pet" data-anim={anim ?? "still"} data-reduced={reduced ? "true" : "false"}>
      <div className={`pet ${anim ? `pet--${anim}` : ""}`}>
        <PetArt id={profile.petId} expr={mood ?? resting} height={40} charmId={rewards?.equippedCharm} charmSize={14} sizes="64px" />
      </div>
      <div className="pet-bubble pet-caption" role="status" aria-live="polite" data-visible={bubble ? "true" : "false"}>
        {bubble}
      </div>
    </div>
  );
}
