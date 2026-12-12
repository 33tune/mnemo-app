/** Alma v4: catálogo, imágenes, textos en inglés y el dibujo de la huella. */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { GROUPS, STATS, TITLES, describeAlma, soulPath } from "./almaGame";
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
});

test("la huella y la descripción", () => {
  assert.match(soulPath(null, 50, 60, 60), /^M[\d.,-]+(L[\d.,-]+){13}Z$/);
  const d = describeAlma({ blogger: 80, replier: 10, friendly: 30, explorer: 5, reach: 10, resonance: 60, buzz: 20 });
  assert.equal(d.lead, "Blogger · Resonance");
  assert.equal(d.text, "Escribe mucho y lo que publica resuena.");
  assert.equal(describeAlma(null).lead, "Alma tranquila");
});
