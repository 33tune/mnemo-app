import { test } from "node:test";
import assert from "node:assert/strict";
import { BIG_EVERY, HOT_AT, columnsFor, fitFont, gapFor, sideFor, insetOf, guessHeight, hotScore, isThin, planBands, type GridItem, MAX_LINES, fillLines, firstLines, postRank, NEW_HOURS, wallRanks } from "@/lib/postGrid";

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
  order.forEach((orig, at) => assert.ok(Math.abs(orig - at) <= 15, `${orig} quedó en ${at}`));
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

test("fijado en un muro: arriba de todo aunque los reposts de abajo tengan más corazones; el fijado de otro no cuenta", () => {
  const now = Date.parse("2026-12-31T12:00:00Z");
  const posts = Array.from({ length: 30 }, (_, i) => ({ likes: i ? 5 : 0, replies: 0, pinned: i === 0, createdAt: new Date(now - (i ? i : 400) * 3.6e6).toISOString(), ...(i % 2 ? { repost: { id: `r${i}` } } : {}) }));
  for (const hot of [1, 2, 3]) for (const width of [220, 268, 368, 700, 1030, 1400]) for (const flush of [true, false]) {
    const all = posts.map((p, i) => (i === hot ? { ...p, likes: 300, pinned: true, repost: { id: "x" } } : p));
    const { bands } = planBands(wallRanks(all, now).map((r, i) => ({ key: `k${i}`, text: "un texto de prueba", ...r })), width, flush);
    assert.equal(bands[0].cols[0].rows[0].keys[0], "k0", `${hot} ${width}`);
    assert.equal(bands[0].cols[0].y ?? 0, 0);
    if (width < 600) assert.equal(bands[0].cols.length, 1);
    else assert.ok(bands[0].big === "k0" && bands[0].cols.length > 1);
    if (flush) assert.equal(new Set(bands.flatMap(b => b.cols.flatMap(c => c.rows.flatMap(r => r.keys)))).size, 30);
  }
});

test("en la compu, dos posts cortos entran lado a lado en una columna ancha; en el celular no", () => {
  const items = list(40, i => ({ text: i % 3 ? "hola gente" : "hoy no me da la cabeza para nada más", media: undefined }));
  const pairs = (w: number) => planBands(items, w, true).bands.flatMap(b => b.cols.flatMap(c => c.rows)).filter(r => r.keys.length === 2);
  // Con el aire de ahora (33 px) hace falta una pantalla ancha: en una más chica quedarían dos tiras.
  assert.ok(pairs(1900).length > 2);
  assert.ok(pairs(1900).every(r => r.split! > 0.3 && r.split! < 0.7));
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
    assert.ok(w(true) > w(false) * 1.12, `${width}: ${w(true)} / ${w(false)}`);
    const stars = planBands(Array.from({ length: 20 }, (_, i) => mk(i, i < 3 ? { star: true, mid: true, score: 54 } : {})), width, true).bands;
    assert.deepEqual(stars.slice(0, 3).map(b => b.big), ["k0", "k1", "k2"]);
  }
});

test("un título corto, sin foto y sin nadie respondiendo, nunca ocupa el lugar grande aunque tenga corazones", () => {
  // El caso real: 10 h, 7 corazones, 2 reposts, 0 respuestas, un renglón. Llegaba al corte y ocupaba media pantalla.
  const now = Date.parse("2026-12-28T01:00:00Z"), r = postRank({ likes: 7, replies: 0, reposts: 2, createdAt: new Date(now - 10 * 3.6e6).toISOString() }, false, now);
  assert.ok((r.score ?? 0) >= HOT_AT);
  const text = "Esta maldita adiccion (pequeño poema)";
  assert.equal(isThin(text, false, 0), true);
  assert.equal(isThin(text, true, 0), false);
  assert.equal(isThin(text, false, 3), false);
  assert.equal(isThin("hola que tal ".repeat(10), false, 0), false);
  for (const width of [366, 700, 1030, 1866]) {
    const go = (thin: boolean) => planBands(list(30, i => (i === 0 ? { text, media: undefined, ...r, thin } : {})), width, true).bands.some(b => b.big === "p0");
    assert.equal(go(true), false, `${width}`);
    assert.equal(go(false), true, `${width}`);
  }
});

test("las columnas terminan casi parejas sin estirar a nadie", () => {
  for (const width of [366, 1030, 1866]) {
    const items = list(60, i => (i % 9 === 4 ? { score: 40 } : {})), by = new Map(items.map(i => [i.key, i])), gap = gapFor(width);
    const holes = planBands(items, width, true).bands.slice(0, -2).filter(b => b.cols.length > 1).map(b => {
      const h = b.cols.map(c => { const w = c.w * (width - gap * (b.cols.length - 1)); return c.rows.reduce((s, x) => s + gap + Math.max(...x.keys.map((k, j) => guessHeight(by.get(k)!, x.keys.length > 1 ? (w - gap) * (j ? 1 - x.split! : x.split!) : w, b.big === k))), 0); });
      return (Math.max(...h) - Math.min(...h)) / Math.max(...h);
    });
    assert.ok(holes.reduce((a, b) => a + b, 0) / holes.length < 0.2, `${width}: ${holes.map(x => x.toFixed(2))}`);
  }
});

