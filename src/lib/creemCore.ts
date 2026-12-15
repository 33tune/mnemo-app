/**
 * Creem (MODO TEST, 2026-12-15, rama creem-test). Lógica pura, sin red ni env: la usan la ruta del servidor
 * (/api/creem/checkout), /pro y los tests.
 *
 * Bandera: NEXT_PUBLIC_PAYMENTS=creem (solo en el Preview de creem-test). Sin ella todo sigue con Paddle.
 */

export type CreemPlan = "premium" | "pro" | "pro_trial";
export const CREEM_PLANS: readonly CreemPlan[] = ["premium", "pro", "pro_trial"];
export const isCreemPlan = (v: unknown): v is CreemPlan => typeof v === "string" && (CREEM_PLANS as readonly string[]).includes(v);

/** Precios en USD que se muestran con Creem (los cobra Creem según el producto; si cambian allá, cambiarlos acá). */
export const CREEM_USD = { premium: 4.99, pro: 3.49 } as const;
export const CREEM_TRIAL_DAYS = 30;
export const usdLabel = (n: number, lang: "es" | "en") => (lang === "es" ? n.toFixed(2).replace(".", ",") : n.toFixed(2));

/** Lo que la base sabe de mí (creem_test_status()). */
export interface CreemStatus { allowed: boolean; premium: boolean; pro: boolean; customer: boolean; trial_ok: boolean }
export const NO_STATUS: CreemStatus = { allowed: false, premium: false, pro: false, customer: false, trial_ok: false };
export function readStatus(v: unknown): CreemStatus {
  const o = v && typeof v === "object" ? (v as Record<string, unknown>) : {};
  return { allowed: o.allowed === true, premium: o.premium === true, pro: o.pro === true, customer: o.customer === true, trial_ok: o.trial_ok === true };
}

/** ¿Puede abrir ese checkout? null = sí; si no, el motivo (lo devuelve la ruta). */
export function planBlock(plan: CreemPlan, s: CreemStatus): string | null {
  if (!s.allowed) return "not_allowed";
  if (plan === "premium") return s.premium ? "already_premium" : null;
  // Pro se suma a Premium (igual que con Paddle).
  if (!s.premium) return "needs_premium";
  if (s.pro) return "already_pro";
  if (plan === "pro_trial" && !s.trial_ok) return "trial_used";
  return null;
}

export interface CheckoutInput {
  plan: CreemPlan;
  userId: string;
  email: string | null;
  products: { premium: string; pro: string };
  origin: string;
  requestId: string;
}

/** Body de POST /v1/checkouts (Creem). El tipo de compra lo decide el producto; la metadata dice de quién es. */
export function checkoutBody(i: CheckoutInput): Record<string, unknown> {
  const premium = i.plan === "premium";
  const body: Record<string, unknown> = {
    product_id: premium ? i.products.premium : i.products.pro,
    request_id: i.requestId,
    units: 1,
    success_url: `${i.origin}/pro?creem=${i.plan}`,
    metadata: { user_id: i.userId, kind: premium ? "premium" : "pro", plan: i.plan, env: "test" },
  };
  if (i.email) body.customer = { email: i.email };
  if (i.plan === "pro_trial") body.trial_period_days = CREEM_TRIAL_DAYS;
  return body;
}

/** Fecha del primer cobro de una prueba que empieza `from`. */
export function firstChargeDate(from: Date, days = CREEM_TRIAL_DAYS): Date {
  return new Date(from.getTime() + days * 86_400_000);
}

/** El origen que va en success_url: solo https (o localhost) y sin ruta. */
export function safeOrigin(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.protocol === "https:" || u.hostname === "localhost" || u.hostname === "127.0.0.1") return u.origin;
  } catch { /* url rota */ }
  return null;
}
