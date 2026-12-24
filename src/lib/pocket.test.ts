import { test } from "node:test";
import assert from "node:assert/strict";
import {
  appsFor, applyThemePatch, pocketGate, backModesOf, cleanBestFriends, cleanPocket, DEFAULT_LOOK, mp3LookOf, mp3SkinOf,
  playerActivation, playerAllowed, pocketPremiumChange, pocketPremiumUsed, resolvePocketLook, restorePrevPatch,
  songLimits, stripPocketPremium,
} from "./pocket";

test("cleanPocket keeps known keys only and clamps", () => {
  assert.deepEqual(cleanPocket(null), {});
  assert.deepEqual(cleanPocket({ t: "lumia", wp: "noche", dim: 99, ic: "pixel", evil: "<script>", hide: ["mp3", "wall", "settings", "x", "mp3"] }),
    { t: "lumia", wp: "noche", dim: 60, ic: "pixel", hide: ["mp3"] });
  assert.deepEqual(cleanPocket({ t: "nope", wp: "url(javascript:x)", tile: "bad" }), {});
  assert.deepEqual(cleanPocket({ t: "myland" }), {}, "the default theme is stored as nothing");
});

test("an empty card looks like today's back", () => {
  const look = resolvePocketLook({}, false);
  assert.deepEqual(look, DEFAULT_LOOK);
  assert.deepEqual(backModesOf(look), { bgMode: "card", fxMode: "card" });
  assert.deepEqual(resolvePocketLook({}, true), DEFAULT_LOOK, "premium alone changes nothing");
});

test("today's wall fields keep showing (no data migration)", () => {
  const look = resolvePocketLook({ commentsBox: { bgMode: "own", fxMode: "none", font: "Inter", color: "#111111", accent: "#00ff00", radius: 8 } }, false);
  assert.equal(look.wallpaper, "own"); assert.equal(look.fx, "none"); assert.equal(look.font, "Inter");
  assert.equal(look.ink, "#111111"); assert.equal(look.accent, "#00ff00"); assert.equal(look.radius, 8);
  assert.deepEqual(backModesOf(look), { bgMode: "own", fxMode: "none" });
  // A legacy own background without bgMode.
  assert.equal(resolvePocketLook({ commentsBox: { bg: "#222222" } }, false).wallpaper, "own");
});

test("Dock quick styles and icons are free (2026-12-22); the owner's wallpaper wins", () => {
  const card = { pocket: { t: "lumia", ic: "pixel" as const, ip: "mono" as const, wp: "noche" as const, dim: 20, tile: "outline" as const } };
  for (const plan of [false, true]) {
    const l = resolvePocketLook(card, plan);
    assert.equal(l.wallpaper, "noche", "the owner's own wallpaper wins over the theme's");
    assert.equal(l.dim, 20);
    assert.equal(l.tileStyle, "outline");
    assert.equal(l.iconStyle, "pixel"); assert.equal(l.iconPal, "mono");
    assert.equal(l.nav, "keys"); assert.equal(l.radius, 0);
  }
});

test("a theme without its own wallpaper choice brings the theme's", () => {
  assert.equal(resolvePocketLook({ pocket: { t: "bb" } }, true).wallpaper, "bb");
  assert.equal(resolvePocketLook({ pocket: { t: "bb" } }, false).wallpaper, "bb");
});

test("premium keys: only the new themes (l, os)", () => {
  assert.deepEqual(pocketPremiumUsed({ t: "y2k", wp: "nube", ic: "gel" }), []);
  assert.deepEqual(pocketPremiumUsed({ l: "grilla", wp: "nube" }), ["l"]);
  assert.deepEqual(stripPocketPremium({ t: "y2k", wp: "nube", ip: "mono", l: "aero", hide: ["mp3"] }), { t: "y2k", wp: "nube", ip: "mono", hide: ["mp3"] });
  assert.equal(pocketPremiumChange({}, { t: "y2k" }), false);
  assert.equal(pocketPremiumChange({ ic: "gel" }, { ic: "pixel" }), false);
  assert.equal(pocketPremiumChange({}, { l: "kawaii" }), true);
  assert.equal(pocketPremiumChange({ l: "kawaii" }, {}), false, "going back to Dock is free");
});

