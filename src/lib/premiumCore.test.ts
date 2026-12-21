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

test("galería comunitaria: solo URLs de canvas-assets/community/ del proyecto, sin salirse de la carpeta", async () => {
  const { isCommunityAsset, communityRoom } = await import("./premiumCore");
  const B = "https://x.supabase.co";
  const dir = `${B}/storage/v1/object/public/canvas-assets/community/`;
  assert.equal(isCommunityAsset(`${dir}stickers/star.webp`, B), true);
  assert.equal(isCommunityAsset(`${dir}../u1/collage.png`, B), false);
  assert.equal(isCommunityAsset(`${dir}a/%2e%2e/b.png`, B), false);
  assert.equal(isCommunityAsset(`${dir}a.png?x=1`, B), false);
  assert.equal(isCommunityAsset(`${B}/storage/v1/object/public/canvas-assets/u1/collage.png`, B), false);
  assert.equal(isCommunityAsset(`https://otro.co/storage/v1/object/public/canvas-assets/community/a.png`, B), false);
  assert.equal(isCommunityAsset(undefined, B), false);
  // Apagada: no hay lugar. Prendida: 1 y 1, y lo ya usado descuenta.
  assert.deepEqual(communityRoom([], false, B), { images: 0, stickers: 0 });
  assert.deepEqual(communityRoom([], true, B), { images: 1, stickers: 1 });
  assert.deepEqual(communityRoom([
    { elementType: "image", src: `${dir}fondo.webp` },
    { elementType: "profile", stickers: [{ src: `${B}/storage/v1/object/public/canvas-assets/u1/mio.png` }] },
  ], true, B), { images: 0, stickers: 1 });
});
