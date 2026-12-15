import { test } from "node:test";
import assert from "node:assert/strict";
import { checkoutBody, isCreemPlan, payMode, planBlock, readStatus, safeOrigin, usdLabel, usesBundle, NO_STATUS } from "./creemCore";

const products = { premium: "prod_prem", pro: "prod_pro", bundle: "prod_bundle", bundleDiscount: "BUNDLE2" };
const ok = { allowed: true, premium: false, pro: false, customer: false, bundle_ok: false, paddle_pro: false };
const base = { userId: "u1", email: "a@b.c", products, origin: "https://x.vercel.app", requestId: "req_1", status: ok, env: "test" as const };

test("planes válidos", () => {
  assert.equal(isCreemPlan("premium"), true);
  assert.equal(isCreemPlan("pro"), true);
  assert.equal(isCreemPlan("pro_trial"), false, "la prueba aparte ya no existe: viene en el bundle");
  assert.equal(isCreemPlan("bundle"), false, "el bundle lo decide el servidor, no el navegador");
  assert.equal(isCreemPlan("founder"), false, "Fundador no existe en Creem");
  assert.equal(isCreemPlan(undefined), false);
});

test("status: solo true cuenta", () => {
  assert.deepEqual(readStatus(null), NO_STATUS);
  assert.deepEqual(readStatus({ allowed: "true", premium: 1 }), NO_STATUS);
  assert.deepEqual(readStatus({ allowed: true, premium: true, pro: false, customer: true, bundle_ok: true, paddle_pro: true }),
    { allowed: true, premium: true, pro: false, customer: true, bundle_ok: true, paddle_pro: true });
});

test("quién puede abrir cada checkout", () => {
  assert.equal(planBlock("premium", NO_STATUS), "not_allowed", "la lista de permitidos manda");
  assert.equal(planBlock("premium", ok), null);
  assert.equal(planBlock("premium", { ...ok, premium: true }), "already_premium");
  assert.equal(planBlock("pro", ok), "needs_premium");
  assert.equal(planBlock("pro", { ...ok, premium: true }), null);
  assert.equal(planBlock("pro", { ...ok, premium: true, pro: true }), "already_pro");
});

test("Comprar Premium sin prueba ni suscripción antes: bundle con el código del servidor", () => {
  assert.deepEqual(checkoutBody({ ...base, plan: "premium", status: { ...ok, bundle_ok: true } }), {
    product_id: "prod_bundle", request_id: "req_1", units: 1, success_url: "https://x.vercel.app/pro?creem=premium",
    metadata: { user_id: "u1", kind: "bundle", plan: "premium", env: "test" }, discount_code: "BUNDLE2", customer: { email: "a@b.c" },
  });
});

test("ya tuvo prueba o suscripción: Premium solo, sin código", () => {
  const b = checkoutBody({ ...base, plan: "premium" });
  assert.equal(b.product_id, "prod_prem");
  assert.equal("discount_code" in b, false);
  assert.deepEqual(b.metadata, { user_id: "u1", kind: "premium", plan: "premium", env: "test" });
});

test("sin producto o sin código en el servidor: nunca un bundle a precio lleno", () => {
  const st = { ...ok, bundle_ok: true };
  assert.equal(usesBundle({ plan: "premium", status: st, products: { ...products, bundleDiscount: null } }), false);
  assert.equal(usesBundle({ plan: "premium", status: st, products: { ...products, bundle: null } }), false);
  assert.equal(checkoutBody({ ...base, plan: "premium", status: st, products: { ...products, bundleDiscount: null } }).product_id, "prod_prem");
});

test("ya es Premium: Pro solo, sin prueba ni código", () => {
  const b = checkoutBody({ ...base, plan: "pro", email: null, status: { ...ok, premium: true, bundle_ok: true } });
  assert.equal(b.product_id, "prod_pro");
  assert.equal("trial_period_days" in b, false);
  assert.equal("discount_code" in b, false);
  assert.equal("customer" in b, false);
  assert.deepEqual(b.metadata, { user_id: "u1", kind: "pro", plan: "pro", env: "test" });
});

test("origen para volver: solo https o localhost", () => {
  assert.equal(safeOrigin("https://mnemo-git-creem-test.vercel.app/api/creem/checkout?x=1"), "https://mnemo-git-creem-test.vercel.app");
  assert.equal(safeOrigin("http://localhost:3000/a"), "http://localhost:3000");
  assert.equal(safeOrigin("http://evil.com"), null);
  assert.equal(safeOrigin("nada"), null);
});

test("precios", () => {
  assert.equal(usdLabel(4.99, "es"), "4,99");
  assert.equal(usdLabel(3.49, "en"), "3.49");
});

test("interruptor NEXT_PUBLIC_PAYMENTS", () => {
  assert.equal(payMode(undefined), "paddle", "apagado = Paddle, como hoy");
  assert.equal(payMode(""), "paddle");
  assert.equal(payMode("paddle"), "paddle");
  assert.equal(payMode("CREEM_LIVE"), "paddle", "solo el valor exacto prende el real");
  assert.equal(payMode("creem"), "creem_test", "el Preview de creem-test sigue en test");
  assert.equal(payMode("creem_test"), "creem_test");
  assert.equal(payMode("creem_live"), "creem_live");
});

test("real: Pro de Paddle o del puente no compra Pro en Creem", () => {
  const prem = { ...ok, premium: true, pro: true, paddle_pro: true };
  assert.equal(planBlock("pro", prem), "paddle_pro");
  assert.equal(planBlock("premium", prem), "already_premium");
});

test("real: la metadata dice live", () => {
  const b = checkoutBody({ ...base, env: "live", plan: "premium", status: { ...ok, bundle_ok: true } });
  assert.deepEqual(b.metadata, { user_id: "u1", kind: "bundle", plan: "premium", env: "live" });
});
