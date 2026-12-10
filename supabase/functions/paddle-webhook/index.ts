// Paddle → myLand Pro (2026-11-30). Paddle sends every subscription event here (Notifications → destination URL
// https://<project>.supabase.co/functions/v1/paddle-webhook). verify_jwt is OFF: the request is authenticated by the
// Paddle-Signature header (HMAC-SHA256 of "ts:body" with the destination's secret key, PADDLE_WEBHOOK_SECRET).
// The database does the rest in one transaction (paddle_apply: idempotent, ignores out-of-order events, recalculates
// the person's Pro from all their subscriptions, never touches a Pro set by hand).
// 2026-12-10, myLand Premium (one-time payment): a completed transaction with the Premium price gives Premium to the
// payer or creates a gift (premium_apply); an approved refund or chargeback of that transaction takes it back.
// 2026-12-10: the Premium checkout can also carry the Pro trial (a second, recurring item): its subscription.*
// events give the Pro (status trialing) as any other Pro.
// Pro renewals also send transaction.completed: only the Premium price counts here, so they keep going to
// paddle_apply through their subscription.* events as before.
import { createClient } from "jsr:@supabase/supabase-js@2";

// Price → tier: sandbox and live ids (each environment has its own destination secret, so only one sends here).
const TIERS: Record<string, "pro" | "founder"> = {
  "pri_01m8qacqh7ad88kez4tqd6mev2": "pro", "pri_01m8qadg0acdebkmsz9y6c8vtj": "founder",   // sandbox
  "pri_01m8qdxk63x8drtzdf7c0v3d76": "pro", "pri_01m8qdycymacxacn1q1hswfds4": "founder",   // live
  "pri_01m9gj1whee8pz5rja54mws14r": "pro",   // live, Pro con 30 días gratis (viene con Premium)
};
// 2026-12-10: the Pro price with a 30-day trial (Premium comes with 30 days of Pro free). Any price of myLand's
// product that has a trial is Pro, so creating / changing that price in Paddle needs no change here.
const PRODUCTS = new Set(["pro_01m8qdvnvczn7kwmdgkqtc2kcv", "pro_01m8qa7mg7tn85cbz549f4k6mp"]); // live, sandbox
type Price = { id?: string; product_id?: string; trial_period?: unknown; billing_cycle?: unknown };
const tierOf = (p: Price | null) =>
  !p?.id ? null : TIERS[p.id] ?? (p.trial_period && p.product_id && PRODUCTS.has(p.product_id) ? "pro" : null);
// Premium (one-time, lifetime). No Sandbox price: decided with the user, everything is tested in Live.
const PREMIUM_PRICES = new Set(["pri_01m9ebs24efrkrv7sna5nvtny5"]);

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_AGE_S = 24 * 3600; // a replay can't do harm (events are stored once), this only drops ancient signatures

async function hmacHex(secret: string, msg: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(msg));
  return [...new Uint8Array(sig)].map(b => b.toString(16).padStart(2, "0")).join("");
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

async function verify(header: string | null, body: string, secret: string): Promise<boolean> {
  if (!header) return false;
  const parts = header.split(";").map(p => p.trim().split("="));
  const ts = parts.find(p => p[0] === "ts")?.[1];
  const sigs = parts.filter(p => p[0] === "h1").map(p => p[1] ?? "");
  if (!ts || !/^\d+$/.test(ts) || sigs.length === 0) return false;
  if (Math.abs(Date.now() / 1000 - Number(ts)) > MAX_AGE_S) return false;
  const want = await hmacHex(secret, `${ts}:${body}`);
  return sigs.some(s => safeEqual(s, want));
}

