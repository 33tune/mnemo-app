"use client";
/**
 * /dev/insignias (solo dev y Preview): MAQUETA de las insignias y el link de visita, con la card, las ventanas y el Dock
 * reales. Nada se lee ni se guarda, y nada de esto está conectado a la app todavía.
 * ?v=niveles · lugares (la cápsula en varias cards) · editor (compu; &white=1) · estudio (celular; &tab=mine|link, &h=alto, &dock=1) ·
 * vos (cómo se llega) · link (personalizar; &tab=msg|bg|sticker) · visita (&step=2, sirve en compu y celular) ·
 * ganada · store.
 */
import React, { useEffect, useMemo, useState } from "react";
import "./insignias.css";
import type { ProfileCardData } from "@/types";
import ProfileCard from "@/components/canvas/ProfileCard";
import { MenuBar, MENU_BAR_H, type MenuDef } from "@/components/os/MenuBar";
import { DeskEditorTools, DeskScopeSwitch } from "@/components/os/studio/DeskEditorTools";
import { DeskStudioDock } from "@/components/os/studio/DeskStudioDock";
import { StudioTopBar } from "@/components/os/studio/StudioTopBar";
import { StudioDock } from "@/components/os/studio/StudioDock";
import { StudioWindow } from "@/components/os/studio/StudioWindow";
import { STUDIO_ICON, studioApps, type StudioApp, type StudioIcon } from "@/components/os/studio/studioLogic";
import { SHELL_ICON, type ShellIcon } from "@/components/os/shellLogic";
import { InspectorShell } from "@/ui";
import { MlSegmented } from "@/ui/os";

const noop = () => {};
/** Solo el interruptor de MyLand OS (MlSwitch siempre trae su texto al lado). */
const Switch = ({ checked, onChange, disabled, ...a }: { checked: boolean; onChange: () => void; disabled?: boolean; "aria-label": string }) => (
  <button type="button" role="switch" aria-checked={checked} disabled={disabled} className="ml-switch ins-sw" onClick={onChange} {...a}><span className="ml-switch__track" aria-hidden><span className="ml-switch__knob" /></span></button>
);

