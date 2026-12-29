// Creem REAL → lógica pura del webhook `creem-webhook` (2026-12-16, rama creem-live). Copia de creem-webhook-test/core.ts
// que acepta SOLO mode = "prod" (EnvironmentMode del SDK de Creem: test | prod | sandbox). Un evento de test nunca pasa.
// Sin APIs de Deno ni de Supabase: la usan index.ts (Deno) y los tests (tsx). Solo verifica la firma, revisa el modo
// y achica el evento a lo que necesita creem_apply() (la base decide todo lo demás:
// idempotencia, orden de los eventos, acceso).

/** Único modo que se acepta: los pagos reales. test / sandbox / local y cualquier otro: rechazo. */
export const LIVE_MODES = new Set(["prod"]);

const enc = new TextEncoder();

async function hmacHex(secret: string, msg: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(msg));
  return [...new Uint8Array(sig)].map(b => b.toString(16).padStart(2, "0")).join("");
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

/** Firma documentada de Creem: header `creem-signature` = HMAC-SHA256 (hex) del body crudo con el secreto del webhook. */
export async function verifySignature(header: string | null | undefined, body: string, secret: string): Promise<boolean> {
  if (!header || !secret) return false;
  const got = header.trim().toLowerCase().replace(/^sha256=/, "");
  if (!/^[0-9a-f]{64}$/.test(got)) return false;
  return safeEqual(got, await hmacHex(secret, body));
}

export const signForTest = hmacHex;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : null);
const str = (v: unknown): string | null => (typeof v === "string" && v.length > 0 && v.length <= 200 ? v : null);
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
/** Un id que puede venir como texto o como objeto expandido ({ id }). */
const idOf = (v: unknown): string | null => str(v) ?? str(obj(v)?.id);

/** Fechas de Creem: ISO, o epoch en milisegundos (o segundos). */
export function toIso(v: unknown): string | null {
  if (typeof v === "string") { const t = Date.parse(v); return Number.isFinite(t) ? new Date(t).toISOString() : null; }
  if (typeof v === "number" && Number.isFinite(v) && v > 0) return new Date(v < 1e12 ? v * 1000 : v).toISOString();
  return null;
}

/** bundle (2026-12-16): Premium + 30 días de Pro en un checkout (suscripción con prueba paga). Vacío = no hay. */
export interface Products { premium: string; pro: string; bundle?: string; founder?: string }

/** Fundador (2026-12-29, 10 USD una vez): el mismo id que FOUNDER_PRODUCT en src/lib/creemCore.ts. Vacío = todavía no se vende. */
export const FOUNDER_PRODUCT = "prod_6VEnpQXiU11cvtohDnbCG5";

/** Lo que se cobró en una transacción (centavos). amount_paid incluye impuestos; tax_amount es la parte de impuestos. */
export interface TxAmounts { amount_paid: number | null; tax_amount: number | null; currency: string | null }

/** Lo que recibe creem_apply (p_n). Todo opcional salvo id, type, mode y created_at. */
export interface Normalized {
  id: string;
  type: string;
  mode: string;
  created_at: string;
  object_id: string | null;
  user_id: string | null;           // de la metadata (la base prefiere el dueño que ya conoce)
  kind: "premium" | "pro" | "bundle" | "gift" | "founder" | null;   // por el producto, no por la metadata (gift = producto Premium comprado para regalar)
  /** Solo en un regalo: para quién (sin to = link), el mensaje y la referencia del checkout. */
  gift?: { to: string | null; message: string | null; ref: string | null };
  customer_id: string | null;
  order: null | { id: string; type: string | null; status: string | null; product_id: string | null; transaction_id: string | null; amount_paid: number | null; tax_amount: number | null; currency: string | null };
  sub: null | { id: string; status: string | null; product_id: string | null; period_start: string | null; period_end: string | null; last_transaction_id: string | null; canceled_at: string | null;
    /** El último cobro, si Creem lo manda expandido (2026-12-16: para verificar el pago inicial del bundle). */
    last_tx: TxAmounts | null };
  refund: null | { id: string; status: string | null; amount: number | null; transaction_id: string | null; transaction_amount: number | null; transaction_refunded: number | null; order_id: string | null; subscription_id: string | null };
}

export type Parsed = { ok: true; n: Normalized } | { ok: false; status: number; reason: string; mode?: string | null };

function kindOf(productId: string | null, p: Products): Normalized["kind"] {
  if (!productId) return null;
  if (productId === p.premium) return "premium";
  if (productId === p.pro) return "pro";
  if (p.bundle && productId === p.bundle) return "bundle";
  if (p.founder && productId === p.founder) return "founder";
  return null;
}
const uuidOf = (v: unknown) => { const s = str(v); return s && UUID.test(s) ? s.toLowerCase() : null; };

