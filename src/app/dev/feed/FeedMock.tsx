"use client";
/**
 * /dev/feed (solo dev y Preview): el Feed y el Muro en piezas con posts inventados. Nada se lee ni se guarda.
 * ?v=feed (la ventana Social en la compu, la pantalla en el celular) · ?v=muro (el Muro, 380 px; &w=240 más angosto) ·
 * ?v=post (la hoja «Post» del Dock) · &t=light (tema claro) · &troll=1 (imágenes con medidas imposibles).
 */
import React, { useEffect, useMemo, useState } from "react";
import { DeskSocial } from "@/components/os/DeskSocial";
import { PhoneSocial, type SocialView } from "@/components/os/PhoneSocial";
import type { FeedDemo } from "@/components/feed/FeedPanel";
import { WallBody } from "@/components/wall/WallParts";
import type { ThreadCtl } from "@/components/wall/PostThread";
import { ComposeSheet } from "@/components/wall/AvatarDock";
import { PaywallHost } from "@/components/pro/Paywall";
import { BOX_TEMPLATES } from "@/components/pro/Look";
import { unknownAuthor } from "@/lib/wallAuthors";
import type { PostAuthor, PostStyle, WallPost } from "@/lib/wall";
import type { PostLook } from "@/lib/proCore";
import type { WallState } from "@/hooks/useWall";
import type { FeedItem } from "@/lib/feed";

/** A drawn picture of any size (no files). */
const pic = (w: number, h: number, a: string, b: string, word = "") => `data:image/svg+xml;utf8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="100%" height="100%" fill="${a}"/><circle cx="${w * 0.62}" cy="${h * 0.42}" r="${Math.min(w, h) * 0.3}" fill="${b}"/><text x="${w * 0.06}" y="${h * 0.93}" font-family="Impact,sans-serif" font-size="${Math.min(w, h) * 0.17}" fill="#fff">${word}</text></svg>`)}`;
const face = (a: string, b: string) => pic(80, 80, a, b);
const who = (handle: string, x: Partial<PostAuthor> = {}): PostAuthor => ({ ...unknownAuthor(`u-${handle}`), handle, name: handle, ...x });
const P = {
  luna: who("lunamar", { photo: face("#7b2d5c", "#ffd1e8"), premium: true, bg: "#2b1024", nameColor: "#ffd1e8" }),
  teo: who("teo.wav", { photo: face("#123", "#5cf"), bg: "#10151c", nameColor: "#d7ecff" }),
  kira: who("kira_xx", { photo: face("#300", "#f33"), pro: { tier: "pro", serial: null, prefs: {} } }),
  rey: who("reyfundador", { photo: face("#222", "#fc3"), pro: { tier: "founder", serial: 12, prefs: { ring: { style: "gold" } } } }),
  sol: who("solcito", { bg: "#ffe14d", nameColor: "#201a00" }),
  largo: who("unnombredemasiadolargo", { photo: face("#063", "#bfd"), premium: true }),
  yo: who("yo", { photo: face("#335", "#99f") }),
};
const frame = (name: string): PostLook => { const { name: _n, ...b } = BOX_TEMPLATES.find(t => t.name === name)!; return { frame: { id: "t", ...b } } as PostLook; };
const blk = (text: string, a: string) => ({ id: text, kind: "blinkie" as const, text, font: "pixel" as const, ink: "#ffffff", bg: { kind: "solid" as const, a }, border: { style: "solid" as const, color: "#ffffff" }, anim: "blink" as const });

let n = 0;
const post = (author: PostAuthor, body: string, x: Partial<WallPost> & { style?: PostStyle | null; look?: PostLook } = {}): WallPost => {
  const { look, style, ...rest } = x;
  return { id: `p${++n}`, wallOwner: author.id, wallHandle: author.handle, parentId: null, body, createdAt: new Date(Date.now() - n * 17 * 60e3).toISOString(), author, likes: (n * 7) % 9, replies: n % 4, liked: n % 5 === 0, reposts: n % 3,
    style: look ? { ...style, pro: look } as PostStyle : style ?? null, ...rest };
};
const img = (src: string, kind: "image" | "sticker" = "image"): Partial<WallPost> => ({ attach: { ownerId: "x", ownerHandle: "lunamar", key: kind === "sticker" ? "st:1" : "im:1", src, kind } });
const star = `data:image/svg+xml;utf8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="300" height="300"><path d="M50 4l13 32 34 2-26 22 9 34-30-19-30 19 9-34L3 38l34-2z" fill="#ff5fd2" stroke="#fff" stroke-width="4"/></svg>')}`;