test("applying a theme keeps the old look once, and it comes back", () => {
  const card = { commentsBox: { font: "Inter", accent: "#00ff00", hidden: false as const, button: { text: "x" } as never }, pocket: { hide: ["mp3" as const] } };
  const p = applyThemePatch(card, "pastel");
  assert.equal(p.pocket?.t, "pastel");
  assert.deepEqual(p.pocket?.prev, { font: "Inter", accent: "#00ff00" });
  assert.deepEqual(p.pocket?.hide, ["mp3"]);
  assert.equal(p.commentsBox?.font, undefined); assert.deepEqual(p.commentsBox?.button, { text: "x" });
  // A second theme doesn't overwrite the saved one.
  const p2 = applyThemePatch({ ...card, ...p }, "lumia");
  assert.deepEqual(p2.pocket?.prev, { font: "Inter", accent: "#00ff00" });
  const back = restorePrevPatch({ ...card, ...p2 });
  assert.equal(back?.commentsBox?.font, "Inter"); assert.equal(back?.pocket?.t, undefined);
  assert.deepEqual(back?.pocket, { hide: ["mp3"] });
  assert.equal(restorePrevPatch({}), null);
});

test("apps: a visit never sees MP3 when the owner's plan lacks the player", () => {
  const base = { owner: false, hidden: [], playerOn: true, tracks: 2 };
  assert.ok(!appsFor({ ...base, ownerPlayer: false }).includes("mp3"));
  assert.ok(appsFor({ ...base, ownerPlayer: true }).includes("mp3"));
  assert.ok(!appsFor({ ...base, ownerPlayer: true, tracks: 0 }).includes("mp3"));
  assert.ok(!appsFor({ ...base, ownerPlayer: true, playerOn: false }).includes("mp3"));
  assert.ok(!appsFor({ ...base, ownerPlayer: true }).includes("settings"));
  assert.ok(!appsFor({ ...base, ownerPlayer: true, hidden: ["friends"] }).includes("friends"));
  const own = appsFor({ owner: true, hidden: ["friends"], ownerPlayer: false, playerOn: false, tracks: 0 });
  assert.deepEqual(own, ["wall", "friends", "mp3", "board", "shelf", "apps", "settings"], "the owner explores everything (Note it only with its switch on; Fragmentos is MyBoard's Reposts album now)");
  assert.ok(!appsFor({ ...base, ownerPlayer: true }).includes("shelf"), "a visit sees the Vitrina only when it has something");
  assert.ok(appsFor({ ...base, ownerPlayer: true, shelf: 2 }).includes("shelf"));
});

test("player and songs are two separate checks over the existing plan matrix", () => {
  assert.equal(playerAllowed(null), false);
  assert.equal(playerAllowed("pro"), true);
  assert.equal(playerAllowed("founder"), true);
  assert.deepEqual(songLimits(null), { songs: 0, songMb: 0 });
  assert.deepEqual(songLimits("pro"), { songs: 3, songMb: 8 });
  assert.deepEqual(songLimits("founder"), { songs: 3, songMb: 8 });
  assert.equal(playerActivation({ on: false, skin: "ipod", tracks: [] }, { on: true, skin: "ipod", tracks: [] }), true);
  assert.equal(playerActivation(undefined, { on: false, skin: "bb", tracks: [] }), false);
  assert.equal(playerActivation({ on: true, skin: "ipod", tracks: [] }, { on: true, skin: "bb", tracks: [] }), false);
});

test("mp3 skins and looks", () => {
  assert.equal(mp3SkinOf("cassette"), "min");
  assert.equal(mp3SkinOf(undefined), "ipod");
  assert.equal(mp3SkinOf("bb"), "bb");
  assert.deepEqual(mp3LookOf(undefined, "ipod"), { c: "white", v: "gray" });
  assert.deepEqual(mp3LookOf({ on: true, skin: "min", tracks: [], look: { min: { c: "#C6FF3A", v: "evil" } } }, "min"), { c: "#C6FF3A", v: "cover" });
});

