// MyLand OS — Etapa 1: lógica de los componentes base, contraste de los tokens y la vista /dev/os.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  segmentedKeyTarget, toastDuration, TOAST_MS, TOAST_ACTION_MS, normalizeDetents, nextDetent, settleDetent, SHEET_DETENTS,
  SHEET_FLICK, openWindow, focusWindow, closeWindow, topWindow, windowZ, clampWindowPos,
} from "./osLogic";

const root = process.cwd();
const read = (p: string) => readFileSync(join(root, p), "utf8");

// ── Segmentado ──────────────────────────────────────────────────────────────
test("segmentado: ← → dan la vuelta, Inicio/Fin van a los extremos, otras teclas no mueven", () => {
  assert.equal(segmentedKeyTarget(0, 3, "ArrowRight"), 1);
  assert.equal(segmentedKeyTarget(2, 3, "ArrowRight"), 0);
  assert.equal(segmentedKeyTarget(0, 3, "ArrowLeft"), 2);
  assert.equal(segmentedKeyTarget(1, 3, "Home"), 0);
  assert.equal(segmentedKeyTarget(1, 3, "End"), 2);
  assert.equal(segmentedKeyTarget(1, 3, "Enter"), null);
  assert.equal(segmentedKeyTarget(0, 0, "ArrowRight"), null);
});

// ── Toast ───────────────────────────────────────────────────────────────────
test("toast: 2,4 s; 6 s con acción", () => {
  assert.equal(TOAST_MS, 2400);
  assert.equal(TOAST_ACTION_MS, 6000);
  assert.equal(toastDuration(false), 2400);
  assert.equal(toastDuration(true), 6000);
});

// ── Hoja ────────────────────────────────────────────────────────────────────
test("hoja: alturas por defecto 30/55/88 y se limpian las inválidas", () => {
  assert.deepEqual([...SHEET_DETENTS], [0.3, 0.55, 0.88]);
  assert.deepEqual(normalizeDetents(undefined), [0.3, 0.55, 0.88]);
  assert.deepEqual(normalizeDetents([0.9, 0.5, 0.5, 2, NaN, 0.01]), [0.5, 0.9]);
  assert.deepEqual(normalizeDetents([]), [0.3, 0.55, 0.88]);
});

test("hoja: tocar el asa pasa a la siguiente altura y da la vuelta", () => {
  assert.equal(nextDetent(0, 3), 1);
  assert.equal(nextDetent(2, 3), 0);
  assert.equal(nextDetent(0, 0), 0);
});

test("hoja: al soltar va a la más cercana; un envión salta una; solo se cierra bajando desde la mínima", () => {
  const d = [0.3, 0.55, 0.88];
  assert.equal(settleDetent(0.5, 0, d, 1), 1);
  assert.equal(settleDetent(0.8, 0, d, 1), 2);
  assert.equal(settleDetent(0.33, 0, d, 1), 0);
  assert.equal(settleDetent(0.12, 0, d, 0), -1, "por debajo de la mitad de la mínima se cierra");
  assert.equal(settleDetent(0.55, SHEET_FLICK * 2, d, 1), 2, "envión hacia arriba");
  assert.equal(settleDetent(0.88, SHEET_FLICK * 2, d, 2), 2, "no pasa de la más alta");
  assert.equal(settleDetent(0.5, -SHEET_FLICK * 2, d, 1), 0, "envión hacia abajo baja una");
  assert.equal(settleDetent(0.28, -SHEET_FLICK * 2, d, 0), -1, "envión hacia abajo desde la mínima cierra");
  assert.equal(settleDetent(0.5, 0, [], 0), -1);
});

// ── Ventanas ────────────────────────────────────────────────────────────────
test("ventanas: abrir trae al frente, un clic enfoca, cerrar saca; la de adelante es la última", () => {
  let s = openWindow([], "social");
  s = openWindow(s, "avisos");
  assert.equal(topWindow(s), "avisos");
  s = focusWindow(s, "social");
  assert.deepEqual(s, ["avisos", "social"]);
  s = openWindow(s, "avisos"); // ya abierta: solo viene al frente, no se duplica
  assert.deepEqual(s, ["social", "avisos"]);
  assert.deepEqual(focusWindow(s, "nada"), s);
  s = closeWindow(s, "avisos");
  assert.equal(topWindow(s), "social");
  assert.equal(topWindow([]), null);
});

