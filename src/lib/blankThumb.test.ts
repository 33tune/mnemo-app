import test from "node:test";
import assert from "node:assert/strict";
import { LOOK_H, LOOK_W, checkedV, inked, isChecked, isPlain } from "./blankThumb";

const paint = (f: (x: number, y: number) => number) => {
  const px = new Uint8ClampedArray(LOOK_W * LOOK_H * 4);
  for (let y = 0; y < LOOK_H; y++) for (let x = 0; x < LOOK_W; x++) { const v = f(x, y), i = (y * LOOK_W + x) * 4; px[i] = px[i + 1] = px[i + 2] = v; px[i + 3] = 255; }
  return px;
};
test("only a background is empty; a card with a photo and letters is not", () => {
  assert.equal(isPlain(paint(() => 10)), true);
  assert.equal(isPlain(paint((x, y) => x + y)), true, "a soft gradient");
  assert.equal(isPlain(paint((x, y) => (x > 9 && x < 38 && y > 14 && y < 44 && (x + y) % 3 ? 220 : 12))), false);
});
test("a capture with nothing drawn", () => {
  assert.equal(inked(new Uint8ClampedArray(400)), 0);
  assert.equal(inked(paint(() => 0)), 1);
});
test("the address says the picture was looked at, and the database still takes it", () => {
  const v = `https://a.supabase.co/x/explore-thumb.jpg?v=${checkedV()}`;
  assert.ok(isChecked(v)); assert.match(v, /\?v=[0-9]+$/);
  assert.equal(isChecked("https://a.supabase.co/x/explore-thumb.jpg?v=1766900000000"), false);
});
