import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { BADGES, NO_STATS, badgeStates, levelOf, moveBadge, shownBadges } from "./badges";
import { cleanInvite, inviteBg, inviteCode, inviteUrl, INVITE_BGS, INVITE_STICKERS } from "./invite";

const of = (id: string, s = {}) => badgeStates({ ...NO_STATS, ...s }).find(b => b.id === id)!;

test("los niveles suben justo en su número y el último no pide más", () => {
  const f = BADGES.find(b => b.id === "flame")!.steps!;
  assert.deepEqual([0, 1, 4, 5, 99, 100, 5000].map(n => levelOf(f, n)), [0, 1, 1, 2, 5, 6, 6]);
  assert.equal(of("flame", { invites: 12 }).art, "flame-3");
  assert.equal(of("flame", { invites: 12 }).next, 20);
  assert.equal(of("flame", { invites: 100 }).next, null);
  assert.equal(of("eye").got, false);
});
test("Pro también tiene la de Premium, Fundador no; quien regaló tiene la suya", () => {
  assert.equal(of("gem", { pro: true }).got, true);
  assert.equal(of("gem", { founder: 4 }).got, false);
  assert.equal(of("crown", { founder: 4 }).desc, "Fundador #0004");
  assert.equal(of("gift").got, false);
  assert.equal(of("gift", { gifts: 1 }).desc, "Regalaste Premium a 1 persona");
});
test("solo se muestran las que tiene, sin repetir y en su orden", () => {
  assert.deepEqual(shownBadges({ on: ["star", "heart", "heart", "swords"] }, { ...NO_STATS, favorites: 62 }, null), ["heart-2"]);
  assert.deepEqual(shownBadges({ on: ["swords", "eye"] }, { ...NO_STATS, views: 100, hand: ["swords"] }, null), ["swords", "eye-1"]);
  assert.deepEqual(shownBadges(undefined, NO_STATS), []);
});
test("cambiar el orden", () => {
  assert.deepEqual(moveBadge(["a", "b", "c"], 2, 0), ["c", "a", "b"]);
  assert.deepEqual(moveBadge(["a", "b", "c"], 0, 9), ["b", "c", "a"]);
  assert.deepEqual(moveBadge(["a"], 5, 0), ["a"]);
});
test("están todos los dibujos, en color y en blanco", () => {
  for (const b of BADGES) for (const a of b.steps ? b.steps.map((_, i) => `${b.id}-${i + 1}`) : [b.id]) for (const w of ["", "-w"]) assert.ok(existsSync(`public/insignias/${a}${w}.png`), a + w);
  for (const s of INVITE_STICKERS) assert.ok(existsSync(`public/mascot/${s}.webp`), s);
  for (const b of INVITE_BGS) { const f = /url\((.+)\)/.exec(b.css)?.[1]; if (f) assert.ok(existsSync(`public${f}`), f); }
});
test("el código es el @, se pegue como se pegue", () => {
  for (const t of ["luna", " @Luna ", "myland.lol/visita/luna", "https://www.myland.lol/visita/luna?x=1", "https://myland.lol/luna"]) assert.equal(inviteCode(t), "luna", t);
  for (const t of ["", "a", "hola que tal", "luna<b>"]) assert.equal(inviteCode(t), null, t);
  assert.equal(inviteUrl("@luna"), "myland.lol/visita/luna");
});
test("un link guardado raro queda en algo que existe", () => {
  assert.deepEqual(cleanInvite(null), { msg: "", bg: "room", sticker: "fox-point" });
  assert.deepEqual(cleanInvite({ msg: "hola <b>\n" + "x".repeat(200), bg: "url(evil)", sticker: "../x" }).bg, "room");
  assert.equal(cleanInvite({ msg: "x".repeat(200) }).msg.length, 80);
  assert.equal(cleanInvite({ sticker: null }).sticker, null);
  assert.equal(inviteBg("room", "url(/a.png)"), "url(/a.png)");
});
