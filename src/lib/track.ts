"use client";
/**
 * The app's own analytics (2026-11-07): a few named events to public.track()
 * — no recordings, no third party, nothing personal beyond the user id the
 * database already knows. The actor is this device's key (deviceKey), so the
 * sign-up funnel follows the same person before and after logging in.
 * "visit" marks the device active today (once a day, remembered locally).
 * Never throws and never waits: a failed track is simply lost.
 */
import { createClient } from "@/lib/supabase/client";
import { deviceKey } from "@/lib/viewer";

export type TrackEvent =
  | "landing_view" | "claim_click" | "login_view" | "signup_submit" | "signup_google" | "login_done"
  | "setup_view" | "setup_done" | "editor_open" | "tour_done" | "tour_skip" | "publish"
  | "note_post" | "favorite_add" | "favorite_remove" | "share_open" | "share_save" | "share_copy_link"
  | "search" | "profile_view" | "bug_report" | "crash"
  | "arrive" | "explore_open" | "explore_tab" | "explore_card" | "wall_flip" | "wall_post" | "wall_like"
  | "repost" | "resource_open" | "resource_download" | "resource_like" | "resource_comment" | "feed_open"
  | "feed_post" | "feed_refresh" | "feed_reply" | "live_open" | "sticker_tab" | "sticker_repost"
  | "paywall_open" | "checkout_open" | "checkout_done" | "gift_redeem" | "premium_strip"
  | "paywall_close" | "paywall_nudge"
  | "renewal_notice" | "checkout_feedback" | "trial_step" | "cancel_flow";

// 2026-12-11 (Supabase: ~225k "track" calls a day, each one a billed log line): events wait up to 4 s and go together
// in ONE call (public.track_batch, migration 20261211120000), at most 20 per call. When the page is hidden or left,
// what is waiting goes right away with a keepalive request (like visitTrail's "visit_end").
type Queued = { n: string; p: string; x: Record<string, unknown> | null };
let queue: Queued[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;
let token: string | null = null;
let listening = false;

function listen() {
  if (listening) return;
  listening = true;
  try {
    const sb = createClient();
    sb.auth.getSession().then(({ data }) => { token = data.session?.access_token ?? null; }).catch(() => undefined);
    sb.auth.onAuthStateChange((_e, s) => { token = s?.access_token ?? null; });
  } catch { /* no session: anonymous */ }
  const now = () => flush(true);
  window.addEventListener("pagehide", now);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") now(); });
}

function flush(leaving = false) {
  if (timer) { clearTimeout(timer); timer = null; }
  while (queue.length) {
    const events = queue.slice(0, 20);
    queue = queue.slice(20);
    try {
      if (leaving) {
        const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
        const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
        if (!url || !key) return;
        void fetch(`${url}/rest/v1/rpc/track_batch`, {
          method: "POST", keepalive: true,
          headers: { "Content-Type": "application/json", apikey: key, Authorization: `Bearer ${token ?? key}` },
          body: JSON.stringify({ p_actor: deviceKey(), p_events: events }),
        }).catch(() => undefined);
      } else {
        createClient().rpc("track_batch", { p_actor: deviceKey(), p_events: events }).then(() => undefined, () => undefined);
      }
    } catch { /* analytics never breaks the app */ }
  }
}

function send(name: string, props?: Record<string, unknown>) {
  try {
    if (typeof window === "undefined") return;
    listen();
    queue.push({ n: name, p: window.location.pathname.slice(0, 120), x: props ?? null });
    if (queue.length >= 20) flush();
    else if (!timer) timer = setTimeout(() => flush(), 4000);
  } catch { /* analytics never breaks the app */ }
}

export function track(name: TrackEvent, props?: Record<string, unknown>) {
  markVisit();
  send(name, props);
}

/** Once per day per device (and again after signing in, so the day counts
 * for the user too). */
export function markVisit(signedIn?: boolean) {
  try {
    const day = new Date().toLocaleDateString("en-CA", { timeZone: "America/Argentina/Buenos_Aires" });
    const key = `mnemo_visit_${signedIn ? "u" : "a"}`;
    if (localStorage.getItem(key) === day) return;
    localStorage.setItem(key, day);
  } catch { /* storage blocked: count it anyway */ }
  send("visit");
}

/** Where this device came from, once ever (retención: TikTok, Instagram, the
 * link of another card…). Only the referrer's host, utm_source and the path. */
export function trackArrival() {
  try {
    if (localStorage.getItem("ml_arrived")) return;
    localStorage.setItem("ml_arrived", "1");
    let ref: string | null = null;
    try { ref = document.referrer ? new URL(document.referrer).host.slice(0, 60) : null; } catch { ref = null; }
    if (ref === location.host) ref = null;
    const q = new URLSearchParams(location.search);
    track("arrive", { ref, utm: (q.get("utm_source") || "").slice(0, 40) || null, path: location.pathname.slice(0, 60) });
  } catch { /* storage blocked: unknown */ }
}

/** Once per page load (React strict mode / remounts don't double it). */
const once = new Set<string>();
export function trackOnce(name: TrackEvent, props?: Record<string, unknown>) {
  const k = name + (props ? JSON.stringify(props) : "");
  if (once.has(k)) return;
  once.add(k);
  track(name, props);
}
