import { test } from "node:test";
import assert from "node:assert/strict";
import { checkoutBody, firstChargeDate, isCreemPlan, planBlock, readStatus, safeOrigin, usdLabel, NO_STATUS } from "./creemCore";

const products = { premium: "prod_prem", pro: "prod_pro" };
const base = { userId: "u1", email: "a@b.c", products, origin: "https://x.vercel.app", requestId: "req_1" };
const ok = { allowed: true, premium: false, pro: false, customer: false, trial_ok: false };

test("planes válidos", () => {
  assert.equal(isCreemPlan("premium"), true);
  assert.equal(isCreemPlan("pro_trial"), true);
  assert.equal(isCreemPlan("founder"), false, "Fundador no existe en Creem");
  assert.equal(isCreemPlan("pro_migration"), false, "todavía no");
  assert.equal(isCreemPlan(undefined), false);
});

test("status: solo true cuenta", () => {
  assert.deepEqual(readStatus(null), NO_STATUS);
  assert.deepEqual(readStatus({ allowed: "true", premium: 1 }), NO_STATUS);
  assert.deepEqual(readStatus({ allowed: true, premium: true, pro: false, customer: true, trial_ok: true }),
    { allowed: true, premium: true, pro: false, customer: true, trial_ok: true });
});

test("quién puede abrir cada checkout", () => {
  assert.equal(planBlock("premium", NO_STATUS), "not_allowed", "la lista de permitidos manda");
  assert.equal(planBlock("premium", ok), null);
  assert.equal(planBlock("premium", { ...ok, premium: true }), "already_premium");
  assert.equal(planBlock("pro", ok), "needs_premium");
  assert.equal(planBlock("pro", { ...ok, premium: true }), null);
  assert.equal(planBlock("pro", { ...ok, premium: true, pro: true }), "already_pro");
  assert.equal(planBlock("pro_trial", { ...ok, premium: true }), "trial_used");
  assert.equal(planBlock("pro_trial", { ...ok, premium: true, trial_ok: true }), null);
});

test("checkout de Premium: sin prueba, metadata con el usuario", () => {
  assert.deepEqual(checkoutBody({ ...base, plan: "premium" }), {
    product_id: "prod_prem", request_id: "req_1", units: 1, success_url: "https://x.vercel.app/pro?creem=premium",
    metadata: { user_id: "u1", kind: "premium", plan: "premium", env: "test" }, customer: { email: "a@b.c" },
  });
});

test("checkout de Pro: con y sin los 30 días", () => {
  const paid = checkoutBody({ ...base, plan: "pro" });
  assert.equal(paid.product_id, "prod_pro");
  assert.equal("trial_period_days" in paid, false);
  const trial = checkoutBody({ ...base, plan: "pro_trial", email: null });
  assert.equal(trial.product_id, "prod_pro");
  assert.equal(trial.trial_period_days, 30);
  assert.equal("customer" in trial, false);
  assert.deepEqual(trial.metadata, { user_id: "u1", kind: "pro", plan: "pro_trial", env: "test" });
});

test("primer cobro: 30 días después", () => {
  assert.equal(firstChargeDate(new Date("2026-12-15T12:00:00Z")).toISOString(), "2027-01-14T12:00:00.000Z");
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
