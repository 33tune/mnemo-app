/**
 * MyLand OS — Etapa 3a: el Estudio del celular no pierde nada del Estudio de antes. Cada herramienta de la tira
 * (Efectos, Fondo, Texto, Foto, Acomodar, Tamaño, Stickers, Redes, Botones, Borde, Animar) tiene app y pestaña, y
 * cada parte de la card (todas las del inspector) tiene dónde abrirse.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PART_ORDER } from "@/lib/inspectorObjects";
import {
  STUDIO_APPS, STUDIO_TOOLS, TOOL_RELOCATION, studioApp, studioApps, studioPill, studioPlaceOf, studioTab, studioTabs, studioWinHeight,
} from "./studioLogic";

const caption = (o: string) => o;

test("cada herramienta del Estudio de antes vive en una app y pestaña que la abre", () => {
  for (const tool of STUDIO_TOOLS) {
    const to = TOOL_RELOCATION[tool];
    assert.ok(to, `falta ${tool}`);
    const app = studioApp(to.app);
    assert.ok(app, `${tool}: no existe la app ${to.app}`);
    const tab = app!.tabs.find(t => t.id === to.tab);
    assert.ok(tab, `${tool}: no existe la pestaña ${to.tab}`);
    assert.equal(tab!.tool, tool, `${tool}: la pestaña abre otra herramienta`);
  }
});

test("las herramientas de PhoneStudio son exactamente las del mapa", () => {
  const src = readFileSync("src/components/canvas/PhoneStudio.tsx", "utf8");
  const ids = [...src.matchAll(/\{ id: "(\w+)", label: "[^"]+", icon:/g)].map(m => m[1]);
  assert.deepEqual([...ids].sort(), [...STUDIO_TOOLS].sort());
  // «Todo» (la hoja completa con el buscador) sigue: el botón ⤢ de la ventana.
  assert.match(readFileSync("src/components/os/studio/StudioWindow.tsx", "utf8"), /Todos los ajustes/);
});

test("cada parte de la card (y del muro) se abre desde el Estudio", () => {
  for (const id of PART_ORDER) {
    const place = studioPlaceOf(id);
    const tab = studioTab(place.win, caption);
    assert.ok(tab, `${id}: sin pestaña`);
    assert.equal(place.win.object ?? tab!.object, id, `${id}: la ventana edita otra parte`);
    assert.ok(studioPill(id).length >= 1, `${id}: pastilla vacía`);
  }
  // El botón del muro está en el frente (Links › Botón del muro); el resto del muro es Pocket OS › Personalizar.
  assert.equal(studioPlaceOf("wallButton").scope, "card");
  assert.equal(studioPlaceOf("name").scope, "card");
});

test("Dock: siete apps de la Card, una del Muro (Personalizar celular); Versiones solo con Widgets", () => {
  assert.deepEqual(STUDIO_APPS.card.map(a => a.label), ["Mi card", "Textos", "Foto", "Links", "Stickers", "Diseño", "Efectos"]);
  assert.deepEqual(STUDIO_APPS.muro.map(a => a.label), ["Personalizar"]);
  assert.ok(STUDIO_APPS.muro[0].pocket);
  assert.deepEqual(studioApps("sala", false).map(a => a.label), ["Fondo", "Música", "Mascotas"]);
  assert.deepEqual(studioApps("sala", true).map(a => a.label), ["Fondo", "Música", "Mascotas", "Versiones"]);
});

test("las pastillas abren pestañas que existen", () => {
  for (const id of PART_ORDER) {
    for (const a of studioPill(id)) {
      const tabs = studioTabs(a.win, caption);
      assert.ok(tabs.some(t => t.id === a.win.tab) || a.win.app === "part", `${id} › ${a.label}`);
    }
  }
});

test("la ventana tiene dos alturas y la alta deja ver la card", () => {
  const low = studioWinHeight(false, 844), high = studioWinHeight(true, 844);
  assert.ok(low < high);
  assert.ok(844 - high >= 150);
});

test("la barra de antes no se perdió: atrás, deshacer, rehacer, vista previa y publicar siguen; Fondo de la sala = Sala", () => {
  const bar = readFileSync("src/components/os/studio/StudioTopBar.tsx", "utf8");
  for (const label of ["Volver a Inicio", "Deshacer", "Rehacer", "Vista previa", "Publicar"]) assert.match(bar, new RegExp(label));
  assert.ok(STUDIO_APPS.sala.some(a => a.sala === "room"));
});
