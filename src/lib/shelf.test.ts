import { test } from "node:test";
import assert from "node:assert/strict";
import { MAX_PER_KIND, addItem, cleanShelf, highlights, makeTop, removeItem, type ShelfItem } from "./shelf";

const it = (k: ShelfItem["k"], id: string, extra: Partial<ShelfItem> = {}): ShelfItem => ({ k, s: "al", id, t: `T ${id}`, ...extra });

test("cleanShelf keeps only known, safe fields and allowed image hosts", () => {
  const sh = cleanShelf({ items: [
    { k: "anime", s: "al", id: "1", t: "  Cowboy   Bebop ", y: 1998, img: "https://s4.anilist.co/file/x.jpg", evil: 1 },
    { k: "anime", s: "al", id: "2", t: "Eva", img: "https://evil.example.com/pixel.gif" },
    { k: "anime", s: "al", id: "3", t: "Http", img: "http://s4.anilist.co/x.jpg" },
    { k: "movie", s: "itu", id: "9", t: "Apple", img: "https://is3-ssl.mzstatic.com/image/a.jpg" },
    { k: "nope", s: "al", id: "4", t: "x" }, { k: "book", s: "ol", id: "", t: "sin id" },
  ] });
  assert.deepEqual(sh?.items[0], { k: "anime", s: "al", id: "1", t: "Cowboy Bebop", y: 1998, img: "https://s4.anilist.co/file/x.jpg" });
  assert.equal(sh?.items[1].img, undefined, "a host outside the list is dropped");
  assert.equal(sh?.items[2].img, undefined, "only https");
  assert.equal(sh?.items[3].img, "https://is3-ssl.mzstatic.com/image/a.jpg");
  assert.equal(sh?.items.length, 4);
  assert.equal(cleanShelf({ items: [] }), undefined);
  assert.equal(cleanShelf("x"), undefined);
});

test("cleanShelf: no repeats and at most 6 per category", () => {
  const many = Array.from({ length: 9 }, (_, i) => it("game", String(i)));
  const sh = cleanShelf({ items: [...many, it("game", "0"), it("book", "b")] });
  assert.equal(sh?.items.filter(x => x.k === "game").length, MAX_PER_KIND);
  assert.equal(sh?.items.filter(x => x.k === "book").length, 1);
});

test("add / remove / favorite", () => {
  let sh = addItem(undefined, it("game", "a"))!;
  sh = addItem(sh, it("book", "b"))!;
  sh = addItem(sh, it("game", "c"))!;
  assert.equal(addItem(sh, it("game", "a")), sh, "already there: unchanged");
  sh = makeTop(sh, it("game", "c"))!;
  assert.deepEqual(sh.items.map(x => x.id), ["c", "a", "b"]);
  assert.deepEqual(highlights(sh, 2).map(x => x.id), ["c", "b"], "each category's favorite first");
  let full = { items: Array.from({ length: MAX_PER_KIND }, (_, i) => it("anime", String(i))) };
  assert.equal(addItem(full, it("anime", "x")), null, "a full category takes nothing");
  full = removeItem(full, it("anime", "0"))!;
  assert.equal(full.items.length, MAX_PER_KIND - 1);
  assert.equal(removeItem({ items: [it("show", "s")] }, it("show", "s")), undefined);
});
