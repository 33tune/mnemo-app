import { test } from "node:test";
import assert from "node:assert/strict";
import { PROMO_DAY, XMAS_END, isXmas } from "./creemCore";
import { cleanGiftHandle, cleanGiftMsg, giftCheckoutBody, giftProductOk } from "./premiumGift";

test("the promo ends on its date", () => {
  assert.ok(isXmas(XMAS_END - 1)); assert.ok(!isXmas(XMAS_END));
  // Lo que dicen los paywalls es el último día de verdad, en la costa oeste de EE. UU.
  const last = (l: string) => new Date(XMAS_END - 1).toLocaleDateString(l, { day: "numeric", month: "long", timeZone: "America/Los_Angeles" });
  assert.equal(last("es"), PROMO_DAY.es); assert.equal(last("en-US"), PROMO_DAY.en);
});
test("only a one-time product at the price shown opens a checkout", () => {
  const p = { billing_type: "onetime", price: 299, currency: "USD" }, in_ = XMAS_END - 1;
  assert.ok(giftProductOk(p, in_)); assert.ok(giftProductOk(p, XMAS_END)); assert.ok(giftProductOk({ ...p, price: 499 }, XMAS_END));
  for (const x of [null, { ...p, price: 0 }, { ...p, price: 499 }, { ...p, currency: "EUR" }, { ...p, billing_type: "recurring" }]) assert.ok(!giftProductOk(x, in_));
});
test("the checkout says who gives, to whom, and comes back to its gift", () => {
  const b = giftCheckoutBody({ product: "prod_x", userId: "u", email: null, to: null, message: "", origin: "https://x.co", ref: "r" });
  assert.equal(b.success_url, "https://x.co/store?gift=r"); assert.deepEqual(b.metadata, { user_id: "u", kind: "gift", env: "live", gift_ref: "r" }); assert.ok(!("customer" in b));
  assert.equal(cleanGiftHandle(" @Luna "), "luna"); assert.equal(cleanGiftMsg("  hola\n\nfeliz  "), "hola feliz"); assert.equal(cleanGiftMsg("x".repeat(300)).length, 140);
});
