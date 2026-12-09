"use client";
import { createContext, useContext } from "react";
import type { StudentCharacter } from "@/content/school/types";

export interface CharacterState {
  character: StudentCharacter;
  setCharacter: (c: StudentCharacter) => void;
}
export const CharacterContext = createContext<CharacterState | null>(null);
export function useCharacter(): CharacterState {
  const c = useContext(CharacterContext);
  if (!c) throw new Error("useCharacter must be used inside the student app");
  return c;
}