type Sub = {
  id?: string; status?: string; customer_id?: string;
  custom_data?: { user_id?: string } | null;
  items?: { price?: Price }[];
  current_billing_period?: { ends_at?: string } | null;
  scheduled_change?: { action?: string; effective_at?: string } | null;
  management_urls?: { cancel?: string; update_payment_method?: string } | null;
};

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("method", { status: 405 });
  const secret = Deno.env.get("PADDLE_WEBHOOK_SECRET") ?? "";
  if (!secret) return new Response("not configured", { status: 500 });

  const body = await req.text();
  if (!(await verify(req.headers.get("paddle-signature"), body, secret))) return new Response("bad signature", { status: 401 });

  let ev: { event_id?: string; event_type?: string; occurred_at?: string; data?: Sub };
  try { ev = JSON.parse(body); } catch { return new Response("bad json", { status: 400 }); }
  if (!ev.event_id || !ev.event_type || !ev.occurred_at) return new Response("bad event", { status: 400 });

  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  if (ev.event_type === "transaction.completed" || ev.event_type.startsWith("adjustment.")) {
    return premium(sb, ev as PremiumEvent);
  }
  // Only subscription events change Pro; the rest (customers…) are acknowledged and dropped.
  if (!ev.event_type.startsWith("subscription.")) return Response.json({ ok: true, result: "skipped" });

  const d = ev.data ?? {};
  // A subscription's items are its recurring prices (the Premium of the same checkout is one-time, not here).
  const item = (d.items ?? []).find(i => i.price?.billing_cycle) ?? d.items?.[0];
  const price = item?.price?.id ?? null;
  const uid = d.custom_data?.user_id;
  const { data, error } = await sb.rpc("paddle_apply", {
    p_event_id: ev.event_id,
    p_type: ev.event_type,
    p_occurred: ev.occurred_at,
    p_payload: ev,
    p_sub_id: d.id ?? null,
    p_user: uid && UUID.test(uid) ? uid : null,
    p_customer: d.customer_id ?? null,
    p_price: price,
    p_tier: tierOf(item?.price ?? null),
    p_status: d.status ?? "unknown",
    p_period_end: d.current_billing_period?.ends_at ?? null,
    p_cancel_at: d.scheduled_change?.action === "cancel" ? d.scheduled_change.effective_at ?? null : null,
    p_cancel_url: d.management_urls?.cancel ?? null,
    p_update_url: d.management_urls?.update_payment_method ?? null,
  });
  // A database error → 500 so Paddle retries later.
  if (error) { console.error("paddle_apply", error.message); return new Response("db error", { status: 500 }); }
  return Response.json({ ok: true, result: data });
});

type PremiumEvent = {
  event_id: string; event_type: string; occurred_at: string;
  data?: {
    id?: string; status?: string; action?: string; transaction_id?: string;
    custom_data?: { user_id?: string; kind?: string; gift_to?: string; message?: string } | null;
    items?: { price?: { id?: string } }[];
  };
};

// transaction.completed with the Premium price → Premium for the payer, or a gift (to an @ or as a link).
// adjustment.* approved refund / chargeback → takes back what that transaction gave.
async function premium(sb: ReturnType<typeof createClient>, ev: PremiumEvent): Promise<Response> {
  const d = ev.data ?? {};
  let txn: string | null = null, user: string | null = null, kind: string | null = null;
  let giftTo: string | null = null, message: string | null = null, revoke = false;
  if (ev.event_type === "transaction.completed") {
    if (!(d.items ?? []).some(i => PREMIUM_PRICES.has(i.price?.id ?? ""))) return Response.json({ ok: true, result: "skipped" });
    txn = d.id ?? null;
    const cd = d.custom_data ?? {};
    user = cd.user_id && UUID.test(cd.user_id) ? cd.user_id : null;
    kind = cd.kind === "gift" ? "gift" : "premium";
    giftTo = cd.gift_to && UUID.test(cd.gift_to) ? cd.gift_to : null;
    message = typeof cd.message === "string" ? cd.message.slice(0, 140) : null;
  } else {
    if (d.status !== "approved" || (d.action !== "refund" && d.action !== "chargeback")) {
      return Response.json({ ok: true, result: "skipped" });
    }
    txn = d.transaction_id ?? null;
    revoke = true;
  }
  const { data, error } = await sb.rpc("premium_apply", {
    p_event_id: ev.event_id, p_type: ev.event_type, p_occurred: ev.occurred_at, p_payload: ev,
    p_txn_id: txn, p_user: user, p_kind: kind, p_gift_to: giftTo, p_message: message, p_revoke: revoke,
  });
  if (error) { console.error("premium_apply", error.message); return new Response("db error", { status: 500 }); }
  return Response.json({ ok: true, result: data });
}
