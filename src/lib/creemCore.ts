/**
 * Creem (MODO TEST, rama creem-test). Lógica pura, sin red ni env: la usan la ruta del servidor (/api/creem/checkout),
 * /store y los tests.
 *
 * Interruptor: NEXT_PUBLIC_PAYMENTS (payMode, abajo). Sin él todo sigue con Paddle.
 *
 * 2026-12-16: "Comprar Premium" es UN checkout (bundle): 4,99 USD hoy = Premium de por vida + 30 días de Pro; después
 * 3,49 USD/mes (5,49 con un descuento permanente de 2 USD que manda el servidor). Una vez por cuenta: quien ya tuvo
 * prueba o suscripción compra Premium solo, y quien ya es Premium compra Pro solo.
 */

/** El interruptor NEXT_PUBLIC_PAYMENTS: "creem_live" = real; "creem" o "creem_test" = test; cualquier otro = Paddle. */
export type PayMode = "paddle" | "creem_test" | "creem_live";
export function payMode(v: string | undefined | null): PayMode {
  if (v === "creem_live") return "creem_live";
  if (v === "creem" || v === "creem_test") return "creem_test";
  return "paddle";
}

export type CreemPlan = "premium" | "pro" | "founder";
export const CREEM_PLANS: readonly CreemPlan[] = ["premium", "pro", "founder"];
export const isCreemPlan = (v: unknown): v is CreemPlan => typeof v === "string" && (CREEM_PLANS as readonly string[]).includes(v);

/** Precios en USD que se muestran con Creem (los cobra Creem según el producto; si cambian allá, cambiarlos acá). */
export const CREEM_USD = { premium: 4.99, pro: 3.49, founder: 10 } as const;
/**
 * Fundador (2026-12-29): pago único, solo la insignia con su número (nada de Pro ni de Premium). El producto de Creem va acá y, igual, en
 * supabase/functions/creem-webhook/core.ts (un test los compara). Vacío = la Store lo muestra como «Muy pronto» y nadie puede pagarlo.
 */
export const FOUNDER_PRODUCT = "prod_6VEnpQXiU11cvtohDnbCG5";
/** Navidad 2026: Premium (solo, con los 30 días de Pro, o de regalo) a 2,99 desde el 24/12; seguía hasta el 31 de diciembre y el
 * 2027-01-01 se extendió una semana (pedido del usuario): hasta el 8 de enero inclusive (medianoche en
 * la costa oeste de EE. UU.). Al terminar, lo que se muestra vuelve solo a 4,99; en Creem los dos precios se cambian a mano. */
export const XMAS_USD = 2.99;
export const XMAS_END = Date.UTC(2027, 0, 9, 8);
/** El último día de la promo, como se escribe en los paywalls (un test lo compara con XMAS_END). */
export const PROMO_DAY = { es: "8 de enero", en: "January 8" } as const;
export const isXmas = (now = Date.now()) => now < XMAS_END;
export const creemPremiumUsd = (now = Date.now()) => (isXmas(now) ? XMAS_USD : CREEM_USD.premium);
export const CREEM_TRIAL_DAYS = 30;
export const usdLabel = (n: number, lang: "es" | "en") => (lang === "es" ? n.toFixed(2).replace(".", ",") : n.toFixed(2));

/** Lo que la base sabe de mí (creem_test_status() / creem_status()). bundle_ok = puede comprar Premium + 30 días de
 * Pro. paddle_pro (solo el real) = tiene Pro vigente de Paddle o del puente: todavía no compra Pro en Creem. */
export interface CreemStatus { allowed: boolean; premium: boolean; pro: boolean; customer: boolean; bundle_ok: boolean; paddle_pro: boolean }
export const NO_STATUS: CreemStatus = { allowed: false, premium: false, pro: false, customer: false, bundle_ok: false, paddle_pro: false };
export function readStatus(v: unknown): CreemStatus {
  const o = v && typeof v === "object" ? (v as Record<string, unknown>) : {};
  return { allowed: o.allowed === true, premium: o.premium === true, pro: o.pro === true, customer: o.customer === true,
    bundle_ok: o.bundle_ok === true, paddle_pro: o.paddle_pro === true };
}

/** ¿Puede abrir ese checkout? null = sí; si no, el motivo (lo devuelve la ruta). */
export function planBlock(plan: CreemPlan, s: CreemStatus): string | null {
  if (!s.allowed) return "not_allowed";
  // Fundador no pide ningún plan; si ya tiene su número lo dice founder_status() (la ruta).
  if (plan === "founder") return null;
  if (plan === "premium") return s.premium ? "already_premium" : null;
  // Pro solo se suma a Premium (sin Premium, se compra el bundle desde "Comprar Premium").
  if (!s.premium) return "needs_premium";
  // Pro de Paddle o del puente: el paso a Creem va con pro_migration.
  if (s.paddle_pro) return "paddle_pro";
  if (s.pro) return "already_pro";
  return null;
}

