/**
 * MyLand OS — Etapa 3b: el editor de la compu no pierde nada del rail ni de la barra de antes. Cada función tiene
 * un lugar nuevo que existe de verdad (ítem de la barra de menú), cada parte de la card se abre en una pestaña, y
 * el motor de la card no se toca.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PART_ORDER, type ObjectId } from "@/lib/inspectorObjects";
import {
  DESK_FILES_MIN_VW, DESK_RELOCATION, deskAppObject, deskDockApps, deskDockKey, deskElementMenu, deskFilesSpace, deskPartMenu,
  deskStickerMenu, deskTabsOf,
} from "./deskStudio";
import { STUDIO_SCOPES } from "./studioLogic";

const BOARD = readFileSync("src/components/canvas/CanvasBoard.tsx", "utf8");
const menusSrc = BOARD.slice(BOARD.indexOf("function buildEditorMenus()"), BOARD.indexOf("function openDeskContext("));

/** «Menú › Ítem» de la barra del editor: el menú existe y el ítem está dentro de él. */
function menuHas(path: string): boolean {
  const [menu, item] = path.split(" › ");
  const at = menusSrc.indexOf(`{ label: "${menu}", `);
  if (at < 0) return false;
  const next = menusSrc.indexOf("\n      { label: \"", at + 10);
  const body = menusSrc.slice(at, next < 0 ? undefined : next);
  return body.includes(`label: "${item}"`);
}

test("cada cosa del rail y de la barra de antes tiene su lugar nuevo en la barra de menú", () => {
  for (const [from, to] of Object.entries(DESK_RELOCATION)) {
    assert.ok(to.menu || to.place, `${from}: sin lugar`);
    if (to.menu) assert.ok(menuHas(to.menu), `${from}: no existe ${to.menu}`);
  }
  for (const m of ["myLand", "Archivo", "Editar", "Ver", "Agregar", "Ventana", "Ayuda"]) assert.ok(menusSrc.includes(`{ label: "${m}", `), `falta el menú ${m}`);
  // El rail ya no se dibuja; sus funciones siguen enchufadas.
  assert.ok(!BOARD.includes("<EditorRail"), "el rail se reemplazó");
  for (const f of ["openLayers()", "openSearch()", "deskStudioScope(\"sala\")", "setAddingText(true)", "imageRef.current?.click()"]) assert.ok(menusSrc.includes(f), f);
  // Ninguna tapa a la otra: la barra vieja solo queda en el editor angosto (hoja).
  assert.ok(BOARD.includes("!deskHome && !deskStudio && <Topbar"));
});

test("cada parte de la card se abre en la pestaña de su app (o sola, si su app es de una sola pestaña)", () => {
  for (const id of PART_ORDER) {
    const { app, tabs } = deskTabsOf(id);
    assert.ok(app, `${id}: sin app`);
    if (tabs.length) assert.ok(tabs.some(t => t.object === id), `${id}: no está en las pestañas de ${app!.id}`);
  }
  // Textos: las seis partes de texto + Visitas + Todos, en ese orden.
  assert.deepEqual(deskTabsOf("bio").tabs.map(t => t.object), ["name", "handle", "descriptor", "location", "bio", "about", "views", "allText"]);
  // Las apps de la Card abren una parte; las de Sala no; la del Muro abre Pocket OS › Personalizar.
  for (const s of STUDIO_SCOPES) for (const a of deskDockApps(s.id, true)) {
    if (a.id === "files") continue;
    if (s.id === "sala") assert.equal(deskAppObject(a), null, a.id);
    else if (a.pocket) assert.equal(deskAppObject(a), null, a.id);
    else assert.ok(deskAppObject(a), `${a.id}: no abre nada`);
  }
});

test("Dock: atajos 1–7 por espacio, Mi card fija solo si entra la card más ancha", () => {
  assert.equal(deskDockKey("card", false, "files"), "1");
  assert.equal(deskDockKey("card", false, "fx"), "7");
  assert.equal(deskDockKey("sala", false, "roomVersions"), undefined, "Versiones solo con Widgets");
  assert.equal(deskFilesSpace(DESK_FILES_MIN_VW - 1), 0);
  assert.ok(deskFilesSpace(DESK_FILES_MIN_VW) > 0);
});

test("clic derecho: ocultar solo donde la card tiene el campo; borrar solo stickers y objetos de la sala", () => {
  const labels = (id: ObjectId, h?: boolean) => deskPartMenu(id, h).flatMap(e => (e === "sep" ? [] : [e.action]));
  assert.ok(!labels("name").includes("hide") && !labels("name").includes("show"));
  assert.ok(labels("views", false).includes("hide") && labels("views", true).includes("show"));
  assert.ok(labels("name").includes("write") && !labels("handle").includes("write"), "@usuario se cambia desde tu cuenta");
  for (const id of PART_ORDER) assert.ok(!deskPartMenu(id, undefined).some(e => e !== "sep" && /Delete/.test(e.action)), `${id}: una parte no se borra`);
  assert.ok(deskStickerMenu(false).some(e => e !== "sep" && e.action === "stickerDelete"));
  assert.ok(deskElementMenu(false).some(e => e !== "sep" && e.action === "elDelete"));
  assert.ok(deskElementMenu(true).some(e => e !== "sep" && e.action === "elUnlock"));
});

test("el motor de la card no se toca: los componentes nuevos no importan el solver ni el layout", () => {
  for (const f of ["deskStudio.ts", "DeskFiles.tsx", "DeskStudioDock.tsx", "DeskContextMenu.tsx", "DeskEditorTools.tsx"]) {
    const src = readFileSync(`src/components/os/studio/${f}`, "utf8");
    assert.ok(!/cardSolver|profileCardLayout/.test(src), f);
  }
});
