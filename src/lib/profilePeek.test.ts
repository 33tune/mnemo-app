import { test } from "node:test";
import assert from "node:assert/strict";
import { socialFromQuery, socialPath, stripSocialQuery } from "./socialRoute";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { RESERVED_HANDLES } from "./handles";
import { bridgeBack, isPlainClick, peekClick, peekRoomHref, peekWallHref, registerPeekHost } from "./profilePeek";

const click = (o: Partial<{ button: number; metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; altKey: boolean; defaultPrevented: boolean }> = {}) => {
  let prevented = false;
  return { e: { button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, defaultPrevented: false, ...o, preventDefault: () => { prevented = true; } }, prevented: () => prevented };
};

test("puentes: solo un clic izquierdo sin teclas abre la vista previa", () => {
  assert.equal(isPlainClick(click().e), true);
  for (const o of [{ metaKey: true }, { ctrlKey: true }, { shiftKey: true }, { altKey: true }, { button: 1 }, { defaultPrevented: true }]) assert.equal(isPlainClick(click(o).e), false);
});

test("puentes: sin anfitrión (perfil ajeno, landing) el enlace sigue siendo un enlace", () => {
  (globalThis as { window?: unknown }).window = { dispatchEvent: () => true };
  (globalThis as { CustomEvent?: unknown }).CustomEvent = class { constructor(public type: string, public init: unknown) {} };
  const a = click();
  assert.equal(peekClick(a.e, { handle: "nico" }), false);
  assert.equal(a.prevented(), false);
  const off = registerPeekHost();
  const b = click();
  assert.equal(peekClick(b.e, { handle: "nico" }), true);
  assert.equal(b.prevented(), true);
  // A strange handle never opens anything.
  assert.equal(peekClick(click().e, { handle: "../x" }), false);
  // ⌘-clic: a new tab, as always.
  assert.equal(peekClick(click({ metaKey: true }).e, { handle: "nico" }), false);
  off();
  assert.equal(peekClick(click().e, { handle: "nico" }), false);
});

test("puentes: Ver su sala y Escribir en su muro", () => {
  assert.equal(peekRoomHref("nico"), "/nico");
  assert.equal(peekWallHref("nico"), "/nico?muro=1");
});

test("«‹ Feed»: queda hasta volver a esa vista", () => {
  assert.equal(bridgeBack("feed", "explorar"), "feed");
  assert.equal(bridgeBack("feed", "feed"), null);
  assert.equal(bridgeBack(null, "explorar"), null);
});

test("rutas de Social: /social, /social/explorar?tab=…, /social/salas/:id", () => {
  assert.deepEqual(socialFromQuery("?social=feed"), { view: "feed" });
  assert.deepEqual(socialFromQuery("?social=explorar&tab=holo"), { view: "explorar", tab: "holo" });
  assert.deepEqual(socialFromQuery("?social=explorar&tab=nada"), { view: "explorar" });
  assert.deepEqual(socialFromQuery("?social=salas&sala=abc"), { view: "salas" });
  assert.equal(socialFromQuery("?muro=1&tab=news"), null);
  assert.equal(socialFromQuery("?social=admin"), null);
  // ?sala and ?k stay for the chat room; ?social and ?tab go.
  assert.equal(stripSocialQuery("?social=salas&sala=abc&k=xyz"), "?sala=abc&k=xyz");
  assert.equal(stripSocialQuery("?social=explorar&tab=holo"), "");
  assert.equal(stripSocialQuery("?muro=1"), "?muro=1");
  assert.equal(socialPath({ view: "explorar", tab: "vivo" }), "/social/explorar?tab=vivo");
  assert.equal(socialPath({ view: "salas", room: "abc" }), "/social/salas/abc");
  assert.equal(socialPath({ view: "feed" }), "/social");
});

test("rutas de Social: next.config las lleva a tu sala y nadie puede llamarse «social»", () => {
  const cfg = readFileSync(join(process.cwd(), "next.config.ts"), "utf8");
  for (const [from, to] of [["/social", "/dashboard?social=feed"], ["/social/explorar", "/dashboard?social=explorar"], ["/social/salas", "/dashboard?social=salas"], ["/social/salas/:id", "/dashboard?social=salas&sala=:id"]])
    assert.ok(cfg.includes(`{ source: "${from}", destination: "${to}", permanent: false }`), from);
  assert.ok(RESERVED_HANDLES.has("social"));
});