// ── Las insignias (íconos provisorios de 16×16, dibujados para la maqueta) ──────────
type Mode = "color" | "white";
type Badge = { id: string; name: string; desc: string; tint: string; got?: boolean; act?: string; lvl?: [number, number, number, number] };
/** lvl = [lo que tengo, lo que pide el nivel siguiente, nivel de ahora, niveles]. */
const BADGES: Badge[] = [
  { id: "flame", name: "Invitados", desc: "Se unieron con tu link", tint: "#FF5A3D", got: true, lvl: [12, 20, 3, 6] },
  { id: "eye", name: "Vistas", desc: "Visitas a tu perfil", tint: "#5CC8FF", got: true, lvl: [340, 500, 2, 4] },
  { id: "heart", name: "Favoritos", desc: "Te tienen en favoritos", tint: "#FF5C7A", got: true, lvl: [62, 100, 2, 4] },
  { id: "gem", name: "Premium", desc: "Tienes myLand Premium", tint: "#B57BFF", got: true },
  { id: "star", name: "Pro", desc: "Tienes myLand Pro", tint: "#B8F230", got: true },
  { id: "crown", name: "Fundador", desc: "Plan Fundador, con tu número", tint: "#FFC93D", act: "Ver plan" },
  { id: "flake", name: "Navidad 2026", desc: "Estuviste en Navidad", tint: "#9FE8FF", got: true },
  { id: "card", name: "OG", desc: "Llegaste antes que casi todos", tint: "#9AA7C7", got: true },
  { id: "gift", name: "Regalador", desc: "Regala Premium a alguien", tint: "#FFB02E", act: "Regalar" },
  { id: "pad", name: "Discord", desc: "Únete al Discord de myLand", tint: "#8C8CFF", act: "Unirme" },
  { id: "bug", name: "Cazador de bugs", desc: "Reporta un error nuevo", tint: "#3FD9A4", act: "Reportar" },
  { id: "trophy", name: "Ganador", desc: "Gana un evento de myLand", tint: "#FFD84D" },
  { id: "potion", name: "Ayudante", desc: "Ayuda a otros en la comunidad", tint: "#FF7AD1" },
  { id: "mic", name: "Creador", desc: "Haz contenido sobre myLand", tint: "#FF6B6B" },
  { id: "swords", name: "Staff", desc: "Eres parte del equipo", tint: "#7C9BFF" },
];
const badge = (id: string) => BADGES.find(b => b.id === id.split("-")[0])!;
const FIRST = ["flame", "eye", "heart", "gem", "star"];
const FAM = ["flame", "eye", "heart"];
/** Las que evolucionan tienen un dibujo por nivel; "flame" = el nivel de ahora, "flame-5" = ese. */
const pic = (id: string) => (FAM.includes(id) ? `${id}-${badge(id).lvl![2]}` : id);
const WIDE: Record<string, number> = { "flame-6": 18, "heart-3": 20 };
/** Las de los planes tienen animación (resplandor, destello y chispitas); las ganadas, solo resplandor. */
const PAID = ["gem", "star", "crown"];
const Img = ({ id, size, mode = "color", glow }: { id: string; size: number; mode?: Mode; glow?: boolean }) => {
  const name = pic(id), w = (size * (WIDE[name] ?? 16)) / 16, src = `/insignias/${name}${mode === "white" ? "-w" : ""}.png`, fx = glow && PAID.includes(id);
  return (
    <span className="bfx" data-glow={glow || undefined} data-fx={fx || undefined}
      style={{ width: w, height: size, "--t": mode === "white" ? "rgba(255,255,255,.85)" : name === "flame-3" ? "#FF4A3D" : name === "flame-4" ? "#4DB4FF" : name === "flame-5" ? "#DCE6FF" : name === "flame-6" ? "#FFC93D" : name.startsWith("flame") ? "#FF8A3D" : badge(id)?.tint, "--u": `url(${src})`, "--p": `${size / 16}px`, "--d": `${PAID.indexOf(id) * 0.5}s` } as React.CSSProperties}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="" width={w} height={size} draggable={false} />
      {fx && <><i className="bfx__shine" /><i className="bfx__spark" /><i className="bfx__spark bfx__spark--b" /></>}
    </span>
  );
};

/** El bloque de insignias de la card: una cápsula chica. En la app sería un bloque más del motor (cardSolver). */
function CardBadges({ on = FIRST, size = 16, dir = "row", box = true, mode = "color", glow = true, selected }: { on?: string[]; size?: number; dir?: "row" | "column"; box?: boolean; mode?: Mode; glow?: boolean; selected?: boolean }) {
  if (!on.length) return null;
  return (
    <div className="ins-block" data-box={box || undefined} data-sel={selected || undefined} style={{ flexDirection: dir }}>
      {on.map(id => <Img key={id} id={id} size={size} mode={mode} glow={glow} />)}
    </div>
  );
}

const CW = 300, CH = 420;
const CARD = (x: Partial<ProfileCardData> = {}) => ({
  id: "ins-card", x: 0, y: 0, w: CW, h: CH, zIndex: 1, layer: 2, depth: 0.5, rotation: 0, format: "vertical",
  pfpAnchorX: 0.5, pfpAnchorY: 0.17, photo: "/dev-feed/av-cuervo.png", name: "luna", handle: "luna", status: "", textAlign: "center",
  photoX: 50, photoY: 34, textX: 50, textY: 72, pfpSizePx: 112, photoSize: "md", bgColor: "#241433", bgImage: "", borderRadius: 24, opacity: 1, isPublic: true,
  effects: { holo: { enabled: true, style: "rainbow", intensity: 0.35, idle: true } },
  contactLinks: [["instagram", "https://instagram.com/x"], ["spotify", "https://open.spotify.com/x"], ["discord", "https://discord.gg/x"]].map(([platform, url], i) => ({ id: `l${i}`, platform, url })),
  ...x,
}) as unknown as ProfileCardData;

