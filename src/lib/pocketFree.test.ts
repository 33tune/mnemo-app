import { test } from "node:test";
import assert from "node:assert/strict";
import { COLS, MAX_DECO, MAX_ROWS, PILE_ID, addCell, ownDeco, pileFromCell, cleanDeco, cleanLay, decoSide, placeCell, seedLay, sizeTo, turn, visibleLay, type Cell, type Deco, type PocketLay } from "./pocketFree";
import { LAYOUTS, WIDGETS, type PocketWidget } from "./pocketOs";
import { applyThemePatch, cleanPocket, pocketPremiumChange } from "./pocket";

const ok = (l: PocketLay) => {
  const c = Object.values(l) as Cell[];
  for (const [x, y, w, h] of c) assert.ok(x >= 0 && y >= 0 && w >= 3 && h >= 3 && x + w <= COLS && y + h <= MAX_ROWS, `inside: ${[x, y, w, h]}`);
  c.forEach((a, i) => c.slice(i + 1).forEach(b => assert.ok(!(a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3]), `${a} over ${b}`)));
};

test("every theme starts on a clean grid, whatever the number of widgets", () => {
  for (const l of LAYOUTS) for (let n = 0; n <= 5; n++) ok(seedLay(l, WIDGETS.slice(0, n)));
});

test("moving and resizing never overlaps nor loses a widget; no room = no change", () => {
  let s = 7;
  const rnd = (n: number) => { s = (s * 1103515245 + 12345) % 2147483648; return s % n; };
  for (const l of LAYOUTS) {
    let lay = addCell(seedLay(l, WIDGETS.slice(0, 5)), "shelf") ?? seedLay(l, WIDGETS.slice(0, 5));
    const ids = Object.keys(lay) as PocketWidget[];
    for (let k = 0; k < 60; k++) {
      const next = placeCell(lay, ids[rnd(ids.length)], [rnd(COLS), rnd(MAX_ROWS), 3 + rnd(10), 3 + rnd(8)]);
      if (!next) continue;
      ok(next);
      assert.deepEqual(Object.keys(next).sort(), [...ids].sort());
      lay = next;
    }
  }
});

test("same-size widgets swap, and covering everything is refused", () => {
  const lay: PocketLay = { wall: [0, 0, 6, 5], board: [6, 0, 6, 5], mp3: [0, 5, 12, 11] };
  assert.deepEqual(placeCell(lay, "wall", [6, 0, 6, 5]), { wall: [6, 0, 6, 5], board: [0, 0, 6, 5], mp3: [0, 5, 12, 11] });
  assert.equal(placeCell(lay, "wall", [0, 0, 12, 16]), null);
  assert.deepEqual(sizeTo({ wall: [0, 0, 12, 5] }, "wall", "s"), { wall: [0, 0, 3, 3] });
});

test("a full Inicio takes no more widgets; one with room does", () => {
  assert.equal(addCell({ wall: [0, 0, 12, 24] }, "mp3"), null);
  // The first screen is full: it goes under it.
  assert.deepEqual(addCell({ wall: [0, 0, 12, 16] }, "mp3")?.mp3, [0, 16, 6, 3]);
  const l = addCell({ wall: [0, 0, 12, 12] }, "mp3");
  assert.deepEqual(l, { wall: [0, 0, 12, 12], mp3: [0, 12, 6, 3] });
});

test("saved cells are cleaned, and a broken save never overlaps", () => {
  assert.equal(cleanLay([1]), undefined);
  assert.deepEqual(cleanLay({}), {});
  assert.deepEqual(cleanLay({ wall: [-4, 99, 40, 1], evil: [0, 0, 3, 3], mp3: ["a", 0, 3, 3] }), { wall: [0, 21, 12, 3] });
  ok(visibleLay({ wall: [0, 0, 12, 5], mp3: [0, 0, 12, 5], board: [2, 2, 6, 6] }, WIDGETS));
  assert.deepEqual(visibleLay({ wall: [0, 0, 12, 5], notes: [0, 5, 6, 5] }, ["wall"]), { wall: [0, 0, 12, 5] });
});

test("decoration: only safe pictures and known papers", () => {
  const s = { k: "s", id: "a", src: "https://x.co/a.png", a: 1, x: 500, y: 2000, w: 5, r: 362 };
  assert.deepEqual(cleanDeco([s, { ...s, id: "a" }, { ...s, id: "b", src: "javascript:alert(1)" }, { ...s, id: "c", src: 'https://x/"onerror=' }, { k: "n", id: "n", x: 1, y: 1, w: 300, t: "x".repeat(300), c: "z" }]),
    [{ k: "s", id: "a", src: "https://x.co/a.png", a: 1, x: 500, y: 1360, w: 60 }, { k: "n", id: "n", x: 1, y: 1, w: 300, t: "x".repeat(120), c: "yellow" }]);
  assert.equal(turn(93), 93); assert.equal(turn(-190), 170); assert.equal(turn(3), 0);
  const l = [{ k: "n", id: "1" }, { k: "n", id: "2", b: 1 }] as Deco[];
  assert.deepEqual(decoSide(l, "2", false).map(d => [d.id, d.b]), [["1", undefined], ["2", undefined]]);
});

test("arrangement and decoration are free and survive a quick style", () => {
  const pocket = { lay: { wall: [0, 0, 12, 5] as Cell }, deco: [{ k: "n" as const, id: "n", x: 1, y: 1, w: 300, t: "hola", c: "pink" as const }] };
  assert.deepEqual(cleanPocket(pocket), pocket);
  assert.equal(pocketPremiumChange({}, pocket), false);
  const p = applyThemePatch({ pocket }, "pastel").pocket!;
  assert.deepEqual([p.lay, p.deco], [pocket.lay, pocket.deco]);
});

test("Note it is a loose pile: one at most, over any widget, outside the decoration limit", () => {
  const p = { k: "p", id: "x", x: 500, y: 300, w: 400, r: 20 };
  assert.deepEqual(cleanDeco([p, p]), [{ k: "p", id: PILE_ID, x: 500, y: 300, w: 400, r: 20 }]);
  const notes = Array.from({ length: MAX_DECO + 3 }, (_, i) => ({ k: "n", id: `n${i}`, x: 1, y: 1, w: 300, t: "", c: "yellow" }));
  const out = cleanDeco([...notes.slice(0, MAX_DECO), p])!;
  assert.equal(out.length, MAX_DECO + 1); assert.equal(ownDeco(out).length, MAX_DECO);
  for (const l of LAYOUTS) { const c = seedLay(l, WIDGETS).notes; if (!c) continue; const q = pileFromCell(c, l); assert.ok(q.x > 0 && q.x < 1000 && q.y > 0 && q.w >= 150, `${l} ${JSON.stringify(q)}`); }
});
