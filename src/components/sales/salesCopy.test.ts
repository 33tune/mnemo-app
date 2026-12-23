import { test } from "node:test";
import assert from "node:assert/strict";
import { directCta, pickOffer, saleCopy, premiumPerks, shortPerks } from "./salesCopy";

const P = { premium: "4,99", pro: "3,49", days: 30 };
const N = { premImages: 3, premStickers: 3, premDesigns: 2, proImages: 15, proStickers: 15, proChars: 450, haveImages: 0, haveStickers: 0 };

test("doble salida: el botón dice qué se cobra y la aclaración si se renueva", () => {
  const b = directCta("bundle", "es", P)!;
  assert.equal(b.plan, "premium");
  assert.equal(b.label, "Desbloquear ahora · 4,99 USD");
  assert.equal(b.fine, "Pago único para siempre · Incluye 30 días de Pro gratis, luego 3,49 USD/mes");
  assert.match(directCta("premium", "es", P)!.fine, /No se renueva/);
  const pro = directCta("pro", "es", P)!;
  assert.equal(pro.plan, "pro");
  assert.match(pro.label, /3,49 USD\/mes/);
  assert.match(pro.fine, /Se renueva cada mes/);
  assert.equal(directCta("proNeedsPremium", "es", P)!.plan, "premium");
  assert.equal(directCta("owned", "es", P), null);
  assert.equal(directCta("closed", "es", P), null);
  assert.equal(directCta("bundle", "en", { premium: "4.99", pro: "3.49", days: 30 })!.label, "Unlock now · $4.99");
});

test("la oferta sale del estado de la cuenta", () => {
  assert.equal(pickOffer("premium", { open: true, premium: false, pro: false, bundle: true }), "bundle");
  assert.equal(pickOffer("premium", { open: true, premium: true, pro: false, bundle: false }), "owned");
  assert.equal(pickOffer("pro", { open: true, premium: true, pro: false, bundle: false }), "pro");
});

test("contador de visitas y compartir: paywalls de Premium", () => {
  const v = saleCopy("views", "es", N);
  assert.equal(v.plan, "premium");
  assert.equal(v.hl, "views");
  assert.equal(shortPerks(premiumPerks("es", N), v.hl)[0].text, "Contador de visitas");
  assert.equal(saleCopy("share", "es", N).plan, "premium");
});

test("pago directo solo en los paywalls de alta intención", async () => {
  const { directPayOk } = await import("./salesCopy");
  for (const r of ["cardFx", "stickers", "images", "views", "music"]) assert.equal(directPayOk(r), true, r);
  for (const r of ["pocket", "ad", "plans", "general", "poster", "decorator", "share"]) assert.equal(directPayOk(r), false, r);
});
