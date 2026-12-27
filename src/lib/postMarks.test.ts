// Palabras marcadas (2026-12-27) y los estilos de un toque del publicador rápido.
import test from "node:test";
import assert from "node:assert/strict";
import { bits, cleanMarks, moveMarks, putMark, tidyMarked, wordAt, wornAt, MAX_MARKS, type PostMark } from "./postMarks";
import { addWorn, parseWorn, quickStyles, wornKey, MAX_WORN, ROW } from "./postWorn";
import { artLook } from "./artBoxes";
import { FREE_BGS, FREE_COLORS, styleNeedsPremium } from "./wall";

const say = (text: string, m: PostMark[]) => bits(text, m).map(b => (b.m ? `[${b.t}${b.m.b ? "+" : ""}${b.m.c ? `c${b.m.c[1]}` : ""}${b.m.h ? `h${b.m.h[1]}` : ""}]` : b.t)).join("");
const T = "hola que tal vos";

test("marcar: grande, color y resaltado se suman, se sacan y no se pisan", () => {
  let m = putMark([], 5, 8, { b: 1 });
  assert.equal(say(T, m), "hola [que+] tal vos");
  m = putMark(m, 0, 12, { c: "#A00000" });
  assert.equal(say(T, m), "[hola ca][que+ca][ talca] vos");
  assert.deepEqual(wornAt(m, 0, 12), { c: "#a00000" });
  assert.deepEqual(wornAt(m, 5, 8), { b: 1, c: "#a00000" });
  assert.deepEqual(wornAt(m, 5, 16), {});
  m = putMark(m, 6, 7, { h: "#f00000" });
  assert.equal(say(T, m), "[hola ca][q+ca][u+cahf][e+ca][ talca] vos");
  m = putMark(m, 0, T.length, { c: undefined, h: undefined });
  assert.equal(say(T, m), "hola [que+] tal vos");
  assert.deepEqual(putMark(m, 0, T.length, { b: undefined }), []);
  assert.equal(say(T, putMark(putMark([], 0, 4, { b: 1 }), 4, 8, { b: 1 })), "[hola que+] tal vos");
});

test("escribir: la marca sigue a su palabra y no se contagia después del espacio", () => {
  const big = putMark([], 5, 8, { b: 1 });
  const type = (was: string, now: string, caret: number, m = big) => say(now, moveMarks(m, was, now, caret));
  assert.equal(type(T, "ey hola que tal vos", 3), "ey hola [que+] tal vos");
  assert.equal(type(T, "hola ques tal vos", 9), "hola [ques+] tal vos");
  assert.equal(type(T, "hola que  tal vos", 9), "hola [que+]  tal vos");
  assert.equal(type(T, "hola qe tal vos", 6), "hola [qe+] tal vos");
  assert.equal(type(T, "hola tal vos", 5), "hola tal vos");
  assert.equal(type(T, "", 0), "");
  assert.equal(type(T, "hola xque tal vos", 6), "hola x[que+] tal vos");
  assert.equal(type(T, "hola chau tal vos", 9), "hola [chau+] tal vos");
  // «aa» → «aaa»: which «a» is new depends on the caret.
  assert.equal(type("a aa", "a aaa", 3, [{ s: 3, e: 4, b: 1 }]), "a aa[a+]");
});

test("al publicar: sin espacios de más y cada marca en su lugar", () => {
  const raw = "  hola\n\n\n\nque tal  ", at = raw.indexOf("que");
  const r = tidyMarked(raw, putMark(putMark([], at, at + 3, { b: 1 }), 0, 4, { h: "#e8cf86" }));
  assert.equal(r.text, raw.replace(/\n{3,}/g, "\n\n").trim());
  assert.equal(say(r.text, r.marks), "[hohe]la\n\n[que+] tal");
  assert.deepEqual(tidyMarked("   ", [{ s: 0, e: 2, b: 1 }]), { text: "", marks: [] });
});

test("lo que llega de afuera: roto, encimado, afuera del texto o de más, no rompe nada", () => {
  for (const bad of [null, "x", {}, [null], [{ s: "0", e: 4, b: 1 }], [{ s: 5, e: 2, b: 1 }], [{ s: 0, e: 4 }], [{ s: 0, e: 4, c: "red;background:url(x)" }], [{ s: 90, e: 99, b: 1 }]]) assert.deepEqual(cleanMarks(bad, 10), []);
  assert.deepEqual(cleanMarks([{ s: -5, e: 99, b: true }, { s: 2, e: 6, c: "#ff0000" }], 10), [{ s: 0, e: 10, b: 1 }]);
  assert.ok(cleanMarks(Array.from({ length: 500 }, (_, i) => ({ s: i * 2, e: i * 2 + 1, b: 1 })), 2000).length <= MAX_MARKS);
  assert.equal(bits(T, cleanMarks([{ s: 2, e: 6, b: 1 }], T.length)).map(b => b.t).join(""), T);
});

test("la palabra del cursor", () => {
  const w = (at: number) => { const r = wordAt("hola que tal", at); return r && "hola que tal".slice(...r); };
  assert.deepEqual([0, 2, 4, 5, 8, 12].map(w), ["hola", "hola", "hola", "que", "que", "tal"]);
  assert.equal(wordAt("hola  ", 6)?.join(), "0,4");
  assert.equal(wordAt("   ", 2), null);
});

test("estilos de un toque: lo último usado primero, sin repetir, y nada que la cuenta no pueda publicar", () => {
  const theme = artLook("vampire"), font = { font: "Pacifico" }, pal = { bg: FREE_BGS[2], color: FREE_COLORS[1] };
  let worn = addWorn(addWorn([], { look: {}, style: font }), { look: theme, style: {} });
  worn = addWorn(worn, { look: {}, style: pal });
  assert.equal(addWorn(worn, { look: {}, style: font }).length, 3);
  assert.equal(addWorn(worn, { look: {}, style: {} }).length, 3);
  assert.deepEqual(parseWorn(JSON.stringify(worn)).map(wornKey), worn.map(wornKey));
  for (const bad of [null, "", "{", "3", "[null]"]) assert.deepEqual(parseWorn(bad), []);
  const row = (o: object) => quickStyles({ worn, saved: [], isPro: false, styleLocked: false, fxLocked: false, ...o });
  const pro = row({ isPro: true });
  assert.equal(pro[0].id, "plain");
  assert.equal(wornKey(pro[1]), wornKey({ look: {}, style: pal }));
  assert.equal(pro[2].look.frame?.art, "vampire");
  assert.equal(new Set(pro.map(wornKey)).size, pro.length);
  // Without Pro, what I wore with something Pro is not there; one theme to try is.
  assert.ok(row({}).every(q => q.look.frame?.art !== "vampire"));
  assert.equal(row({ worn: [] }).filter(q => q.look.frame).length, 1);
  const kept = row({ isPro: true, saved: [{ id: "k", look: theme, style: {} }] });
  assert.equal(kept[1].saved, "k", "lo guardado va primero");
  assert.ok(row({ styleLocked: true }).every(q => q.look.frame || !styleNeedsPremium(q.style)));
  for (const r of [pro, row({}), row({ styleLocked: true }), row({ worn: [] })]) assert.equal(r.length, ROW);
  let many = worn;
  for (let i = 0; i < 20; i++) many = addWorn(many, { look: {}, style: { bg: `#0000${String(i + 10)}` } });
  assert.equal(many.length, MAX_WORN);
});
