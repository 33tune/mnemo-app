import { test } from "node:test";
import assert from "node:assert/strict";
import { AD_GAP, XMAS_END, adDue, cleanGiftHandle, cleanGiftMsg, giftCheckoutBody, giftProductOk, isXmas } from "./proGift";

test("the Christmas ad: once a day, three times, never after giving", () => {
  assert.ok(adDue(null, 0)); assert.ok(!adDue({ n: 1, at: 0 }, AD_GAP - 1)); assert.ok(adDue({ n: 2, at: 0 }, AD_GAP));
  assert.ok(!adDue({ n: 3, at: 0 }, AD_GAP * 9)); assert.ok(!adDue({ n: 1, at: 0, done: true }, AD_GAP * 9));
  assert.ok(isXmas(XMAS_END - 1)); assert.ok(!isXmas(XMAS_END));
});
test("only the promised product opens a checkout", () => {
  const p = { billing_type: "onetime", price: 349, currency: "USD" };
  assert.ok(giftProductOk(p));
  for (const x of [null, { ...p, price: 0 }, { ...p, price: 399 }, { ...p, currency: "EUR" }, { ...p, billing_type: "recurring" }]) assert.ok(!giftProductOk(x));
});
test("the checkout says who gives, to whom, and comes back to its gift", () => {
  const b = giftCheckoutBody({ userId: "u", email: null, to: null, message: "", origin: "https://x.co", ref: "r" });
  assert.equal(b.success_url, "https://x.co/pro?gift=r"); assert.deepEqual(b.metadata, { user_id: "u", kind: "gift", env: "live", gift_ref: "r" }); assert.ok(!("customer" in b));
  assert.equal(cleanGiftHandle(" @Luna "), "luna"); assert.equal(cleanGiftMsg("  hola\n\nfeliz  "), "hola feliz"); assert.equal(cleanGiftMsg("x".repeat(300)).length, 140);
});
