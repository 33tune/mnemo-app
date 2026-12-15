import { test } from "node:test";
import assert from "node:assert/strict";
import { normalize, signForTest, toIso, verifySignature } from "./core.ts";

const P = { premium: "prod_prem", pro: "prod_pro", bundle: "prod_bundle" };
const U = "0b9a3f4e-5c6d-4e7f-8a9b-0c1d2e3f4a5b";

test("firma creem-signature: HMAC-SHA256 hex del body crudo", async () => {
  const body = '{"id":"evt_1"}';
  const sig = await signForTest("whsec_test", body);
  assert.equal(await verifySignature(sig, body, "whsec_test"), true);
  assert.equal(await verifySignature(sig.toUpperCase(), body, "whsec_test"), true);
  assert.equal(await verifySignature(`sha256=${sig}`, body, "whsec_test"), true);
  assert.equal(await verifySignature(sig, body + " ", "whsec_test"), false, "un byte distinto");
  assert.equal(await verifySignature(sig, body, "otro"), false, "otro secreto");
  assert.equal(await verifySignature(null, body, "whsec_test"), false);
  assert.equal(await verifySignature("abc", body, "whsec_test"), false);
  assert.equal(await verifySignature(sig, body, ""), false, "sin secreto nunca pasa");
});

test("fechas: ISO, milisegundos y segundos", () => {
  assert.equal(toIso("2027-01-15T10:00:00.000Z"), "2027-01-15T10:00:00.000Z");
  assert.equal(toIso(1798365600000), new Date(1798365600000).toISOString());
  assert.equal(toIso(1798365600), new Date(1798365600000).toISOString());
  assert.equal(toIso("no"), null);
  assert.equal(toIso(null), null);
});

const ev = (eventType: string, object: Record<string, unknown>) => JSON.stringify({ id: "evt_1", eventType, created_at: 1765800000000, object });

test("modo: test, sandbox y local pasan; prod y cualquier otro no", () => {
  for (const mode of ["test", "sandbox", "local"]) {
    const r = normalize(ev("subscription.paid", { id: "sub_1", mode, product: { id: "prod_pro" }, status: "active" }), P);
    assert.equal(r.ok, true, mode);
    if (r.ok) assert.equal(r.n.mode, mode);
  }
  for (const mode of ["prod", "live", "", undefined]) {
    const r = normalize(ev("subscription.paid", { id: "sub_1", mode, product: "prod_pro" }), P);
    assert.equal(r.ok, false, String(mode));
    if (!r.ok) assert.equal(r.reason, "bad_mode");
  }
});

test("JSON roto o sin datos: rechazo", () => {
  assert.deepEqual(normalize("{", P), { ok: false, status: 400, reason: "bad_json" });
  assert.equal(normalize(JSON.stringify({ eventType: "x", object: { mode: "test" } }), P).ok, false);
});

test("checkout.completed de Premium: orden, cliente y usuario de la metadata", () => {
  const r = normalize(ev("checkout.completed", {
    id: "ch_1", mode: "test", product: { id: "prod_prem" }, customer: { id: "cust_1", email: "x@y.z" }, metadata: { user_id: U, kind: "premium" },
    order: { id: "ord_1", type: "onetime", status: "paid", product: "prod_prem", transaction: "tran_1", amount_paid: 499, currency: "USD" },
  }), P);
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.equal(r.n.kind, "premium");
  assert.equal(r.n.user_id, U);
  assert.equal(r.n.customer_id, "cust_1");
  assert.deepEqual(r.n.order, { id: "ord_1", type: "onetime", status: "paid", product_id: "prod_prem", transaction_id: "tran_1", amount_paid: 499, currency: "USD" });
  assert.equal(r.n.sub, null);
  assert.equal(r.n.created_at, new Date(1765800000000).toISOString());
});

test("el tipo sale del producto, no de la metadata", () => {
  const r = normalize(ev("checkout.completed", { id: "ch_2", mode: "test", product: "prod_otro", metadata: { user_id: U, kind: "premium" },
    order: { id: "ord_2", type: "onetime", status: "paid", product: "prod_otro" } }), P);
  assert.equal(r.ok && r.n.kind, null);
});

test("metadata con un user_id que no es uuid: se ignora", () => {
  const r = normalize(ev("checkout.completed", { id: "ch_3", mode: "test", product: "prod_prem", metadata: { user_id: "'; drop table x" } }), P);
  assert.equal(r.ok && r.n.user_id, null);
});

