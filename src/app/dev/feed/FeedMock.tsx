"use client";
/**
 * /dev/feed (solo dev y Preview): el Feed y el Muro en piezas con posts inventados. Nada se lee ni se guarda.
 * ?v=feed (la ventana Social en la compu, la pantalla en el celular) · ?v=muro (el Muro, 380 px; &w=240 más angosto; &real=1: con los largos de los posts de verdad) ·
 * ?v=muros (los muros en grande: &open=me|mili|luna|vale|ro) · ?v=fotos (posts que son solo una foto, con todos los temas) ·
 * ?v=post (la hoja «Post» del Dock) · ?v=avisos (un aviso abre su post) · ?v=box (todas las cajas) · ?v=design (&b=Oro: «Diseñar post») · &t=light (tema claro) · &troll=1 (imágenes con medidas imposibles).
 */
import type { ExploreItem } from "@/components/explore/ExploreThumb";
import { bench } from "@/lib/devBench";
import { FREE_BGS, withBoxColor } from "@/lib/wall";
import React, { useEffect, useMemo, useState } from "react";
import { DeskDock } from "@/components/os/DeskDock";
import { DeskSocial } from "@/components/os/DeskSocial";
import { PhoneSocial, PhoneWall, type SocialView } from "@/components/os/PhoneSocial";
import type { FeedDemo } from "@/components/feed/FeedPanel";
import type { RoomBg } from "@/lib/roomBack";
import { PostGrid } from "@/components/post/PostGrid";
import { ShellToasts } from "@/components/os/ShellToast";
import { PostTile, tileItem } from "@/components/post/PostTile";
import { ART_BOXES, artBox, artLook, type ArtId } from "@/lib/artBoxes";
import { _devSetMyPlan, myProNow } from "@/lib/pro";
import { BLINKIE_TEMPLATES } from "@/components/pro/Blinkie";
import QuickPost from "@/components/post/QuickPost";
import type { PanelId } from "@/components/post/PostPanels";
import { WallBody } from "@/components/wall/WallParts";
import type { ThreadCtl } from "@/components/wall/PostThread";
import { ComposeSheet } from "@/components/wall/AvatarDock";
import { PaywallHost } from "@/components/pro/Paywall";
import { BOX_TEMPLATES } from "@/components/pro/Look";
import { unknownAuthor } from "@/lib/wallAuthors";
import type { ActivityItem, PostAuthor, PostStyle, WallPost } from "@/lib/wall";
import type { PostLook } from "@/lib/proCore";
import type { WallState } from "@/hooks/useWall";
import type { BigWallDemo } from "@/components/social/BigWall";
import { SavedHost } from "@/components/social/SavedHost";
import { MINE, openMyWall, openWallTab } from "@/lib/socialTabs";
import type { ProfileCardData } from "@/types";
import type { FeedItem } from "@/lib/feed";

/** A drawn picture of any size (no files). */
const pic = (w: number, h: number, a: string, b: string, word = "") => `data:image/svg+xml;utf8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="100%" height="100%" fill="${a}"/><circle cx="${w * 0.62}" cy="${h * 0.42}" r="${Math.min(w, h) * 0.3}" fill="${b}"/><text x="${w * 0.06}" y="${h * 0.93}" font-family="Impact,sans-serif" font-size="${Math.min(w, h) * 0.17}" fill="#fff">${word}</text></svg>`)}`;
const face = (a: string, b: string) => pic(80, 80, a, b);
const who = (handle: string, x: Partial<PostAuthor> = {}): PostAuthor => ({ ...unknownAuthor(`u-${handle}`), handle, name: handle, ...x });
const F = (n: string) => /^https:/.test(n) ? n : `/dev-feed/${n}.png`;
const P = {
  pato: who("pato.ok", { photo: F("av-limon"), bg: "#1c1c1c" }), nico: who("nico.t", { photo: F("av-compu"), bg: "#1c1c1c" }), lauti: who("lauti", { photo: F("av-gato"), bg: "#1c1c1c" }),
  mili: who("mili", { photo: F("av-mochi"), bg: "#1c1c1c" }), caro: who("caro", { photo: F("av-tarde"), bg: "#1c1c1c" }), fran: who("fran", { photo: F("av-mate"), bg: "#1c1c1c" }), agus: who("agus", { photo: F("av-perro"), bg: "#1c1c1c" }),
  juli: who("juli.z", { photo: F("av-recital"), premium: true }), ro: who("ro.exe", { photo: F("av-zorro"), pro: { tier: "pro", serial: null, prefs: {} } }),
  vale: who("vale.exe", { photo: F("av-cuervo"), pro: { tier: "pro", serial: null, prefs: {} } }), noc: who("noctua", { photo: F("av-murci"), pro: { tier: "pro", serial: null, prefs: {} } }),
  luna: who("luna.rota", { photo: F("av-cuarto"), pro: { tier: "founder", serial: 12, prefs: { ring: { style: "gold" } } } }),
  largo: who("unnombredemasiadolargo", { photo: face("#063", "#bfd"), premium: true }),
  yo: who("yo", { photo: face("#335", "#99f") }),
};
const frame = (name: string): PostLook => { const { name: _n, ...b } = BOX_TEMPLATES.find(t => t.name === name)!; return { frame: { id: "t", ...b } } as PostLook; };
const blk = (text: string, a: string) => ({ id: text, kind: "blinkie" as const, text, font: "pixel" as const, ink: "#ffffff", bg: { kind: "solid" as const, a }, border: { style: "solid" as const, color: "#ffffff" }, anim: "blink" as const });

/** &badges=1: las insignias nuevas al lado del @ (cada quien, siempre las mismas). */
const SETS = [["flame-3", "eye-2", "heart-2"], ["heart-1"], ["card", "flake"], ["eye-3", "heart-3"], [], ["trophy", "flame-1"]];
const dress = (a: PostAuthor) => { const h = [...a.handle].reduce((t, c) => t + c.charCodeAt(0), 0); if (new URLSearchParams(window.location.search).get("fire") && h % 3) a.fire = h % 3 + 1; a.badges = [...(a.pro ? [a.pro.tier === "founder" ? "fd:6" : "star"] : a.premium ? ["gem"] : []), ...SETS[h % SETS.length]]; };

let n = 0;
const post = (author: PostAuthor, body: string, x: Partial<WallPost> & { style?: PostStyle | null; look?: PostLook } = {}): WallPost => {
  const { look, style, ...rest } = x;
  return { id: `p${++n}`, wallOwner: author.id, wallHandle: author.handle, parentId: null, body, createdAt: new Date(Date.now() - n * 17 * 60e3).toISOString(), author, likes: (n * 7) % 9, replies: n % 4, liked: n % 5 === 0, reposts: n % 3,
    style: look ? { ...style, pro: look } as PostStyle : style ?? null, ...rest };
};
const img = (src: string, kind: "image" | "sticker" = "image"): Partial<WallPost> => ({ attach: { ownerId: "x", ownerHandle: "lunamar", key: kind === "sticker" ? "st:1" : "im:1", src, kind } });
const star = `data:image/svg+xml;utf8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="300" height="300"><path d="M50 4l13 32 34 2-26 22 9 34-30-19-30 19 9-34L3 38l34-2z" fill="#ff5fd2" stroke="#fff" stroke-width="4"/></svg>')}`;