function Card({ scale = 1, children, at, card }: { scale?: number; children?: React.ReactNode; at?: React.CSSProperties; card?: Partial<ProfileCardData> }) {
  const data = useMemo(() => CARD(card), [card]);
  return (
    <div style={{ width: CW * scale, height: CH * scale, position: "relative", flex: "none" }}>
      <div style={{ position: "absolute", left: 0, top: 0, width: CW, height: CH, transform: `scale(${scale})`, transformOrigin: "0 0" }}>
        <ProfileCard card={data} isSel={false} draggingId={null} parallaxTransform="none" onMouseDown={noop} onClick={noop} onResizeMD={noop} updateProfile={noop} canInteract={false} />
        <div style={{ position: "absolute", zIndex: 999, left: "50%", bottom: 96, transform: "translateX(-50%)", ...at }}>{children}</div>
      </div>
    </div>
  );
}

// ── Menú de insignias (el mismo en la compu y en el celular) ─────────
const G = ({ d, s = 16 }: { d: string; s?: number }) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>;
type Ctl = { on: string[]; set: (f: string[]) => void; mode: Mode; setMode: (m: Mode) => void; glow: boolean; setGlow: (g: boolean) => void };

function Tile({ b, on, set }: { b: Badge } & Pick<Ctl, "on" | "set">) {
  const isOn = on.includes(b.id);
  return (
    <div className="bdg" data-on={isOn || undefined} data-got={b.got || undefined}>
      <Img id={b.id} size={32} glow={b.got} />
      <span className="bdg__txt"><b>{b.name}{b.lvl && <em>Nivel {b.lvl[2]}</em>}</b><small>{b.desc}</small>
        {b.lvl && <span className="bdg__bar"><s><i style={{ width: `${(b.lvl[0] / b.lvl[1]) * 100}%`, background: b.tint }} /></s><u>{b.lvl[0]} / {b.lvl[1]}</u></span>}
        {b.lvl && <span className="bdg__lv" aria-label={`Nivel ${b.lvl[2]} de ${b.lvl[3]}`}>{Array.from({ length: b.lvl[3] }, (_, i) => <span key={i} data-s={i + 1 < b.lvl![2] ? "past" : i + 1 === b.lvl![2] ? "now" : "next"}><Img id={`${b.id}-${i + 1}`} size={16} /></span>)}</span>}
      </span>
      {b.got ? <button type="button" className="bdg__btn" aria-pressed={isOn} onClick={() => set(isOn ? on.filter(x => x !== b.id) : [...on, b.id])}>{isOn ? "Activada" : "Activar"}</button>
        : b.act ? <button type="button" className="bdg__btn bdg__btn--go">{b.act}</button> : null}
    </div>
  );
}
function Menu({ on, set, mode, setMode, glow, setGlow }: Ctl) {
  return (
    <div className="bdgs">
      <div className="bdgs__top">
        <span className="bdgs__strip">{on.length ? on.map(id => <Img key={id} id={id} size={16} mode={mode} glow={glow} />) : <small>Ninguna activada</small>}</span>
        <MlSegmented aria-label="Color" value={mode} onChange={setMode} options={[{ value: "color", label: "En color" }, { value: "white", label: "Blancas" }]} />
        <span className="bdgs__glow">Brillo<Switch checked={glow} onChange={() => setGlow(!glow)} aria-label="Brillo" /></span>
      </div>
      <p className="bdgs__note">En el Feed, al lado de tu @, salen las 3 primeras. Arrástralas para cambiar el orden.</p>
      <div className="bdgs__grid">{[...BADGES].sort((a, b) => Number(!!b.got) - Number(!!a.got)).map(b => <Tile key={b.id} b={b} on={on} set={set} />)}
      <div className="bdg bdg--own"><Img id="plus" size={32} /><span className="bdg__txt"><b>Tu propia insignia</b><small>Con tu ícono y tu nombre</small></span><button type="button" className="bdg__btn" disabled>Muy pronto</button></div></div>
    </div>
  );
}

