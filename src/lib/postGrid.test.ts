import { test } from "node:test";
import assert from "node:assert/strict";
import { BIG_EVERY, HOT_AT, columnsFor, fitFont, hotScore, planBands, type GridItem } from "@/lib/postGrid";

const LEN = [16, 49, 28, 86, 12, 152, 40, 60, 244, 33, 21, 70];
const list = (n: number, f: (i: number) => Partial<GridItem> = () => ({})): GridItem[] =>
  Array.from({ length: n }, (_, i) => ({ key: `p${i}`, text: "hola que tal ".repeat(30).slice(0, LEN[i % LEN.length]), ...(i % 5 === 0 ? { media: "image" as const } : {}), ...f(i) }));
const keysOf = (b: ReturnType<typeof planBands>["bands"]) => b.flatMap(x => x.cols.flatMap(c => c.rows.flatMap(r => r.keys)));

for (const width of [240, 366, 560, 700, 1030, 1400]) {
  test(`nada se pierde ni se repite, y cada banda ocupa todo el ancho (${width}px)`, () => {
    const items = list(47, i => (i % 9 === 4 ? { score: 40 } : {}));
    const { bands, waiting } = planBands(items, width, true);
    assert.equal(waiting, 0);
    assert.deepEqual([...keysOf(bands)].sort(), items.map(i => i.key).sort());
    for (const b of bands) {
      assert.ok(Math.abs(b.cols.reduce((s, c) => s + c.w, 0) - 1) < 0.001);
      assert.ok(b.cols.every(c => c.rows.length > 0));
      assert.ok(b.cols.length <= columnsFor(width));
    }
  });
}

test("una página nueva no mueve lo que ya se veía", () => {
  for (const width of [366, 1030]) {
    const first = planBands(list(60, i => (i % 7 === 3 ? { score: 30 } : {})), width, false).bands;
    const both = planBands(list(120, i => (i % 7 === 3 ? { score: 30 } : {})), width, false).bands;
    assert.ok(first.length > 3);
    assert.deepEqual(both.slice(0, first.length), first);
  }
});

test("el orden del algoritmo se respeta: nadie salta más de unos lugares", () => {
  const order = keysOf(planBands(list(60, i => (i % 6 === 5 ? { score: 50 } : {})), 1030, true).bands).map(k => +k.slice(1));
  order.forEach((orig, at) => assert.ok(Math.abs(orig - at) <= 14, `${orig} quedó en ${at}`));
});

test("grande solo con muchas interacciones, y de a uno", () => {
  assert.ok(planBands(list(40), 366, true).bands.every(b => !b.big));
  const all = planBands(list(40, () => ({ score: 90 })), 366, true).bands;
  const at = all.flatMap((b, i) => (b.big ? [i] : []));
  assert.ok(at.length > 1);
  at.slice(1).forEach((v, i) => assert.ok(v - at[i] > BIG_EVERY));
});

test("la charla pesa más que los likes y lo viejo se achica", () => {
  const now = Date.parse("2026-12-26T12:00:00Z");
  const p = (h: number, likes: number, replies: number) => hotScore({ likes, replies, createdAt: new Date(now - h * 3.6e6).toISOString() }, now);
  assert.ok(p(1, 0, 6) > p(1, 10, 0));
  assert.ok(p(1, 18, 2) > HOT_AT);
  assert.ok(p(100, 18, 2) < HOT_AT);
  assert.ok(p(1, 3, 0) < HOT_AT);
});

test("la letra crece con poco texto y entra la palabra más larga", () => {
  assert.ok(fitFont("hola", 170) > fitFont("hola a todos los que me leen esta noche fría", 170));
  assert.ok(fitFont("supercalifragilis", 160) * 0.62 * 17 <= 160);
  assert.ok(fitFont("x".repeat(200), 160) >= 13);
});

test("fijado: a todo el ancho y primero", () => {
  const { bands } = planBands(list(12, i => (i === 0 ? { full: true } : {})), 1030, true);
  assert.deepEqual(bands[0].cols, [{ w: 1, rows: [{ keys: ["p0"] }] }]);
});

test("en la compu, dos posts cortos entran lado a lado en una columna ancha; en el celular no", () => {
  const items = list(40, i => ({ text: i % 3 ? "hola gente" : "hoy no me da la cabeza para nada más", media: undefined }));
  const pairs = (w: number) => planBands(items, w, true).bands.flatMap(b => b.cols.flatMap(c => c.rows)).filter(r => r.keys.length === 2);
  assert.ok(pairs(1030).length > 2);
  assert.ok(pairs(1030).every(r => r.split! > 0.3 && r.split! < 0.7));
  assert.equal(pairs(366).length, 0);
});
