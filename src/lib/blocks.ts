"use client";
/**
 * Bloquear personas (2026-12-27): who I blocked, read once per visit (`wall_blocks`, one row each). What they publish, answer
 * or do does not show for me (Feed, walls, replies, Avisos, Explorar), and the database already keeps them from writing on my
 * wall, answering my posts and mentioning me. They are never told.
 */
import { useEffect, useSyncExternalStore } from "react";
import { createClient } from "@/lib/supabase/client";
import { getViewerId } from "@/lib/viewer";
import { bench } from "@/lib/devBench";

const NONE: ReadonlySet<string> = new Set();
let ids = NONE;
let reading: Promise<ReadonlySet<string>> | null = null;
const subs = new Set<() => void>();
const put = (next: ReadonlySet<string>) => { ids = next; subs.forEach(f => f()); };
const withOut = (id: string) => { const s = new Set(ids); s.delete(id); put(s); };

/** My list, read once. If it cannot be read nothing is hidden, and the next one to ask tries again. */
export function loadBlocks(): Promise<ReadonlySet<string>> {
  return (reading ??= (async () => {
    const me = bench.offline ? null : await getViewerId();
    if (!me) return ids;
    const { data, error } = await createClient().from("wall_blocks").select("blocked_user_id").eq("owner_user_id", me).limit(1000);
    if (error) { reading = null; return ids; }
    if (data?.length) put(new Set([...ids, ...data.map(r => r.blocked_user_id as string)]));
    return ids;
  })().catch(() => { reading = null; return ids; }));
}

export function useBlocks(): ReadonlySet<string> {
  useEffect(() => { void loadBlocks(); }, []);
  return useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f); }; }, () => ids, () => NONE);
}

/** `wipe`: also deletes what they wrote on my wall (the database only lets me delete there). */
export async function blockUser(id: string, wipe = false): Promise<boolean> {
  await loadBlocks();
  if (bench.offline) { put(new Set([...ids, id])); return true; }
  const me = await getViewerId();
  if (!me || me === id) return false;
  const sb = createClient();
  const { error } = await sb.from("wall_blocks").insert({ owner_user_id: me, blocked_user_id: id });
  if (error && error.code !== "23505") return false;
  if (wipe) await sb.from("comments").delete().eq("profile_user_id", me).eq("author_user_id", id);
  put(new Set([...ids, id]));
  return true;
}

export async function unblockUser(id: string): Promise<boolean> {
  if (!bench.offline) {
    const me = await getViewerId();
    if (!me) return false;
    const { error } = await createClient().from("wall_blocks").delete().eq("owner_user_id", me).eq("blocked_user_id", id);
    if (error) return false;
  }
  withOut(id);
  return true;
}
