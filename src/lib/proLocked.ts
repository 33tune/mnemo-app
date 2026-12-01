"use client";
/**
 * Lo guardado aparte (2026-12-01, paywall de cuentas nuevas): what a new free account had beyond 3 room images,
 * 3 card stickers and room music waits 3 days in `pro_locked`. The editor parks new extras here (lock_extras) and,
 * once the account is Pro, puts everything back and deletes the row.
 */
import { createClient } from "@/lib/supabase/client";

export interface LockedRow { images: unknown[]; stickers: unknown[]; music: { url: string; name?: string } | null; until: string }

export async function loadMyLocked(userId: string): Promise<LockedRow | null> {
  const { data, error } = await createClient().from("pro_locked").select("images, stickers, music, until").eq("user_id", userId).maybeSingle();
  if (error || !data) return null;
  return data as LockedRow;
}

export async function lockExtras(images: unknown[], stickers: unknown[], music: unknown | null): Promise<boolean> {
  const { error } = await createClient().rpc("lock_extras", { p_images: images, p_stickers: stickers, p_music: music });
  return !error;
}

export async function clearMyLocked(userId: string): Promise<void> {
  await createClient().from("pro_locked").delete().eq("user_id", userId).then(() => undefined, () => undefined);
}

/** Things parked in a row (for the notice). */
export const lockedCount = (r: LockedRow) => ({ images: r.images.length, stickers: r.stickers.length, music: !!r.music?.url });
