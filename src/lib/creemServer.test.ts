import { test } from "node:test";
import assert from "node:assert/strict";
import { FOUNDER_PRODUCT } from "./creemCore";
import { creemConfigFor, CREEM_LIVE_API, CREEM_TEST_API } from "./creemServer";

const TEST_ENV = { CREEM_API_KEY: "creem_test_abc", CREEM_TEST_PRODUCT_PREMIUM: "prod_tp", CREEM_TEST_PRODUCT_PRO: "prod_tpro",
  CREEM_TEST_PRODUCT_BUNDLE: "prod_tb", CREEM_TEST_BUNDLE_DISCOUNT: "TB2" };
const LIVE_ENV = { CREEM_LIVE_API_KEY: "creem_live123", CREEM_PRODUCT_PREMIUM: "prod_lp", CREEM_PRODUCT_PRO: "prod_lpro",
  CREEM_PRODUCT_BUNDLE: "prod_lb", CREEM_BUNDLE_DISCOUNT: "LB2" };

test("apagado (Paddle): nada de Creem, aunque haya claves", () => {
  assert.equal(creemConfigFor("paddle", { ...TEST_ENV, ...LIVE_ENV }), null);
});

test("test: API de test, tablas de test", () => {
  const c = creemConfigFor("creem_test", { ...TEST_ENV, ...LIVE_ENV });
  assert.equal(c?.api, CREEM_TEST_API);
  assert.equal(c?.key, "creem_test_abc");
  assert.equal(c?.products.bundle, "prod_tb");
  assert.deepEqual(c?.rpc, { status: "creem_test_status", customer: "creem_test_my_customer" });
  assert.equal(creemConfigFor("creem_test", { ...TEST_ENV, CREEM_API_KEY: "creem_live123" }), null, "clave real en test = apagado");
});

test("real: API real, tablas reales, variables propias", () => {
  const c = creemConfigFor("creem_live", { ...TEST_ENV, ...LIVE_ENV });
  assert.equal(c?.env, "live");
  assert.equal(c?.api, CREEM_LIVE_API);
  assert.equal(c?.key, "creem_live123");
  assert.deepEqual(c?.products, { premium: "prod_lp", pro: "prod_lpro", bundle: "prod_lb", bundleDiscount: "LB2", founder: FOUNDER_PRODUCT || null });
  assert.deepEqual(c?.rpc, { status: "creem_status", customer: "creem_my_customer" });
});

test("real: una clave de test o variables de test nunca prenden el real", () => {
  assert.equal(creemConfigFor("creem_live", { ...LIVE_ENV, CREEM_LIVE_API_KEY: "creem_test_abc" }), null);
  assert.equal(creemConfigFor("creem_live", TEST_ENV), null, "solo con variables de test: apagado");
  assert.equal(creemConfigFor("creem_live", { ...LIVE_ENV, CREEM_PRODUCT_PRO: "" }), null);
});
