/**
 * Order of the editor's saved changes (2026-11-28, bug reported by @zaid: "an
 * image I sent back several layers comes back on top when I open the editor").
 *
 * Since the editor saves its changes in batches (2026-11-27), every row of one
 * insert got the SAME `created_at` (the server's now()), and the load orders by
 * created_at and then by a random uuid — so the changes of one batch were
 * replayed in a random order (a "send back" could run before an older "bring to
 * front" of the same image). Each row now carries its own stamp, strictly
 * increasing in the order the changes were made, also across batches.
 */
let last = 0;

/** `n` ISO timestamps, strictly increasing (1 ms apart at least), never before an earlier call's. */
export function stampOps(n: number, now: number = Date.now()): string[] {
  const out: string[] = [];
  let t = Math.max(now, last + 1);
  for (let i = 0; i < n; i++, t++) out.push(new Date(t).toISOString());
  if (n > 0) last = t - 1;
  return out;
}

/** For the server: a client stamp is kept only when it is a real date near now (±1 day). */
export function validStamp(s: unknown, now: number = Date.now()): string | null {
  if (typeof s !== "string") return null;
  const t = Date.parse(s);
  if (!Number.isFinite(t) || Math.abs(t - now) > 86_400_000) return null;
  return new Date(t).toISOString();
}

/** Test hook. */
export function resetStamps(): void { last = 0; }
