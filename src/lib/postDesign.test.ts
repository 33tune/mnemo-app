import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { proPartsOf, cleanFreeDesigns, addFreeDesign, designChoices, activeChoiceId, readDraft, FREE_DESIGNS_MAX, type FreeDesign } from "./postDesign";
import type { PostLook } from "./proCore";

const frame = { id: "t0", bg: { kind: "solid", a: "#000000" }, border: { style: "double", color: "#ffffff", w: 3 }, radius: 4, bar: "none", ink: "#ffffff" } as PostLook["frame"];

test("proPartsOf: caja, globo, blinkies y mascota en orden; nada si no hay", () => {
  assert.deepEqual(proPartsOf({}), []);
  assert.deepEqual(proPartsOf(undefined), []);
  const blink = { id: "b", kind: "blinkie", text: "x", font: "pixel", ink: "#000000", bg: { kind: "solid", a: "#ffffff" }, border: { style: "solid", color: "#000000" }, anim: "none" } as const;
  const look = { frame, box: { radius: 8 }, deco: { items: [blink], size: 1, place: "below" }, pets: [{ kind: "fox" }] } as PostLook;
  assert.deepEqual(proPartsOf(look), ["caja", "globo", "blinkies", "mascota"]);
  assert.deepEqual(proPartsOf({ box: {} }), [], "un globo vacío no es Pro");
});

test("cleanFreeDesigns: máx. 2, estilos limpios, nombres sin < > y de hasta 24", () => {
  const raw = [
    { id: "a", name: "<b>Rosa</b>", style: { font: "Pacifico", color: "#ff00aa", bogus: 1 } },
    { id: "bad id!", name: "", style: { color: "#00ff00" } },
    { id: "c", name: "Tercero", style: { color: "#0000ff" } },
  ];
  const out = cleanFreeDesigns(raw);
  assert.equal(out.length, FREE_DESIGNS_MAX);
  assert.deepEqual(out[0], { id: "a", name: "bRosa/b", style: { font: "Pacifico", color: "#ff00aa" } });
  assert.equal(out[1].name, "Diseño 2");
  assert.match(out[1].id, /^d\d$/);
  assert.deepEqual(cleanFreeDesigns("x"), []);
  assert.deepEqual(cleanFreeDesigns([{ id: "e", style: {} }]), [], "sin estilo no se guarda");
});

test("addFreeDesign: reemplaza por id y no deja pasar un tercero", () => {
  const one: FreeDesign[] = [{ id: "a", name: "A", style: { color: "#ffffff" } }];
  const two = addFreeDesign(one, { id: "b", name: "B", style: { color: "#000000" } })!;
  assert.equal(two.length, 2);
  assert.equal(addFreeDesign(two, { id: "c", name: "C", style: { color: "#111111" } }), null);
  const edited = addFreeDesign(two, { id: "a", name: "A2", style: { color: "#222222" } })!;
  assert.equal(edited[0].name, "A2");
});

test("designChoices: gratis ve Sin diseño + sus 2; plantillas siempre con candado", () => {
  const free: FreeDesign[] = [{ id: "a", name: "Rosa", style: { color: "#ff00aa" } }];
  const tpl = [{ name: "Gótico", bg: { kind: "solid", a: "#000000" }, border: { style: "double", color: "#ffffff", w: 3 }, radius: 4, bar: "none", ink: "#ffffff" }] as never;
  const f = designChoices({ isPro: false, prefs: null, free, templates: tpl });
  assert.deepEqual(f.mine.map(c => [c.id, c.pro]), [["plain", false], ["f:a", false]]);
  assert.deepEqual(f.templates.map(c => [c.id, c.name, c.pro]), [["t0", "Gótico", true]]);
  const p = designChoices({ isPro: true, prefs: { presets: [{ id: "x", name: "Mío", look: { frame, style: { color: "#ffffff" } } }] }, free, templates: tpl });
  assert.deepEqual(p.mine.map(c => c.id), ["plain", "p:x"], "el Pro usa sus presets, no los gratis");
  assert.deepEqual(p.mine[1].style, { color: "#ffffff" });
  assert.equal(p.mine[1].look.style, undefined, "el estilo va aparte del look");
});

test("activeChoiceId: marca el diseño puesto", () => {
  const free: FreeDesign[] = [{ id: "a", name: "Rosa", style: { color: "#ff00aa" } }];
  assert.equal(activeChoiceId({ isPro: false, prefs: null, free, style: { color: "#ff00aa" } }), "f:a");
  assert.equal(activeChoiceId({ isPro: false, prefs: null, free, style: {} }), "plain");
  assert.equal(activeChoiceId({ isPro: false, prefs: null, free, style: { color: "#123456" } }), null);
  assert.equal(activeChoiceId({ isPro: true, prefs: { look: { frame }, active: "x", presets: [{ id: "x", name: "M", look: { frame } }] }, free: [], style: {} }), "p:x");
  assert.equal(activeChoiceId({ isPro: true, prefs: { look: { frame } }, free: [], style: {} }), "t0");
  assert.equal(activeChoiceId({ isPro: true, prefs: { plain: true, look: { frame } }, free: [], style: {} }), "plain");
});

test("readDraft: solo borradores con algo Pro (o un estilo) y de menos de 14 días", () => {
  const now = Date.parse("2026-12-09T12:00:00Z");
  assert.equal(readDraft(null, now), null);
  assert.equal(readDraft("{bad", now), null);
  assert.equal(readDraft(JSON.stringify({ look: {}, style: {}, at: now }), now), null);
  assert.ok(readDraft(JSON.stringify({ look: {}, style: { color: "#ffffff" }, at: now }), now), "Premium: solo el estilo");
  assert.ok(readDraft(JSON.stringify({ look: { frame }, style: { color: "#ffffff" }, at: now - 1000 }), now));
  assert.equal(readDraft(JSON.stringify({ look: { frame }, style: {}, at: now - 15 * 24 * 3600e3 }), now), null);
});

test("la base: set_post_designs (máx. 2) y set_post_style ya no pisa los diseños", () => {
  const sql = readFileSync("supabase/migrations/20261209120000_post_designs.sql", "utf8");
  assert.match(sql, /create or replace function public\.set_post_designs\(p jsonb\)/);
  assert.match(sql, /exit when i >= 2;/);
  assert.match(sql, /coalesce\(post_style, '\{\}'::jsonb\) \|\| jsonb_build_object\('last', s, 'recent', recent\)/);
  assert.match(sql, /grant execute on function public\.set_post_designs\(jsonb\) to authenticated/);
});
