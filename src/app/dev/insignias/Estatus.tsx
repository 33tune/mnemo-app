"use client";
/** Propuesta de estatus (2026-12-29): placa de Fundador, ranking de los que invitan y pared de Fundadores. Datos inventados; nada conectado. */
import React from "react";
import "./estatus.css";
import type { ProfileCardData } from "@/types";
import type { WallPost } from "@/lib/wall";
import ProfileCard from "@/components/canvas/ProfileCard";
import { DeskDock } from "@/components/os/DeskDock";
import { PhoneDock } from "@/components/os/PhoneDock";
import { MlSegmented } from "@/ui/os";
import { PostTile, tileItem } from "@/components/post/PostTile";
import { PostGrid } from "@/components/post/PostGrid";
import { unknownAuthor } from "@/lib/wallAuthors";
import { NameBadges } from "@/components/badges/BadgeIcon";
import { PixelText, pad4 } from "@/components/badges/StatusTag";

const noop = () => {};
const F = (n: string) => `/dev-feed/${n}.png`;
const W = 300, H = 420;
function Mini({ h, av, bg, scale, light }: { h: string; av: string; bg: string; scale: number; light?: string[] }) {
  const card = { id: `m-${h}`, x: 0, y: 0, w: W, h: H, zIndex: 1, layer: 2, depth: 0.5, rotation: 0, format: "vertical", pfpAnchorX: 0.5, pfpAnchorY: 0.24, photo: F(av), name: h, handle: h, status: "", textAlign: "center",
    photoX: 50, photoY: 40, textX: 50, textY: 76, pfpSizePx: 150, photoSize: "md", bgColor: bg, bgImage: "", borderRadius: 24, opacity: 1, isPublic: true,
    effects: light ? { motion: { borderRun: { enabled: true, intensity: 1, speed: 1, width: 4, palette: "custom", colors: light } } } : {} } as unknown as ProfileCardData;
  return <div style={{ width: W * scale, height: H * scale, position: "relative", flex: "none" }}><div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, transform: `scale(${scale})`, transformOrigin: "0 0" }}>
    <ProfileCard card={card} isSel={false} draggingId={null} parallaxTransform="none" onMouseDown={noop} onClick={noop} onResizeMD={noop} updateProfile={noop} canInteract={false} /></div></div>;
}

const TOP: [string, string, string, number, string[], number][] = [
  ["mili", "av-mochi", "#ff6fae", 31, ["inv:64"], 0], ["caro", "av-tarde", "#ff8a3d", 24, ["fd:12", "inv:38"], 1], ["vale.exe", "av-murci", "#3b2bff", 19, ["inv:104"], -1],
  ["lauti", "av-gato", "#0d0f12", 14, ["inv:22"], 2], ["juli", "av-recital", "#6a1f9c", 11, ["inv:11", "gem"], 0], ["pato.ok", "av-limon", "#c8f000", 9, ["fd:3", "inv:9"], 3], ["fran", "av-mate", "#3f7d5a", 6, ["star"], -2], ["noctua", "av-zorro", "#222", 5, [], 1],
];
const Move = ({ n }: { n: number }) => <span className="rk__mv" data-d={n > 0 ? "up" : n < 0 ? "down" : undefined}>{n ? <><svg width="8" height="8" viewBox="0 0 4 4" shapeRendering="crispEdges" fill="currentColor" style={{ transform: n < 0 ? "scaleY(-1)" : undefined }}><path d="M1.5 0h1v1h-1zM.5 1h3v1h-3zM0 2h4v1H0z" /></svg>{Math.abs(n)}</> : "="}</span>;

function Ranking({ wide }: { wide: boolean }) {
  const pod = [TOP[1], TOP[0], TOP[2]], place = [2, 1, 3], size = wide ? [0.5, 0.64, 0.5] : [0.34, 0.42, 0.34];
  return (
    <div className="rk"><div className="rk__in">
      <header className="rk__head"><div><h2>Los que más invitan</h2><p>Los 3 primeros llevan <b>TOP</b> al lado de su nombre hasta que alguien los pase.</p></div>
        <div className="rk__when"><span data-on="">Esta semana</span><span>De siempre</span></div><small className="rk__end">Termina en 2 d 14 h</small></header>
      <div className="rk__pod">{pod.map(([h, av, bg, n], i) => <div key={h} className="rk__p" data-n={place[i]}>
        <Mini h={h} av={av} bg={bg} scale={size[i]} light={place[i] === 1 ? ["#ff4a3d", "#ffc93d"] : undefined} />
        <div className="rk__base"><i><PixelText text={String(place[i])} px={wide ? 5 : 4} /></i><b>@{h}</b><span><strong>{n}</strong> invitados</span></div></div>)}</div>
      <ol className="rk__list">{TOP.slice(3).map(([h, av, , n, b, mv], i) => <li key={h}><em>{i + 4}</em><Move n={mv} /><i style={{ backgroundImage: `url(${F(av)})` }} /><b data-fd={b[0]?.startsWith("fd") || undefined}>@{h}</b><NameBadges arts={b} /><strong>{n}</strong></li>)}</ol>
    </div>
      <div className="rk__me"><em>14</em><i style={{ backgroundImage: `url(${F("av-cuervo")})` }} /><p><b>Trajiste 2 personas esta semana</b><span>Con 4 más pasas a @noctua y entras a la lista</span></p><button type="button" className="ml-btn ml-btn--primary">{wide ? "Copiar mi link" : "Invitar"}</button></div>
    </div>
  );
}

