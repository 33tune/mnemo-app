import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import sharp, { type Sharp } from "sharp";
import { presign } from "../../supabase/functions/post-image/s3";
import { COPIES, fits, imageHead, nameOf } from "../../supabase/functions/post-image/imageHead";
import { BUDGET, POST_IMAGE_ERRORS, SIDES, lighter, postImageAt, postImageWhole } from "./postImages";

test("la firma es la del ejemplo oficial de Amazon S3", async () => {
  // docs.aws.amazon.com › Authenticating Requests: Using Query Parameters. The bucket goes in the host there.
  const url = await presign({ endpoint: "https://examplebucket.s3.amazonaws.com", bucket: "", keyId: "AKIAIOSFODNN7EXAMPLE", secret: "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY", region: "us-east-1" },
    { method: "GET", key: "test.txt", expires: 86400, now: new Date("2013-05-24T00:00:00.000Z") });
  assert.ok(url.startsWith("https://examplebucket.s3.amazonaws.com/test.txt?X-Amz-Algorithm=AWS4-HMAC-SHA256&"));
  assert.equal(new URL(url).searchParams.get("X-Amz-Signature"), "aeeed9bbccd4d02ee5c0109b86d86835f995330da4c265957d157751f604d404");
});

test("al subir se firman el tipo, el peso y que se escriba una sola vez", async () => {
  const s = { endpoint: "https://cuenta.r2.cloudflarestorage.com/", bucket: "fotos", keyId: "k", secret: "s" };
  const put = (n: string) => presign(s, { method: "PUT", key: "p/a.webp", headers: { "content-type": "image/webp", "if-none-match": "*", "content-length": n }, expires: 300, now: new Date(0) });
  const u = new URL(await put("10"));
  assert.equal(u.pathname, "/fotos/p/a.webp");
  assert.equal(u.searchParams.get("X-Amz-SignedHeaders"), "content-length;content-type;host;if-none-match");
  assert.notEqual(u.href, await put("11"));
});

const pic = (w: number, h: number, alpha = false) => sharp({ create: { width: w, height: h, channels: alpha ? 4 : 3, background: alpha ? { r: 9, g: 9, b: 9, alpha: 0.4 } : "#345" } });
const head = async (s: Sharp) => imageHead(new Uint8Array(await s.toBuffer()));

test("se reconoce qué es cada archivo y cuánto mide", async () => {
  assert.deepEqual(await head(pic(320, 50).webp()), { ext: "webp", w: 320, h: 50, animated: false });
  assert.deepEqual(await head(pic(321, 51).webp({ lossless: true })), { ext: "webp", w: 321, h: 51, animated: false });
  assert.deepEqual(await head(pic(33, 700, true).webp()), { ext: "webp", w: 33, h: 700, animated: false });
  assert.deepEqual(await head(pic(640, 7).jpeg()), { ext: "jpg", w: 640, h: 7, animated: false });
  assert.deepEqual(await head(pic(640, 7).jpeg({ progressive: true })), { ext: "jpg", w: 640, h: 7, animated: false });
  assert.deepEqual(await head(pic(64, 65, true).png()), { ext: "png", w: 64, h: 65, animated: false });
});

test("lo animado, lo que no es imagen y lo que no coincide no pasa", async () => {
  const frames = await Promise.all(["#f00", "#00f"].map(background => sharp({ create: { width: 10, height: 10, channels: 3, background } }).png().toBuffer()));
  const two = await sharp(frames, { join: { animated: true } }).webp({ loop: 0 }).toBuffer();
  const moving = imageHead(new Uint8Array(two));
  assert.equal(moving?.animated, true);
  assert.equal(fits(moving, "webp", "big", 100), false);
  const png = new Uint8Array(await pic(20, 20).png().toBuffer()), ac = new Uint8Array(png.length + 20);
  ac.set(png.slice(0, 33)); ac.set([0, 0, 0, 8, 0x61, 0x63, 0x54, 0x4c], 33); ac.set(png.slice(33), 53);
  assert.equal(imageHead(ac)?.animated, true);
  for (const junk of ["", "<html>", "GIF89a.........................", "RIFF....WEBP", "\x89PNG\r\n\x1a\n"]) assert.equal(imageHead(new TextEncoder().encode(junk)), null);
  assert.equal(imageHead(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0])), null);
  const ok = imageHead(new Uint8Array(await pic(600, 400).webp().toBuffer()));
  assert.equal(fits(ok, "webp", "small", 9000), true);
  assert.equal(fits(ok, "jpg", "small", 9000), false);
  assert.equal(fits(ok, "webp", "small", COPIES.small.bytes + 1), false);
  assert.equal(fits(ok, "webp", "small", NaN), false);
  assert.equal(fits({ ...ok!, w: 5000 }, "webp", "big", 9000), false);
});

test("lo que hace el navegador entra en lo que acepta la función, y las direcciones coinciden", () => {
  assert.ok(SIDES.big <= COPIES.big.side && SIDES.small <= COPIES.small.side);
  assert.ok(BUDGET.big * 1.5 < COPIES.big.bytes && BUDGET.small * 1.5 < COPIES.small.bytes);
  // Cada intento es igual o más liviano que el anterior, y el primero es el mejor.
  for (const png of [true, false]) { const l = lighter(png); assert.deepEqual(l[0], { q: 1, k: 1 }); assert.ok(l.every((x, i) => !i || (x.q <= l[i - 1].q && x.k <= l[i - 1].k) )); }
  const id = "3f2a1b4c-0000-4000-8000-123456789abc", base = "https://img.prueba", src = `${base}/${nameOf(id, "webp", "big")}`;
  assert.equal(postImageAt(src, 400, base), `${base}/${nameOf(id, "webp", "small")}`);
  assert.equal(postImageAt(src, 720, base), src);
  assert.equal(postImageWhole(postImageAt(src, 240, base)!), src);
  assert.equal(postImageAt("https://otro/p/x.webp", 400, base), null);
  assert.equal(postImageAt(src, 400, ""), null);
});

test("las reglas del moderador son las mismas en las dos funciones, y cada error tiene su texto", () => {
  const f = (n: string) => readFileSync(new URL(`../../supabase/functions/${n}/verdict.ts`, import.meta.url), "utf8");
  assert.equal(f("post-image"), f("moderate-images"));
  const code = readFileSync(new URL("../../supabase/functions/post-image/index.ts", import.meta.url), "utf8");
  for (const m of code.matchAll(/no\("(\w+)"\)/g)) if (m[1] !== "off") assert.ok(POST_IMAGE_ERRORS[m[1]], m[1]);
});
