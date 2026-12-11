import { test } from "node:test";
import assert from "node:assert/strict";
import { isPremiumEraAccount, premiumFxUsed, premiumUse, usesPremium, premiumChips, stripPremiumFx, postStyleLocked, showsBadge, PREMIUM_FROM } from "./premiumCore";

test("cuentas de la era Premium: desde el corte", () => {
  assert.equal(isPremiumEraAccount(null), false);
  assert.equal(isPremiumEraAccount(new Date(PREMIUM_FROM - 1000).toISOString()), false);
  assert.equal(isPremiumEraAccount(new Date(PREMIUM_FROM).toISOString()), true);
});

test("efectos Premium: solo los prendidos, sin repetir", () => {
  assert.deepEqual(premiumFxUsed(undefined), []);
  assert.deepEqual(premiumFxUsed({ holo: { enabled: false }, bg: { color: "#fff" } }), []);
  assert.deepEqual(premiumFxUsed({ holo: { enabled: true }, glitter: { enabled: true }, aura: { enabled: false } }), ["Holo", "Glitter"]);
  assert.deepEqual(premiumFxUsed({ motion: { float: true }, animations: { pulse: true } }), ["Animaciones"]);
  assert.deepEqual(premiumFxUsed({ entrance: { style: "fade" } }), ["Entrada"]);
  assert.deepEqual(premiumFxUsed({ retro: { scanlines: false } }), []);
});

test("lo que usa una sala y las fichas de la barra", () => {
  const u = premiumUse({ profiles: [{ effects: { holo: { enabled: true } }, stickers: [{}, {}] }], images: [{}], spaceMusic: { url: "x" } });
  assert.deepEqual(u, { fx: ["Holo"], stickers: 2, images: 1, music: true });
  assert.equal(usesPremium(u), true);
  assert.deepEqual(premiumChips(u), ["Holo", "2 stickers", "1 imagen"]);
  assert.equal(usesPremium(premiumUse({ profiles: [{}], images: [] })), false);
  assert.equal(usesPremium(premiumUse(null)), false);
});

test("publicar sin ellas: quita solo los efectos Premium", () => {
  assert.deepEqual(stripPremiumFx({ holo: { enabled: true }, bg: { color: "#000" }, glow: { on: true } }), { bg: { color: "#000" }, glow: { on: true } });
  assert.equal(stripPremiumFx(undefined), undefined);
});

test("diseño de posts e insignia", () => {
  assert.equal(postStyleLocked(true, false), true);
  assert.equal(postStyleLocked(true, true), false);
  assert.equal(postStyleLocked(false, false), false);
  assert.equal(showsBadge(false, null), false);
  assert.equal(showsBadge(true, null), true);
  assert.equal(showsBadge(false, "pro"), true);
});