const make = (): WallPost[] => [
  post(P.pato, "¿Qué cocino con esto?", { ...img(F("heladera")), likes: 63, replies: 148 }),
  post(P.nico, "Me acabo de dar cuenta de que nunca vi un pichón de paloma", { style: { bg: "#ffd60a", color: "#111114", font: "Comic Sans MS" }, likes: 21, replies: 8 }),
  post(P.lauti, "", { ...img(F("gato")), likes: 86, replies: 1 }),
  post(P.vale, "La noche es larga pero yo más", { look: { ...frame("Gótico"), pets: [{ kind: "bat" }] }, style: { font: "UnifrakturCook" }, likes: 7, replies: 2 }),
  post(P.agus, "buen día a todos menos a la alarma", { likes: 6, replies: 1, style: { m: [{ s: 11, e: 16, b: 1, c: "#f0d791" }, { s: 25, e: 34, h: "#9c2f2a" }] } }),
  post(P.mili, "extraño los SMS", { style: { bg: "#ffe1ee", color: "#a81f63", font: "Dancing Script" }, likes: 15 }),
  post(P.agus, "¿quién más fue anoche?", { ...img(F("recital")), likes: 4, replies: 3 }),
  post(P.mili, "LUNES OTRA VEZ NO", { style: { bg: "#ff3b30", color: "#ffffff", font: "Impact" }, likes: 9 }),
  post(P.luna, "hoy la luna está rarísima, salgan a mirar", { look: { ...frame("Estrellas"), pets: [{ kind: "fox" }], deco: { items: [blk("NACI DE NOCHE", "#1d1a5e"), blk("NO MOLESTAR", "#5e1030")], size: 1, place: "below" } } as PostLook, style: { font: "Space Mono" }, likes: 8, replies: 2 }),
  post(P.juli, "llegué tarde a mi propio cumple", { style: { bg: "#af52de", color: "#ffffff", font: "Quicksand" }, likes: 9, replies: 0 }),
  post(P.caro, "¿Cuál fue tu primer @ en internet?", { style: { bg: "#3d5afe", color: "#ffffff", font: "Playfair Display" }, likes: 97, replies: 212 }),
  post(P.nico, "se comió mi tarea, literal", { ...img(F("perro")), likes: 9 }),
  post(P.fran, "con azúcar o amargo?", { style: { bg: "#13300f", color: "#c6ff3a", font: "Poppins" }, likes: 1, replies: 2 }),
  post(P.pato, "Hoy en el colectivo un señor le explicó a su nieto cómo era alquilar una película. El nene le preguntó qué pasaba si otro ya la había alquilado. El señor se quedó pensando un rato largo y dijo: «esperabas». Me bajé dos paradas después.", { style: { bg: "#ffffff", color: "#111114", font: "Courier New" }, likes: 5, replies: 3 }),
  // Many hearts for how new it is, one line and nobody answering: it used to take half the screen (2026-12-28).
  post(P.caro, "Esta maldita adicción (pequeño poema)", { style: { bg: "#b9cfdd", color: "#7a2340" }, likes: 7, reposts: 2, replies: 0, createdAt: new Date(Date.now() - 36e6).toISOString() }),
  post(P.caro, "te extraño, siesta", { style: { bg: "#0a2a3a", color: "#5ac8fa", font: "Great Vibes" }, likes: 2 }),
  post(P.noc, "son las 3 y sigo programando", { look: frame("Matrix"), style: { font: "Space Mono" }, likes: 4 }),
  post(P.fran, "el primero del día no se comparte", { ...img(F("mate")), style: { bg: "#3b0000", color: "#ff9f0a", font: "Bebas Neue" }, likes: 7, replies: 1 }),
  post(P.ro, "ordené mi cuarto y encontré otro cuarto", { look: frame("Kawaii"), style: { font: "Comic Sans MS" }, likes: 9, replies: 1 }),
  post(P.agus, "¿alguien juega algo ahora?", { style: { bg: "#c6ff3a", color: "#111114", fx: "wave" }, replies: 2, likes: 3 }),
  post(P.noc, "No se encontraron ganas de trabajar", { look: { ...frame("Windows 98"), pets: [{ kind: "crow" }] }, likes: 6 }),
  post(P.caro, "", { ...img(F("tarde")), likes: 3 }),
  post(P.luna, "nueva sala, pasen", { style: { bg: "#0b0a24", color: "#ffe9a8", fx: "glow" }, likes: 5 }),
  post(P.mili, "este sticker lo hice yo", { ...img(star, "sticker"), style: { bg: "#20242c", color: "#ffffff" } }),
  post(P.ro, "colecciono blinkies", { look: { ...frame("Y2K"), deco: { items: [blk("ONLINE", "#7a1cff"), blk("NO DM", "#111111"), blk("LOVER", "#ff2f7a")], size: 1, place: "below" } } as PostLook }),
  post(P.nico, "ok"),
  post(P.largo, "las letras chiquitas también cuentan", { style: { size: 12 } }),
];
/** &real=1: as long as the Feed's posts really are (90 in a row, 2026-12-28), nearly all with no design. */
const REAL = "600,532,31,598,346i,41,36,76,125i,77,35,190,71,63,45,299,114i,29,59,150i,127i,77,62,34,51,533i,51,235,244,260,405,210,151i,175,12,595i,41,17,564i,20,29,186,169,575i,107,27,6,3,593i,50i,598i,13,0i,11,58,233,5,82,38,31,0i,515,82,170,66,592,288,31,158,75,67,80,63,34,29,60,90,69,63,20,75,273i,60,42,73,154i,22,494,34,49".split(",");
const WORDS = "hoy salí a caminar sin rumbo y terminé en la plaza de siempre mirando a la gente pasar con sus perros mientras pensaba que nadie te avisa cuando algo es la última vez que lo haces así que me quedé un rato más por las dudas ".repeat(4);
const real = (): WallPost[] => REAL.map((r, i) => { const n = parseInt(r), who = [P.pato, P.nico, P.mili, P.caro, P.agus, P.fran, P.juli, P.lauti, P.ro, P.noc][(i * 7) % 10], at = (i * 37) % 60;
  return post(who, WORDS.slice(WORDS.indexOf(" ", at) + 1).slice(0, n).trim(), { ...(r.endsWith("i") ? img(F(["perro", "tarde", "gato", "mate", "recital"][i % 5])) : {}), likes: [0, 1, 0, 3, 0, 2, 7][i % 7], replies: i % 6 === 5 ? 2 : 0, reposts: 0, style: i % 4 === 1 ? withBoxColor({}, FREE_BGS[(i * 5) % FREE_BGS.length]) : null, ...(i % 11 === 8 ? { look: artLook("bear", 0) } : {}) }); });
