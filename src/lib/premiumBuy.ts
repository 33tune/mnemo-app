"use client";
/**
 * Buying myLand Premium (2026-12-10): opens Paddle's checkout straight from the paywall (no detour through /store) and
 * waits until the webhook wrote it — premium_members for my own Premium, gift_codes for a gift.
 */
import { createClient } from "@/lib/supabase/client";
import { sessionUser } from "@/lib/supabase/sessionUser";
import { useEffect, useState } from "react";
import { PADDLE_TOKEN, PRO_TRIAL_ON, loadPaddle, openCheckout, type GiftOrder } from "@/lib/paddle";
import { loadMyPro } from "@/lib/pro";
import { track } from "@/lib/track";
import { CREEM_ON } from "@/lib/payProvider";
import { creemCheckout } from "@/lib/creemBuy";

export type BuyResult =
  | { kind: "premium" }
  | { kind: "gift"; code: string; given: boolean }
  | { kind: "slow" } | { kind: "failed" } | { kind: "login" } | { kind: "closed" };

export const premiumOpen = () => CREEM_ON || !!PADDLE_TOKEN;

/** Can this person still get the 30 free days of Pro? Only once: never had a Pro subscription (any status) and
 * isn't Pro right now. Without the trial price in Paddle, nobody can. */
export async function proTrialFor(uid: string): Promise<boolean> {
  if (!PRO_TRIAL_ON || CREEM_ON) return false;   // con Creem la prueba se ofrece en /store después de pagar Premium
  const sb = createClient();
  const [subs, pro] = await Promise.all([
    sb.from("paddle_subscriptions").select("id", { count: "exact", head: true }).eq("user_id", uid),
    sb.from("pro_members").select("until").eq("user_id", uid).maybeSingle(),
  ]);
  if (subs.error) return false;
  const row = pro.data as { until: string | null } | null;
  const proNow = !!row && (!row.until || new Date(row.until) > new Date());
  return (subs.count ?? 0) === 0 && !proNow;
}

let trialMemo: Promise<boolean> | null = null;
/** proTrialFor for the signed-in person (false while it loads, or signed out). */
export function useProTrial(): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!PRO_TRIAL_ON) return;
    let live = true;
    trialMemo ??= sessionUser(createClient()).then(u => (u ? proTrialFor(u.id) : false)).catch(() => false);
    void trialMemo.then(v => { if (live) setOn(v); });
    return () => { live = false; };
  }, []);
  return on;
}

async function waitPremium(uid: string): Promise<boolean> {
  const sb = createClient();
  for (let i = 0; i < 30; i++) {
    await new Promise(r => setTimeout(r, 2000));
    const { data } = await sb.from("premium_members").select("revoked_at").eq("user_id", uid).maybeSingle();
    if (data && !(data as { revoked_at: string | null }).revoked_at) return true;
  }
  return false;
}

async function waitGift(uid: string, since: string): Promise<{ code: string; given: boolean } | null> {
  const sb = createClient();
  for (let i = 0; i < 30; i++) {
    await new Promise(r => setTimeout(r, 2000));
    const { data } = await sb.from("gift_codes").select("code, redeemed_by, created_at").eq("buyer", uid)
      .gte("created_at", since).order("created_at", { ascending: false }).limit(1).maybeSingle();
    const g = data as { code: string; redeemed_by: string | null } | null;
    if (g) return { code: g.code, given: !!g.redeemed_by };
  }
  return null;
}

/** Opens the checkout. `onOpen` runs once Paddle's window is up; the promise ends when it's paid (or closed). */
export async function buyPremium(opts: { from: string; lang?: "es" | "en"; gift?: GiftOrder; onPaid?: () => void }): Promise<BuyResult> {
  const sb = createClient();
  const user = await sessionUser(sb).catch(() => null);
  if (!user) {
    const next = typeof window !== "undefined" ? window.location.pathname + window.location.search : "/store";
    window.location.href = `/login?mode=login&next=${encodeURIComponent(next)}`;
    return { kind: "login" };
  }
  // 2026-12-15, Creem test: la página de pago es de Creem (redirige); al volver, /store?creem=premium espera el Premium
  // y ofrece los 30 días de Pro. Regalos: todavía no (solo Paddle).
  if (CREEM_ON) {
    if (opts.gift) return { kind: "failed" };
    const r = await creemCheckout("premium", opts.from);
    return r.ok ? { kind: "closed" } : { kind: "failed" };
  }
  const since = new Date(Date.now() - 60_000).toISOString();
  // Premium for me carries the 30 free days of Pro (if I can still have them); a gift never does.
  let trial = !opts.gift && await proTrialFor(user.id).catch(() => false);
  trialMemo = null;
  return new Promise<BuyResult>(resolve => {
    let paid = false;
    loadPaddle(e => {
      if (e.name === "checkout.completed" && !paid) {
        paid = true;
        opts.onPaid?.();
        track("checkout_done", { plan: "premium", from: opts.from, gift: !!opts.gift });
        void (async () => {
          if (opts.gift) {
            const g = await waitGift(user.id, since);
            resolve(g ? { kind: "gift", ...g } : { kind: "slow" });
          } else {
            const ok = await waitPremium(user.id);
            if (ok) await loadMyPro(true);
            resolve(ok ? { kind: "premium" } : { kind: "slow" });
          }
        })();
      }
      if (e.name === "checkout.closed" && !paid) resolve({ kind: "closed" });
      // If Paddle refuses the checkout with the trial in it, open Premium alone rather than nothing.
      if (e.name === "checkout.error" && !paid && trial && window.Paddle) {
        trial = false;
        openCheckout(window.Paddle, "premium", { id: user.id, email: user.email }, opts.lang ?? "es", opts.gift, false);
      }
    }).then(P => {
      track("checkout_open", { plan: "premium", from: opts.from, gift: !!opts.gift, trial });
      openCheckout(P, "premium", { id: user.id, email: user.email }, opts.lang ?? "es", opts.gift, trial);
    }).catch(() => resolve({ kind: "failed" }));
  });
}

/** A gift link, as people share it. */
export const giftLink = (code: string) => `${typeof window !== "undefined" ? window.location.origin : "https://myland.lol"}/regalo/${code}`;