const make = (): WallPost[] => [
  post(P.teo, "hola"),
  post(P.kira, "nadie entiende lo que es dormir a las 6", { look: frame("Gótico"), likes: 11, replies: 6 }),
  post(P.luna, "hoy estrené la card nueva y me puse a llorar jaja", { style: { bg: "#ff9ecb", color: "#5a0c36", font: "Pacifico" } }),
  post(P.sol, "¿alguien juega algo ahora?", { style: { bg: "#d8ff3e", color: "#111111", fx: "wave" }, replies: 9, likes: 3 }),
  post(P.rey, "domingo", { style: { bg: "#0b0a24", color: "#ffe9a8" } }),
  post(P.teo, "", img(pic(900, 1300, "#1b2bff", "#ffe600", "FLYER"))),
  post(P.largo, "Ayer encontré el disco que escuchaba mi hermana cuando éramos chicas. Lo puse entero, sin saltar nada, y me acordé de la pieza, de la lámpara naranja y de cómo cantaba mal a propósito para hacerme reír.\n\nSi tienen un disco así, pónganlo hoy."),
  post(P.kira, "TE EXTRAÑO", { style: { bg: "#100006", color: "#ff2d55", fx: "shake" }, likes: 22, replies: 14 }),
  post(P.luna, "buen día", { look: frame("Kawaii") }),
  post(P.teo, "este sticker lo hice yo", { ...img(star, "sticker"), style: { bg: "#20242c", color: "#ffffff" } }),
  post(P.rey, "nueva sala, pasen y dejen algo", { look: { ...frame("Windows 98"), pets: [{ kind: "fox" }] } }),
  post(P.sol, "mi gato aprendió a abrir la puerta", img(pic(1200, 800, "#e85d2a", "#fff3d6", "GATO"))),
  post(P.kira, "colecciono blinkies", { look: { ...frame("Y2K"), deco: { items: [blk("ONLINE", "#7a1cff"), blk("NO DM", "#111111"), blk("LOVER", "#ff2f7a")], size: 1, place: "below" } } as PostLook }),
  post(P.teo, "ok"),
  post(P.luna, "las letras chiquitas también cuentan", { style: { size: 12, font: "Special Elite" } }),
  post(P.rey, "", img(pic(1000, 1000, "#0a0a0a", "#31ff7a", "MATRIX"))),
];
const TROLL: () => WallPost[] = () => [
  post(P.sol, "", img(pic(6000, 20, "#ff0055", "#ffffff"))),
  post(P.teo, "20 × 6000", img(pic(20, 6000, "#00ccff", "#ffffff"))),
  post(P.kira, "", img(pic(5, 5, "#ffee00", "#ff0000"))),
  post(P.luna, "A".repeat(280)),
  post(P.teo, "h\no\nl\na\n\nc\nh\na\nu\n\nx\nd"),
  post(P.sol, "Z̸̢̛͚̫̱̈́͋̓a̷̧̛͕͈͂̈́̕l̴̨̛͚̖̈́̐̚g̶̡̛̱̲̈́̅͝o̷̢̧̗̿̋̏͠ t̸̢̛̛͚̫̱̓e̷̢̧̗̿̋̏͠ẍ̸̢̛͚̫̱́͋̓ẗ̴̨̛͚̖́̐̚"),
  post(P.kira, "", { attach: { ownerId: "x", key: "im:9", src: "", kind: "image", gone: true } }),
  post(P.rey, "imagen que no carga", img("/no-existe.png")),
  post(P.luna, "https://ejemplo.com/una/direccion/larguisima/que/no/termina/nunca?con=parametros&y=mas"),
];
const talk = (p: WallPost): WallPost[] => [
  post(P.sol, "me pasa igual", { parentId: p.id }), post(p.author, "@solcito entonces hagamos un club", { parentId: p.id, style: { bg: "#d8ff3e", color: "#111111" } }),
  post(P.rey, "yo me sumo, tengo termo", { parentId: p.id }), post(P.luna, "🖤", { parentId: p.id }),
];

