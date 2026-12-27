import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { proPartsOf, cleanFreeDesigns, addFreeDesign, newDesigns, readDraft, FREE_DESIGNS_MAX, NEW_DESIGN, type FreeDesign } from "./postDesign";
import { cleanPrefs, newId, MAX_SAVED, type PostLook } from "./proCore";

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

test("empezar de nuevo: lo guardado antes no se muestra (ni se borra de Pro), lo nuevo sí, y solo 3", () => {
  const old: FreeDesign = { id: "a", name: "Rosa", style: { color: "#ff00aa" } }, now = { ...old, id: `${NEW_DESIGN}x1` };
  assert.deepEqual(newDesigns([old, now]), [now]);
  const look = { frame }, p = cleanPrefs({ presets: [{ id: "x", name: "Mío", look }], look, active: "x" });
  assert.equal(p.saved, undefined, "sin la clave = todavía no escribió con el nuevo");
  assert.equal(p.presets?.length, 1);
  const q = cleanPrefs({ ...p, saved: Array.from({ length: 5 }, (_, i) => ({ id: `s${i}`, name: "G", look })) });
  assert.equal(q.saved?.length, MAX_SAVED);
  assert.equal(q.presets?.length, 1);
  assert.equal(cleanPrefs({ saved: [{ id: newId(), name: "G", look }] }).saved?.length, 1, "el id que se le pone sobrevive a la limpieza");
  assert.deepEqual(cleanPrefs({ saved: [] }).saved, [], "vacío también cuenta");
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