test("checkout.completed de Pro con la suscripción expandida", () => {
  const r = normalize(ev("checkout.completed", {
    id: "ch_4", mode: "test", product: "prod_pro", customer: "cust_1", metadata: { user_id: U },
    order: { id: "ord_4", type: "recurring", status: "paid", amount: 0 },
    subscription: { id: "sub_4", status: "trialing", product: "prod_pro", current_period_end_date: "2027-01-14T10:00:00Z" },
  }), P);
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.equal(r.n.kind, "pro");
  assert.equal(r.n.sub?.id, "sub_4");
  assert.equal(r.n.sub?.period_end, "2027-01-14T10:00:00.000Z");
  assert.equal(r.n.order?.amount_paid, 0);
});

test("subscription.paid: período, transacción y producto expandido", () => {
  const r = normalize(ev("subscription.paid", {
    id: "sub_1", mode: "test", status: "active", product: { id: "prod_pro" }, customer: { id: "cust_1" },
    last_transaction_id: "tran_9", current_period_start_date: "2026-12-15T00:00:00Z", current_period_end_date: "2027-01-15T00:00:00Z",
    canceled_at: null, metadata: { user_id: U },
  }), P);
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.equal(r.n.kind, "pro");
  assert.deepEqual(r.n.sub, { id: "sub_1", status: "active", product_id: "prod_pro", period_start: "2026-12-15T00:00:00.000Z",
    period_end: "2027-01-15T00:00:00.000Z", last_transaction_id: "tran_9", canceled_at: null });
  assert.equal(r.n.customer_id, "cust_1");
});

test("subscription.* sin id: rechazo", () => {
  const r = normalize(ev("subscription.canceled", { mode: "test", product: "prod_pro" }), P);
  assert.equal(r.ok, false);
});

test("refund.created: montos de la transacción y a qué orden / suscripción va", () => {
  const r = normalize(ev("refund.created", {
    id: "ref_1", mode: "test", status: "succeeded", refund_amount: 100, refund_currency: "USD", reason: "requested_by_customer",
    transaction: { id: "tran_1", amount: 499, amount_paid: 499, refunded_amount: 100, order: "ord_1" },
    order: { id: "ord_1", product: "prod_prem" },
  }), P);
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.deepEqual(r.n.refund, { id: "ref_1", status: "succeeded", amount: 100, transaction_id: "tran_1", transaction_amount: 499,
    transaction_refunded: 100, order_id: "ord_1", subscription_id: null });
});

test("dispute.created: cuenta como reclamo", () => {
  const r = normalize(ev("dispute.created", { id: "dis_1", mode: "test", amount: 349, transaction: { id: "tran_2", amount_paid: 349, subscription: "sub_1" } }), P);
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.equal(r.n.refund?.status, "dispute");
  assert.equal(r.n.refund?.subscription_id, "sub_1");
});

test("eventos que no usamos: pasan a la base, que los anota y no hace nada", () => {
  const r = normalize(ev("credits.granted", { id: "x", mode: "test" }), P);
  assert.equal(r.ok, true);
});

test("bundle: checkout y suscripción se reconocen por el producto", () => {
  const co = normalize(ev("checkout.completed", { id: "ch_1", mode: "test", product: { id: "prod_bundle" }, customer: "cust_1",
    metadata: { user_id: U, kind: "premium" },
    order: { id: "ord_1", type: "recurring", status: "paid", product: "prod_bundle", transaction: "tran_1", amount_paid: 499 },
    subscription: { id: "sub_1", status: "trialing", product: "prod_bundle", current_period_end_date: "2027-01-15T10:00:00.000Z" } }), P);
  assert.equal(co.ok, true);
  if (co.ok) {
    assert.equal(co.n.kind, "bundle", "la metadata no decide el tipo");
    assert.equal(co.n.order?.transaction_id, "tran_1");
    assert.equal(co.n.sub?.id, "sub_1");
    assert.equal(co.n.sub?.period_end, "2027-01-15T10:00:00.000Z");
  }
  const tr = normalize(ev("subscription.trialing", { id: "sub_1", mode: "test", product: { id: "prod_bundle" }, status: "trialing",
    last_transaction_id: "tran_1", metadata: { user_id: U } }), P);
  assert.equal(tr.ok && tr.n.kind, "bundle");
  assert.equal(tr.ok && tr.n.sub?.last_transaction_id, "tran_1");
  // Sin secreto del bundle, ese producto no se reconoce (no da nada).
  const off = normalize(ev("subscription.trialing", { id: "sub_1", mode: "test", product: "prod_bundle", status: "trialing" }), { premium: "prod_prem", pro: "prod_pro", bundle: "" });
  assert.equal(off.ok && off.n.kind, null);
});
