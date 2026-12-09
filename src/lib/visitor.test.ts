import { test } from "node:test";
import assert from "node:assert/strict";
import { loginHref, nextCardHandle, signupHref, visitorDockAction } from "./visitor";

test("perfil ajeno: Siguiente card sigue el orden de Explorar", () => {
  const items = [{ handle: "ana" }, { handle: "Beto" }, { handle: "caro" }];
  assert.equal(nextCardHandle(items, "ana"), "Beto");
  assert.equal(nextCardHandle(items, "@beto"), "caro");
  assert.equal(nextCardHandle(items, "caro"), null);
  // From a link (not in the list): the first one.
  assert.equal(nextCardHandle(items, "zoe"), "ana");
  assert.equal(nextCardHandle([{ handle: "zoe" }], "zoe"), null);
  assert.equal(nextCardHandle(null, "zoe"), null);
});

test("perfil ajeno: tu Dock — Feed / Explorar acá; lo demás te lleva a tu sala", () => {
  assert.deepEqual(visitorDockAction("social"), { panel: "feed" });
  assert.deepEqual(visitorDockAction("feed"), { panel: "feed" });
  assert.deepEqual(visitorDockAction("explorar"), { panel: "explorar" });
  assert.deepEqual(visitorDockAction("favoritos"), { panel: "explorar" });
  assert.deepEqual(visitorDockAction("inicio"), { href: "/dashboard" });
  assert.deepEqual(visitorDockAction("vos"), { href: "/dashboard" });
  assert.deepEqual(visitorDockAction("editar"), { href: "/dashboard?editar=1" });
  assert.deepEqual(visitorDockAction("muro"), { href: "/dashboard?muro=1" });
  assert.deepEqual(visitorDockAction("avisos"), { href: "/dashboard?muro=1&tab=news" });
  assert.deepEqual(visitorDockAction("salas"), { href: "/social/salas" });
});

test("perfil ajeno sin cuenta: Crear el mío y Entrar (vuelve a este perfil)", () => {
  assert.equal(signupHref(), "/login");
  assert.equal(loginHref("/nico"), "/login?mode=login&next=%2Fnico");
});
