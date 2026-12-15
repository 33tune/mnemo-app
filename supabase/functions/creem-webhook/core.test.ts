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