test("un post largo no deja huecos al lado: la columna se ensancha", () => {
  const long = [600, 31, 598, 41, 36, 77, 190, 71, 299, 29, 59, 51, 235, 405, 12, 17, 169, 6, 58, 515, 82, 592, 31, 75, 67, 34, 273, 60];
  for (const width of [1030, 1300, 1866]) {
    const items = list(84, i => ({ text: "hola que tal ".repeat(60).slice(0, long[i % long.length]).trim(), media: undefined, score: 0 })), by = new Map(items.map(i => [i.key, i])), gap = gapFor(width);
    const holes = planBands(items, width, true).bands.slice(0, -2).filter(b => b.cols.length > 1).map(b => {
      const h = b.cols.map(c => { const w = c.w * (width - gap * (b.cols.length - 1)); return c.rows.reduce((s, x) => s + gap + Math.max(...x.keys.map((k, j) => { const o = insetOf(k, w, width); return x.keys.length > 1 ? guessHeight(by.get(k)!, (w - gap) * (j ? 1 - x.split! : x.split!)) : guessHeight(by.get(k)!, w - o.l - o.r, b.big === k); })), c.y ?? 0); });
      return Math.max(...b.cols.map((c, i) => (Math.max(...h) - h[i]) / Math.max(1, c.rows.length - 1)));
    });
    assert.ok(holes.reduce((a, b) => a + b, 0) / holes.length < 40, `${width}: ${holes.map(Math.round)}`);
  }
});

test("la página midió un post: se reparte con su alto de verdad, y lo que ya estaba queda igual", () => {
  const items = list(60), a = planBands(items, 1300, false).bands, from = a[2].cols.flatMap(c => c.rows.flatMap(r => r.keys));
  assert.equal(guessHeight({ ...items[0], off: 50 }, 200), guessHeight(items[0], 200) + 50);
  const late = new Set(a.slice(3).flatMap(b => b.cols.flatMap(c => c.rows.flatMap(r => r.keys))));
  const b = planBands([...items, ...list(20).map(x => ({ ...x, key: `${x.key}-2` }))], 1300, false).bands;
  assert.ok(from.length && late.size);
  assert.deepEqual(b.slice(0, a.length), a);
});

test("el aire: poco en un muro chico, 13 en el celular, unos 20 a la vista en la compu; los costados no cambian el ancho dos veces", () => {
  assert.deepEqual([240, 378, 700, 1030, 1900].map(gapFor), [7, 13, 14, 14, 14]);
  // Lo que se ve entre dos piezas = la separación + lo que cada una se corre: 20 en promedio, nunca mucho más.
  const seen = Array.from({ length: 200 }, (_, i) => gapFor(1600) + insetOf(`a${i}`, 280, 1600).r + insetOf(`b${i}`, 280, 1600).l);
  const mean = seen.reduce((a, b) => a + b, 0) / seen.length;
  assert.ok(mean > 17 && mean < 22, `${mean}`);
  assert.ok(Math.max(...seen) < 41);
  assert.deepEqual([240, 378, 1900].map(sideFor), [0, 5, 15]);
  assert.equal(insetOf("a", 160, 240).l + insetOf("a", 160, 240).r, 0);
  for (let i = 0; i < 40; i++) { const o = insetOf(`k${i}`, 160, 378); assert.ok(o.l >= 0 && o.r >= 0 && o.l + o.r <= 14); }
});

test("cards entre los posts: chiquitas, una por banda (dos en una pantalla ancha, en columnas distintas) y sin amontonarse al final", () => {
  for (const width of [366, 760, 1100, 1386, 1880]) {
    const items: GridItem[] = [];
    for (let i = 0; i < 80; i++) {
      items.push({ key: `p${i}`, text: "palabra ".repeat(1 + (i * 7) % 23), score: i % 5 });
      if (i >= 3 && (i - 3) % 6 === 0) items.push({ key: `card:${i}`, media: "image", photo: "full", ratio: 1.25, thin: true, cap: 260 });
    }
    const { bands } = planBands(items, width, true), isCard = (k: string) => k.startsWith("card"), most = width > 600 ? 2 : 1;
    assert.equal(new Set(bands.flatMap(b => b.cols.flatMap(c => c.rows.flatMap(r => r.keys)))).size, items.length);
    const wide: number[] = [];
    let alone = 0;
    for (const b of bands) {
      const by = b.cols.map(c => c.rows.flatMap(r => r.keys).filter(isCard).length);
      assert.ok(by.reduce((a, n) => a + n, 0) <= most && by.every(n => n <= 1), `${width}: ${by}`);
      if (b.cols.every(c => c.rows.every(r => r.keys.every(isCard)))) alone++;
      else b.cols.forEach((c, i) => { if (by[i]) wide.push(c.w * width); });
    }
    assert.ok(alone <= 1, `${width}: ${alone} solas`);
    assert.ok(wide.filter(w => w > 340).length <= Math.ceil(wide.length / 4), `${width}: ${wide.map(Math.round)}`);
  }
});
