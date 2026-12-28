/**
 * When the editor cannot save (2026-12-28). It used to try again at once, for as long as it failed: a computer with its clock behind kept a
 * session the database no longer took, and sent 24,790 saves in an hour (6 per second), all refused. Now each try waits longer than the one
 * before, up to a minute, and a refused session (401) is renewed instead of waiting for the clock of the computer to say so.
 */
const FIRST = 2000, MOST = 60_000;
/** Wait before the next try, after `fails` in a row (0 = none). Never the same for everybody: they don't all come back at once. */
export const saveWait = (fails: number, rnd = Math.random()): number => (fails < 1 ? 0 : Math.min(MOST, FIRST * 2 ** Math.min(fails - 1, 10)) * (0.8 + 0.4 * rnd));

/** Renews the session when the database refused it; once a minute at most. */
export function makeRenew(now: () => number = () => performance.now()) {
  let last = -Infinity;
  return async (status: number | undefined, renew: () => PromiseLike<unknown>): Promise<boolean> => {
    if (status !== 401 || now() - last < 60_000) return false;
    last = now();
    try { await renew(); return true; } catch { return false; }
  };
}
export const renewIfRefused = makeRenew();
