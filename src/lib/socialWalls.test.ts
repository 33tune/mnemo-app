import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { MAX_TABS, withTab, withoutTab, type SocialTabs } from "./socialTabs";
import { chipOf, chipShows, cleanKind, guessKind, layoutFor, masonry } from "./wallKinds";
import { cleanSaved, isSaved, MAX_SAVED_PICS, toggled } from "./savedPics";
import { ART_BOXES } from "./artBoxes";
import { guessHeight, PRO_ROOM } from "./postGrid";

const none: SocialTabs = { tabs: [], active: null };
const T = (id: string, photo?: string) => ({ id, handle: id, photo });

test("tabs: a wall opens once, the oldest goes past the limit, closing shows the one next to it", () => {
  let s = withTab(withTab(none, T("a", "p.png")), T("b"));
  s = withTab(s, T("a"));
  assert.deepEqual([s.tabs.map(t => t.id), s.active, s.tabs[0].photo], [["a", "b"], "a", "p.png"], "again: same tab, keeps its photo");
  assert.equal(withoutTab(s, "a").active, "b");
  assert.equal(withoutTab(withoutTab(s, "a"), "b").active, null, "none left: back to Feed / Explorar");
  assert.equal(withoutTab(s, "b").active, "a", "closing another one doesn't move me");
  for (let i = 0; i < MAX_TABS + 2; i++) s = withTab(s, T(`x${i}`));
  assert.equal(s.tabs.length, MAX_TABS);
  assert.ok(!s.tabs.some(t => t.id === "a") && s.active === `x${MAX_TABS + 1}`);
});

const P = (x: object = {}) => ({ body: "hola", replies: 0, title: null, attach: null, repost: null, ...x }) as never;
const photo = { attach: { ownerId: "o", ownerHandle: "o", key: "im:1", src: "s", kind: "image" } };
test("kinds of wall: what each shows and how", () => {
  assert.equal(cleanKind("blog"), "blog"); assert.equal(cleanKind("x"), undefined);
  assert.equal(guessKind(Array(6).fill(P(photo))), "fotos");
  assert.equal(guessKind(Array(5).fill(P(photo))), "todo", "too few to tell");
  assert.equal(chipOf("fotos"), "fotos"); assert.equal(chipOf("blog"), null);
  assert.deepEqual([layoutFor("fotos", "fotos"), layoutFor("blog", null), layoutFor("charlas", null), layoutFor("todo", null), layoutFor("charlas", "textos"), layoutFor("blog", "charlas")], ["photos", "blog", "talk", "grid", "grid", "talk"]);
  assert.ok(chipShows("fotos", P(photo)) && !chipShows("fotos", P({ attach: { ...photo.attach, gone: true } })) && chipShows("textos", P()) && !chipShows("charlas", P()) && chipShows("charlas", P({ replies: 2 })) && chipShows(null, P()));
});
test("photo columns: more photos never move the ones before", () => {
  const h = [100, 300, 80, 120, 90, 200, 50], all = masonry(h, 3, 6), some = masonry(h.slice(0, 4), 3, 6);
  assert.deepEqual(all.map((c, i) => c.slice(0, some[i].length)), some);
  assert.equal(all.flat().length, h.length);
});

const U = "00000000-0000-4000-8000-000000000001", pic = (k: string, src = "https://img.x/a.webp") => ({ ownerId: U, key: k, src, ownerHandle: "mili" });
test("Guardados: kept once, let go with the same button, a private row that may come broken", () => {
  const one = toggled([], pic("im:1"), 5);
  assert.ok(isSaved(one, pic("im:1")) && one[0].h === "mili" && one[0].at === 5);
  assert.deepEqual(toggled(one, pic("im:1")), []);
  let l = one; for (let i = 0; i < MAX_SAVED_PICS + 5; i++) l = toggled(l, pic(`im:n${i}`));
  assert.equal(l.length, MAX_SAVED_PICS); assert.ok(!isSaved(l, pic("im:1")), "the oldest goes");
  assert.deepEqual(cleanSaved(null), []);
  const raw = { imgs: [{ id: "a", o: U, k: "im:1", src: "https://a/b", at: 1 }, { id: "b", o: U, k: "im:1", src: "https://a/b" }, { id: "c", o: "x", k: "im:2", src: "https://a" }, { id: "d", o: U, k: "im:3", src: "javascript:1" }, { id: "e", o: U, k: "zz:1", src: "https://a" }, null] };
  assert.deepEqual(cleanSaved(raw).map(s => s.id), ["a"]);
});

test("a photo alone: the whole box with Pro, inside it without; Pro posts get a little air", () => {
  const g = (x: object) => guessHeight({ key: "k", ratio: 1, media: "image", ...x } as never, 300);
  assert.equal(g({ photo: "full" }), 300);
  assert.ok(g({ photo: "in" }) > 300, "the picture, its border and who posted it");
  assert.equal(g({ photo: "full", room: PRO_ROOM }), 300, "the air comes out of the piece");
});

test("every theme picture exists (six were missing: candles, butterflies, the polaroid)", () => {
  const root = process.cwd(), lib = join(root, "src/lib"), missing: string[] = [];
  const files = [...readdirSync(lib).filter(f => /^artBoxes.*\.ts$/.test(f) && !f.includes("test")).map(f => join(lib, f)), join(root, "src/styles/post-tiles.css"), join(root, "src/components/pro/ArtBox.tsx")];
  let seen = 0;
  const all = JSON.stringify(ART_BOXES);
  for (const text of [all, ...files.map(f => readFileSync(f, "utf8").replace(/\bpic\("([\w/-]+)"/g, "/temas/$1.webp "))]) for (const m of text.matchAll(/\/temas\/[\w/-]+\.(?:webp|svg|png)/g)) { seen++; if (!existsSync(join(root, "public", m[0]))) missing.push(m[0]); }
  assert.deepEqual([...new Set(missing)], []);
  assert.ok(seen > 25, String(seen));
});
