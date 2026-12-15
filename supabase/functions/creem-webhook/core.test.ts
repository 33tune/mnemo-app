import { test } from "node:test";
import assert from "node:assert/strict";
import { normalize, signForTest, verifySignature } from "./core.ts";

const P = { premium: "prod_prem", pro: "prod_pro", bundle: "prod_bundle" };
const ev = (mode: unknown, object: Record<string, unknown> = {}) =>
  JSON.stringify({ id: "evt_1", eventType: "subscription.paid", created_at: 1765800000000, object: { id: "sub_1", mode, product: "prod_pro", status: "active", ...object } });

test("real: solo mode = prod", () => {
  const ok = normalize(ev("prod"), P);
  assert.equal(ok.ok, true);
  if (ok.ok) { assert.equal(ok.n.mode, "prod"); assert.equal(ok.n.kind, "pro"); }
  for (const mode of ["test", "sandbox", "local", "live", "PROD", "", undefined, null]) {
    const r = normalize(ev(mode), P);
    assert.equal(r.ok, false, String(mode));
    if (!r.ok) assert.equal(r.reason, "bad_mode");
  }
});

test("real: el bundle se reconoce por el producto", () => {
  const r = normalize(ev("prod", { product: { id: "prod_bundle" }, status: "trialing" }), P);
  assert.equal(r.ok && r.n.kind, "bundle");
});

test("real: firma con su propio secreto", async () => {
  const body = ev("prod");
  const sig = await signForTest("whsec_live", body);
  assert.equal(await verifySignature(sig, body, "whsec_live"), true);
  assert.equal(await verifySignature(sig, body, "whsec_test"), false, "el secreto de test no firma eventos reales");
});

test("real: el pago inicial viaja tal cual (amount_paid e impuestos), nunca el precio de lista", () => {
  const body = JSON.stringify({ id: "evt_c", eventType: "checkout.completed", created_at: 1765800000000, object: {
    id: "ch_1", mode: "prod", product: "prod_bundle", subscription: "sub_9",
    order: { id: "ord_1", status: "paid", type: "recurring", amount: 549, amount_paid: 0, tax_amount: 0, currency: "USD", transaction: "tran_1" } } });
  const r = normalize(body, P);
  assert.equal(r.ok, true);
  if (r.ok) {
    assert.equal(r.n.kind, "bundle");
    assert.equal(r.n.order?.amount_paid, 0, "0 pagado no se reemplaza por los 5,49 de lista");
    assert.equal(r.n.order?.tax_amount, 0);
  }
  const noPaid = normalize(body.replace('"amount_paid":0,', ""), P);
  assert.equal(noPaid.ok && noPaid.n.order?.amount_paid, null, "sin amount_paid = desconocido, no el precio");
});

test("real: el último cobro expandido de la suscripción llega con sus montos", () => {
  const r = normalize(ev("prod", { product: "prod_bundle", last_transaction: { id: "tran_1", amount: 549, amount_paid: 549, tax_amount: 50, currency: "USD" } }), P);
  assert.equal(r.ok, true);
  if (r.ok) {
    assert.equal(r.n.sub?.last_transaction_id, "tran_1");
    assert.deepEqual(r.n.sub?.last_tx, { amount_paid: 549, tax_amount: 50, currency: "USD" });
  }
  const bare = normalize(ev("prod", { last_transaction_id: "tran_2" }), P);
  assert.equal(bare.ok && bare.n.sub?.last_tx, null);
});
