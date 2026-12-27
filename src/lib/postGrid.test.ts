import { test } from "node:test";
import assert from "node:assert/strict";
import { BIG_EVERY, HOT_AT, columnsFor, fitFont, hotScore, planBands, type GridItem, MAX_LINES, fillLines, firstLines, postRank, NEW_HOURS, wallRanks } from "@/lib/postGrid";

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

test("un texto largo usa el lugar que le quedó a su pieza antes de decir «Leer más»", () => {
  assert.equal(firstLines(12), 12); // Por tres líneas no se corta.
  assert.equal(firstLines(13), MAX_LINES);
  assert.equal(fillLines(13, 9, 200, 21, 20), 13); // Sobraba lugar: entra todo.
  assert.equal(fillLines(40, 9, 200, 21, 20), 18); // No entra todo: hasta donde llegue.
  assert.equal(fillLines(40, 9, 5, 21, 20), 9);
  assert.equal(fillLines(10, 9, 3, 21, 20), 10); // La última línea entra donde estaba «Leer más».
});

test("un post nuevo sale mediano; con interacciones se agranda y sin ellas se achica", () => {
  const now = Date.parse("2026-12-27T12:00:00Z"), ago = (h: number) => new Date(now - h * 3.6e6).toISOString();
  const rank = (h: number, likes = 0, replies = 0, official = false) => { const r = postRank({ likes, replies, createdAt: ago(h) }, official, now); return (r.score ?? 0) >= HOT_AT ? "grande" : r.mid ? "mediano" : "chico"; };
  assert.equal(rank(0.1), "mediano");
  assert.equal(rank(NEW_HOURS + 1), "chico");
  assert.equal(rank(2, 5, 2), "grande"); // Se mueve rápido: crece antes.
  assert.equal(rank(20, 5, 2), "mediano");
  assert.equal(rank(20, 12, 5), "grande");
  assert.equal(rank(1, 0, 0, true), "grande"); // La cuenta oficial, sus primeros 3 días.
  assert.equal(rank(80, 0, 0, true), "chico");
});

test("en un muro va todo en grilla: ser nuevo o de la cuenta oficial no agranda, y crece solo el que se destaca", () => {
  const now = Date.parse("2026-12-27T12:00:00Z");
  const wall = (n: number, replies: (i: number) => number) => Array.from({ length: n }, (_, i) => ({ likes: 8, replies: replies(i), createdAt: new Date(now - i * 1.2e6).toISOString() }));
  const plan = (posts: ReturnType<typeof wall>, width: number) => planBands(wallRanks(posts, now).map((r, i) => ({ key: `k${i}`, text: "un título de prueba", ...r })), width, true).bands;
  for (const width of [268, 368, 700]) {
    const same = plan(wall(12, () => 9), width); // Todos con muchas respuestas: ninguno se destaca.
    assert.ok(same.every(b => !b.big && b.cols.length > 1), `${width}`);
    assert.deepEqual(plan(wall(12, i => (i === 1 ? 60 : 1)), width).filter(b => b.big).map(b => b.big), ["k1"]);
  }
});

test("los medianos van en los lugares anchos y los de la cuenta oficial no esperan turno", () => {
  const mk = (i: number, o: object = {}): GridItem => ({ key: `k${i}`, text: "un texto cualquiera para probar", score: 0, ...o });
  for (const width of [390, 700, 1000, 1400]) {
    const items = Array.from({ length: 40 }, (_, i) => mk(i, { mid: i % 2 === 0 })), { bands } = planBands(items, width, true);
    const w = (mid: boolean) => { const l = bands.flatMap(b => b.cols.flatMap(c => c.rows.flatMap(r => r.keys.map(k => ({ k, w: c.w / r.keys.length }))))).filter(x => !!items.find(i => i.key === x.k)!.mid === mid); return l.reduce((n, x) => n + x.w, 0) / l.length; };
    assert.equal(bands.flatMap(b => b.cols.flatMap(c => c.rows.flatMap(r => r.keys))).length, 40);
    assert.ok(w(true) > w(false) * 1.15, `${width}: ${w(true)} / ${w(false)}`);
    const stars = planBands(Array.from({ length: 20 }, (_, i) => mk(i, i < 3 ? { star: true, mid: true, score: 54 } : {})), width, true).bands;
    assert.deepEqual(stars.slice(0, 3).map(b => b.big), ["k0", "k1", "k2"]);
  }
});
