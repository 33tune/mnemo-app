import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (f: string) => readFileSync(f, "utf8");

test("la sala duerme detrás de Social a pantalla completa y con la ventana sin foco", () => {
  assert.match(read("src/components/os/DeskSocial.tsx"), /max \? coverRoom\(\)/);
  assert.equal(read("src/components/canvas/CanvasBoard.tsx").split('data-room-view=""').length - 1, 2, "el fondo y el lienzo");
  const css = read("src/styles/myland-os.css");
  assert.ok(css.includes("html[data-room-covered]:not([data-room-needed]) [data-room-view] * { visibility: hidden !important; }"));
  for (const f of ["src/hooks/useCardInteractions.ts", "src/components/canvas/CardGlitter.tsx"]) assert.match(read(f), /document\.hidden \|\| roomAsleep\(\)/, f);
});

test("mover el mouse no vuelve a dibujar el editor: el corrimiento va por CSS, sin estado de React", () => {
  const hook = read("src/hooks/useParallax.ts");
  assert.ok(!hook.includes("useState"));
  assert.ok(hook.includes('setProperty("--plx"'));
  assert.match(read("src/components/canvas/CanvasBoard.tsx"), /contains\(e\.target as Node\)\) handleMouseMoveParallax/);
});