export interface CreemProducts { premium: string; pro: string; bundle: string | null; bundleDiscount: string | null; founder?: string | null }

export interface CheckoutInput {
  plan: CreemPlan;
  env: "test" | "live";
  status: CreemStatus;
  userId: string;
  email: string | null;
  products: CreemProducts;
  origin: string;
  requestId: string;
  /** El servidor leyó el producto bundle en Creem y tiene la prueba paga de 30 días al precio que se muestra (bundleProductOk). */
  bundleVerified: boolean;
}

/** Lo que puede costar Premium en Creem (centavos): el de siempre o el de Navidad, y nunca más de lo que se muestra. Menos de
 * 2,99 no da Premium (_creem_initial_ok en la base). */
const PREMIUM_CENTS: readonly unknown[] = [499, 299];
export const premiumCentsOk = (cents: unknown, now = Date.now()) => PREMIUM_CENTS.includes(cents) && (cents as number) <= Math.round(creemPremiumUsd(now) * 100);

/** La prueba paga que tiene que tener el bundle en Creem: el precio de Premium por 30 días. */
export const BUNDLE_TRIAL = { days: 30, currency: "USD" } as const;

/**
 * ¿El producto bundle (GET /v1/products/{id}) cobra el precio de Premium al empezar la prueba de 30 días? En Creem la prueba paga es
 * `trial_price` (centavos; null = prueba Free) con `trial_period_days`. 2026-12-16: el bundle de live estaba en Free y la
 * primera compra real cobró 0. Si no coincide, "Comprar Premium" abre Premium solo.
 */
export function bundleProductOk(p: unknown, now = Date.now()): boolean {
  if (!p || typeof p !== "object") return false;
  const o = p as Record<string, unknown>;
  return o.billing_type === "recurring"
    && o.trial_period_days === BUNDLE_TRIAL.days
    && premiumCentsOk(o.trial_price, now)
    && typeof o.currency === "string" && o.currency.toUpperCase() === BUNDLE_TRIAL.currency;
}

/** ¿Este "Comprar Premium" va con los 30 días de Pro? Solo si la cuenta puede y el servidor tiene producto y código. */
export const usesBundle = (i: Pick<CheckoutInput, "plan" | "status" | "products" | "bundleVerified">) =>
  i.plan === "premium" && i.status.bundle_ok && !!i.products.bundle && !!i.products.bundleDiscount && i.bundleVerified;

/** ¿Hace falta leer el producto bundle en Creem antes de este checkout? */
export const wantsBundle = (i: Pick<CheckoutInput, "plan" | "status" | "products">) =>
  usesBundle({ ...i, bundleVerified: true });

/** Body de POST /v1/checkouts (Creem). El tipo de compra lo decide el producto; la metadata dice de quién es. */
export function checkoutBody(i: CheckoutInput): Record<string, unknown> {
  const bundle = usesBundle(i);
  const kind = bundle ? "bundle" : i.plan;
  const body: Record<string, unknown> = {
    product_id: bundle ? i.products.bundle : i.plan === "premium" ? i.products.premium : i.plan === "founder" ? i.products.founder : i.products.pro,
    request_id: i.requestId,
    units: 1,
    success_url: `${i.origin}/store?creem=${i.plan}`,
    metadata: { user_id: i.userId, kind, plan: i.plan, env: i.env },
  };
  // El descuento permanente (5,49 → 3,49) lo pone el servidor; la persona no escribe ningún código.
  if (bundle) body.discount_code = i.products.bundleDiscount;
  if (i.email) body.customer = { email: i.email };
  return body;
}

/** ¿El producto Fundador de Creem es un pago único de 10 USD? Si no, no se abre el pago. */
export function founderProductOk(p: unknown): boolean {
  if (!p || typeof p !== "object") return false;
  const o = p as Record<string, unknown>;
  return o.billing_type !== "recurring" && o.price === CREEM_USD.founder * 100 && typeof o.currency === "string" && o.currency.toUpperCase() === "USD";
}

/** Lo que dice founder_status(): mi número (null = no soy Fundador) y el próximo libre. */
export interface FounderStatus { mine: number | null; next: number | null }
export function readFounder(v: unknown): FounderStatus {
  const o = v && typeof v === "object" ? (v as Record<string, unknown>) : {}, n = (x: unknown) => (typeof x === "number" && x > 0 ? x : null);
  return { mine: n(o.mine), next: n(o.next) };
}

/** El origen que va en success_url: solo https (o localhost) y sin ruta. */
export function safeOrigin(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.protocol === "https:" || u.hostname === "localhost" || u.hostname === "127.0.0.1") return u.origin;
  } catch { /* url rota */ }
  return null;
}