const SAYS = ["hoy salgo temprano", "no me esperen despiertos que llego mañana", "¿alguien vio mi otra media?", "te extraño, siesta"];
const ARTS = ART_BOXES.map((b, i) => post([P.ro, P.vale, P.noc][i % 3], b.name + ". " + SAYS[i % 4], { look: artLook(b.id), style: { font: b.font }, likes: 3 + (i % 9), replies: i % 4 }));
const MORE = ([["bones", 1, "la cripta está fría"], ["jirai", 2, "llave perdida"], ["spider", 2, "tejí toda la noche"], ["cloud", 1, "algodón de azúcar"], ["skyfloat", 1, "cielo rosa a las siete"], ["moon", 1, "eclipse sin permiso"], ["butterfly", 2, "monarca de paso"], ["jelly", 2, "agua verde"], ["gate", 1, "la puerta quedó abierta"], ["garden", 1, "regar las plantas"], ["window", 2, "domingo sin misa"], ["filet", 1, "té con puntillas"], ["rust", 3, "se me oxidó la bici"], ["harlequin", 2, "plano de una canción"], ["blossom", 1, "té frío, ventana abierta"], ["card", 1, "me tocó la reina"]] as const)
  .map(([id, av, t], i) => post([P.vale, P.ro, P.noc][i % 3], t, { look: artLook(id, av), style: { font: artBox(id)!.font }, likes: 2 + i, replies: i % 3 }));
