import type { SupabaseClient } from "@supabase/supabase-js";
import { collectStoragePaths } from "@/lib/storage/extractAssetPaths";
import { planCleanup, CLEANUP_BUCKET, type QueuedFile, type StoredFile } from "@/lib/storage/cleanupPlan";

export interface CleanupResult { deleted: number; aborted?: string }

const PAGE = 1000;  // canvas_ops por página
/** Past this many pending ops the data is not read whole: no cleanup. */
const MAX_OPS = 20000;

/**
 * Storage cleanup for ONE user (the signed-in one, with their own session —
 * RLS keeps it to their rows and files). Called by /api/storage/cleanup at
 * most once a day when the owner opens the editor. Decision: cleanupPlan.ts.
 * It never deletes on partial information: if any of the user's data can't be
 * read whole, it stops without deleting anything.
 */
export async function runUserStorageCleanup(sb: SupabaseClient, userId: string, now = Date.now()): Promise<CleanupResult> {
  // ── Everything the user's data uses ──────────────────────────────────────
  const used = new Set<string>();
  const canvases = await sb.from("canvases").select("data").eq("user_id", userId);
  if (canvases.error) return { deleted: 0, aborted: "canvases" };
  for (const row of canvases.data ?? []) collectStoragePaths(row.data, used);

  for (let from = 0; ; from += PAGE) {
    if (from >= MAX_OPS) return { deleted: 0, aborted: "too many ops" };
    const ops = await sb.from("canvas_ops").select("op").eq("user_id", userId).order("id", { ascending: true }).range(from, from + PAGE - 1);
    if (ops.error) return { deleted: 0, aborted: "canvas_ops" };
    for (const row of ops.data ?? []) collectStoragePaths(row.op, used);
    if ((ops.data ?? []).length < PAGE) break;
  }

  const profile = await sb.from("profiles").select("*").eq("user_id", userId);
  if (profile.error) return { deleted: 0, aborted: "profiles" };
  collectStoragePaths(profile.data, used);

  // Mis salas (2026-12-01) and what the new-account paywall keeps aside (pro_locked): their files stay.
  const presets = await sb.from("room_presets").select("data").eq("user_id", userId);
  if (presets.error) return { deleted: 0, aborted: "room_presets" };
  for (const row of presets.data ?? []) collectStoragePaths(row.data, used);
  const locked = await sb.from("pro_locked").select("images, stickers, music").eq("user_id", userId);
  if (locked.error) return { deleted: 0, aborted: "pro_locked" };
  collectStoragePaths(locked.data, used);

  // ── Candidates ───────────────────────────────────────────────────────────
  const queueRes = await sb.from("storage_cleanup_queue").select("id, path, created_at").eq("user_id", userId);
  const queue: QueuedFile[] = queueRes.error ? [] : (queueRes.data ?? []) as QueuedFile[];

  // Los archivos de su carpeta, por índice (my_storage_files, ~50 ms). Antes storage.list(), que pasa por
  // storage.search: 10–25 s por persona y, con muchas a la vez, la base entera se ponía lenta (2026-12-12).
  // Si la función no responde, solo se usa la cola (como antes cuando el listado fallaba).
  const files: StoredFile[] = [];
  const own = await sb.rpc("my_storage_files");
  if (!own.error) {
    for (const f of (own.data ?? []) as { name: string; created_at: string | null }[]) files.push({ path: f.name, created_at: f.created_at });
  }

  // ── Delete ───────────────────────────────────────────────────────────────
  const plan = planCleanup({ userId, queue, files, used, now });
  let deleted = 0;
  for (let i = 0; i < plan.remove.length; i += 100) {
    const batch = plan.remove.slice(i, i + 100);
    const { error } = await sb.storage.from(CLEANUP_BUCKET).remove(batch);
    if (error) {
      console.error("[storage-gc] remove failed:", error.message);
      return { deleted }; // queue rows stay: next run retries
    }
    deleted += batch.length;
  }
  // Older root-level files: best effort — a bucket that only allows deleting
  // in one's own folder refuses them, and they are not retried forever.
  for (let i = 0; i < plan.legacy.length; i += 100) {
    const batch = plan.legacy.slice(i, i + 100);
    const { data, error } = await sb.storage.from(CLEANUP_BUCKET).remove(batch);
    if (error) console.error("[storage-gc] legacy remove refused:", error.message);
    else deleted += data?.length ?? 0;
  }
  if (plan.dropQueueIds.length) {
    await sb.from("storage_cleanup_queue").delete().in("id", plan.dropQueueIds);
  }
  return { deleted };
}