function LinkTab() {
    return (
    <div className="ins-menu">
      <LinkBar />
      <a className="ins-go" href="?v=link"><span className="ins-go__pic"><VisitScene w={390} h={844} scale={0.115} /></span><span className="ins-row__txt"><b>Personalizar mi link</b><small>Mensaje, fondo y sticker</small></span><G d="m9 6 6 6-6 6" /></a>
      <div className="ins-row">
        <div className="ins-row__top"><Img id="flame" size={32} glow /><span className="ins-row__txt"><b>12 personas se unieron</b><small>Faltan 8 para el nivel 4</small></span></div>
        <div className="ins-prog"><i style={{ width: "60%" }} /></div>
        <div className="ins-people">{["av-mochi", "av-gato", "av-limon", "av-zorro", "av-tarde", "av-mate"].map(a => <i key={a} style={{ backgroundImage: `url(/dev-feed/${a}.png)` }} />)}<span>+6</span></div>
      </div>
    </div>
  );
}

function LinkBar() {
  return (
    <div className="ins-link">
      <span className="ins-link__url">myland.lol/visita/<b>luna</b></span>
      <button type="button" className="ml-btn ml-btn--primary ml-btn--sm">Copiar</button>
      <span className="ins-link__code">Tu código: <b>luna</b><small>Sirve si alguien se registra sin abrir tu link</small></span>
    </div>
  );
}

// ── El Dock con la app nueva ──────────────────────────────────────────────
const BADGE_APP = { id: "badges", label: "Insignias", icon: "badge", title: "Insignias", tabs: [{ id: "mine", label: "Insignias" }, { id: "link", label: "Link de visita" }] } as unknown as StudioApp;
(STUDIO_ICON as Record<string, string>).badge = "M8 3l4 6 4-6M12 21a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM12 12.5l.9 1.7 1.9.3-1.4 1.3.3 1.9-1.7-.9-1.7.9.3-1.9-1.4-1.3 1.9-.3z";
const APPS = (() => { const a = [...studioApps("card", true)]; a.splice(a.findIndex(x => x.id === "stickers") + 1, 0, BADGE_APP); return a; })();

const ROOM = "linear-gradient(180deg, rgba(14,8,26,.25), rgba(14,8,26,.6)), url(/dev-feed/tarde.png) center/cover";

const useCtl = (): Ctl => {
  const [on, set] = useState(FIRST), [mode, setMode] = useState<Mode>("color"), [glow, setGlow] = useState(true);
  return { on, set, mode, setMode, glow, setGlow };
};
function Editor({ white }: { white: boolean }) {
  const c = useCtl(), [vw, setVw] = useState(1440), { setMode } = c;
  useEffect(() => { if (white) setMode("white"); setVw(window.innerWidth); document.documentElement.setAttribute("data-desk-studio", ""); return () => document.documentElement.removeAttribute("data-desk-studio"); }, [white, setMode]);
  const menus: MenuDef[] = [{ label: "myLand", logo: true, items: [] }, ...["Archivo", "Editar", "Ver", "Agregar", "Ventana", "Ayuda"].map(label => ({ label, items: [] }))];
  const W = 760, mid = (vw - W - 20) / 2;
  return (
    <div style={{ position: "fixed", inset: 0, background: ROOM }}>
      <MenuBar menus={menus} label="Barra de menú" right={<DeskEditorTools scope="card" onScope={noop} canUndo canRedo={false} onUndo={noop} onRedo={noop} undoKeys="⌘Z" redoKeys="⇧⌘Z" publishState="pending" onPublish={noop} previewHref="#" onShare={noop} hideScope />} />
      <DeskScopeSwitch scope="card" onScope={noop} left={mid} top={MENU_BAR_H + 12} />
      <div style={{ position: "absolute", left: mid, top: 130, transform: "translateX(-50%)" }}><Card scale={1.25}><CardBadges {...c} selected /></Card></div>
      <InspectorShell title="Insignias" icon="sparkles" onClose={noop} returnFocusTo={() => null} top={MENU_BAR_H + 10} width={W} mode="dock" collapsed={false} onExpand={noop}><Menu {...c} /></InspectorShell>
      <div style={{ position: "absolute", inset: 0, transform: "scale(.8)", transformOrigin: `${mid}px 100%`, pointerEvents: "none" }}><DeskStudioDock apps={APPS} open={{ badges: true } as never} onApp={noop} keyOf={() => undefined} addOpen={false} onAdd={noop} left={mid} onHome={noop} /></div>
    </div>
  );
}
function Studio({ tab: t0, h, dock }: { tab: string; h: number; dock: boolean }) {
  const [tab, setTab] = useState(t0), c = useCtl();
  return (
    <div style={{ position: "fixed", inset: 0, background: ROOM }}>
      <StudioTopBar scope="card" onScope={noop} canUndo canRedo={false} onUndo={noop} onRedo={noop} publishState="pending" onPublish={noop} onPreview={noop} onBack={noop} />
      <div style={{ position: "absolute", left: "50%", top: 72, transform: "translateX(-50%)" }}><Card scale={dock ? 1.06 : 0.68}><CardBadges {...c} selected={!dock} /></Card></div>
      {dock ? <StudioDock apps={APPS} open={null} onApp={noop} /> : (
        <StudioWindow title="Insignias" icon={"badge" as StudioIcon} tabs={BADGE_APP.tabs} tab={tab} onTab={setTab} height={h} tall={h > 480} onTall={noop} fine={null} onFine={noop} onClose={noop}>{tab === "link" ? <LinkTab /> : <Menu {...c} />}</StudioWindow>
      )}
    </div>
  );
}