const BLOG = "Mi abuela tiene un cuaderno donde anota lo que sueña desde 1974. Ayer me dejó leerlo.\n\nEl primero dice: «soñé que volaba sobre el mercado y nadie levantaba la cabeza». El de la semana pasada dice exactamente lo mismo, con otra letra, más temblorosa.\n\nLe pregunté si se había dado cuenta. Me dijo que sí, que por eso lo sigue anotando: quiere saber si algún día alguien mira para arriba.\n\nDesde anoche no paro de pensar en eso. Hoy en la calle miré el cielo como un tonto durante diez minutos. Un señor se paró al lado mío y también miró. No había nada. Nos reímos y cada uno siguió.\n\nSi alguna vez vuelas sobre un mercado, avísame.";
const NEW = (): WallPost[] => {
  // The free colors of today: what most of the posts would look like.
  let n = 0; const free = [3, 8, 6, 10, 2, 4, 9, 5, 11, 7];
  const o = make().map(p => p.style?.bg && !(p.style as { pro?: PostLook }).pro ? { ...p, style: withBoxColor({ ...p.style, color: undefined }, FREE_BGS[free[n++ % free.length]]) } : p);
  const g = (id: Parameters<typeof artLook>[0], av: number, who_: PostAuthor, t: string, x: Parameters<typeof post>[2] = {}) => post(who_, t, { look: artLook(id, av), style: { font: artBox(id)!.font }, ...x });
  return [
    g("bear", 0, P.ro, "hoy me puse moño para ir a comprar pan", { likes: 14, replies: 3 }), o[0],
    { ...g("vampire", 0, P.vale, BLOG, { likes: 88, replies: 41 }), title: "El cuaderno de sueños de mi abuela" }, o[4], g("untitled", 0, P.noc, "guardé el archivo y se guardó él", { likes: 9, replies: 2 }),
    g("crosses", 0, P.juli, "que tengan un día suave", { likes: 11, replies: 2 }), o[9], g("bluecross", 0, P.pato, "se solicita más siesta", { likes: 21, replies: 4 }), o[7], g("bones", 0, P.noc, "tercer café, ya veo los colores", { likes: 9 }), o[10],
    g("voices", 0, P.vale, "no me despierten antes de las doce", { likes: 7, replies: 1 }), o[12], { ...post(P.pato, "Primero: dejar el celular en otra habitación. Segundo: no hacer caso al primer punto. Llevo cuatro días y te cuento cómo va, porque algo raro pasó el martes a la noche.", { style: { bg: "#f4f1ea", color: "#111114", font: "Playfair Display" }, likes: 12, replies: 6 }), title: "Intenté dormir ocho horas una semana" },
    g("ironheart", 0, P.luna, "llego tarde pero divina", { likes: 16, replies: 4 }), o[14], g("watch", 0, P.ro, "siento que alguien vio mi historia", { likes: 6 }), o[11], g("blossom", 0, P.juli, "extraño internet con pasto", { likes: 13, replies: 5 }), g("receipt", 0, P.pato, "1 café, 2 llantos, 0 vueltas", { likes: 19, replies: 3 }), o[17],
    g("jirai", 0, P.ro, "volvió el flequillo, no digan nada", { likes: 8, replies: 1 }), o[16], g("stars", 0, P.noc, "este tema me arruinó la semana", { likes: 5 }), o[20], g("sketch", 0, P.luna, "comprar pilas. llamar a mamá", { likes: 10, replies: 2 }), o[21],
    g("stain", 0, P.vale, "no toques mis cosas", { likes: 4 }), o[5], g("garden", 0, P.ro, "hoy hablé con un hongo", { likes: 9, replies: 7 }), g("stitch", 0, P.pato, "reunión que pudo ser un sticker", { likes: 17, replies: 2 }), o[22], g("window", 0, P.juli, "abrí 14 pestañas y ninguna era", { likes: 15 }), o[1],
  ];
};
/** ?v=titulos: every new post has its title (the text is inside); a few from before stay as they are. */
const LEMON = "Cobro el viernes. En la heladera me quedan un limón, un kétchup y medio frasco de pepinillos.\n\nYa probé pan con kétchup y el horno no anda desde marzo. Tengo arroz para una taza y un sobre de té.\n\nQuiero ideas de verdad. La mejor la cocino hoy a la noche y subo la foto.";
const TITLED = (): WallPost[] => {
  let min = 3;
  const t = (a: PostAuthor, title: string, x: Parameters<typeof post>[2] = {}, body = "Lo cuento entero adentro.") => post(a, body, { title, liked: false, createdAt: new Date(Date.now() - (min += 11) * 6e4).toISOString(), ...x });
  const g = (id: Parameters<typeof artLook>[0], a: PostAuthor, title: string, x: Parameters<typeof post>[2] = {}) => t(a, title, { look: artLook(id, 0), style: { font: artBox(id)!.font }, ...x });
  const c = (n: number, font?: string) => ({ style: { ...withBoxColor({}, FREE_BGS[n]), ...(font ? { font } : {}) } });
  const old = make();
  return ([
    t(P.agus, "El del 3.º B sale todas las noches con una valija y vuelve sin nada", { likes: 12, replies: 9, reposts: 1 }),
    t(P.pato, "Me quedan un limón, un kétchup y 4 días hasta cobrar", { ...img(F("heladera")), likes: 63, replies: 148, reposts: 21 }, LEMON),
    g("vampire", P.vale, "Mi abuela anota lo que sueña desde 1974. Me dejó leerlo", { likes: 88, replies: 41, reposts: 12 }),
    t(P.mili, "Tengo 23 y nunca aprendí a andar en bici", { ...c(6), likes: 7, replies: 4 }),
    t(P.lauti, "El gato me mira fijo desde las 3 AM", { ...img(F("gato")), likes: 31, replies: 6, reposts: 3 }),
    t(P.caro, "Renuncié hoy", { ...c(5, "Playfair Display"), likes: 12, replies: 9, reposts: 4 }),
    g("untitled", P.noc, "Borré la carpeta equivocada. ¿Hay vuelta atrás?", { likes: 9, replies: 14, reposts: 1 }),
    t(P.juli, "Fui a ver una banda y terminé arriba del escenario", { ...img(F("recital")), likes: 22, replies: 8, reposts: 5 }),
    t(P.fran, "¿Azúcar o amargo? Esto define todo", { ...img(F("mate")), likes: 16, replies: 57, reposts: 2 }),
    old[4],
    g("bear", P.ro, "Cosas que mi mamá guardó «por las dudas» en los 90", { likes: 14, replies: 11, reposts: 2 }),
    t(P.nico, "¿Qué mentira pusiste en tu currículum?", { ...c(3, "Comic Sans MS"), likes: 34, replies: 72, reposts: 6 }),
    t(P.agus, "Mi perro aprendió a abrir la puerta. Ahora se va solo", { ...img(F("perro")), likes: 27, replies: 12, reposts: 8 }),
    g("sketch", P.luna, "Una señora me confundió con su nieto y le seguí la corriente", { likes: 51, replies: 23, reposts: 9 }),
    t(P.caro, "Se ve así desde mi ventana hace tres días", { ...img(F("tarde")), likes: 11, replies: 3, reposts: 1 }),
    old[1],
    t(P.lauti, "Nadie me avisó que era de disfraces", { ...c(8), likes: 6, replies: 2 }),
    g("jirai", P.ro, "Mi mejor amiga no me habla hace un mes y no sé qué hice", { likes: 8, replies: 16 }),
    t(P.mili, "Hace 40 minutos que estoy en el baño del trabajo", { likes: 5, replies: 3 }),
    t(P.noc, "Encontré mi compu del 2006 y todavía prende", { ...img(F("compu")), likes: 25, replies: 10, reposts: 4 }),
    g("stars", P.noc, "¿Alguien más soñó lo mismo anoche?", { likes: 6, replies: 5 }),
    t(P.pato, "Ranking de galletitas. No acepto críticas", { ...c(9, "Poppins"), likes: 13, replies: 44, reposts: 1 }),
    old[7],
    t(P.fran, "Me ofrecieron 40 mil por mi @", { ...c(11), likes: 17, replies: 21 }),
  ]).map(p => (p.attach ? { ...p, attach: { ...p.attach, ownerHandle: undefined } } : p));
};
const BOXES = BOX_TEMPLATES.map((t, i) => post([P.ro, P.vale, P.noc][i % 3], ["hoy salgo temprano", "no me esperen despiertos que llego mañana", "¿alguien vio mi otra media?"][i % 3] + " (" + t.name + ")", { look: frame(t.name), likes: 4 + i, replies: i % 4 }));
const TROLL: () => WallPost[] = () => [
  post(P.mili, "", img(pic(6000, 20, "#ff0055", "#ffffff"))),
  post(P.nico, "20 × 6000", img(pic(20, 6000, "#00ccff", "#ffffff"))),
  post(P.noc, "", img(pic(5, 5, "#ffee00", "#ff0000"))),
  post(P.luna, "A".repeat(280)),
  post(P.nico, "h\no\nl\na\n\nc\nh\na\nu\n\nx\nd"),
  post(P.mili, "Z̸̢̛͚̫̱̈́͋̓a̷̧̛͕͈͂̈́̕l̴̨̛͚̖̈́̐̚g̶̡̛̱̲̈́̅͝o̷̢̧̗̿̋̏͠ t̸̢̛̛͚̫̱̓e̷̢̧̗̿̋̏͠ẍ̸̢̛͚̫̱́͋̓ẗ̴̨̛͚̖́̐̚"),
  post(P.noc, "", { attach: { ownerId: "x", key: "im:9", src: "", kind: "image", gone: true } }),
  post(P.luna, "imagen que no carga", img("/no-existe.png")),
  post(P.luna, "https://ejemplo.com/una/direccion/larguisima/que/no/termina/nunca?con=parametros&y=mas"),
];
const talk = (p: WallPost): WallPost[] => ([
  [P.mili, "limonada con ketchup, la cena de los campeones", { style: { bg: "#ffd60a", color: "#111114", font: "Comic Sans MS" } }],
  [P.noc, "el pepinillo te está mirando", { look: frame("Matrix"), style: { font: "Space Mono" } }],
  [P.agus, "pide pizza"],
  [p.author, "@agus con qué plata", { style: { bg: "#f4f1ea", color: "#111114" } }],
  [P.caro, "fuerza", { style: { bg: "#0a2a3a", color: "#5ac8fa", font: "Great Vibes" } }],
  [P.agus, "@noctua jajaja me fijé y es verdad"],
  [P.juli, "apaga la luz de la heladera y problema resuelto", { style: { bg: "#af52de", color: "#ffffff", font: "Quicksand" } }],
  [P.vale, "yo eso lo veo como una naturaleza muerta", { look: frame("Gótico"), style: { font: "UnifrakturCook" } }],
  [P.nico, "un limón es el 50% de una limonada"],
  [P.fran, "@nico.t y el otro 50% es la actitud", { style: { bg: "#ff9f0a", color: "#111114" } }],
] as [PostAuthor, string, Parameters<typeof post>[2]?][]).map(([a, t, x]) => post(a, t, { ...x, parentId: p.id, wallOwner: p.wallOwner }));