export default function FeedMock() {
  const [q, setQ] = useState<URLSearchParams | null>(null);
  const [vw, setVw] = useState(1280);
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    setQ(p); setVw(window.innerWidth);
    if (p.get("t")) { document.documentElement.dataset.gfTheme = p.get("t")!; document.documentElement.dataset.editorTheme = p.get("t")!; }
  }, []);
  const [view, setView] = useState<SocialView>("feed");
  const troll = !!q?.get("troll");
  const demo = useMemo<FeedDemo>(() => {
    const item = (p: WallPost): FeedItem => ({ kind: "post", at: p.createdAt, actor: p.author, post: p });
    const page = () => ({ items: (troll ? [...TROLL(), ...make()] : make()).map(item), sugg: [] });
    const res = (i: number) => ({ ownerId: "x", ownerHandle: "lunamar", key: `im:${i}`, src: pic(500, 400 + i * 60, ["#8a2be2", "#ff4d00", "#0a7", "#d11", "#222"][i], "#fff") });
    const one = page();
    one.items.splice(6, 0, ...[0, 1, 2, 3, 4].map(i => ({ kind: "repost_resource", at: new Date(Date.now() - 6 * 17 * 60e3 - i * 1000).toISOString(), actor: P.kira, resource: res(i) }) as unknown as FeedItem));
    one.items.splice(3, 0, { kind: "repost_post", at: new Date().toISOString(), actor: P.luna, post: post(P.teo, "esto lo reposteó otra persona") });
    const said = new Map<string, WallPost[]>();
    return {
      viewer: "u-yo", pages: [one, page(), page()], pinned: [post(P.rey, "Hola, métanse al Discord", { pinned: false, likes: 41, replies: 12 })],
      thread: p => {
        if (!said.has(p.id)) said.set(p.id, talk(p));
        const none = () => {};
        return { list: said.get(p.id)!, owner: false, canWrite: true, like: none, remove: none, report: none, block: none, send: async () => "Solo una prueba: no se publica nada." } satisfies ThreadCtl;
      },
    };
  }, [troll]);
  const [posts, setPosts] = useState<WallPost[]>([]);
  useEffect(() => { setPosts([...(troll ? TROLL() : []), ...make()]); }, [troll]);
  const [replies, setReplies] = useState<Record<string, WallPost[]>>({});
  if (!q) return null;
  const v = q.get("v") ?? "feed";
  const room = "radial-gradient(circle at 50% 30%, #3a2f55, #121015)";
  if (v === "post") return <div style={{ minHeight: "100vh", background: room }}><ComposeSheet meId="00000000-0000-0000-0000-000000000000" left={24} bottom={110} onClose={() => {}} /><PaywallHost /></div>;
  if (v === "muro") {
    const w = {
      posts, loaded: true, more: false, viewer: "u-yo", isOwner: !q.get("visit"), canWrite: true, replies,
      loadReplies: (id: string) => setReplies(r => ({ ...r, [id]: talk(posts.find(p => p.id === id)!) })), loadMore: () => {},
      like: (id: string) => setPosts(l => l.map(p => (p.id === id ? { ...p, liked: !p.liked, likes: p.likes + (p.liked ? -1 : 1) } : p))),
      remove: (id: string) => setPosts(l => l.filter(p => p.id !== id)), report: async () => true, block: async () => true, repost: () => {},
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
  return (
    <div style={{ minHeight: "100vh", background: room }}>
      {vw >= 700
        ? <DeskSocial view={view} onView={setView} unread={3} onNotices={() => {}} top={40} bottom={20} viewportW={vw} onClose={() => {}} feedDemo={demo} />
        : <PhoneSocial view={view} onView={setView} unread={3} onNotices={() => {}} bottom={0} feedDemo={demo} />}
      <PaywallHost />
    </div>
  );
}
