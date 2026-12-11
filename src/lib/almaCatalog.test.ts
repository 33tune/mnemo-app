// Alma (2026-12-11): el catálogo de la app y el de la base (migración) dicen lo mismo, y cada pieza tiene imagen.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ALMA_LOGROS, ALMA_ROLES, layerLabel, logroImg, roleImg } from "./almaCatalog";
import { EN } from "./i18n/en";

const root = process.cwd();
const sql = readFileSync(join(root, "supabase/migrations/20261211120000_alma.sql"), "utf8");
const rows = new Map([...sql.matchAll(/\('([a-z0-9-]+)', '(role|logro)', (?:'\w+'|null), '(\w+)', '(\w+)', (\d+), \d+\)/g)]
  .map(m => [m[1], { kind: m[2], rarity: m[3], metric: m[4], need: Number(m[5]) }]));

test("cada rol y logro está en la base con la misma métrica, cantidad y rareza", () => {
  assert.equal(rows.size, ALMA_ROLES.length + ALMA_LOGROS.length);
  for (const r of ALMA_ROLES) assert.deepEqual(rows.get(r.id), { kind: "role", rarity: r.rarity, metric: r.metric, need: r.need }, r.id);
  for (const l of ALMA_LOGROS) assert.deepEqual(rows.get(l.id), { kind: "logro", rarity: l.rarity, metric: l.metric, need: l.need }, l.id);
});

test("ids únicos entre roles y logros; cada métrica existe en _alma_metrics o en el cálculo", () => {
  const ids = [...ALMA_ROLES, ...ALMA_LOGROS].map(x => x.id);
  assert.equal(new Set(ids).size, ids.length);
  const derived = ["hype", "charm", "bond", "craft", "void", "layer", "lurk"];
  for (const x of [...ALMA_ROLES, ...ALMA_LOGROS]) assert.ok(derived.includes(x.metric) || sql.includes(`'${x.metric}', (`), `${x.id}: ${x.metric}`);
});

test("todas las imágenes existen (webp en public/alma)", () => {
  for (const r of ALMA_ROLES) assert.ok(existsSync(join(root, "public", roleImg(r.id))), r.id);
  for (const l of ALMA_LOGROS) assert.ok(existsSync(join(root, "public", logroImg(l.id))), l.id);
  assert.ok(existsSync(join(root, "public/alma/fx/static.webp")));
});

test("pistas y nombres de logros en el diccionario de inglés; Layer de 01 a 13", () => {
  for (const r of ALMA_ROLES) assert.ok(EN[r.hint], r.hint);
  for (const l of ALMA_LOGROS) { assert.ok(EN[l.hint], l.hint); if (!/^Layer|Cursed Tape|Torii/.test(l.name)) assert.ok(EN[l.name], l.name); }
  assert.equal(layerLabel(7), "07");
  assert.equal(layerLabel(99), "13");
  assert.equal(layerLabel(0), "01");
});