const chat = (p: WallPost): WallPost[] => ([
  [P.mili, "jajaja no puede ser", { style: { bg: "#ffd60a", color: "#111114", font: "Comic Sans MS" } }],
  [P.noc, "¿y después qué pasó?", { look: frame("Matrix"), style: { font: "Space Mono" } }],
  [P.agus, "a mí me pasó algo parecido, pero con mi primo"],
  [p.author, "@noctua mañana cuento la segunda parte"],
  [P.caro, "necesito la parte dos", { style: { bg: "#0a2a3a", color: "#5ac8fa", font: "Great Vibes" } }],
  [P.nico, "esto no lo inventa nadie"],
  [P.juli, "me quedé pensando en esto todo el día", { style: { bg: "#af52de", color: "#ffffff", font: "Quicksand" } }],
] as [PostAuthor, string, Parameters<typeof post>[2]?][]).map(([a, t, x]) => post(a, t, { ...x, parentId: p.id, wallOwner: p.wallOwner }));

/** A design from before: a box of the classic ones, a bubble of its own inside, a pet and a blinkie. */
const oldLook = (n: number, deco: boolean): PostLook => ({ frame: { ...BOX_TEMPLATES[n % BOX_TEMPLATES.length], id: `t${n}` }, box: { bg: { kind: "gradient", color: "#a05cd0", to: "#8a7bff", angle: 135 }, frame: "neon", frameColor: "#5fe1ff" },
  pets: [{ kind: "mochi", mode: "roam" }], ...(deco ? { deco: { size: 1, place: "below", items: [{ ...BLINKIE_TEMPLATES[0], id: "t0" }] } } : null) });

/** Cards between the posts; &cards=/dir = its pictures c0.jpg … c5.jpg, &cards=0 = none. */
const CARDS = (dir: string | null | undefined): ExploreItem[] => (dir === "0" ? [] : ["mori", "gloria", "seven", "lunita", "sin.sol", "kairo", "nube", "tomi", "abril", "zeta"].map((h, i) => ({ userId: `c-${h}`, handle: h, name: h, isNew: false, favorite: i === 3,
  thumb: dir ? `${dir}/c${i % 6}.jpg` : pic(480, 600, ["#8a2be2", "#ff4d00", "#0a7766", "#d11", "#222", "#c86"][i % 6], "#fff"), ...(i === 1 ? { pro: "pro" as const } : {}) })));

