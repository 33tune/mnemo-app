import { test } from "node:test";
import assert from "node:assert/strict";
import { variantName, variantsToMake, variantUrl, variantFallback, variantOriginal, isVariantName, bucketName } from "./thumbVariants";

const SB = "https://abc.supabase.co";
const ORIG = `${SB}/storage/v1/object/public/canvas-assets/u1/1111-aaaa.webp`;

test("variant names and URLs", () => {
  assert.equal(variantName("u1/x.png", 400, true), "u1/x.png.v1a400.webp");
  assert.ok(isVariantName("u1/x.png.v1s240.webp") && !isVariantName("u1/x.png"));
  const all = variantsToMake("u1/x.png");
  assert.equal(all.length, 8);
  assert.equal(all[all.length - 1].name, "u1/x.png.v1a160.webp");   // the marker copy goes last
  assert.equal(new Set(all.map(v => v.name)).size, 8);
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
