/** Insignias de verdad: el bloque de la card, lo que manda la base y el link de visita. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { badgeRow, badgeSize, badgeStates, badgeTip, fireLevel, frameOf, withLight, feedArts, founderIn, NO_STATS, realArts, shownBadges, statsOf } from "./badges";
import { cleanInvite } from "./invite";
import { invitePageOf } from "./inviteData";

test("la base decide qué se muestra: lo guardado en la card no alcanza", () => {
  assert.deepEqual(realArts(["crown", "flame", "swords", "eye"], ["flame-2"], {}), ["flame-2"]);
  assert.deepEqual(realArts(["crown", "gem"], [], { pro: true, founder: true }), ["crown", "gem"]);
  assert.deepEqual(realArts("roto", ["flame-2"], {}), []);
  assert.deepEqual(realArts(["flame", "flame"], ["flame-1"], {}), ["flame-1"]);
});
test("al lado del @: 3 como mucho; quien paga y no eligió muestra la de su plan", () => {
  assert.deepEqual(feedArts({ on: ["eye", "heart", "flame", "card"] }, ["eye-1", "heart-1", "flame-1", "card"], {}, null), ["eye-1", "heart-1", "flame-1"]);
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
  assert.deepEqual(shownBadges({ on: ["pad", "bug", "card", "gem", "flame", "crown"] }, s, null), ["pad", "bug", "card", "gem", "flame-2"]);
});
test("el bloque: sin insignias no existe; angosto, baja a otro renglón", () => {
  assert.equal(badgeRow(undefined), null); assert.equal(badgeRow({ on: ["eye"] }), null);
  const b = badgeRow({ on: [], arts: ["eye-1", "heart-1", "gem", "star"] })!;
  assert.equal(b.heightAt(b.natW), 13 + 10); assert.ok(b.heightAt(b.minW) > b.heightAt(b.natW) * 2);
});
test("por etapas: lo que todavía no salió no se ve en ningún lado, aunque la base diga que lo ganó", () => {
  const s = statsOf({ invites: 5, views: 900, got: ["bug"], og: true }, { premium: true, pro: false, founder: null }), all = badgeStates(s);
  assert.deepEqual(all.filter(b => !b.soon).map(b => b.id).sort(), ["crown", "flame", "gem", "gift", "star"]);
  assert.ok(all.filter(b => b.soon).every(b => !b.got));
  assert.deepEqual(shownBadges({ on: ["eye", "bug", "card", "gem"] }, s), ["gem"]);
  assert.deepEqual(realArts(["eye", "card", "flame"], ["eye-3", "card", "flame-2"], {}), ["flame-2"]);
  assert.deepEqual(feedArts({ on: ["eye", "flame"] }, ["eye-3", "flame-2"], {}), ["flame-2"]);
});
test("el tamaño: un número con tope; lo raro o lo viejo queda en el de siempre", () => {
  assert.deepEqual([undefined, { size: "l" }, { size: 2 }, { size: 99 }, { size: 11 }].map(badgeSize), [13, 13, 8, 20, 11]);
  assert.equal(badgeTip("flame-3"), "Invitados · nivel 3"); assert.equal(badgeTip("gem"), "Premium"); assert.equal(badgeTip("nada"), "");
});
test("los premios por invitar: el nivel lo dice la base; la persona solo los prende", () => {
  assert.deepEqual([["eye-1", "flame-3"], ["flame-9"], ["gem"], null].map(fireLevel), [3, 0, 0, 0]);
  assert.equal(frameOf({ frame: true }, ["flame-2"]), 2);
  assert.equal(frameOf({ frame: true }, ["flame-1"]), undefined, "con 1 invitado no hay marco");
  assert.equal(frameOf(undefined, ["flame-5"]), undefined, "sin prenderlo no sale");
  const fx = { holo: { enabled: true } } as Parameters<typeof withLight>[0];
  assert.equal(withLight(fx, undefined), fx); assert.equal(withLight(fx, { light: true, fire: 2 }), fx); assert.equal(withLight(fx, { fire: 4 }), fx);
  const lit = withLight(fx, { light: true, fire: 4 });
  assert.equal(lit.motion?.borderRun?.enabled, true); assert.equal(lit.holo, fx.holo); assert.equal(fx.motion, undefined, "lo guardado no cambia");
});
test("un fondo Premium vuelve al de la sala si ya no lo es", () => {
  assert.equal(cleanInvite({ bg: "stars" }, false).bg, "room"); assert.equal(cleanInvite({ bg: "stars" }).bg, "stars"); assert.equal(cleanInvite({ bg: "night" }, false).bg, "night");
  assert.equal(invitePageOf(null), null);
  assert.equal(invitePageOf({ id: "a", handle: "luna", premium: false, look: { bg: "discs", msg: "<b>hola" } })!.look.msg, "b hola");
});

test("un Fundador lleva su número, siempre primero", () => {
  const plan = { pro: true, founder: true, serial: 7 };
  assert.deepEqual(feedArts(undefined, [], plan), ["fd:7"]);
  assert.deepEqual(feedArts({ on: ["flame", "gem", "star", "crown"] }, ["flame-3"], plan), ["fd:7", "flame-3", "gem"]);
  assert.deepEqual(feedArts({ on: ["flame"] }, ["flame-3"], plan), ["flame-3"]); // Apagó la de Fundador: no sale.
  assert.deepEqual(feedArts({ on: ["crown"] }, [], { serial: 7 }), []); // El número solo no alcanza: lo dice el plan.
});
test("quien compró Fundador: lo dice la base entre los dibujos, y no trae Premium ni Pro", () => {
  assert.deepEqual(feedArts(undefined, ["flame-2", "fd:6"], {}), ["fd:6"]);
  assert.deepEqual(feedArts({ on: ["gem", "star", "crown", "flame"] }, ["flame-2", "fd:6"], {}), ["fd:6", "flame-2"]);
  assert.deepEqual(feedArts(undefined, ["fd:6"], { pro: true, premium: true }), ["fd:6"]);
  assert.deepEqual(realArts(["crown"], ["fd:6"], {}), ["crown"]); // En la card, la corona de siempre.
  assert.equal(founderIn(["fd:nada"]), null);
  assert.equal(statsOf({ founder: 6 }, { premium: false, pro: false, founder: null }).founder, 6);
  assert.equal(statsOf({ founder: null }, { premium: false, pro: false, founder: null }).founder, null);
});
