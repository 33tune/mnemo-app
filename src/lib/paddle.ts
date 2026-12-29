/**
 * Paddle checkout (2026-11-30). Paddle.js loads only on /store. Prices and the client-side token are public (Paddle
 * designs them to be in the page); the webhook secret never is (it lives in the Supabase Edge secrets).
 *
 * Vercel env:
 *  - NEXT_PUBLIC_PADDLE_CLIENT_TOKEN  test_… (sandbox) or live_… — without it the buy buttons say "muy pronto".
 *  - NEXT_PUBLIC_PADDLE_ENV           "sandbox" (default) or "production".
 * The price ids of both environments are below (and in the webhook, which knows both).
 */
import type { ProTier } from "./proCore";
import { PREMIUM_USD_SHOWN } from "./payProvider";

export const PADDLE_TOKEN = process.env.NEXT_PUBLIC_PADDLE_CLIENT_TOKEN ?? "";
export const PADDLE_ENV: "sandbox" | "production" = process.env.NEXT_PUBLIC_PADDLE_ENV === "production" ? "production" : "sandbox";

// Price ids per environment (public). NEXT_PUBLIC_PADDLE_PRICE_PRO / _FOUNDER override them if ever needed.
const PRICES: Record<"sandbox" | "production", Record<ProTier, string>> = {
  sandbox: { pro: "pri_01m8qacqh7ad88kez4tqd6mev2", founder: "pri_01m8qadg0acdebkmsz9y6c8vtj" },
  production: { pro: "pri_01m8qdxk63x8drtzdf7c0v3d76", founder: "pri_01m8qdycymacxacn1q1hswfds4" },
};
export const PRICE_IDS: Record<ProTier, string> = {
  pro: process.env.NEXT_PUBLIC_PADDLE_PRICE_PRO || PRICES[PADDLE_ENV].pro,
  founder: process.env.NEXT_PUBLIC_PADDLE_PRICE_FOUNDER || PRICES[PADDLE_ENV].founder,
};

/** myLand Premium (2026-12-10): one-time, lifetime. Only a Live price exists (decided with the user: no Sandbox),
 * so it is the same in both environments. Gifts use the same price (customData.kind = "gift"). */
export const PREMIUM_PRICE_ID = process.env.NEXT_PUBLIC_PADDLE_PRICE_PREMIUM || "pri_01m9ebs24efrkrv7sna5nvtny5";
export type Plan = ProTier | "premium";

/** 2026-12-10: Premium comes with 30 days of Pro free — a Paddle trial: the Pro price below has a 30-day
 * `trial_period` (same product as Pro, 3,49 USD/month after the trial; Paddle charges it unless it's canceled).
 * The Premium checkout carries it as a second item; who got Premium another way (gift) gets it on their first Pro.
 * Empty = no trial yet (the price isn't created in Paddle): then nothing promises the 30 days. */
export const PRO_TRIAL_PRICE_ID = process.env.NEXT_PUBLIC_PADDLE_PRICE_PRO_TRIAL || "pri_01m9gj1whee8pz5rja54mws14r";
export const PRO_TRIAL_ON = !!PRO_TRIAL_PRICE_ID;
export const PRO_TRIAL_DAYS = 30;

/** Shown prices in USD (Paddle adds tax on top: the products are "Excludes tax"). Keep in sync with Paddle. */
export const PRICE_USD: Record<Plan, number> = { pro: 3.49, founder: 7.49, premium: PREMIUM_USD_SHOWN }; // 4,99 con Creem test
export const priceLabel = (plan: Plan, lang: "es" | "en") => (lang === "es" ? PRICE_USD[plan].toFixed(2).replace(".", ",") : PRICE_USD[plan].toFixed(2));

type PaddleEvent = { name?: string; data?: unknown };
interface PaddleJs {
  Environment: { set(env: "sandbox"): void };
  Initialize(o: { token: string; eventCallback?: (e: PaddleEvent) => void }): void;
  Checkout: {
    open(o: {
      items: { priceId: string; quantity: number }[];
      customer?: { email: string };
      customData?: Record<string, string>;
      settings?: Record<string, unknown>;
    }): void;
  };
}
declare global { interface Window { Paddle?: PaddleJs } }

let loading: Promise<PaddleJs> | null = null;
let onEvent: (e: PaddleEvent) => void = () => {};

/** Loads and initializes Paddle.js once; `listener` gets the checkout events (the latest one set wins). */
export function loadPaddle(listener: (e: PaddleEvent) => void): Promise<PaddleJs> {
  onEvent = listener;
  if (loading) return loading;
  loading = new Promise<PaddleJs>((resolve, reject) => {
    const done = () => {
      const P = window.Paddle;
      if (!P) return reject(new Error("paddle_missing"));
      if (PADDLE_ENV === "sandbox") P.Environment.set("sandbox");
      P.Initialize({ token: PADDLE_TOKEN, eventCallback: e => onEvent(e) });
      resolve(P);
    };
    if (window.Paddle) return done();
    const s = document.createElement("script");
    s.src = "https://cdn.paddle.com/paddle/v2/paddle.js";
    s.async = true;
    s.onload = done;
    s.onerror = () => { loading = null; reject(new Error("paddle_load")); };
    document.head.appendChild(s);
  });
  return loading;
}

/** What goes in the checkout: Premium (+ the Pro trial when it's for me and I can still have it), or a Pro plan
 * (the trial price when I can still have it). Gifts never carry a trial. */
export function checkoutItems(plan: Plan, gift: boolean, trial: boolean): { priceId: string; quantity: number }[] {
  const withTrial = trial && PRO_TRIAL_ON && !gift;
  if (plan === "premium") return [{ priceId: PREMIUM_PRICE_ID, quantity: 1 }, ...(withTrial ? [{ priceId: PRO_TRIAL_PRICE_ID, quantity: 1 }] : [])];
  return [{ priceId: plan === "pro" && withTrial ? PRO_TRIAL_PRICE_ID : PRICE_IDS[plan], quantity: 1 }];
}

export interface GiftOrder { giftTo?: string | null; message?: string | null }

export function openCheckout(P: PaddleJs, plan: Plan, user: { id: string; email?: string | null }, lang: "es" | "en" = "es", gift?: GiftOrder, trial = false) {
  // The webhook reads customData to know whose Pro / Premium it is (or that it is a gift, and for whom).
  const customData: Record<string, string> = { user_id: user.id };
  if (plan === "premium") {
    customData.kind = gift ? "gift" : "premium";
    if (gift?.giftTo) customData.gift_to = gift.giftTo;
    if (gift?.message) customData.message = gift.message.slice(0, 140);
  }
  P.Checkout.open({
    items: checkoutItems(plan, !!gift, trial),
    ...(user.email ? { customer: { email: user.email } } : {}),
    customData,
    settings: { displayMode: "overlay", theme: "dark", locale: lang, allowLogout: false },
  });
}