test("ventanas: `max` cierra la de más atrás; z-index según la pila", () => {
  const s = openWindow(openWindow(openWindow([], "a", 2), "b", 2), "c", 2);
  assert.deepEqual(s, ["b", "c"]);
  assert.equal(windowZ(s, "b"), 800);
  assert.equal(windowZ(s, "c"), 801);
  assert.ok(windowZ(s, "c", 50) > windowZ(s, "b", 50));
});

test("ventanas: arrastrar nunca deja la barra fuera de la pantalla", () => {
  assert.deepEqual(clampWindowPos(-1000, -50, 380, 1440, 900), { x: 48 - 380, y: 0 });
  assert.deepEqual(clampWindowPos(5000, 5000, 380, 1440, 900), { x: 1440 - 48, y: 900 - 48 });
  assert.deepEqual(clampWindowPos(100, 100, 380, 1440, 900), { x: 100, y: 100 });
});

// ── Tokens: contraste (WCAG) sobre --ml-panel ──────────────────────────────
const css = read("src/styles/myland-os.css");
function block(selectorStart: string): Record<string, string> {
  const i = css.indexOf(selectorStart);
  assert.ok(i >= 0, `falta el bloque ${selectorStart}`);
  const body = css.slice(css.indexOf("{", i) + 1, css.indexOf("\n}", i));
  const out: Record<string, string> = {};
  for (const m of body.matchAll(/(--ml-[\w-]+)\s*:\s*([^;]+);/g)) out[m[1]] = m[2].trim();
  return out;
}
const DARK = block(":root {");
const LIGHT = { ...DARK, ...block('html[data-editor-theme="light"]') };

type RGBA = [number, number, number, number];
function parseColor(v: string): RGBA {
  const hex = v.match(/^#([0-9a-f]{6})$/i);
  if (hex) return [0, 2, 4].map(i => parseInt(hex[1].slice(i, i + 2), 16)).concat(1) as RGBA;
  const rgba = v.match(/^rgba?\(([^)]+)\)$/);
  if (rgba) { const p = rgba[1].split(",").map(Number); return [p[0], p[1], p[2], p[3] ?? 1]; }
  throw new Error(`color que el test no sabe leer: ${v}`);
}
const over = (fg: RGBA, bg: RGBA): RGBA => [0, 1, 2].map(i => fg[i] * fg[3] + bg[i] * (1 - fg[3])).concat(1) as RGBA;
const lum = ([r, g, b]: RGBA) => {
  const c = [r, g, b].map(x => { const s = x / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const contrast = (a: RGBA, b: RGBA) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

for (const [name, t] of [["oscuro", DARK], ["claro", LIGHT]] as const) {
  test(`tokens (${name}): todo texto ≥ 4,5:1 sobre --ml-panel y --ml-panel-2`, () => {
    for (const bgKey of ["--ml-panel", "--ml-panel-2"]) {
      const bg = parseColor(t[bgKey]);
      for (const k of ["--ml-ink", "--ml-ink-2", "--ml-ink-3", "--ml-link", "--ml-red-ink"]) {
        const r = contrast(over(parseColor(t[k]), bg), bg);
        assert.ok(r >= 4.5, `${k} sobre ${bgKey}: ${r.toFixed(2)}:1`);
      }
    }
  });
  test(`tokens (${name}): el texto del botón principal se lee sobre el principal`, () => {
    const r = contrast(parseColor(t["--ml-accent-ink"]), parseColor(t["--ml-accent"]));
    assert.ok(r >= 7, `${r.toFixed(2)}:1`);
  });
}

test("tokens: los colores de los componentes solo viven en el CSS (src/ui/os sin colores escritos)", () => {
  // uiTokens.test.ts ya lo exige para todo src/ui; acá se comprueba que src/ui/os está dentro de ese escaneo.
  const guard = read("src/ui/uiTokens.test.ts");
  assert.match(guard, /readdirSync\(join\(root, "src\/ui"\), \{ recursive: true/);
});

test("layout.tsx importa myland-os.css (tokens disponibles en toda la app)", () => {
  assert.ok(read("src/app/layout.tsx").includes('import "@/styles/myland-os.css"'));
});

test("/dev/os: 404 en producción (Vercel production o build local), visible en dev y Preview; fuera de los buscadores", () => {
  const page = read("src/app/dev/os/page.tsx");
  assert.match(page, /if \(vercel\) return vercel === "production";/);
  assert.match(page, /return process\.env\.NODE_ENV === "production";/);
  assert.match(page, /if \(isProductionDeploy\(\)\) notFound\(\);/);
  assert.match(page, /robots:\s*\{\s*index:\s*false/);
});
