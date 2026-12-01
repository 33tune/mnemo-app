import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanBlinkie, cleanLook, cleanPrefs, roomPetsOf, postPetsOf, freeLimitsFor, isNewFreeAccount, MAX_DECO } from "./proCore";

test("cleanBlinkie keeps only safe values", () => {
  const b = cleanBlinkie({ id: "abc", kind: "nope", text: "<b>hola</b>\n", font: "pixel", ink: "red", bg: { kind: "stars", a: "#112233", b: "#zzz" }, border: { style: "glow", color: "#ffffff" }, anim: "blink", l: "♥", r: "x" })!;
  assert.equal(b.kind, "blinkie");
  assert.equal(b.text, "bhola/b");
  assert.equal(b.ink, "#ffffff");
  assert.deepEqual(b.bg, { kind: "stars", a: "#112233" });
  assert.equal(b.l, "♥");
  assert.equal(b.r, undefined);
});

test("cleanLook reads the v1 format and caps the decoration", () => {
  const v1 = cleanLook({ box: { frame: "neon" }, pet: { kind: "fox", on: true } });
  assert.equal(v1.pet?.mode, "roam");
  assert.equal(v1.box?.frame, "neon");
  const many = Array.from({ length: 20 }, (_, i) => ({ id: "b" + i, text: "x" }));
  const l = cleanLook({ theme: "gothic", deco: { items: many, size: 9, place: "above" } });
  assert.equal(l.theme, "gothic");
  assert.equal(l.deco?.items.length, MAX_DECO);
  assert.equal(l.deco?.size, 3);
  assert.equal(cleanLook({ theme: "evil" }).theme, undefined);
});

test("cleanPrefs moves v1 keys into the look and keeps the room pet", () => {
  const p = cleanPrefs({ box: { frame: "thin" }, card: { shape: "round" }, pet: { kind: "fox", on: true }, presets: [{ id: "p1", name: "Gótico", look: { theme: "gothic" } }, { id: "BAD!", look: {} }] });
  assert.equal(p.look?.box?.frame, "thin");
  assert.equal(p.look?.card?.shape, "round");
  assert.equal(p.roomPet?.kind, "fox");
  assert.equal(p.presets?.length, 1);
  assert.equal(p.presets?.[0].look.theme, "gothic");
});

test("room pets: up to 3, no repeats, the first format still works", () => {
  const p = cleanPrefs({ roomPets: ["fox", "bat", "bat", "crow", "fairy", "BAD!", 4] });
  assert.deepEqual(p.roomPets, ["fox", "bat", "crow"]);
  assert.equal(p.roomPet, undefined);
  assert.deepEqual(roomPetsOf(p), ["fox", "bat", "crow"]);
  assert.deepEqual(roomPetsOf(cleanPrefs({ roomPet: { kind: "fox", on: true } })), ["fox"]);
  assert.deepEqual(roomPetsOf(cleanPrefs({ roomPets: [] })), []);
});

test("post pets: up to 3, one of each, the first format still works", () => {
  const l = cleanLook({ pets: [{ kind: "fox" }, { kind: "bat", mode: "sit" }, { kind: "fox", mode: "sleep" }, { kind: "crow" }, { kind: "mochi" }] });
  assert.deepEqual(l.pets?.map(p => p.kind), ["fox", "bat", "crow"]);
  assert.equal(l.pets?.[1].mode, "sit");
  assert.deepEqual(postPetsOf(cleanLook({ pet: { kind: "fox", mode: "roam" } })).map(p => p.kind), ["fox"]);
  assert.deepEqual(postPetsOf(cleanLook({})), []);
});

test("new free accounts start with 3 images / 3 stickers; older ones keep 10", () => {
  assert.equal(freeLimitsFor("2026-12-01T18:00:00Z").images, 3);
  assert.equal(freeLimitsFor("2026-12-01T18:00:00Z").stickers, 3);
  assert.equal(freeLimitsFor("2026-11-20T10:00:00Z").images, 10);
  assert.equal(freeLimitsFor(null).images, 10);
  assert.equal(isNewFreeAccount("2026-12-02T00:00:00Z"), true);
  assert.equal(isNewFreeAccount("2026-11-30T00:00:00Z"), false);
});
