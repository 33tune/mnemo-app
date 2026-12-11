// MyLand OS — Etapa 2 (shell): Dock, atajos, barra de menú y el mapa de reubicación (nada se pierde).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  PHONE_DOCK, deskDockItems, badgeText, matchShellShortcut, menuStep, menuItemKey, profileUrl, SHELL_ICON,
} from "./shellLogic";

const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
const key = (code: string, mods: Partial<{ meta: boolean; ctrl: boolean; shift: boolean; alt: boolean }> = {}, k?: string) => ({
  key: k ?? code.replace(/^Key|^Digit/, "").toLowerCase(), code,
  metaKey: !!mods.meta, ctrlKey: !!mods.ctrl, shiftKey: !!mods.shift, altKey: !!mods.alt,
});

test("Dock del celular: Inicio · Social · Editar · Vos, y solo Social y Vos tienen menú rápido", () => {
  assert.deepEqual(PHONE_DOCK.map(d => d.label), ["Inicio", "Social", "Editar", "Vos"]);
  assert.deepEqual(PHONE_DOCK.filter(d => d.quick).map(d => d.id), ["social", "vos"]);
});

test("Dock de la compu: 3 principales y los accesos directos; Salas y Widgets solo con su flag", () => {
  const all = deskDockItems({ salas: true, widgets: true, mac: true });
  assert.deepEqual(all.filter(i => i.main).map(i => i.label), ["Inicio", "Social", "Editar"]);
  assert.deepEqual(all.filter(i => !i.main).map(i => i.label), ["Post", "Feed", "Explorar", "Salas", "Mi muro", "Favoritos", "Avisos", "Widgets"]);
  const none = deskDockItems({ salas: false, widgets: false, mac: false });
  assert.ok(!none.some(i => i.id === "salas" || i.id === "widgets"));
  assert.match(none.find(i => i.id === "editar")!.tip, /Ctrl\+E/);
  assert.match(all.find(i => i.id === "editar")!.tip, /⌘E/);
  for (const i of all) assert.ok(SHELL_ICON[i.icon], i.id);
  // Alma (2026-12-11): al final, solo con su flag; el resto del Dock queda igual.
  assert.ok(!all.some(i => i.id === "alma"));
  const alma = deskDockItems({ salas: true, widgets: true, mac: true, alma: true });
  assert.equal(alma.at(-1)!.id, "alma");
  assert.match(alma.at(-1)!.tip, /⌥A/);
  assert.deepEqual(alma.slice(0, -1).map(i => i.id), all.map(i => i.id));
  assert.ok(SHELL_ICON[alma.at(-1)!.icon]);
});

test("insignia de avisos: vacía en 0, hasta 9 y después 9+", () => {
  assert.equal(badgeText(0), "");
  assert.equal(badgeText(-2), "");
  assert.equal(badgeText(3), "3");
  assert.equal(badgeText(10), "9+");
});

test("atajos: ⌘E / Ctrl+E, ⇧⌘C, ⌥N, ⌥1, ⌥2, ⌥W; los reservados del navegador no se atrapan", () => {
  assert.equal(matchShellShortcut(key("KeyE", { meta: true }), true), "editor");
  assert.equal(matchShellShortcut(key("KeyE", { ctrl: true }), false), "editor");
  assert.equal(matchShellShortcut(key("KeyE", { ctrl: true }), true), null, "en Mac, Ctrl+E no es ⌘E");
  assert.equal(matchShellShortcut(key("KeyC", { meta: true, shift: true }), true), "copyLink");
  assert.equal(matchShellShortcut(key("KeyC", { meta: true }), true), null, "⌘C sigue siendo copiar");
  // En Mac ⌥N escribe «˜»: se reconoce por code.
  assert.equal(matchShellShortcut(key("KeyN", { alt: true }, "˜"), true), "compose");
  assert.equal(matchShellShortcut(key("Digit1", { alt: true }, "¡"), true), "social");
  assert.equal(matchShellShortcut(key("Digit2", { alt: true }), false), "notices");
  assert.equal(matchShellShortcut(key("KeyW", { alt: true }), false), "closeAll");
  assert.equal(matchShellShortcut(key("KeyA", { alt: true }, "å"), true), "alma");
  assert.equal(matchShellShortcut(key("KeyN", { meta: true }), true), null);
  assert.equal(matchShellShortcut(key("Digit1", { meta: true }), true), null);
  assert.equal(matchShellShortcut(key("KeyN"), true), null);
});

