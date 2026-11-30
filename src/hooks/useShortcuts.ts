"use client";
/**
 * Acceso directo (2026-11-06): the bar's profiles (/api/shortcuts), kept
 * fresh by the notices (note_alerts, Realtime): when someone I gave a
 * favorite posts a note, the bar reloads and, with the tab open, a soft
 * chime plays (unless muted). Browsers only let a page play sound after the
 * person touched it once, so the first notice after opening may be silent.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useViewerId } from "@/lib/viewer";
import type { Shortcut } from "@/lib/shortcuts";

const MUTE_KEY = "mnemo_notes_muted";

let audio: AudioContext | null = null;
function ensureAudio() {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    if (!audio) audio = new Ctx();
    if (audio.state === "suspended") audio.resume().catch(() => {});
    return audio;
  } catch { return null; }
}
/** Two soft notes (no file to load). */
export function playChime() {
  const ctx = ensureAudio();
  if (!ctx || ctx.state !== "running") return;
  const t0 = ctx.currentTime + 0.02;
  for (const [i, f] of [[0, 880], [1, 1318.5]] as const) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = "sine"; o.frequency.value = f;
    const t = t0 + i * 0.13;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.16, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
    o.connect(g).connect(ctx.destination);
    o.start(t); o.stop(t + 0.6);
  }
}

const SHORTCUTS_TTL = 5 * 60_000;
const shared: { list: Shortcut[] | null; at: number; inflight: Promise<Shortcut[]> | null } = { list: null, at: 0, inflight: null };

export function useShortcuts(enabled: boolean) {
  const me = useViewerId();
  const [list, setList] = useState<Shortcut[] | null>(null);
  const [muted, setMutedState] = useState(false);
  const mutedRef = useRef(false);
  useEffect(() => {
    // The bar's mute button was removed (2026-11-06): the chime always plays.
    try { localStorage.removeItem(MUTE_KEY); } catch { /* no storage */ }
  }, []);
  const setMuted = useCallback((m: boolean) => {
    setMutedState(m); mutedRef.current = m;
    try { localStorage.setItem(MUTE_KEY, m ? "1" : "0"); } catch { /* no storage */ }
  }, []);

  // 2026-11-30 (Vercel's bill): every page load and every return to the tab asked /api/shortcuts, which reads the
  // whole room of up to 50 favorites. Now one answer is shared by every bar on the page and kept 5 minutes
  // (reload(true) after pinning / hiding still asks at once).
  const reload = useCallback(async (force = false) => {
    if (!force && shared.list && Date.now() - shared.at < SHORTCUTS_TTL) { setList(shared.list); return; }
    shared.inflight ??= fetch("/api/shortcuts", { cache: "no-store" })
      .then(async r => (r.ok ? ((await r.json()).shortcuts ?? []) as Shortcut[] : []))
      .then(l => { shared.list = l; shared.at = Date.now(); return l; })
      .finally(() => { shared.inflight = null; });
    try { setList(await shared.inflight); } catch { /* keep what we had */ }
  }, []);

  useEffect(() => {
    if (!enabled || !me) return;
    reload();
    const onFocus = () => reload();
    window.addEventListener("focus", onFocus);
    return () => {
      window.removeEventListener("focus", onFocus);
    };
  }, [enabled, me, reload]);

  /** Pin / hide one (my own favorites row). */
  const setFlags = useCallback(async (userId: string, flags: { pinned?: boolean; hidden?: boolean }) => {
    if (!me) return;
    setList(l => l?.map(s => (s.userId === userId ? { ...s, ...flags } : s)) ?? l);
    await createClient().from("favorites").update(flags).eq("user_id", me).eq("target_user_id", userId);
  }, [me]);

  return { list, signedIn: !!me, muted, setMuted, setFlags, reload };
}