// ── Cómo se llega: Vos ─────────────────────────────────────────────────────
function Row({ icon, label, value, hot }: { icon: ShellIcon | "gift" | "badge"; label: string; value?: string; hot?: boolean }) {
  const d = icon === "gift" ? "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" : icon === "badge" ? (STUDIO_ICON as Record<string, string>).badge : SHELL_ICON[icon];
  return (
    <button type="button" className="ml-vos__row" data-hot={hot || undefined}>
      <span className="ml-vos__icon" data-tile={icon} style={icon === "gift" ? { background: "linear-gradient(180deg,#FF8A8A,#D9201F)" } : icon === "badge" ? { background: "linear-gradient(180deg,#FFE7A0,#E8963A)" } : undefined}><G d={d} /></span>
      <span className="ml-vos__label">{label}</span>{value && <span className="ml-vos__value">{value}</span>}
      <svg className="ml-vos__chev" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden><path d="m9 6 6 6-6 6" /></svg>
    </button>
  );
}
function Vos() {
  const Group = ({ t, children }: { t: string; children: React.ReactNode }) => <div className="ml-vos__group"><span className="ml-vos__gtitle">{t}</span><div className="ml-vos__card">{children}</div></div>;
  return (
    <section className="ml ml-vos" data-mode="screen">
      <header className="ml-vos__head"><span /><h2 className="ml-vos__title">Vos</h2><span /></header>
      <div className="ml-vos__scroll">
        <div className="ml-vos__me">
          <span className="ml-vos__avatar" style={{ backgroundImage: "url(/dev-feed/av-cuervo.png)" }} />
          <span className="ml-vos__metext"><span className="ml-vos__name" style={{ display: "flex", alignItems: "center", gap: 6 }}>@luna <NameBadges size={20} /></span><span className="ml-vos__sub">myland.lol/luna</span></span>
        </div>
        <div className="ml-vos__quick"><button className="ml-btn ml-btn--secondary ml-btn--sm">Copiar link</button><button className="ml-btn ml-btn--secondary ml-btn--sm">Ver perfil</button><button className="ml-btn ml-btn--secondary ml-btn--sm">Compartir</button></div>
        <Group t="INVITAR"><Row icon="gift" label="Mi link de visita" value="12 personas" hot /><Row icon="badge" label="Mis insignias" value="3" hot /></Group>
        <Group t="ACTIVIDAD"><Row icon="bell" label="Avisos" /><Row icon="wall" label="Escribir en mi muro" /></Group>
        <Group t="STORE"><Row icon="star" label="Store" value="Gratis" /></Group>
        <Group t="AJUSTES"><Row icon="sun" label="Apariencia" value="Oscuro" /><Row icon="globe" label="Idioma" value="Español" /><Row icon="user" label="Cuenta" /></Group>
      </div>
    </section>
  );
}
const NameBadges = ({ size = 16 }: { size?: number }) => <span style={{ display: "inline-flex", gap: 4 }}>{FIRST.slice(0, 3).map(id => <Img key={id} id={id} size={size} />)}</span>;

