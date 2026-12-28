// Publicar (2026-12-26): el borrador, los temas guardados y lo que pide una lista de posts.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { parsePostDraft } from "./postDraft";
import { ART_BOXES, MARCO_STEPS, artLook, artTakes, marcoPx } from "./artBoxes";
import { cleanBoxDesign } from "./proCore";
import { titledBody, storyOf, LONG_MAX, TITLE_MAX } from "./wall";
import { postCols } from "./wallPosts";
import { proPartsOf } from "./postDesign";

const NOW = Date.UTC(2026, 11, 26);

test("borrador: vuelve durante 3 días; roto, viejo o vacío no molesta", () => {
  const keep = (d: object, ago = 0) => parsePostDraft(JSON.stringify({ ...d, at: NOW - ago }), NOW);
  assert.deepEqual(keep({ title: "", text: "a medias" }), { title: "", text: "a medias" });
  assert.equal(keep({ title: "", text: "a medias" }, 4 * 86400e3), null);
  assert.equal(keep({ title: " ", text: "" }), null);
  for (const bad of [null, "", "{", "null", "3", '{"text":"sin fecha"}']) assert.equal(parsePostDraft(bad, NOW), null);
  assert.deepEqual(keep({ title: 3, text: "x" }), { title: "", text: "x" });
});

test("cada tema, en cada tono, se guarda tal cual, pesa poco y cuenta como Pro", () => {
  for (const b of ART_BOXES) b.variants.forEach((_, i) => {
    const look = artLook(b.id, i), saved = cleanBoxDesign(look.frame);
    assert.equal(saved?.art, b.id);
    assert.equal(saved?.av ?? 0, i);
    // Lo que se copia en cada post: ni una imagen, solo el nombre del tema y sus colores.
    assert.ok(JSON.stringify(look).length < 300, b.id);
    assert.ok(proPartsOf(look).length > 0);
  });
});

test("título: sin la migración no se pide nada nuevo; con ella, el texto llega recortado", () => {
  assert.ok(!/title|body_short|read_min/.test(postCols(false)));
  assert.match(postCols(true), /title, body:body_short, read_min$/);
  const sql = readFileSync("supabase/migrations/20261226140000_post_titles.sql", "utf8");
  // The app may ask for less than the database takes, never for more.
  const top = (re: RegExp) => Number(re.exec(sql)![1]);
  assert.ok(TITLE_MAX <= top(/char_length\(title\) <= (\d+)/) && LONG_MAX <= top(/when title is null then 650 else (\d+) end/));
});

test("se escribe un post en un solo lugar: Feed, muro y Dock abren el mismo publicador", () => {
  const read = (f: string) => readFileSync(`src/components/${f}`, "utf8");
  for (const f of ["feed/FeedPanel.tsx", "wall/WallParts.tsx", "wall/AvatarDock.tsx"]) assert.match(read(f), /<QuickPost /);
  // On an iPhone it made the whole post as wide as the line.
  assert.ok(!/field-sizing: content/.test(readFileSync("src/styles/post-tiles.css", "utf8")));
  // The keyboard of a phone only opens inside the same tap.
  for (const f of ["feed/FeedPanel.tsx", "wall/WallParts.tsx"]) assert.match(read(f), /flushSync\(\(\) => setWriting\(/);
});

test("every picture a theme uses is there, and none is heavy", () => {
  for (const b of ART_BOXES) {
    const names = new Set([...JSON.stringify(b).matchAll(/\/temas\/([a-z_]+)\.webp/g)].map(m => m[1]));
    for (const l of b.layers) {
      if (l.at === "ink") { assert.ok(statSync(`public/temas/ink/${l.svg}.svg`).size < 9000, l.svg); assert.ok(l.raw || b.variants.every(v => v.pal![l.c]), `${b.id}: falta un color`); }
      else if (l.at === "marco") for (const x of [...(l.loose ? [] : [""]), ...(l.orn ? ["_o"] : []), ...(l.one ? ["_1"] : [])]) names.add(`mc_${l.img}${x}`);
      else if (l.at !== "css") names.add(l.img);
    }
    const kb = [...names].reduce((n, x) => n + statSync(`public/temas/${x}.webp`).size / 1024, 0);
    assert.ok(kb < 130, `${b.name}: ${Math.round(kb)} KB`);
  }
});

test("los marcos crecen por piezas: nada se estira, y la app y el CSS usan la misma celda", () => {
  const css = readFileSync("src/styles/post-tiles.css", "utf8");
  for (const [grow, { fit, at }] of Object.entries(MARCO_STEPS)) {
    assert.ok(css.includes(`@container (max-width: ${fit - 0.1}px) { .abx[data-marco="${grow}"] > * { --fp: calc(100cqi / ${fit}); } }`), grow);
    for (const [w, px] of at.slice(1)) assert.match(css, new RegExp(`@container \\(min-width: ${w}px\\) \\{[^\\n]*\\[data-marco="${grow}"\\] > \\* \\{ --fp: ${px}px; \\}`));
  }
  assert.equal(marcoPx("big", 1036), 2);
  assert.equal(marcoPx("fine", 100), 0.5);
  for (const b of ART_BOXES) for (const l of b.layers) {
    if (l.at === "frame") assert.equal(l.repeat, "round", `${b.name}: este marco se estira`);
    if (l.at !== "marco") continue;
    assert.ok(b.marco, b.name);
    // Las dos esquinas de arriba entran siempre, y queda lugar para escribir.
    for (const w of [120, 180, 250, 330, 380, 520, 640, 1036]) {
      const px = marcoPx(b.marco!.grow, w);
      if (b.marco!.mat) assert.ok(w - b.marco!.mat[1] * 2 * px >= w * 0.7, `${b.name}: poca foto a ${w}`);
      assert.ok(l.cut[1] * 2 * px <= w + 4, `${b.name} a ${w}`);
      assert.ok(w - artTakes(b, w).x >= w * 0.6, `${b.name}: poco lugar a ${w}`);
    }
  }
});

test("un título solo se publica igual: va también como texto y no se lee dos veces", () => {
  assert.equal(titledBody("Hola", "  ", false), "Hola");
  assert.equal(titledBody("Hola", "", true), ""); // Con imagen no hace falta.
  assert.equal(titledBody("Hola", "cuento", false), "cuento");
  assert.equal(storyOf("Hola a todos", "Hola  a\ntodos"), "");
  assert.equal(storyOf("Hola", "Hola a todos"), "Hola a todos");
});
