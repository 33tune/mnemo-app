import { test } from "node:test";
import assert from "node:assert/strict";
import { fxPieces } from "./postFxPieces";

const join = (t: string, phone: boolean) => fxPieces(t, phone).map(p => p.t).join("");
const long = "hola a todas, este es un texto bastante largo\ncon dos renglones y una palabraextremadamentelarga 🦇🦇";

test("no letter is lost, on a computer or a phone", () => {
  for (const phone of [true, false]) for (const t of [long, "hola", "", "a\n\nb"]) assert.equal(join(t, phone), t);
});
test("a computer and short texts move letter by letter; a long text on a phone, by words", () => {
  assert.equal(fxPieces("hola", true).length, 4);
  assert.equal(fxPieces(long, false).length, Array.from(long).length);
  const n = fxPieces("palabra ".repeat(80), true).filter(p => p.move).length;
  assert.equal(n, 80);
});
test("line breaks stay on their own", () => {
  assert.ok(fxPieces(long, true).some(p => p.t === "\n" && !p.move));
});
