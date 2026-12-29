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

test("a Premium gift: the Premium product with our gift metadata, and who it is for", () => {
  const u = "11111111-2222-3333-4444-555555555555", to = "aaaaaaaa-2222-3333-4444-555555555555";
  const ev = (product: string, meta: object) => normalize(JSON.stringify({ id: "evt_g", eventType: "checkout.completed", created_at: 1766600000000, object: {
    id: "ch_1", mode: "prod", product: { id: product }, order: { id: "ord_1", product, status: "paid", type: "onetime", amount_paid: 299, currency: "USD", transaction: "tran_1" }, metadata: meta } }), P);
  const g = ev(P.premium, { user_id: u, kind: "gift", gift_to: to, message: "Feliz Navidad", gift_ref: to });
  assert.ok(g.ok); assert.equal(g.n.kind, "gift"); assert.deepEqual(g.n.gift, { to, message: "Feliz Navidad", ref: to });
  const bad = ev(P.premium, { user_id: u, kind: "gift", gift_to: "x" });
  assert.ok(bad.ok); assert.deepEqual(bad.n.gift, { to: null, message: null, ref: null });
  const own = ev(P.premium, { user_id: u, kind: "premium" });
  assert.ok(own.ok); assert.equal(own.n.kind, "premium"); assert.equal(own.n.gift, undefined);
  // The metadata never turns another product into a gift.
  const pro = ev(P.pro, { user_id: u, kind: "gift" });
  assert.ok(pro.ok); assert.equal(pro.n.kind, "pro");
});

test("Fundador: por su producto, aunque la metadata diga otra cosa", () => {
  const u = "11111111-2222-3333-4444-555555555555";
  const ev = (product: string, meta: object, p = { ...P, founder: "prod_f" }) => normalize(JSON.stringify({ id: "evt_f", eventType: "checkout.completed", created_at: 1766600000000, object: {
    id: "ch_1", mode: "prod", product: { id: product }, order: { id: "ord_1", product, status: "paid", type: "onetime", amount_paid: 1000, currency: "USD", transaction: "tran_1" }, metadata: meta } }), p);
  const f = ev("prod_f", { user_id: u, kind: "founder" });
  assert.ok(f.ok); assert.equal(f.n.kind, "founder"); assert.equal(f.n.order?.amount_paid, 1000); assert.equal(f.n.user_id, u);
  const other = ev(P.premium, { user_id: u, kind: "founder" });
  assert.ok(other.ok); assert.equal(other.n.kind, "premium");
  // Sin producto puesto, nadie es Fundador.
  const off = ev("prod_f", { user_id: u }, { ...P, founder: "" });
  assert.ok(off.ok); assert.equal(off.n.kind, null);
});
