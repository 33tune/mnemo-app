/** Alma v2: el catálogo de la app y el de la base (`_alma_cfg()` en la migración) tienen que ser iguales. */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { ALMA_CFG, CARDS, ECO_LINES, MOODS, PLACES, POWERS, SECRETS, STATS, TITLES, ecoLine, layerLabel, nextInTree } from "./almaGame";
import { EN } from "./i18n/en";

const root = path.resolve(__dirname, "../..");
const sql = fs.readFileSync(path.join(root, "supabase/migrations/20261211200000_alma_stats.sql"), "utf8");

test("el JSON de _alma_cfg() es igual a ALMA_CFG", () => {
  const m = sql.match(/select '(\{.*\})'::jsonb/);
  assert.ok(m, "no encontré _alma_cfg() en la migración");
  assert.deepEqual(JSON.parse(m[1]), JSON.parse(JSON.stringify(ALMA_CFG)));
});

test("cada stat: 6 títulos con 2 bifurcaciones, 8 poderes que existen", () => {
  const titles = new Set(TITLES.map(t => t.id));
  const powers = new Set(POWERS.map(p => p.id));
  for (const s of STATS) {
    const tree = ALMA_CFG.trees[s.id];
    const ids = Object.values(tree).flat();
    assert.equal(ids.length, 8, s.id);
    assert.equal(Object.values(tree).filter(x => x.length === 2).length, 2, s.id);
    for (const id of ids) assert.ok(titles.has(id), `${s.id}: ${id}`);
    assert.equal(ALMA_CFG.powers[s.id].length, ALMA_CFG.powerAt.length, s.id);
    for (const p of ALMA_CFG.powers[s.id]) assert.ok(powers.has(p), `${s.id}: ${p}`);
  }
  for (const id of ALMA_CFG.allPowers) assert.ok(powers.has(id), id);
  assert.equal(ALMA_CFG.need.length, PLACES.length - 1);
  assert.deepEqual(Object.keys(ALMA_CFG.cards).sort(), CARDS.map(c => c.id).sort());
  assert.deepEqual(ALMA_CFG.secrets, SECRETS.map(s => s.id));
});

test("todas las imágenes existen", () => {
  const pub = (rel: string) => fs.existsSync(path.join(root, "public", rel));
  for (const t of TITLES) assert.ok(pub(`alma/roles/${t.id}.webp`), t.id);
  for (const p of POWERS) assert.ok(pub(`alma/${p.img}.webp`), p.id);
  for (const p of PLACES) assert.ok(pub(`alma/places/${p.id}.webp`), p.id);
  for (const m of MOODS) assert.ok(pub(`alma/mask/${m}.webp`), m);
  for (const c of ["common", "rare", "epic", "legendary"]) assert.ok(pub(`alma/cards/card-${c}.webp`), c);
});

test("textos en inglés", () => {
  for (const s of STATS) { assert.ok(EN[s.desc], s.desc); assert.ok(EN[s.tip], s.tip); }
  for (const p of POWERS) assert.ok(EN[p.desc], p.desc);
  for (const c of CARDS) { assert.ok(EN[c.name], c.name); assert.ok(EN[c.desc], c.desc); }
  for (const p of PLACES) assert.ok(EN[p.name], p.name);
  for (const l of Object.values(ECO_LINES).flat()) assert.ok(EN[l], l);
});

test("ayudas", () => {
  assert.equal(layerLabel(4), "04");
  assert.equal(layerLabel(99), "13");
  assert.deepEqual(nextInTree("void", 3), { layer: 6, ids: ["wifi-phantom", "static-saint"] });
  assert.equal(nextInTree("void", 13), null);
  assert.equal(typeof ecoLine("calm", 5), "string");
});
