import { test } from "node:test";
import assert from "node:assert/strict";
import { variantName, variantsToMake, variantUrl, variantFallback, variantOriginal, isVariantName, bucketName } from "./thumbVariants";

const SB = "https://abc.supabase.co";
const ORIG = `${SB}/storage/v1/object/public/canvas-assets/u1/1111-aaaa.webp`;

test("variant names and URLs", () => {
  assert.equal(variantName("u1/x.png", 400, true), "u1/x.png.v1a400.webp");
  assert.ok(isVariantName("u1/x.png.v1s240.webp") && !isVariantName("u1/x.png"));
  const all = variantsToMake("u1/x.png");
  assert.deepEqual(all.map(v => v.name), ["u1/x.png.v1a400.webp", "u1/x.png.v1a960.webp", "u1/x.png.v1s240.webp"]);
  assert.equal(bucketName(ORIG, SB), "u1/1111-aaaa.webp");
  const v = variantUrl(ORIG, 640, true, SB)!;
  assert.equal(v, `${SB}/storage/v1/object/public/canvas-assets/u1/1111-aaaa.webp.v1a640.webp`);
  assert.equal(variantUrl(v, 640, true, SB), null);                  // never a copy of a copy
  assert.equal(variantUrl("https://other.com/a.png", 640, true, SB), null);
  assert.equal(variantUrl(`${SB}/storage/v1/object/public/canvas-assets/u1/song.mp3`, 640, true, SB), null);
  assert.equal(variantFallback(v, SB), `/api/thumb?anim=1&w=640&u=${encodeURIComponent(ORIG)}`);
  assert.equal(variantFallback(variantUrl(ORIG, 240, false, SB)!, SB), `/api/thumb?w=240&u=${encodeURIComponent(ORIG)}`);
  assert.equal(variantOriginal(v, SB), ORIG);
  assert.equal(variantOriginal(ORIG, SB), ORIG);
});

test("missing-copy memory: expired entries go, newest kept", async () => {
  const { pruneMissing, isMissing } = await import("./thumbMissing");
  const s = { a: 50, b: 200, c: 300, d: 400 };
  assert.deepEqual(pruneMissing(s, 100), { d: 400, c: 300, b: 200 });
  assert.deepEqual(Object.keys(pruneMissing(s, 100, 2)), ["d", "c"]);
  assert.equal(isMissing("u1/x.png.v1s240.webp"), false); // never on the server
});