// ── La página de visita ────────────────────────────────────────────────────
type Look = { msg: string; bg: string; sticker: string | null };
const BGS: [string, string, boolean][] = [
  ["Mi sala", "url(/dev-feed/tarde.png)", false], ["Noche", "linear-gradient(160deg,#1b1030,#0a0a12)", false], ["Rojo", "linear-gradient(160deg,#5a0f1c,#170509)", false], ["Bosque", "linear-gradient(160deg,#12372a,#06110d)", false],
  ["Recital", "url(/dev-feed/recital.png)", true], ["Estrellas", "url(/temas/bg_noche.webp)", true], ["Terciopelo", "url(/temas/bg_velvet.webp)", true], ["Discos", "url(/temas/bg_cd.webp)", true],
];
const PETS = ["fox-point", "fox-music", "fox-boba", "fox-peek", "fox-sleep", "fox-dizzy"];
const LOOK: Look = { msg: "Estoy armando mi rincón de internet. Falta el tuyo", bg: BGS[0][1], sticker: "fox-point" };

/** La página de verdad, dibujada a su tamaño y achicada: es la vista previa del menú. */
function VisitScene({ look = LOOK, w, h, scale = 1, step = 1 }: { look?: Look; w: number; h: number; scale?: number; step?: number }) {
  const wide = w >= 800;
  return (
    <div style={{ width: w * scale, height: h * scale, overflow: "hidden", position: "relative" }}>
      <div className="vis" data-wide={wide || undefined} style={{ width: w, height: h, transform: `scale(${scale})`, transformOrigin: "0 0" }}>
        <div className="vis__bg" style={{ backgroundImage: look.bg }} />
        <div className="vis__logo">{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/logo.webp" alt="" width={26} height={26} />myLand</div>
        <div className="vis__in">
          {(step === 1 || wide) && (
            <div className="vis__card">
              <Card scale={wide ? 1.2 : 0.8}><CardBadges /></Card>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {look.sticker && <img className="vis__pet" src={`/mascot/${look.sticker}.webp`} alt="" />}
            </div>
          )}
          <div className="vis__panel">
            <h1><b>@luna</b> te invitó a su myLand</h1>
            {look.msg && <p className="vis__msg">{look.msg}</p>}
            {step === 1 ? (
              <>
                <label className="vis__field"><span>myland.lol/</span><input defaultValue="" placeholder="tu-nombre" /></label>
                <button type="button" className="vis__go">Crear el mío</button>
                <p className="vis__alt">Es gratis. ¿Ya tienes cuenta? <u>Entrar</u></p>
              </>
            ) : (
              <>
                <label className="vis__field" data-ok=""><span>myland.lol/</span><input defaultValue="mili" /><em>Libre</em></label>
                <label className="vis__field"><input placeholder="tu@email.com" /></label>
                <label className="vis__field"><input type="password" placeholder="Contraseña (8 o más)" /></label>
                <button type="button" className="vis__go">Crear mi myLand</button>
                <button type="button" className="vis__google"><svg width="17" height="17" viewBox="0 0 24 24" aria-hidden><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" /><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" /><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" /><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" /></svg>Continuar con Google</button>
                <p className="vis__by"><i style={{ backgroundImage: "url(/dev-feed/av-cuervo.png)" }} /><span>Te invitó <b>@luna</b>. Al entrar, se agregan a favoritos.</span></p>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function LinkEditor({ tab: t0 }: { tab: string }) {
  const [tab, setTab] = useState(t0), [look, setLook] = useState<Look>(LOOK);
  const [desk, setDesk] = useState(false);
  useEffect(() => { setDesk(window.innerWidth >= 900); }, []);
  const tabs = [["msg", "Mensaje"], ["bg", "Fondo"], ["sticker", "Sticker"]] as const;
  return (
    <div className="ml lnk" data-desk={desk || undefined}>
      <header className="lnk__head"><button type="button" aria-label="Volver" className="lnk__back"><G d="m15 18-6-6 6-6" s={20} /></button><h1>Mi link de visita</h1><button type="button" className="ml-btn ml-btn--primary ml-btn--sm">Guardar</button></header>
      <div className="lnk__prev"><div className="lnk__frame"><VisitScene look={look} w={390} h={760} scale={desk ? 0.78 : 0.49} /></div></div>
      <div className="lnk__box">
        <div className="ml-swin__tabs" role="tablist">{tabs.map(([id, l]) => <button key={id} type="button" role="tab" aria-selected={tab === id} className="ml-swin__tab" onClick={() => setTab(id)}>{l}</button>)}</div>
        <div className="lnk__body">
          {tab === "msg" ? (
            <><textarea className="lnk__msg" maxLength={80} value={look.msg} onChange={e => setLook({ ...look, msg: e.target.value })} aria-label="Mensaje" />
              <span className="lnk__count">{look.msg.length} / 80</span></>
          ) : tab === "bg" ? (
            <div className="lnk__grid">{BGS.map(([n, bg, pro]) => <button key={n} type="button" aria-pressed={look.bg === bg} onClick={() => setLook({ ...look, bg })}><i style={{ background: `${bg} center/cover` }}>{pro && <em>Pro</em>}</i><span>{n}</span></button>)}</div>
          ) : (
            <div className="lnk__grid lnk__grid--pet"><button type="button" aria-pressed={!look.sticker} onClick={() => setLook({ ...look, sticker: null })}><i><G d="M5 5l14 14M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z" s={22} /></i></button>
              {PETS.map(p => <button key={p} type="button" aria-pressed={look.sticker === p} onClick={() => setLook({ ...look, sticker: p })}><i style={{ background: `url(/mascot/${p}.webp) center/80% no-repeat, var(--ml-panel-2)` }} /></button>)}
              <button type="button"><i><G d="M12 5v14M5 12h14" s={22} /></i></button></div>
          )}
        </div>
        <LinkBar />
      </div>
    </div>
  );
}

// ── La insignia ganada y la Store ───────────────────────────────
function Won() {
  return (
    <div className="ml won" style={{ background: ROOM }}>
      <div className="won__box"><Img id="flame" size={128} glow />
        <h1>Tu insignia de Invitados subió al nivel 3</h1><p>@mili creó su myLand con tu link. Ya son 10 personas.</p>
        <button type="button" className="ml-btn ml-btn--primary">Activar en mi card</button><button type="button" className="ml-btn ml-btn--secondary">Copiar mi link de visita</button>
      </div>
    </div>
  );
}
function Notices() {
  const N = ({ av, children, t, b }: { av: string; children: React.ReactNode; t: string; b?: string }) => (
    <div className="ntc"><i style={{ backgroundImage: `url(/dev-feed/${av}.png)` }} /><span><span>{children}</span><small>{t}</small></span>{b && <Img id={b} size={32} glow />}</div>
  );
  return (
    <section className="ml ml-vos" data-mode="screen"><header className="ml-vos__head"><span /><h2 className="ml-vos__title">Avisos</h2><span /></header>
      <div className="ml-vos__scroll">
        <N av="av-mochi" t="Hace 2 min" b="flame"><b>@mili</b> creó su myLand con tu link. <b>Invitados</b> subió al nivel 3</N>
        <N av="av-gato" t="Hace 1 h"><b>@lauti</b> se registró con tu link. Suma cuando verifique su correo</N>
        <N av="av-zorro" t="Ayer" b="eye">Tu perfil llegó a 300 vistas. <b>Vistas</b> subió al nivel 2</N>
        <N av="av-limon" t="Ayer"><b>@pato.ok</b> te agregó a favoritos</N>
        <N av="av-tarde" t="Hace 2 días" b="heart">50 personas te tienen en favoritos. <b>Favoritos</b> subió al nivel 2</N>
      </div>
    </section>
  );
}
function Store() {
  return (
    <div className="ml sto"><header className="ml-vos__head"><span /><h2 className="ml-vos__title">Store</h2><span /></header>
      <div className="sto__in">
        <div className="sto__c"><div className="sto__pic"><span className="sto__own">{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/mascot/fox-peek.webp" alt="" /></span><NameBadges size={32} /></div><b>Tu propia insignia</b><p>Sube tu imagen y úsala en tu card y al lado de tu @. La revisamos antes de publicarla.</p><button className="ml-btn ml-btn--secondary" disabled>Muy pronto</button></div>
        <div className="sto__c"><div className="sto__pic sto__pic--names"><b className="nm nm--1">@luna</b><b className="nm nm--2">@luna</b><b className="nm nm--3">@luna</b></div><b>Tu nombre en el Feed</b><p>Letra, colores y efectos para que tu @ se note en cada post.</p><button className="ml-btn ml-btn--secondary" disabled>Muy pronto</button></div>
        <div className="sto__c sto__c--plans"><b>Premium y Pro</b><p>Los planes de siempre siguen aquí.</p><button className="ml-btn ml-btn--primary">Ver planes</button></div>
      </div>
    </div>
  );
}
/** Los niveles, grandes y a tamaño real. */
function Levels() {
  return <div className="ml lvls">{FAM.map(f => { const b = badge(f), at: Record<string, number[]> = { flame: [1, 5, 10, 20, 50, 100], eye: [100, 300, 500, 1000], heart: [10, 50, 100, 1000] };
    return <section key={f}><h2>{b.name}</h2><div>{at[f].map((n, i) => <span key={n}><Img id={`${f}-${i + 1}`} size={80} glow /><b>{n.toLocaleString("es", { useGrouping: "always" } as never)}</b></span>)}</div>
      <p>@luna {at[f].map((n, i) => <Img key={n} id={`${f}-${i + 1}`} size={16} />)}</p></section>; })}</div>;
}
/** La misma cápsula: en color, blanca, suelta y con más insignias. */
function Spots() {
  const all = [...FIRST, "flake", "card"], white: Partial<ProfileCardData> = { photo: "/dev-feed/av-gato.png", bgColor: "#101014" }, warm: Partial<ProfileCardData> = { photo: "/dev-feed/av-zorro.png", bgColor: "#5a2a16" }, pale: Partial<ProfileCardData> = { photo: "/dev-feed/av-mochi.png", bgColor: "#3b3f5c" };
  return <div className="spots" style={{ background: ROOM }}>
    <Card><CardBadges /></Card><Card card={white}><CardBadges mode="white" on={all} /></Card>
    <Card card={warm}><CardBadges mode="white" box={false} on={FIRST.slice(0, 4)} /></Card><Card card={pale}><CardBadges on={["flame-6", "eye-4", "heart-3", "crown", "trophy"]} /></Card>
  </div>;
}

export default function InsigniasMock() {
  const [q, setQ] = useState<URLSearchParams | null>(null);
  const [vp, setVp] = useState({ w: 390, h: 844 });
  useEffect(() => { setQ(new URLSearchParams(window.location.search)); setVp({ w: window.innerWidth, h: window.innerHeight }); }, []);
  if (!q) return null;
  const v = q.get("v") ?? "lugares", tab = q.get("tab");
  if (v === "editor") return <Editor white={!!q.get("white")} />;
  if (v === "estudio") return <Studio tab={tab ?? "mine"} h={Number(q.get("h")) || 470} dock={!!q.get("dock")} />;
  if (v === "vos") return <Vos />;
  if (v === "avisos") return <Notices />;
  if (v === "link") return <LinkEditor tab={tab ?? "msg"} />;
  if (v === "visita") return <VisitScene w={vp.w} h={vp.h} step={Number(q.get("step")) || 1} />;
  if (v === "ganada") return <Won />;
  if (v === "store") return <Store />;
  if (v === "niveles") return <Levels />;
  return <Spots />;
}