test("best friends: uuids, no self, no repeats, max 9", () => {
  const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
  const list = [id(1), id(1), "bad", id(0), ...Array.from({ length: 12 }, (_, i) => id(i + 2))];
  const out = cleanBestFriends(list, id(0));
  assert.equal(out.length, 9); assert.equal(out[0], id(1)); assert.ok(!out.includes(id(0)));
});

test("editor gate: what each plan may save", () => {
  const free = { premium: false, tier: null }, prem = { premium: true, tier: null }, pro = { premium: true, tier: "pro" as const };
  const cur = { pocket: { wp: "negro" as const }, proPlayer: { on: false, skin: "ipod" as const, tracks: [] } };
  // Wallpaper: free for everyone.
  assert.equal(pocketGate(cur, { pocket: { wp: "noche" } }, free), null);
  // Dock quick styles / icons: free (2026-12-22). The new themes: Premium.
  assert.equal(pocketGate(cur, { pocket: { wp: "negro", t: "lumia" } }, free), null);
  assert.equal(pocketGate(cur, { pocket: { ic: "pixel" } }, free), null);
  assert.equal(pocketGate(cur, { pocket: { l: "mosaico" } }, free), "pocket");
  assert.equal(pocketGate(cur, { pocket: { l: "mosaico" } }, prem), null);
  // Stickers on the back: Premium. One that was already there can be moved or taken out.
  const st = (id: string, x0 = 500) => ({ k: "s" as const, id, x: x0, y: 400, w: 300, a: 1, src: "https://a.co/x.webp" });
  assert.equal(pocketGate(cur, { pocket: { deco: [st("a")] } }, free), "pocketStickers");
  assert.equal(pocketGate(cur, { pocket: { deco: [st("a")] } }, prem), null);
  assert.equal(pocketGate({ pocket: { deco: [st("a")] } }, { pocket: { deco: [st("a", 200)] } }, free), null);
  assert.equal(pocketGate(cur, { pocket: { deco: [{ k: "n", id: "b", x: 500, y: 400, w: 300, t: "hola", c: "yellow" }] } }, free), null);
  // A wallpaper change from a card that already has a theme (e.g. an ex-Premium) doesn't count as turning it on.
  assert.equal(pocketGate({ pocket: { t: "lumia" } }, { pocket: { t: "lumia", wp: "nube" } }, free), null);
  // Player: Pro / Fundador only, Premium is not enough (today's matrix).
  assert.equal(pocketGate(cur, { proPlayer: { ...cur.proPlayer, on: true } }, free), "music");
  assert.equal(pocketGate(cur, { proPlayer: { ...cur.proPlayer, on: true } }, prem), "music");
  assert.equal(pocketGate(cur, { proPlayer: { ...cur.proPlayer, on: true } }, pro), null);
  // Saving a style / option without the plan: blocked too (it is only tried in the phone, never saved).
  assert.equal(pocketGate(cur, { proPlayer: { ...cur.proPlayer, skin: "bb" } }, free), "music");
  assert.equal(pocketGate(cur, { proPlayer: { ...cur.proPlayer, loop: "one" } }, prem), "music");
  assert.equal(pocketGate(cur, { proPlayer: { ...cur.proPlayer, skin: "bb" } }, pro), null);
  // An ex-Pro may turn it off and take songs out; not add or rename.
  const exPro = { proPlayer: { on: true, skin: "wmp" as const, tracks: [{ src: "a", title: "A" }, { src: "b", title: "B" }] } };
  assert.equal(pocketGate(exPro, { proPlayer: { ...exPro.proPlayer, on: false } }, free), null);
  assert.equal(pocketGate(exPro, { proPlayer: { ...exPro.proPlayer, tracks: [{ src: "b", title: "B" }] } }, free), null);
  assert.equal(pocketGate(exPro, { proPlayer: { ...exPro.proPlayer, tracks: [{ src: "a", title: "A2" }, { src: "b", title: "B" }] } }, free), "music");
  assert.equal(pocketGate(exPro, { proPlayer: { ...exPro.proPlayer, tracks: [...exPro.proPlayer.tracks, { src: "c", title: "C" }] } }, free), "music");
  // Other fields untouched.
  assert.equal(pocketGate(cur, { name: "x" }, free), null);
});
