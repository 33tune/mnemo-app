import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { FREE_BGS, FREE_COLORS, contrast, freeStyleOf, withBoxColor } from "./wall";
import { BOX_TEMPLATES } from "@/components/pro/Look";
import { cleanBoxDesign } from "./proCore";

const sql = readFileSync("supabase/migrations/20261226130000_free_post_colors.sql", "utf8");
const inSql = (key: string) => [...new RegExp(`'${key}'\\) in \\(([^)]*)\\)`).exec(sql)![1].matchAll(/#[0-9a-f]{6}/g)].map(m => m[0]);

test("la paleta gratis es la misma en la app y en la base", () => {
  assert.deepEqual(inSql("bg"), FREE_BGS);
  assert.deepEqual(inSql("color"), FREE_COLORS);
});

test("gratis publica solo colores de la paleta", () => {
  assert.deepEqual(freeStyleOf({ bg: "#FFD60A", color: "#123456", font: "Impact", size: 18, fx: "glow" }), { bg: "#ffd60a" });
});

test("elegir un color de caja nunca deja letras que no se leen", () => {
  for (const bg of FREE_BGS) {
    for (const color of [undefined, ...FREE_COLORS]) assert.ok(contrast(withBoxColor({ color }, bg).color!, bg) >= 3, `${color} en ${bg}`);
    assert.ok(FREE_COLORS.filter(c => contrast(c, bg) >= 3).length >= 2, `pocas letras para ${bg}`);
  }
});

test("las cajas de plantilla pasan la limpieza sin cambiar (si no, se verían distintas al publicarlas)", () => {
  for (const { name, ...t } of BOX_TEMPLATES) assert.deepEqual(cleanBoxDesign({ ...t, id: "t1" }), { ...t, id: "t1" }, name);
});