function metaUser(...metas: unknown[]): string | null {
  for (const m of metas) {
    const u = str(obj(m)?.user_id);
    if (u && UUID.test(u)) return u.toLowerCase();
  }
  return null;
}

function subOf(s: Obj | null): Normalized["sub"] {
  if (!s) return null;
  const id = str(s.id);
  if (!id) return null;
  return {
    id,
    status: str(s.status),
    product_id: idOf(s.product),
    period_start: toIso(s.current_period_start_date),
    period_end: toIso(s.current_period_end_date),
    last_transaction_id: str(s.last_transaction_id) ?? idOf(s.last_transaction),
    canceled_at: toIso(s.canceled_at),
    last_tx: txAmounts(obj(s.last_transaction)),
  };
}

function txAmounts(t: Obj | null): TxAmounts | null {
  if (!t) return null;
  return { amount_paid: num(t.amount_paid), tax_amount: num(t.tax_amount), currency: str(t.currency) };
}

/** JSON del webhook → evento normalizado, o el motivo del rechazo. Lo demás lo decide la base. */
export function normalize(body: string, products: Products): Parsed {
  let ev: Obj | null;
  try { ev = obj(JSON.parse(body)); } catch { return { ok: false, status: 400, reason: "bad_json" }; }
  if (!ev) return { ok: false, status: 400, reason: "bad_json" };
  const id = str(ev.id);
  const type = str(ev.eventType) ?? str(ev.type);
  const o = obj(ev.object) ?? obj(ev.data);
  const created = toIso(ev.created_at) ?? toIso(o?.created_at);
  if (!id || !type || !o || !created) return { ok: false, status: 400, reason: "bad_event" };

  const mode = str(o.mode);
  if (!mode || !LIVE_MODES.has(mode)) return { ok: false, status: 400, reason: "bad_mode", mode };

  const n: Normalized = {
    id, type, mode, created_at: created, object_id: str(o.id),
    user_id: null, kind: null, customer_id: idOf(o.customer), order: null, sub: null, refund: null,
  };

  if (type === "checkout.completed") {
    const order = obj(o.order);
    const s = obj(o.subscription);
    const productId = idOf(o.product) ?? str(order?.product);
    n.kind = kindOf(productId, products);
    n.user_id = metaUser(o.metadata, s?.metadata);
    // Regalar Premium (2026-12-24): el mismo producto; el checkout lo arma nuestro servidor con metadata.kind = "gift".
    const m = obj(o.metadata);
    if (n.kind === "premium" && m?.kind === "gift") {
      n.kind = "gift";
      n.gift = { to: uuidOf(m?.gift_to), message: str(m?.message), ref: uuidOf(m?.gift_ref) };
    }
    if (order && str(order.id)) {
      n.order = {
        id: str(order.id)!, type: str(order.type), status: str(order.status), product_id: str(order.product) ?? productId,
        transaction_id: idOf(order.transaction), amount_paid: num(order.amount_paid), tax_amount: num(order.tax_amount), currency: str(order.currency),
      };
    }
    n.sub = s ? subOf(s) : (str(o.subscription) ? { id: str(o.subscription)!, status: null, product_id: productId, period_start: null, period_end: null, last_transaction_id: null, canceled_at: null, last_tx: null } : null);
    return { ok: true, n };
  }

  if (type.startsWith("subscription.")) {
    n.sub = subOf(o);
    if (!n.sub) return { ok: false, status: 400, reason: "bad_subscription" };
    n.kind = kindOf(n.sub.product_id, products);
    n.user_id = metaUser(o.metadata);
    return { ok: true, n };
  }

  if (type === "refund.created" || type === "dispute.created") {
    const tx = obj(o.transaction);
    const rid = str(o.id);
    if (!rid) return { ok: false, status: 400, reason: "bad_refund" };
    const order = o.order;
    const s = o.subscription;
    n.refund = {
      // Un reclamo (dispute) se guarda en la misma tabla, con su propio id (dp_…), y cuenta como reembolso total.
      id: rid,
      status: type === "dispute.created" ? "dispute" : str(o.status),
      amount: num(o.refund_amount) ?? num(o.amount),
      transaction_id: str(tx?.id) ?? str(o.transaction),
      transaction_amount: num(tx?.amount_paid) ?? num(tx?.amount),
      transaction_refunded: num(tx?.refunded_amount),
      order_id: idOf(order) ?? str(tx?.order),
      subscription_id: idOf(s) ?? str(tx?.subscription),
    };
    n.user_id = metaUser(obj(order)?.metadata, obj(s)?.metadata, o.metadata);
    const so = obj(s);
    if (so) n.kind = kindOf(idOf(so.product), products);
    return { ok: true, n };
  }

  // Otros eventos (créditos, marketplace…): se registran y no hacen nada.
  return { ok: true, n };
}