test("barra de menú: ←/→ dan la vuelta; ↑/↓/Inicio/Fin saltan separadores", () => {
  assert.equal(menuStep(0, -1, 6), 5);
  assert.equal(menuStep(5, 1, 6), 0);
  const en = [true, true, false, true];
  assert.equal(menuItemKey(-1, "ArrowDown", en), 0);
  assert.equal(menuItemKey(1, "ArrowDown", en), 3);
  assert.equal(menuItemKey(3, "ArrowDown", en), 0);
  assert.equal(menuItemKey(0, "ArrowUp", en), 3);
  assert.equal(menuItemKey(3, "ArrowUp", en), 1);
  assert.equal(menuItemKey(2, "Home", en), 0);
  assert.equal(menuItemKey(0, "End", en), 3);
  assert.equal(menuItemKey(0, "ArrowDown", [false, false]), -1);
});

test("link público", () => {
  assert.equal(profileUrl("@nico"), "https://www.myland.lol/nico");
});

// ── Mapa de reubicación: cada cosa que salió de un lugar tiene uno nuevo ───────────────────────────────────────
test("reubicación: lo que salió del «Más» del celular, de las píldoras y de la burbuja del muro sigue en la app", () => {
  const board = read("src/components/canvas/CanvasBoard.tsx");
  const vos = read("src/components/os/VosPanel.tsx");
  const home = read("src/components/os/HomeActions.tsx");
  const social = read("src/components/os/PhoneSocial.tsx");
  // Vos: avisos, escribir en el muro, Pro, apariencia (los 5 temas), idioma, cuenta, guía, novedades, reportar, legales, salir.
  for (const t of ["Avisos", "Escribir en mi muro", "myLand Pro", "Apariencia", "Idioma", "Cuenta", "Guía", "Novedades",
    "Reportar un error", "Términos y privacidad", "Salir", "EDITOR_THEMES", "/terminos", "/privacidad", "/reembolsos", "/reset-password"]) {
    assert.ok(vos.includes(t), `Vos: falta ${t}`);
  }
  // Inicio: copiar link, compartir como historia, ver perfil, nota.
  for (const t of ["Copiar link", "Compartir como historia", "Ver mi perfil público", "Nota"]) assert.ok(home.includes(t), `Inicio: falta ${t}`);
  // Social: Feed, Explorar (sin repetir Salas) y Salas solas, con la campana.
  for (const t of ["FeedPanel", "hideSalas", 'only="salas"', "onNotices"]) assert.ok(social.includes(t), `Social: falta ${t}`);
  // Compu: barra de menú y Dock; los paneles de Feed / Explorar / Pro / Widgets siguen montándose; tema e idioma en Ver.
  for (const t of ["<MenuBar", "<DeskDock", "<ProPanel mode=\"dock\"", "<WidgetsPanel mode=\"dock\"", "<FeedPanel mode=\"dock\"",
    "<ExplorePanel mode=\"dock\"", "Modo oscuro", "English", "<BugReport", "<ComposeSheet", "onHome: goDeskHome", "<BetaBanner top={MENU_BAR_H + 10}"]) {
    assert.ok(board.includes(t), `CanvasBoard: falta ${t}`);
  }
  // La burbuja del muro de los perfiles ajenos pasó a tu Dock (Etapa 5): Mi muro, Avisos y escribir en tu muro.
  assert.match(board, /<VisitorDock /);
  const visitor = read("src/components/os/Visitor.tsx");
  for (const t of ["Escribir en mi muro", "run(\"avisos\")", "run(\"muro\")"]) assert.ok(visitor.includes(t), `Visitor: falta ${t}`);
  // El motor de la card no se toca: el Dock no importa nada de cardSolver ni del layout.
  for (const f of ["PhoneDock", "DeskDock", "MenuBar", "VosPanel", "PhoneSocial", "HomeActions"]) {
    assert.doesNotMatch(read(`src/components/os/${f}.tsx`), /cardSolver|profileCardLayout/);
  }
});

test("los botones sueltos de tema (GfThemeButton) ya no están en los paneles", () => {
  for (const f of ["src/components/feed/FeedPanel.tsx", "src/components/explore/ExplorePanel.tsx", "src/components/pro/ProPanel.tsx",
    "src/components/pro/WidgetsPanel.tsx", "src/components/wall/Resources.tsx"]) {
    assert.doesNotMatch(read(f), /<GfThemeButton/, f);
  }
});
