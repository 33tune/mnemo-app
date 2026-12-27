// Las palabras marcadas: lo que la base deja a las cuentas gratis es lo mismo que ofrece la app.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { MAX_MARKS } from "./postMarks";
import { FREE_BGS, FREE_COLORS } from "./wall";

test("palabras marcadas: mismos colores y mismo tope en la app y en la base", () => {
  const sql = readFileSync("supabase/migrations/20261227120000_post_marks.sql", "utf8");
  const quoted = (l: string[]) => l.map(c => `'${c}'`).join(", ");
  assert.ok(sql.includes(`c not in (${quoted(FREE_COLORS)})`) && sql.includes(`h not in (${quoted(FREE_BGS)})`) && sql.includes(`limit ${MAX_MARKS} loop`));
});