const FD: [string, string, string, string][] = [["nico", "av-compu", "#101014", "30 nov"], ["mateo", "av-perro", "#4a90e2", "30 nov"], ["pato.ok", "av-limon", "#c8f000", "1 dic"], ["agus", "av-zorro", "#7a2b4f", "3 dic"], ["luna", "av-cuervo", "#241433", "9 dic"]];
function Founders({ wide }: { wide: boolean }) {
  const s = wide ? 0.56 : 0.5, next = FD.length + 1;
  return (
    <div className="rk fdw"><div className="rk__in">
      <header className="rk__head"><div><h2>Fundadores</h2><p>Cada número se entrega una sola vez. Quien llega antes tiene el más bajo, para siempre.</p></div></header>
      <div className="fdw__grid">
        <article className="fdw__c fdw__next"><div className="fdw__hole" style={{ width: W * s, height: H * s }}><span>Este todavía<br />no es de nadie</span></div><div className="fdw__plate"><PixelText text={pad4(next)} px={wide ? 4 : 3} /></div><button type="button">Lo quiero · US$10</button></article>
        {FD.map(([h, av, bg, d], i) => <article key={h} className="fdw__c"><Mini h={h} av={av} bg={bg} scale={s} /><div className="fdw__plate"><PixelText text={pad4(i + 1)} px={wide ? 4 : 3} /></div><p><b>@{h}</b><span>{d}</span></p></article>)}
      </div>
    </div></div>
  );
}

const post = (h: string, av: string, body: string, badges: string[], n: number, src?: string, more?: object) => ({ id: h + n, wallOwner: h, wallHandle: h, parentId: null, body, createdAt: new Date(Date.now() - n * 9e5).toISOString(), author: { ...unknownAuthor(`u-${h}`), handle: h, name: h, photo: F(av), bg: "#1c1c1c", badges, ...more },
  likes: n * 3, replies: n, liked: n === 2, reposts: 1, style: null, ...(src ? { attach: { key: "x", src: F(src), kind: "image" } } : null) }) as unknown as WallPost;
const POSTS: WallPost[] = [
  post("luna", "av-cuervo", "me levanté a las 3 de la tarde y ya se hizo de noche otra vez", ["fd:5", "inv:12"], 4), post("fran", "av-mate", "mates y a dormir", [], 1), post("mili", "av-mochi", "gané la semana jajaj quién me alcanza", ["top:1", "inv:64"], 6, undefined, { fire: 5 }),
  post("caro", "av-tarde", "", ["fd:12", "top:2"], 5, "tarde"), post("lauti", "av-gato", "alguien más ordena los libros por color", ["inv:22", "star"], 3, undefined, { fire: 4 }), post("gael", "av-compu", "me sumé hoy, denme temas para escuchar", ["fd:340"], 2),
  post("juli", "av-recital", "", ["gem"], 2, "mate"), post("sol", "av-zorro", "primer invierno en la ciudad nueva", ["inv:3"], 1),
];
function Feed() {
  return <div className="rk pstf-black"><div className="rk__in rk__feed"><PostGrid deps={() => []} items={POSTS.map(p => tileItem(p.id, p))} render={(id, o) => <PostTile post={POSTS.find(p => p.id === id)!} ink="#f5f5f7" accent="#fff" wallBg="#000000" viewer="u-yo" onLike={noop} onRepost={noop} onReport={noop} {...o} />} /></div></div>;
}

export function Estatus({ q, wide }: { q: URLSearchParams; wide: boolean }) {
  const s = q.get("s") ?? "feed", body = s === "ranking" ? <Ranking wide={wide} /> : s === "fundadores" ? <Founders wide={wide} /> : <Feed />;
  React.useEffect(() => { document.documentElement.dataset.socialFull = ""; }, []);
  if (wide) return (
    <><section className="ml ml-dsocial ml-dsocial--full ml-dsocial--dock"><div className="ml-dsocial__head"><h2 className="ml-dsocial__title">Social</h2>
      <div className="scts">{[["feed", "Feed"], ["explorar", "Explorar"], ["ranking", "Ranking"], ["fundadores", "Fundadores"], ["muro", "Mi muro"]].map(([id, t]) => <span key={id} className="sct" data-on={s === id || undefined} style={s === id ? { ["--sct-bg" as string]: "#000", color: "#f5f5f7" } : undefined}><button type="button">{t}</button></span>)}</div></div>
      <div className="ml-dsocial__body">{body}</div></section><DeskDock mac widgets badges unread={3} open={{ social: true }} onRun={noop} /></>
  );
  return (
    <div style={{ position: "fixed", inset: 0, background: "#000" }}><div className="ml ml-socialbar"><MlSegmented aria-label="Social" value={s === "feed" ? "feed" : "ranking"} onChange={noop} options={[{ value: "feed", label: "Feed" }, { value: "explorar", label: "Explorar" }, { value: "ranking", label: "Ranking" }, { value: "muro", label: "Mi muro" }]} panelId={v => `x-${v}`} className="ml-socialbar__seg" /></div>
      <div className="ml rk-phone">{s !== "feed" && <div className="rk__sub"><span data-on={s === "ranking" || undefined}>Los que invitan</span><span data-on={s === "fundadores" || undefined}>Fundadores</span></div>}{body}</div>
      <PhoneDock active="social" onGo={noop} unread={3} avatarUrl={F("av-cuervo")} quick={{}} /></div>
  );
}
