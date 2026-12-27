import { test } from "node:test";
import assert from "node:assert/strict";
import { MAX_IMAGES, boardForUpload, cleanMyBoard, isAuto, newId, thingsBoard, thingsOf, type Board } from "./myBoard";

const board = (id: string, n: number, at = 0): Board => ({ id, name: id, col: 0, pat: 0, font: 0, lay: "grid", at, imgs: Array.from({ length: n }, (_, i) => ({ id: `img${i}aaa`, src: "https://x.y/a.png", at: at + i })) });

test("subir desde el post: al board que usé último y tiene lugar; si no hay, uno nuevo; si están los 3 llenos, a ninguno", () => {
  assert.equal(boardForUpload([]), null);
  assert.equal((boardForUpload([board("viejo", 3, 10), board("nuevo", 2, 500)]) as Board).id, "nuevo");
  assert.equal((boardForUpload([board("viejo", 3, 10), board("lleno", MAX_IMAGES, 500)]) as Board).id, "viejo");
  assert.equal(boardForUpload([board("a", MAX_IMAGES), board("b", MAX_IMAGES)]), null);
  assert.equal(boardForUpload([board("a", MAX_IMAGES), board("b", MAX_IMAGES), board("c", MAX_IMAGES)]), false);
});

test("lo que se guarda sirve de adjunto: la base solo acepta bd:<board>-<imagen> en minúsculas", () => {
  for (let i = 0; i < 50; i++) assert.match(`bd:${newId()}-${newId()}`, /^bd:[a-z0-9]{6,24}-[a-z0-9]{6,24}$/);
  assert.equal(cleanMyBoard({ boards: [board("posts1", 2)] }).boards[0].imgs.length, 2);
});

test("«Mis cosas»: los stickers de la card y las imágenes de la sala, con la clave que acepta un post; nunca un board de verdad", () => {
  const url = "https://x.supabase.co/storage/v1/object/public/canvas-images/u1/a.png";
  const got = thingsOf("u1", { profiles: [{ stickers: [{ id: "s1", src: url }] }], images: [{ id: "i1", src: url.replace("a.png", "b.png"), width: 10, height: 10 }] });
  assert.ok(got.length >= 1);
  for (const m of got) { assert.equal(m.ref!.o, "u1"); assert.match(m.ref!.k, /^(st|im):/); }
  assert.deepEqual(thingsOf("u1", {}), []);
  assert.deepEqual(thingsOf("u1", { profiles: null, images: "roto" }), []);
  assert.ok(isAuto(thingsBoard(got).id));
  assert.equal(cleanMyBoard({ boards: [thingsBoard(got)] }).boards.some(b => isAuto(b.id)), false);
});
