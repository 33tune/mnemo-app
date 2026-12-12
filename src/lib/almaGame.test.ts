/** Alma v4: catálogo, imágenes, textos en inglés y el dibujo de la huella. */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { GROUPS, STATS, TIERS, TITLES, VIBE, describeAlma } from "./almaGame";
import { EN } from "./i18n/en";

const root = path.resolve(__dirname, "../..");

test("títulos únicos y con imagen", () => {
  const ids = TITLES.map(t => t.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) assert.ok(fs.existsSync(path.join(root, "public/alma/roles", `${id}.webp`)), id);
});

test("textos en inglés", () => {
  for (const s of STATS) assert.ok(EN[s.desc], s.desc);
  for (const g of GROUPS) assert.ok(EN[g.desc], g.desc);
  for (const t of TITLES) assert.ok(EN[t.how], t.how);
  for (const t of Object.values(TIERS)) assert.ok(EN[t], t);
  assert.ok(EN[VIBE.desc]);
});

test("la descripción", () => {
  const d = describeAlma({ vibe: 60, blogger: 80, replier: 10, friendly: 30, explorer: 5, reach: 10, resonance: 60, buzz: 20 });
  assert.equal(d.lead, "Blogger · Resonance");
  assert.equal(d.text, "Escribe mucho y lo que publica resuena.");
  assert.equal(describeAlma({ vibe: 3, blogger: 0, replier: 0, friendly: 0, explorer: 0, reach: 0, resonance: 0, buzz: 0 }).lead, "Alma en silencio");
  assert.equal(describeAlma({ vibe: 40, blogger: 30, replier: 30, friendly: 30, explorer: 20, reach: 40, resonance: 40, buzz: 40 }).lead, "Alma tranquila");
});

test("las metas de los títulos coinciden con la base", () => {
  const sql = fs.readFileSync(path.join(root, "supabase/migrations/20261212060000_alma_v5_vibe.sql"), "utf8");
  const m = sql.match(/_alma5_needs\(\) returns jsonb[^']*'(\{[^']+\})'/);
  assert.ok(m);
  const needs = JSON.parse(m![1]) as Record<string, number>;
  for (const t of TITLES) if (t.id !== "afterglow") assert.equal(needs[t.id] ?? 1, t.need ?? 1, t.id);
  for (const t of [1, 2, 3, 4]) assert.ok(TITLES.some(x => x.tier === t));
});
