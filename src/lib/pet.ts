"use client";
import { useEffect, useState } from "react";
import { useSettings } from "./storage/repos";

// Gecko reactions. Pages emit reactions; the header gecko plays them.
// "hop" = arrival or success, "tilt" = mistake (gentle), "celebrate" = charm earned,
// "neutral" = quiet text cue with no motion (e.g. answer saved in a scored quiz).

export type PetReaction = "hop" | "tilt" | "celebrate" | "neutral";
export interface PetEvent {
  reaction: PetReaction;
  message?: string;
}
const EVENT = "studyapp:pet";

export function petReact(reaction: PetReaction, message?: string) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<PetEvent>(EVENT, { detail: { reaction, message } }));
}

export function usePetEvents(handler: (e: PetEvent) => void) {
  useEffect(() => {
    const fn = (e: Event) => handler((e as CustomEvent<PetEvent>).detail);
    window.addEventListener(EVENT, fn);
    return () => window.removeEventListener(EVENT, fn);
  }, [handler]);
}

/** True when animations should be off: the in-app setting, or the OS preference when set to "system". */
export function useReducedMotion(): boolean {
  const settings = useSettings();
  const [osReduce, setOsReduce] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setOsReduce(mq.matches);
    const fn = () => setOsReduce(mq.matches);
    mq.addEventListener("change", fn);
    return () => mq.removeEventListener("change", fn);
  }, []);
  if (!settings) return true;
  if (settings.motion === "reduce") return true;
  if (settings.motion === "full") return false;
  return osReduce;
}
