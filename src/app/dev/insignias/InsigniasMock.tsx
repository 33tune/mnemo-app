"use client";
/**
 * /dev/insignias (solo dev y Preview): Insignias e Invitar con la card, las ventanas y los Docks de verdad y datos de prueba. Nada se
 * lee ni se guarda: en la app siguen apagadas (BADGES_ON en lib/badges.ts).
 * ?v=inicio (compu y celular; &open=badges|invite, &on=none, &white=1, &tab=msg|bg|sticker|people, &dev=desk) · editor (el Dock de
 * Editar) · vos · visita (&step=2) · registro (&code=luna) · ganada · avisos · pro · niveles · premios (los marcos y la luz, con posts y una card) · barra (la de un perfil) · estatus (propuesta: &s=feed|ranking|fundadores).
 */
import React, { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import "./insignias.css";
import "@/components/site/site.css";
import type { ProfileCardData } from "@/types";
import ProfileCard from "@/components/canvas/ProfileCard";
import ProPanel from "@/components/pro/ProPanel";
import { MenuBar, MENU_BAR_H, type MenuDef } from "@/components/os/MenuBar";
import { DeskDock, DESK_DOCK_H } from "@/components/os/DeskDock";
import { PhoneDock, PHONE_DOCK_H } from "@/components/os/PhoneDock";
import { HomeActions } from "@/components/os/HomeActions";
import { VosPanel } from "@/components/os/VosPanel";
import { StudioTopBar } from "@/components/os/studio/StudioTopBar";
import { StudioDock } from "@/components/os/studio/StudioDock";
import { StudioWindow } from "@/components/os/studio/StudioWindow";
import { studioApps } from "@/components/os/studio/studioLogic";
import { ShellToasts } from "@/components/os/ShellToast";
import { InspectorShell } from "@/ui";
import { BADGES, NO_STATS, shownBadges, type BadgeId, type BadgeLook, type BadgeStats } from "@/lib/badges";
import { cleanInvite, inviteCode, type InviteLook } from "@/lib/invite";
import { _devSetMyPlan } from "@/lib/pro";
import { BadgeIcon, CardBadges } from "@/components/badges/BadgeIcon";
import { BadgesMenu } from "@/components/badges/BadgesMenu";
import type { Invited } from "@/lib/badgesClient";
import { InviteStudio, type InviteTab } from "@/components/badges/InviteStudio";
import { InviteForm, InviteScene } from "@/components/badges/InviteScene";

const AuthPage = dynamic(() => import("@/components/site/AuthPage"), { ssr: false });
import { PostTile, tileItem } from "@/components/post/PostTile";
import { PostGrid } from "@/components/post/PostGrid";
import { VisitorBar } from "@/components/os/Visitor";
import { unknownAuthor } from "@/lib/wallAuthors";
import type { WallPost } from "@/lib/wall";
import { Estatus } from "./Estatus";

const noop = () => {};
const F = (n: string) => `/dev-feed/${n}.png`;

const STATS: BadgeStats = { ...NO_STATS, invites: 12, views: 340, favorites: 62, gifts: 1, premium: true, pro: true, christmas: true, og: true };
const PEOPLE: Invited[] = [["mili", "av-mochi", "hace 2 min", 1], ["lauti", "av-gato", "hace 1 h", 0], ["pato.ok", "av-limon", "ayer", 1], ["fran", "av-mate", "hace 3 días", 1], ["caro", "av-tarde", "hace 5 días", 0]].map(([h, p, w, ok]) => ({ handle: h as string, photo: F(p as string), when: w as string, state: ok ? "ok" : h === "lauti" ? "wait" : "no" }));
const ROOM = "url(/dev-feed/tarde.png)";
const BACK = `linear-gradient(180deg, rgba(14,8,26,.25), rgba(14,8,26,.6)), ${ROOM} center/cover`;

const CW = 300, CH = 420;
const CARD = {
  id: "ins-card", x: 0, y: 0, w: CW, h: CH, zIndex: 1, layer: 2, depth: 0.5, rotation: 0, format: "vertical",
  pfpAnchorX: 0.5, pfpAnchorY: 0.17, photo: F("av-cuervo"), name: "luna", handle: "luna", status: "", textAlign: "center",
  photoX: 50, photoY: 34, textX: 50, textY: 72, pfpSizePx: 112, photoSize: "md", bgColor: "#241433", bgImage: "", borderRadius: 24, opacity: 1, isPublic: true,
  effects: { holo: { enabled: true, style: "rainbow", intensity: 0.35, idle: true } },
  contactLinks: [["instagram", "https://instagram.com/x"], ["spotify", "https://open.spotify.com/x"], ["discord", "https://discord.gg/x"]].map(([platform, url], i) => ({ id: `l${i}`, platform, url })),
} as unknown as ProfileCardData;

function Card({ scale = 1, look, selected }: { scale?: number; look: BadgeLook; selected?: boolean }) {
  return (
    <div style={{ width: CW * scale, height: CH * scale, position: "relative", flex: "none" }}>
      <div style={{ position: "absolute", left: 0, top: 0, width: CW, height: CH, transform: `scale(${scale})`, transformOrigin: "0 0" }}>
        <ProfileCard card={look.light ? { ...CARD, badges: { on: [], light: true, fire: look.fire ?? 3 } } : CARD} isSel={false} draggingId={null} parallaxTransform="none" onMouseDown={noop} onClick={noop} onResizeMD={noop} updateProfile={noop} canInteract={false} />
        <div style={{ position: "absolute", zIndex: 999, left: 20, right: 20, bottom: 78, height: 50, display: "grid", placeItems: "center" }}><CardBadges arts={shownBadges(look, STATS)} look={look} selected={selected} /></div>
      </div>
    </div>
  );
}

type Q = URLSearchParams;
const FIRST: BadgeId[] = ["star", "flame", "heart", "eye", "gem"];
function useDemo(q: Q) {
  const [look, setLook] = useState<BadgeLook>({ on: q.get("on") === "none" ? [] : ((q.get("on")?.split(",") as BadgeId[]) ?? FIRST), ...(q.get("white") ? { white: true } : null), ...(q.get("size") ? { size: +q.get("size")! } : null) });
  const [inv, setInv] = useState<InviteLook>(() => cleanInvite({ msg: "Estoy armando mi rincón de internet. Falta el tuyo", bg: q.get("bg") ?? "room", sticker: q.get("sticker") ?? undefined }));
  const card = (wide: boolean) => <Card scale={wide ? 1.2 : 0.8} look={look} />;
  return { look, setLook, inv, setInv, card };
}
const inviteProps = (q: Q, d: ReturnType<typeof useDemo>, close: () => void) => ({ handle: "luna", look: d.inv, onLook: d.setInv, room: ROOM, card: d.card, people: PEOPLE, badges: d.look, onBadges: d.setLook, count: +(q.get("n") ?? 12), top: q.get("n") ? Math.min(19, +q.get("n")!) : undefined, premium: !q.get("free"), onPaywall: noop, onClose: close, tab: (q.get("tab") as InviteTab) ?? "msg", device: (q.get("dev") === "desk" ? "desk" : "phone") as "phone" | "desk", saved: true });

function Desk({ q, vw }: { q: Q; vw: number }) {
  const d = useDemo(q), [open, setOpen] = useState(q.get("open"));
  const menus: MenuDef[] = [{ label: "myLand", logo: true, items: [] }, ...["Archivo", "Editar", "Ver", "Ventana", "Ayuda"].map(label => ({ label, items: [] }))];
  const W = open === "invite" ? 880 : 760, mid = open ? (vw - W - 20) / 2 : vw / 2;
  return (
    <div style={{ position: "fixed", inset: 0, background: BACK }}>
      <MenuBar menus={menus} label="Barra de menú" unread={3} onBell={noop} status={{ label: "En vivo", tone: "live" }} avatarUrl={F("av-cuervo")} avatarOpen={false} onAvatar={noop} />
      <div style={{ position: "absolute", left: mid, top: open ? 110 : 120, transform: "translateX(-50%)" }}><Card scale={1.25} look={d.look} selected={open === "badges"} /></div>
      {open && <InspectorShell key={open} title={open === "badges" ? "Insignias" : "Invitar"} icon="sparkles" onClose={() => setOpen(null)} returnFocusTo={() => null} top={MENU_BAR_H + 10} bottom={DESK_DOCK_H + 20} width={W} mode="dock" collapsed={false} onExpand={noop}>
        {open === "badges" ? <BadgesMenu stats={STATS} look={d.look} onLook={d.setLook} onAct={a => a === "invite" && setOpen("invite")} /> : <InviteStudio mode="desk" {...inviteProps(q, d, () => setOpen(null))} />}
      </InspectorShell>}
      <DeskDock mac widgets badges unread={3} open={{ inicio: !open, insignias: open === "badges", invitar: open === "invite" }} onRun={id => setOpen(id === "insignias" ? "badges" : id === "invitar" ? "invite" : null)} />
      <ShellToasts bottom={DESK_DOCK_H + 18} />
    </div>
  );
}

function Phone({ q }: { q: Q }) {
  const d = useDemo(q), [open, setOpen] = useState(q.get("open")), [tall, setTall] = useState(!!q.get("tall"));
  if (open === "invite") return <><InviteStudio mode="phone" {...inviteProps(q, d, () => setOpen(null))} /><ShellToasts bottom={24} /></>;
  const menu = <StudioWindow title="Insignias" icon="badge" tabs={[]} tab="" onTab={noop} height={tall ? 640 : 470} tall={tall} onTall={() => setTall(t => !t)} fine={null} onFine={noop} onClose={() => setOpen(null)}><BadgesMenu stats={STATS} look={d.look} onLook={d.setLook} onAct={a => a === "invite" && setOpen("invite")} /></StudioWindow>;
  const edit = q.get("v") === "editor";
  return (
    <div style={{ position: "fixed", inset: 0, background: BACK }}>
      {edit && <StudioTopBar scope="card" onScope={noop} canUndo canRedo={false} onUndo={noop} onRedo={noop} publishState="idle" onPublish={noop} onPreview={noop} onBack={noop} />}
      <div style={{ position: "absolute", left: "50%", top: open ? 46 : 92, transform: "translateX(-50%)" }}><Card scale={open ? (tall ? 0.34 : 0.72) : 1.16} look={d.look} selected={!!open} /></div>
      {open ? menu : edit ? <StudioDock apps={studioApps("card", true, true)} open={null} onApp={a => a.id === "badges" && setOpen("badges")} /> : <>
        <HomeActions handle="luna" bottom={PHONE_DOCK_H} onShareStory={noop} onNote={noop} live onBadges={() => setOpen("badges")} onInvite={() => setOpen("invite")} />
        <PhoneDock active="inicio" onGo={noop} unread={3} avatarUrl={F("av-cuervo")} quick={{}} /></>}
    </div>
  );
}

function Vos() {
  return <VosPanel mode="screen" bottom={PHONE_DOCK_H} handle="luna" name="luna" avatarUrl={F("av-cuervo")} unread={3} proLabel="Pro" onNotices={noop} onCompose={noop} onPro={noop} onStore={noop} onGuide={noop} onNews={noop} onBug={noop} onLogout={noop} onCopyLink={noop} onShare={noop} onBadges={noop} onInvite={noop} invited={12} />;
}
function Visit({ q, vp }: { q: Q; vp: { w: number; h: number } }) {
  const d = useDemo(q), [step, setStep] = useState<1 | 2>(q.get("step") === "2" ? 2 : 1), [name, setName] = useState(q.get("step") === "2" ? "mili" : "");
  // En el celular, el segundo paso deja la card más chica: el formulario entra sin bajar.
  return <InviteScene handle="luna" look={d.inv} room={ROOM} card={w => <Card scale={w ? 1.2 : step === 2 ? 0.5 : 0.8} look={d.look} />} w={vp.w} h={vp.h}><InviteForm from="luna" step={step} name={name} onName={setName} free={step === 2 && name.length > 2} onNext={() => setStep(2)} /></InviteScene>;
}
function Register({ q }: { q: Q }) {
  const [v, setV] = useState(q.get("code") ?? ""), code = inviteCode(v), ok = code === "luna";
  return <>
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Unbounded:wght@500;700;800;900&display=swap" precedence="default" />
    <AuthPage checkHandle={async () => "ok"} auth={{}} navigate={noop} invite={{ value: v, onChange: setV, who: ok ? { handle: "luna", photo: F("av-cuervo") } : null, bad: v.length > 3 && !ok }} /></>;
}
function Won() {
  return (
    <div className="ml won" style={{ background: BACK }}><div className="won__box"><BadgeIcon art="flame-3" size={128} glow />
      <h1>Tu insignia de Invitados subió al nivel 3</h1><p>@mili creó su myLand con tu link. Ya son 10 personas.</p>
      <button type="button" className="ml-btn ml-btn--primary">Activar en mi card</button><button type="button" className="ml-btn ml-btn--secondary">Copiar mi link</button></div></div>
  );
}
function Notices() {
  const N = ({ av, children, t, b }: { av: string; children: React.ReactNode; t: string; b?: string }) => <div className="ntc"><i style={{ backgroundImage: `url(${F(av)})` }} /><span><span>{children}</span><small>{t}</small></span>{b && <BadgeIcon art={b} size={32} glow />}</div>;
  return (
    <section className="ml ml-vos" data-mode="screen"><header className="ml-vos__head"><span /><h2 className="ml-vos__title">Avisos</h2><span /></header><div className="ml-vos__scroll">
      <N av="av-mochi" t="Hace 2 min" b="flame-3"><b>@mili</b> creó su myLand con tu link. <b>Invitados</b> subió al nivel 3</N>
      <N av="av-gato" t="Hace 1 h"><b>@lauti</b> se registró con tu link. Suma cuando arme su card</N>
      <N av="av-cuervo" t="Ayer" b="eye-2">Tu perfil llegó a 300 vistas. <b>Vistas</b> subió al nivel 2</N>
      <N av="av-limon" t="Ayer"><b>@pato.ok</b> te agregó a favoritos</N>
      <N av="av-cuervo" t="Hace 2 días" b="heart-2">50 personas te tienen en favoritos. <b>Favoritos</b> subió al nivel 2</N>
    </div></section>
  );
}
function Pro({ q, wide }: { q: Q; wide: boolean }) {
  const [ready, set] = useState(false);
  useEffect(() => { const t = [900, 2200].map((ms, i) => window.setTimeout(() => { _devSetMyPlan(q.get("plan") === "founder" ? "founder" : "pro", false); if (i) set(true); }, ms)); return () => t.forEach(clearTimeout); }, [q]);
  return <div style={{ position: "fixed", inset: 0, background: BACK }}>{ready && <ProPanel mode={wide ? "dock" : "screen"} top={52} bottom={wide ? 100 : 0} widgetsOn badgesOn={!q.get("old")} initialTab={q.get("tab") === "perfil" ? "perfil" : undefined} />}</div>;
}
/** Los niveles, grandes y a tamaño real. */
function Levels() {
  return <div className="ml lvls">{BADGES.filter(b => b.steps).map(b => <section key={b.id}><h2>{b.name}</h2><div>{b.steps!.map((n, i) => <span key={n}><BadgeIcon art={`${b.id}-${i + 1}`} size={80} glow /><b>{n.toLocaleString("es", { useGrouping: "always" } as never)}</b></span>)}</div>
    <p>@luna {b.steps!.map((n, i) => <BadgeIcon key={n} art={`${b.id}-${i + 1}`} size={16} />)}</p></section>)}</div>;
}

const post = (h: string, av: string, body: string, badges: string[], n: number, src?: string) => ({ id: h, wallOwner: h, wallHandle: h, parentId: null, body, createdAt: new Date(Date.now() - n * 9e5).toISOString(), author: { ...unknownAuthor(`u-${h}`), handle: h, name: h, photo: F(av), bg: "#1c1c1c", badges },
  likes: n * 3, replies: n, liked: n === 2, reposts: 1, style: null, ...(src ? { attach: { key: "x", src: F(src), kind: "image" } } : null) }) as unknown as WallPost;
const fired = (lv: number, p: WallPost) => ({ ...p, author: { ...p.author, fire: lv || undefined } });
const SHOW: WallPost[] = [fired(2, post("mili", "av-mochi", "alguien más ordena los libros por color o soy la única rara", ["flame-2"], 2)), post("fran", "av-mate", "mates y a dormir", [], 1), fired(3, post("luna", "av-cuervo", "junté 12 personas y ahora mis posts están en llamas literalmente", ["flame-3", "gem"], 3)),
  fired(4, post("lauti", "av-gato", "20 amigos después: fuego azul", ["flame-4", "star"], 4)), fired(5, post("caro", "av-tarde", "", ["flame-5"], 5, "perro")), fired(6, post("vale.exe", "av-murci", "cien. CIEN personas", ["flame-6", "gem"], 6)), fired(2, post("juli", "av-recital", "", ["flame-2"], 1, "mate"))];
function Prizes({ q, wide }: { q: Q; wide: boolean }) {
  const d = useDemo(q);
  return <div className="ml pstf-black prz" data-wide={wide || undefined}><div className="prz__feed"><PostGrid deps={() => []} items={SHOW.map(p => tileItem(p.id, p))} render={(id, o) => <PostTile post={SHOW.find(p => p.id === id)!} ink="#f5f5f7" accent="#fff" wallBg="#000000" viewer="u-yo" onLike={noop} onRepost={noop} onReport={noop} {...o} />} /></div>
    <div className="prz__cards">{(wide ? [3] : [3, 4]).map(lv => <Card key={lv} look={{ ...d.look, light: true, fire: lv }} scale={wide ? 1.05 : 0.56} />)}</div></div>;
}
function Bar({ q, wide }: { q: Q; wide: boolean }) {
  const d = useDemo(q);
  return <div style={{ position: "fixed", inset: 0, background: BACK }}><VisitorBar handle="nico" viewerId={null} phone={!wide} badges={{ on: d.look.on, arts: shownBadges(d.look, STATS) }} onShare={noop} onWall={noop} />
    <div style={{ position: "absolute", left: "50%", top: wide ? 130 : 92, transform: "translateX(-50%)" }}><Card scale={wide ? 1.4 : 1.16} look={d.look} /></div></div>;
}

export default function InsigniasMock() {
  const [q, setQ] = useState<Q | null>(null);
  const [vp, setVp] = useState({ w: 390, h: 844 });
  useEffect(() => { setQ(new URLSearchParams(window.location.search)); setVp({ w: window.innerWidth, h: window.innerHeight }); }, []);
  const wide = vp.w >= 900, v = q?.get("v") ?? "inicio";
  const page = useMemo(() => !q ? null
    : v === "vos" ? <Vos /> : v === "visita" ? <Visit q={q} vp={vp} /> : v === "registro" ? <Register q={q} /> : v === "ganada" ? <Won />
    : v === "avisos" ? <Notices /> : v === "pro" ? <Pro q={q} wide={wide} /> : v === "premios" ? <Prizes q={q} wide={wide} /> : v === "barra" ? <Bar q={q} wide={wide} /> : v === "niveles" ? <Levels /> : v === "estatus" ? <Estatus q={q} wide={wide} /> : wide ? <Desk q={q} vw={vp.w} /> : <Phone q={q} />, [q, v, vp, wide]);
  return page;
}
