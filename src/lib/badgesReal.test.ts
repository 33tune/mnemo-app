/** Insignias de verdad: el bloque de la card, lo que manda la base y el link de visita. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { badgeRow, badgeStates, feedArts, NO_STATS, realArts, shownBadges, statsOf } from "./badges";
import { cleanInvite } from "./invite";
import { invitePageOf } from "./inviteData";

test("la base decide qué se muestra: lo guardado en la card no alcanza", () => {
  assert.deepEqual(realArts(["crown", "flame", "swords", "eye"], ["flame-2"], {}), ["flame-2"]);
  assert.deepEqual(realArts(["crown", "gem"], [], { pro: true, founder: true }), ["crown", "gem"]);
  assert.deepEqual(realArts("roto", ["flame-2"], {}), []);
  assert.deepEqual(realArts(["flame", "flame"], ["flame-1"], {}), ["flame-1"]);
});
test("al lado del @: 3 como mucho; quien paga y no eligió muestra la de su plan", () => {
  assert.deepEqual(feedArts({ on: ["eye", "heart", "flame", "card"] }, ["eye-1", "heart-1", "flame-1", "card"], {}), ["eye-1", "heart-1", "flame-1"]);
  assert.deepEqual(feedArts(undefined, [], { premium: true }), ["gem"]);
  assert.deepEqual(feedArts(undefined, [], { pro: true, premium: true }), ["star"]);
  assert.deepEqual(feedArts(undefined, null, {}), []);
  assert.deepEqual(feedArts({ on: [] }, [], { premium: true }), []);
});
test("20, 50 y 100 esperan el OK: el dibujo no sube y avisa que se revisa", () => {
  const f = badgeStates({ ...NO_STATS, invites: 23, invitesTop: 19 })[0];
  assert.equal(f.art, "flame-3"); assert.equal(f.review, true); assert.equal(f.value, 23);
  assert.equal(badgeStates({ ...NO_STATS, invites: 23, invitesTop: 49 })[0].art, "flame-4");
});
test("statsOf aguanta cualquier cosa", () => {
  assert.equal(statsOf(null, { premium: false, pro: false, founder: null }).invites, 0);
  const s = statsOf({ invites: 5, invitesTop: 19, got: ["pad", "nada", "bug"], og: true }, { premium: true, pro: false, founder: null });
  assert.deepEqual(shownBadges({ on: ["pad", "bug", "card", "gem", "flame", "crown"] }, s), ["pad", "bug", "card", "gem", "flame-2"]);
});
test("el bloque: sin insignias no existe; angosto, baja a otro renglón", () => {
  assert.equal(badgeRow(undefined), null); assert.equal(badgeRow({ on: ["eye"] }), null);
  const b = badgeRow({ on: [], arts: ["eye-1", "heart-1", "gem", "star"] })!;
  assert.equal(b.heightAt(b.natW), 16 + 12); assert.ok(b.heightAt(b.minW) > b.heightAt(b.natW) * 2);
});
test("un fondo Premium vuelve al de la sala si ya no lo es", () => {
  assert.equal(cleanInvite({ bg: "stars" }, false).bg, "room"); assert.equal(cleanInvite({ bg: "stars" }).bg, "stars"); assert.equal(cleanInvite({ bg: "night" }, false).bg, "night");
  assert.equal(invitePageOf(null), null);
  assert.equal(invitePageOf({ id: "a", handle: "luna", premium: false, look: { bg: "discs", msg: "<b>hola" } })!.look.msg, "b hola");
});