export default function FeedMock() {
  const [q, setQ] = useState<URLSearchParams | null>(null);
  const [vw, setVw] = useState(1280);
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    bench.offline = true; bench.wait = Number(p.get("wait")) || 0; bench.fail = !!p.get("fail"); bench.pics = ["heladera", "gato", "recital", "mate", "perro", "tarde", "compu"].map(F);
    setQ(p); setVw(window.innerWidth);
    // &plan=free|new|premium|pro|founder (new = created after the Premium cut): what each account sees in Publicar.
    const plan = p.get("plan");
    // Twice: reading the (missing) session can end after the first one.
    if (plan) for (const ms of [900, 2600]) window.setTimeout(() => _devSetMyPlan(plan === "pro" || plan === "founder" ? plan : null, plan === "premium", plan === "new" ? "2026-12-20T00:00:00Z" : undefined,
      // &old=1: somebody who already published with a design from before.
      p.get("old") ? { look: oldLook(3, true), active: "x", presets: [{ id: "x", name: "Viejo", look: oldLook(3, true) }] } : undefined), ms);
    if (p.get("t")) { document.documentElement.dataset.gfTheme = p.get("t")!; document.documentElement.dataset.editorTheme = p.get("t")!; }
  }, []);
  const [view, setView] = useState<SocialView>("feed");
  const troll = !!q?.get("troll"), fresh = q?.get("v") === "nuevo", titles = q?.get("v") === "titulos";
  const [, bump] = useState(0);
  const demo = useMemo<FeedDemo>(() => {
    if (q?.get("badges")) Object.values(P).forEach(dress);
    const item = (p: WallPost): FeedItem => ({ kind: "post", at: p.createdAt, actor: p.author, post: p });
    const page = () => ({ items: (troll ? [...TROLL(), ...make()] : titles ? TITLED() : q?.get("real") ? real() : fresh ? NEW() : make()).map(item), sugg: [] });
    const res = (i: number) => ({ ownerId: "x", ownerHandle: "lunamar", key: `im:${i}`, src: pic(500, 400 + i * 60, ["#8a2be2", "#ff4d00", "#0a7", "#d11", "#222"][i], "#fff") });
    const one = page();
    if (!fresh && !titles) one.items.splice(6, 0, ...[0, 1, 2, 3, 4].map(i => ({ kind: "repost_resource", at: new Date(Date.now() - 6 * 17 * 60e3 - i * 1000).toISOString(), actor: P.vale, resource: res(i) }) as unknown as FeedItem));
    if (!titles) one.items.splice(3, 0, { kind: "repost_post", at: new Date().toISOString(), actor: P.luna, post: post(P.nico, "esto lo reposteó otra persona") });
    const said = new Map<string, WallPost[]>();
    // Whoever tries it, with the plan of &plan=.
    const tester = (): PostAuthor => { const pro = myProNow(); return { ...P.yo, handle: "tu", name: "tu", photo: null, bg: "#1c1c1c", ...(pro ? { pro: { tier: pro.tier, serial: null, prefs: {} } } : {}) } as PostAuthor; };
    const dressed = (style: PostStyle): PostStyle => { const pr = myProNow()?.prefs; return { ...style, ...(pr && !pr.plain && pr.look ? { pro: pr.look } : {}) } as PostStyle; };
    // Two of them with people writing right now (feedMix.ts puts them up).
    const answers = one.items.filter(i => i.kind === "post" && i.post!.replies > 1).slice(-2).flatMap((i, n) => ["a", "b", "c"].slice(n).map((who, k) => ({ parent_id: i.post!.id, author_user_id: who, created_at: new Date(Date.now() - (k + 2) * 6e4).toISOString() })));
    return {
      titles, ...(titles ? { publish: (body, style, attach, title) => { one.items.unshift(item(post(tester(), body, { style: dressed(style), title, createdAt: new Date().toISOString(), likes: 0, replies: 0, reposts: 0, liked: false, ...(attach ? { attach: { ownerId: "x", key: attach.key, src: attach.src, kind: "image" } } : {}) }))); } } : {}),
      answers, viewer: "u-yo", pages: [one, page(), page()], cards: CARDS(q?.get("cards")), pinned: [post(P.luna, "Hola, métanse al Discord", { pinned: false, likes: 41, replies: 12 })],
      thread: p => {
        if (!said.has(p.id)) said.set(p.id, p.author.id === P.yo.id ? [] : titles && !p.title?.includes("limón") ? chat(p) : talk(p));
        const none = () => {};
        const own = titles ? async (body: string, style: PostStyle) => { said.set(p.id, [...said.get(p.id)!, post(tester(), body, { parentId: p.id, style: dressed(style), createdAt: new Date().toISOString(), likes: 0, replies: 0, reposts: 0, liked: false })]); return null; } : null;
        const liked = titles ? (id: string) => { said.set(p.id, said.get(p.id)!.map(r => (r.id === id ? { ...r, liked: !r.liked, likes: r.likes + (r.liked ? -1 : 1) } : r))); bump(n => n + 1); } : none;
        return { list: said.get(p.id)!, owner: false, canWrite: true, like: liked, remove: none, report: none, send: own ?? (async () => "Solo una prueba: no se publica nada.") } satisfies ThreadCtl;
      },
    };
  }, [troll, fresh, titles, q]);
  const [posts, setPosts] = useState<WallPost[]>([]);
  useEffect(() => { setPosts([...(troll ? TROLL() : []), ...make()]); }, [troll]);
  const [replies, setReplies] = useState<Record<string, WallPost[]>>({});
  // ?v=muros: some walls in big, everything together.
  const [walls, setWalls] = useState<Record<string, WallPost[]>>({});
  useEffect(() => {
    if (q?.get("v") !== "muros") return;
    const pics = ["tarde", "gato", "recital", "mate", "perro", "compu", "heladera"], ph = (a: PostAuthor, i: number, x: object = {}) => post(a, "", { ...img(F(pics[i % 7])), likes: 3 + i * 5, replies: i % 3, ...x });
    const shots = (a: PostAuthor) => [...Array(16)].map((_, i) => i % 5 === 3 ? { ...ph(P.lauti, i), repost: { id: `r${i}`, at: new Date().toISOString() } } as unknown as WallPost : ph(a, i, i % 6 === 2 ? { look: artLook("vampire", 0) } : {}));
    const me = { ...P.yo, handle: "tu.usuario", photo: F("av-gato") };
    const said = "Hay un tipo de silencio que no es enojo. Es más parecido a dejar una luz prendida y salir de la casa sin hacer ruido. Este verano lo practiqué bastante: dejé mensajes sin abrir, dije que no a dos asados y me fui a caminar sin avisarle a nadie, y no se cayó";
    const q1 = ["¿Cuál es el mejor disco para llorar en el colectivo?", "Los finales abiertos son de cobarde", "¿Se puede ser amigo de un ex?", "Digan un sonido que ya no existe", "¿Leer dos veces el mismo libro es perder el tiempo?", "El mate dulce debería ser legal"];
    setWalls({ [MINE]: [post(me, said, { title: "El verano que aprendí a no contestar", replies: 21, likes: 40 }), ...shots(me).flatMap((p, i) => (i % 3 === 1 ? [p, post(me, ["hoy no salgo", q1[0], "nueva sala, pasen", q1[2], "mañana subo la segunda parte"][(i - 1) / 3], { replies: i === 4 ? 64 : 0 })] : [p]))], "u-mili": shots(P.mili),
      "u-luna.rota": [post(P.luna, said, { title: "El verano que aprendí a no contestar", ...img(F("tarde")), replies: 21, likes: 40 }), post(P.luna, "Un cargador que no sirve para nada, dos entradas de cine borradas y una carta sin firmar.", { title: "Cosas que encontré en una caja del 2009", replies: 8 }), post(P.luna, "mañana subo la segunda parte", { replies: 0 })],
      "u-vale.exe": q1.map((t, i) => post(P.vale, t, { title: t, replies: [64, 112, 87, 41, 58, 203][i], likes: 9 * i })), "u-ro.exe": make().map(p => ({ ...p, author: P.ro })) });
    const o = q.get("open") ?? "me", who = { mili: P.mili, luna: P.luna, vale: P.vale, ro: P.ro }[o];
    openWallTab({ id: P.mili.id, handle: P.mili.handle, photo: P.mili.photo }); openWallTab({ id: P.luna.id, handle: P.luna.handle, photo: P.luna.photo });
    if (who) openWallTab({ id: who.id, handle: who.handle, photo: who.photo }); else openMyWall();
  }, [q]);
  const wallDemo = useMemo(() => {
    const LOOK: Record<string, [string, string, string, string]> = { [MINE]: ["#0b0912", "#e6dcff", "UnifrakturCook", "cosas que brillan de noche"], "u-mili": ["#d9dbdc", "#111114", "Playfair Display", "todo lo que se ve cuando no hay nadie"], "u-luna.rota": ["#f3ece0", "#2a201a", "Playfair Display", "escribo cuando no puedo dormir"], "u-vale.exe": ["#000000", "#ffffff", "DM Sans", ""], "u-ro.exe": ["#0f1620", "#e8eef7", "Space Mono", "de todo un poco"] };
    return Object.fromEntries(Object.entries(walls).map(([id, posts]) => {
      const a = id === MINE ? { ...P.yo, handle: "tu.usuario" } : Object.values(P).find(x => x.id === id)!, [bg, color, font, status] = LOOK[id];
      const card = { photo: a.photo ? new URL(a.photo, window.location.origin).href : "", name: a.handle, handle: a.handle, status, nameFont: font, effects: {}, commentsBox: { bgMode: "own", bg, color, font }, wallEffects: { bg: { color: bg } } } as unknown as ProfileCardData;
      const w = { posts, loaded: true, more: false, off: false, viewer: "u-yo", isOwner: id === MINE, canWrite: true, replies: {}, loadMore: () => {}, loadReplies: () => {}, like: () => {}, remove: () => {}, report: async () => true, pin: () => {}, repost: () => {}, post: async () => null } as unknown as WallState;
      return [id, { author: a, card, w } satisfies BigWallDemo];
    }));
  }, [walls]);
  if (!q) return null;
  // &room=tarde (a photo) or &room=%23336699 (a color): my room's background behind everything.
  const rq = q.get("room"), mock: RoomBg | null = !rq ? null : rq[0] === "#" ? { color: rq } : { image: F(rq) };
  const v = q.get("v") ?? "feed";
  const room = "radial-gradient(circle at 50% 30%, #3a2f55, #121015)";
  if (v === "post") return <div style={{ minHeight: "100vh", background: room }}><ComposeSheet meId="00000000-0000-0000-0000-000000000000" onClose={() => {}} /><PaywallHost /></div>;
  if (v === "box") return (
    <div className="pstf-black" style={{ minHeight: "100vh", padding: 6 }}>
      <PostGrid deps={() => []} items={BOXES.map(p => tileItem(p.id, p))} render={(id, o) => <PostTile post={BOXES.find(p => p.id === id)!} ink="#f5f5f7" accent="#fff" wallBg="#000000" viewer="u-yo" onLike={() => {}} {...o} />} />
    </div>
  );
  // ?v=publicar: the Dock's «Post» (&open=styles|color|font|fx|more, &art=, &text=, &box=3 = an old box with a bubble inside, &fx=1).
  if (v === "publicar") {
    const a = q.get("art") as ArtId | null, dressed = !!(a || q.get("text") || q.get("title") || q.get("bg") || q.get("box") || q.get("pic"));
    return (
      <div style={{ minHeight: "100vh", background: room }}>
        <QuickPost sheet words titles={q.has("title")} attachFor="u-yo" onClose={() => {}} onSent="Publicado en tu muro" open={q.get("open") as PanelId | null}
          onSend={async (body, style, attach, title) => { setTimeout(() => console.log("post", JSON.stringify({ body, style, attach, title }))); return null; }}
          start={dressed ? { look: a ? artLook(a, Number(q.get("av")) || 0) : q.get("box") ? oldLook(+q.get("box")!, !!q.get("fx")) : undefined, attach: q.get("pic") ? { ownerId: "x", key: "im:1", src: F(q.get("pic")!), kind: "image" as const } : undefined, title: q.get("title") ?? "", text: q.get("text") ?? "",
            style: a ? { font: artBox(a)!.font, ...(q.get("fx") && q.get("fx") !== "1" ? { fx: q.get("fx") as PostStyle["fx"] } : {}) } : q.get("box") ? { font: "Playfair Display", color: "#c6f432", fx: q.get("fx") ? "bounce" : undefined } : q.get("bg") ? { bg: q.get("bg")!, color: q.get("c") ?? "#111114", font: q.get("f") ?? undefined } : {} } : undefined} />
        <PaywallHost />
      </div>
    );
  }
  // ?v=art&only=moon,cloud:2 = just those (theme:variant), 330 px each (or &w=, &h=).
  if (v === "art" && q.get("only")) return (
    <div className="pstf-black" style={{ minHeight: "100vh", padding: 22, display: "flex", flexWrap: "wrap", gap: 22, alignItems: "stretch" }}>
      {q.get("only")!.split(",").map(k => { const [id, av] = k.split(":"), b = artBox(id); return b && <div key={k} style={{ width: Number(q.get("w")) || 330, minHeight: Number(q.get("h")) || 170, display: "flex", flexDirection: "column" }}><PostTile post={post(P.ro, `${b.name} ${b.variants[Number(av) || 0].name}. hoy salgo temprano`, { look: artLook(b.id, Number(av) || 0), style: { font: b.font }, likes: 4, replies: 2 })} ink="#f5f5f7" accent="#fff" wallBg="#000000" viewer="u-yo" onLike={() => {}} width={Number(q.get("w")) || 330} /></div>; })}
    </div>
  );
  // ?v=art&long=1 = texts of every length, in themes, bubbles and plain pieces.
  if (v === "art" && q.get("long")) {
    const talk = "Hola gente, bueno nada, este es un feed experimental que se me ocurrió anoche, así que pónganse a probar cosas y a ser creativos. Sé que puede ser difícil de digerir, pero si lo aprenden a usar va a estar bueno. ";
    const longs = Array.from({ length: 36 }, (_, i) => post([P.ro, P.vale, P.noc][i % 3], talk.repeat(5).slice(0, [30, 230, 90, 420, 160, 640, 280, 60, 330][i % 9]).trim(), {
      likes: i % 7, replies: i % 3, ...(i % 3 === 0 ? { look: artLook((q.get("frame") as ArtId | null) ?? ART_BOXES[(i * 5) % ART_BOXES.length].id, 0), style: { font: ART_BOXES[(i * 5) % ART_BOXES.length].font, ...(q.get("fx") ? { fx: q.get("fx") as PostStyle["fx"] } : {}) } } : i % 3 === 1 ? { style: { bg: "#2c4478", color: "#ffffff", ...(i % 2 ? { fx: "bounce" } : {}) } } : {}) }));
    return <div className="pstf-black" style={{ minHeight: "100vh", padding: 12 }}><PostGrid deps={() => []} items={longs.map(p => tileItem(p.id, p))} render={(id, o) => <PostTile post={longs.find(p => p.id === id)!} ink="#f5f5f7" accent="#fff" wallBg="#000000" viewer="u-yo" onLike={() => {}} {...o} />} /></div>;
  }
  // ?v=fotos: posts that are only a picture. Every theme (&only=… just those), Pro without a frame, and everybody else's inside the box.
  if (v === "fotos") {
    const pics = ["gato", "recital", "tarde", "mate", "perro", "compu", "heladera"], ids = q.get("only")?.split(",") ?? ART_BOXES.map(b => b.id);
    const all = [
      post(P.pato, "", { ...img(F("gato")), likes: 4, replies: 1 }), post(P.vale, "", { ...img(F("tarde")), likes: 9 }), post(P.juli, "", { ...img(F("recital")), likes: 2 }), post(P.luna, "", { ...img(F("mate")), likes: 5, replies: 2 }),
      post(P.caro, "", { ...img(F("perro")), style: { bg: "#ffe1ee", color: "#a81f63" }, likes: 7 }), post(P.ro, "", { ...img(F("compu")), look: frame("Kawaii"), likes: 3 }), post(P.noc, "", { ...img(F("tarde")), look: frame("Windows 98"), likes: 1 }),
      ...ids.map((k, i) => { const [id, av] = k.split(":"); return post([P.ro, P.vale, P.noc][i % 3], "", { ...img(F(pics[i % 7])), look: artLook(id as ArtId, Number(av) || 0), likes: 2 + (i % 8), replies: i % 3 }); }),
    ].map((p, i) => ({ ...p, liked: false, attach: { ...p.attach!, ownerId: i % 5 ? p.author.id : "u-mili", ownerHandle: i % 5 ? undefined : "mili" } }));
    return (
      <div className="pstf-black" style={{ minHeight: "100vh", padding: 12 }}>
        <PostGrid deps={() => []} items={all.map(p => ({ ...tileItem(p.id, p), src: p.attach!.src }))} render={(id, o) => <PostTile post={all.find(p => p.id === id)!} ink="#f5f5f7" accent="#fff" wallBg="#000000" viewer="u-yo" onLike={() => {}} onRepost={() => {}} onReport={() => {}} {...o} />} />
        <ShellToasts />
        <SavedHost viewer="u-yo" />
      </div>
    );
  }
  if (v === "art") return (
    <div className="pstf-black" style={{ minHeight: "100vh", padding: 12 }}>
      <PostGrid deps={() => []} items={[...ARTS, ...MORE].map(p => tileItem(p.id, p))} render={(id, o) => <PostTile post={[...ARTS, ...MORE].find(p => p.id === id)!} ink="#f5f5f7" accent="#fff" wallBg="#000000" viewer="u-yo" onLike={() => {}} {...o} />} />
    </div>
  );
  if (v === "muro") {
    // &mine=1: el muro de la cuenta oficial, con todo publicado hoy (antes salían todos gigantes).
    const mine = q.has("mine") ? ["Hola a todos", "Esto es una prueba del formato", "Entren a este post, adentro lo explico", "Quiero saber qué opinan", "Hoy cambió la grilla", "Una historia con sus comentarios", "Les dije que es experimental", "Buenas noches", "Qué música escuchan", "Último aviso del día", "Dos cosas sobre el Feed"]
      .map((title, i) => post({ ...P.yo, handle: "nico" }, title, { title, likes: 6 + i, replies: i === 4 ? 40 : i % 4, reposts: 0, createdAt: new Date(Date.now() - i * 2.4e6).toISOString() })) : null;
    const w = {
      posts: mine ?? posts, loaded: true, more: false, viewer: "u-yo", isOwner: !q.get("visit"), canWrite: true, replies,
      loadReplies: (id: string) => setReplies(r => ({ ...r, [id]: talk(posts.find(p => p.id === id)!) })), loadMore: () => {},
      like: (id: string) => setPosts(l => l.map(p => (p.id === id ? { ...p, liked: !p.liked, likes: p.likes + (p.liked ? -1 : 1) } : p))),
      remove: (id: string) => setPosts(l => l.filter(p => p.id !== id)), report: async () => true, repost: () => {},
      pin: (id: string, on: boolean) => setPosts(l => l.map(p => ({ ...p, pinned: p.id === id && on }))),
      post: async (body: string, style: PostStyle, parent?: string | null) => {
        const p = post(P.yo, body, { style, likes: 0, replies: 0, reposts: 0, liked: false, createdAt: new Date().toISOString(), parentId: parent ?? null });
        if (parent) setReplies(r => ({ ...r, [parent]: [...(r[parent] ?? []), p] })); else setPosts(l => [p, ...l]);
        return null;
      },
    } as unknown as WallState;
    return (
      <div style={{ minHeight: "100vh", background: room, display: "grid", placeItems: "center" }}>
        <div className="pk-wallbody" data-shot="" style={{ width: Number(q.get("w")) || 380, height: 600, flex: "none", display: "flex", flexDirection: "column", borderRadius: 24, overflow: "hidden", background: "#17161b" }}>
          <WallBody w={w} ink="#f5f5f7" accent="#FF3D8B" wallBg="#17161b" ownerHandle="yo" loginHref="/login" />
        </div>
        <PaywallHost />
      </div>
    );
  }
  // ?v=avisos: an aviso opens its post, with the answer it talks about marked.
  const avisos = v === "avisos";
  const about = posts.find(p => p.replies > 100);
  const said = about ? demo!.thread(about).list! : [];
  const nt = avisos && about ? {
    notices: true, onNotices: () => {},
    noticesDemo: [["mention", 5], ["reply", 0], ["mention", 9], ["like", 2], ["reply", 7]].map(([kind, i]) => {
      const r = said[i as number];
      return { kind, postId: `n${i}`, wallHandle: "pato.ok", body: kind === "like" ? about.body : r.body, at: r.createdAt, actor: r.author } as ActivityItem;
    }),
    noticesPost: (id: string) => ({ post: about, focus: said[Number(id.slice(1))].id, ctl: demo!.thread(about) }),
  } : { onNotices: () => {} };
  if (avisos && !about) return null;
  if (v === "muros" && !wallDemo[MINE]) return null;
  const walled = v === "muros" ? { wallDemo: mock ? Object.fromEntries(Object.entries(wallDemo).map(([k, d]) => [k, { ...d, room: mock }])) : wallDemo, me: { id: "u-yo", card: wallDemo[MINE].card, room: mock } } : { me: { id: "u-yo", room: mock } };
  return (
    <div style={{ minHeight: "100vh", background: room }}>
      {vw >= 700
        ? <DeskSocial view={view} onView={setView} unread={3} {...nt} top={40} bottom={20} viewportW={vw} onClose={() => {}} feedDemo={demo} dock {...walled} />
        : <><PhoneSocial view={view} onView={setView} unread={3} {...nt} bottom={0} feedDemo={demo} {...walled} />{v === "muros" && <PhoneWall demo={walled.wallDemo} />}</>}
      {vw >= 700 && <DeskDock unread={3} widgets mac open={{ social: true }} onRun={() => {}} />}
      <SavedHost viewer="u-yo" />
      <PaywallHost />
      <ShellToasts />
    </div>
  );
}
