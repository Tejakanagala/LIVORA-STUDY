"use server";
import { revalidatePath } from "next/cache";
import { assertRole, MAX_CHARACTER_CHANGES } from "@/lib/auth";
import { AVATARS, isAvatarId, isPetId, type Gender } from "@/lib/characters";
import { sql } from "@/server/db";
import type { StudentCharacter } from "@/content/school/types";

export type CharacterResult = { ok: true; character: StudentCharacter } | { ok: false; error: string };

/**
 * Save the student's gender, avatar or pet.
 *  - gender: only while it is not set yet (the school admin can change it later)
 *  - avatar / pet: the first pick is free; after that each can be changed once
 * The limit is checked in the UPDATE itself, so two taps can't use it twice.
 */
export async function chooseCharacter(input: { gender?: Gender; avatarId?: string; petId?: string }): Promise<CharacterResult> {
  const me = await assertRole("student");
  const c = me.character;

  if (input.gender !== undefined) {
    if (input.gender !== "male" && input.gender !== "female") return { ok: false, error: "Choose boy or girl." };
    if (c.gender && c.gender !== input.gender) return { ok: false, error: "Your school has already set this. Ask your school admin to change it." };
    await sql`update app_users set gender = ${input.gender}, updated_at = now() where id = ${me.id} and gender is null`;
  }
  const gender = (input.gender ?? c.gender) as Gender | null;

  if (input.avatarId !== undefined && input.avatarId !== c.avatarId) {
    if (!isAvatarId(input.avatarId)) return { ok: false, error: "That avatar isn't available." };
    if (!gender) return { ok: false, error: "Choose boy or girl first." };
    if (AVATARS.find((a) => a.id === input.avatarId)!.gender !== gender) return { ok: false, error: "That avatar isn't available for you." };
    const rows = c.avatarId
      ? await sql`update app_users set avatar_id = ${input.avatarId}, avatar_changes = avatar_changes + 1, updated_at = now()
                  where id = ${me.id} and avatar_changes < ${MAX_CHARACTER_CHANGES} returning id`
      : await sql`update app_users set avatar_id = ${input.avatarId}, updated_at = now() where id = ${me.id} and avatar_id is null returning id`;
    if (!rows.length) return { ok: false, error: "You've already used your one avatar change. Ask your school admin if you need another." };
  }

  if (input.petId !== undefined && input.petId !== c.petId) {
    if (!isPetId(input.petId)) return { ok: false, error: "That pet isn't available." };
    const rows = c.petId
      ? await sql`update app_users set pet_id = ${input.petId}, pet_changes = pet_changes + 1, updated_at = now()
                  where id = ${me.id} and pet_changes < ${MAX_CHARACTER_CHANGES} returning id`
      : await sql`update app_users set pet_id = ${input.petId}, updated_at = now() where id = ${me.id} and pet_id is null returning id`;
    if (!rows.length) return { ok: false, error: "You've already used your one pet change. Ask your school admin if you need another." };
  }

  const fresh = await sql`select gender, avatar_id, pet_id, avatar_changes, pet_changes from app_users where id = ${me.id}`;
  const r = fresh[0];
  revalidatePath("/", "layout");
  return {
    ok: true,
    character: {
      gender: r.gender ?? null, avatarId: r.avatar_id ?? null, petId: r.pet_id ?? null,
      avatarChangesLeft: Math.max(0, MAX_CHARACTER_CHANGES - r.avatar_changes), petChangesLeft: Math.max(0, MAX_CHARACTER_CHANGES - r.pet_changes),
    },
  };
}
