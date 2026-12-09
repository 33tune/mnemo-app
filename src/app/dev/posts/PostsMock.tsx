"use client";
/**
 * Maqueta (2026-12-09): escritor con «Diseños», selector de diseños y la pantalla «Diseñar post».
 * Solo para mirar: no guarda ni publica nada. Usa las piezas reales (cajas, blinkies, mascotas, letras).
 * ?v=composer-desk | composer-phone | picker-phone | picker-desk | design-desk | design-phone | paywall-phone
 */
import React, { useEffect, useState } from "react";
import { LookFrame, DecoRow, BOX_TEMPLATES } from "@/components/pro/Look";
import { PostBox } from "@/components/pro/ProBits";
import Blinkie, { BLINKIE_TEMPLATES } from "@/components/pro/Blinkie";
import { PostText } from "@/components/wall/PostText";
import { PETS } from "@/lib/pets";
import { POST_FONTS, POST_COLORS, POST_BGS, postFontFamily, type PostStyle } from "@/lib/wall";
import type { PostLook, BoxDesign, Blinkie as B } from "@/lib/proCore";

const UI = "var(--gf-font, system-ui, sans-serif)";
const LIMA = "#C6F432";
const TEXT = "hola gente!! estrené diseño ✦";

const box = (i: number): BoxDesign => { const { name: _n, ...rest } = BOX_TEMPLATES[i]; return { ...rest, id: `t${i}` }; };
const bl = (i: number): B => ({ ...BLINKIE_TEMPLATES[i], id: `b${i}` } as B);

type Preset = { id: string; name: string; pro: boolean; look: PostLook; style: PostStyle };
const PRESETS: Preset[] = [
  { id: "plain", name: "Sin diseño", pro: false, look: {}, style: { font: "DM Sans", color: "#ffffff", bg: "#2c2c2e", size: 15 } },
  { id: "rosa", name: "Rosa", pro: false, look: {}, style: { font: "Pacifico", color: "#d63f8c", bg: "#ffe1ee", size: 15 } },
  { id: "term", name: "Terminal", pro: false, look: {}, style: { font: "Space Mono", color: "#33ff66", bg: "#000000", size: 15, fx: "glow" } },
  { id: "gotico", name: "Gótico", pro: true, look: { frame: box(0), deco: { items: [bl(2)], size: 1, place: "below" } }, style: { font: "Playfair Display", color: "#e8dcf5", bg: "#1b1522", size: 15 } },
  { id: "kawaii", name: "Kawaii", pro: true, look: { frame: box(3), deco: { items: [bl(0)], size: 1, place: "below" }, pets: [{ kind: "fox", mode: "sit" }] }, style: { font: "Quicksand", color: "#d63f8c", bg: "#ffffff", size: 15 } },
  { id: "scene", name: "Scene", pro: true, look: { frame: box(1), deco: { items: [bl(3), bl(1)], size: 1, place: "below" } }, style: { font: "Bebas Neue", color: "#000000", bg: "#ffffff", size: 18 } },
];

function Avatar({ size = 30 }: { size?: number }) {
  return <span aria-hidden style={{ width: size, height: size, borderRadius: "50%", flex: "none", background: "linear-gradient(135deg,#ff5fd2,#8a7bff)", boxShadow: "inset 0 0 0 2px rgba(255,255,255,.25)" }} />;
}

function Post({ p, text = TEXT, compact, live = true }: { p: Preset; text?: string; compact?: boolean; live?: boolean }) {
  const s = p.style;
  return (
    <LookFrame look={p.look} handle="nico" live={live} compact={compact}>
      <div style={{ display: "flex", gap: compact ? 6 : 10, alignItems: "flex-start" }}>
        <Avatar size={compact ? 18 : 32} />
        <div style={{ minWidth: 0 }}>
          {!compact && <div style={{ font: `650 13px ${UI}`, color: p.look.frame?.ink ?? "#f4f2f7", marginBottom: 5 }}>@nico</div>}
          <PostBox box={p.look.box} base={{ display: "inline-block", maxWidth: "100%", padding: compact ? "4px 9px" : "9px 13px", borderRadius: 16, borderTopLeftRadius: 5,
            background: s.bg, color: s.color, fontFamily: postFontFamily(s.font!), fontSize: compact ? 12 : s.size, lineHeight: 1.3,
            ...(compact ? { whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" } : null) }}>
            {s.fx && !compact ? <PostText text={text} fx={s.fx} color={s.color!} /> : text}
          </PostBox>
          {!compact && p.look.deco && <DecoRow deco={p.look.deco} live={live} />}
        </div>
      </div>
    </LookFrame>
  );
}

const Lock = ({ size = 11 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>
);
const ProTag = () => (
  <span style={{ display: "inline-flex", alignItems: "center", gap: 3, height: 18, padding: "0 6px", borderRadius: 6, font: `800 10px ${UI}`, letterSpacing: ".06em", color: "#1b2400", background: LIMA }}>
    <Lock size={9} />PRO
  </span>
);
const Pencil = () => <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 20h4L19 9l-4-4L4 16z" /><path d="M14 6l4 4" /></svg>;
const Send = () => <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12h14M13 6l6 6-6 6" /></svg>;
const Close = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6L6 18" /></svg>;
const Chev = ({ up }: { up?: boolean }) => <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={up ? "m6 15 6-6 6 6" : "m6 9 6 6 6-6"} /></svg>;

/** One chip of the «Diseños» row: a tiny swatch of the design + its name. */
function Chip({ p, on }: { p: Preset; on?: boolean }) {
  const f = p.look.frame;
  const sw: React.CSSProperties = f
    ? { background: f.bg.kind === "gradient" ? `linear-gradient(135deg, ${f.bg.a}, ${f.bg.b})` : f.bg.a, boxShadow: `inset 0 0 0 2px ${f.border.color}` }
    : { background: p.style.bg, boxShadow: "inset 0 0 0 1px rgba(255,255,255,.25)" };
  return (
    <span style={{ flex: "none", display: "inline-flex", alignItems: "center", gap: 7, height: 38, padding: "0 12px 0 5px", borderRadius: 19,
      background: on ? "rgba(198,244,50,.14)" : "rgba(255,255,255,.07)", boxShadow: on ? `inset 0 0 0 2px ${LIMA}` : "inset 0 0 0 1px rgba(255,255,255,.08)",
      font: `600 13px ${UI}`, color: "#f4f2f7" }}>
      <span style={{ width: 28, height: 28, borderRadius: 9, display: "grid", placeItems: "center", ...sw }}>
        <span style={{ fontFamily: postFontFamily(p.style.font!), color: f?.ink ?? p.style.color, fontSize: 13, fontWeight: 700 }}>Aa</span>
      </span>
      {p.name}
      {p.pro && <span style={{ color: LIMA, display: "flex" }}><Lock /></span>}
    </span>
  );
}

/** The writer: text, the «Diseños» row (presets, 1 tap) and «Diseñar». */
function Composer({ phone, active = "kawaii" }: { phone?: boolean; active?: string }) {
  const p = PRESETS.find(x => x.id === active)!;
  return (
    <div style={{ borderRadius: 18, padding: phone ? 10 : 12, background: "#232327", boxShadow: "0 0 0 .5px rgba(0,0,0,.8), inset 0 0 0 1px rgba(255,255,255,.06)", display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 10, minWidth: 0 }}>
      <div style={{ display: "flex", gap: 8, alignItems: "flex-end" }}>
        <div style={{ flex: 1, minHeight: 44, borderRadius: 18, borderTopLeftRadius: 6, padding: "11px 14px", background: p.style.bg, color: p.style.color,
          fontFamily: postFontFamily(p.style.font!), fontSize: 16, boxShadow: "inset 0 0 0 1px rgba(255,255,255,.18)" }}>{TEXT}<span style={{ opacity: .6 }}>|</span></div>
        <span style={{ width: 44, height: 44, borderRadius: 22, display: "grid", placeItems: "center", background: LIMA, color: "#1b2400", flex: "none" }}><Send /></span>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <span style={{ font: `700 11px ${UI}`, letterSpacing: ".08em", color: "rgba(244,242,247,.55)", flex: "none" }}>DISEÑOS</span>
        <div style={{ display: "flex", gap: 6, overflow: "hidden", flex: 1, minWidth: 0, maskImage: "linear-gradient(90deg,#000 85%,transparent)" }}>
          {[...PRESETS.slice(1)].sort((a, b) => (phone ? Number(b.id === active) - Number(a.id === active) : 0)).map(x => <Chip key={x.id} p={x} on={x.id === active} />)}
        </div>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 6, height: 38, padding: "0 12px", borderRadius: 19, background: "rgba(255,255,255,.07)", font: `600 13px ${UI}`, color: "#f4f2f7" }}>
          Ver todos <Chev />
        </span>
        <span style={{ flex: 1 }} />
        <span style={{ display: "inline-flex", alignItems: "center", gap: 7, height: 38, padding: "0 16px", borderRadius: 19, font: `700 13.5px ${UI}`, color: "#1b2400",
          background: "linear-gradient(180deg,#f4ffcc,#d6fb5e 45%,#bfe92a 52%,#d2f852)", boxShadow: "inset 0 1px 0 rgba(255,255,255,.9), 0 0 0 .5px rgba(70,100,0,.6)" }}>
          <Pencil />Diseñar
        </span>
      </div>
    </div>
  );
}

function FeedPost({ who, text, i }: { who: string; text: string; i: number }) {
  return (
    <div style={{ borderRadius: 16, padding: "12px 14px", background: "#232327", boxShadow: "inset 0 0 0 1px rgba(255,255,255,.05)", display: "flex", gap: 10 }}>
      <span style={{ width: 32, height: 32, borderRadius: "50%", flex: "none", background: ["#5ac8fa", "#ff9f0a", "#af52de"][i % 3] }} />
      <div>
        <div style={{ font: `650 13px ${UI}`, color: "#f4f2f7" }}>@{who} <span style={{ color: "rgba(244,242,247,.45)", fontWeight: 500 }}>· 2 h</span></div>
        <div style={{ display: "inline-block", marginTop: 5, padding: "8px 12px", borderRadius: 16, borderTopLeftRadius: 5, background: "#2c2c2e", color: "#fff", font: `500 14.5px ${UI}` }}>{text}</div>
      </div>
    </div>
  );
}

/** «Ver todos»: every saved design with YOUR text inside, plus «Diseñar nuevo». */
function PickerGrid({ cols }: { cols: number }) {
  return (
    <div style={{ display: "grid", gap: 14 }}>
      {([["Mis diseños", PRESETS.slice(0, 3)], ["Plantillas", PRESETS.slice(3)]] as const).map(([label, list]) => (
        <div key={label} style={{ display: "grid", gap: 8 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ font: `700 11px ${UI}`, letterSpacing: ".08em", color: "rgba(244,242,247,.55)" }}>{label.toUpperCase()}</span>
            {label === "Mis diseños" && <span style={{ font: `500 11.5px ${UI}`, color: "rgba(244,242,247,.45)" }}>2 de 2 gratis · Pro: hasta 20</span>}
            {label === "Plantillas" && <span style={{ font: `500 11.5px ${UI}`, color: "rgba(244,242,247,.45)" }}>se prueban gratis · se publican con Pro</span>}
          </div>
          <div style={{ display: "grid", gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: 8 }}>
            {list.map(p => (
              <div key={p.id} style={{ borderRadius: 14, padding: 8, background: p.id === "kawaii" ? "rgba(198,244,50,.1)" : "rgba(255,255,255,.05)",
                boxShadow: p.id === "kawaii" ? `inset 0 0 0 2px ${LIMA}` : "inset 0 0 0 1px rgba(255,255,255,.06)", display: "grid", gap: 6 }}>
                <div style={{ height: 92, overflow: "hidden", borderRadius: 10, display: "grid", alignItems: "center", background: "#141318", padding: 6, pointerEvents: "none" }}>
                  <div style={{ transform: "scale(.8)", transformOrigin: "left center", width: "125%" }}><Post p={p} text="hola gente!!" live={false} /></div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 6, font: `650 12.5px ${UI}`, color: "#f4f2f7", padding: "0 2px" }}>
                  <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.name}</span>
                  {p.pro && <ProTag />}
                </div>
              </div>
            ))}
            {label === "Mis diseños" && (
              <div style={{ borderRadius: 14, display: "grid", placeItems: "center", gap: 4, minHeight: 124, border: "1.5px dashed rgba(198,244,50,.5)", color: LIMA, font: `700 13px ${UI}` }}>
                <span style={{ display: "grid", placeItems: "center", gap: 6 }}><Pencil />Diseñar nuevo</span>
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

// ── «Diseñar post» ──────────────────────────────────────────────────────────
const SECTIONS: { id: string; label: string; pro?: boolean }[] = [
  { id: "texto", label: "Texto" }, { id: "globo", label: "Globo" }, { id: "anim", label: "Animación" },
  { id: "caja", label: "Caja", pro: true }, { id: "blinkies", label: "Blinkies", pro: true }, { id: "mascota", label: "Mascota", pro: true },
];

function H({ children, pro, note }: { children: React.ReactNode; pro?: boolean; note?: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, margin: "2px 0 10px" }}>
      <h3 style={{ margin: 0, font: `700 16px ${UI}`, color: "#f4f2f7" }}>{children}</h3>
      {pro ? <ProTag /> : <span style={{ font: `700 10px ${UI}`, letterSpacing: ".06em", color: "rgba(244,242,247,.5)" }}>GRATIS</span>}
      <span style={{ flex: 1 }} />
      {note && <span style={{ font: `500 12px ${UI}`, color: "rgba(244,242,247,.5)" }}>{note}</span>}
    </div>
  );
}
function Group({ children, id }: { children: React.ReactNode; id?: string }) {
  return <section id={id} style={{ borderRadius: 18, padding: 14, background: "#232327", boxShadow: "inset 0 0 0 1px rgba(255,255,255,.05)" }}>{children}</section>;
}
const Sub = ({ children }: { children: React.ReactNode }) => <div style={{ font: `600 12.5px ${UI}`, color: "rgba(244,242,247,.62)", margin: "12px 0 7px" }}>{children}</div>;

function Swatches({ colors, on, big }: { colors: string[]; on: string; big?: boolean }) {
  const s = big ? 40 : 34;
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
      {colors.map(c => (
        <span key={c} style={{ width: s, height: s, borderRadius: s / 2, background: c, boxShadow: c === on ? `0 0 0 2px #232327, 0 0 0 4px ${LIMA}` : "inset 0 0 0 1px rgba(255,255,255,.2)" }} />
      ))}
    </div>
  );
}

function Sections({ phone, only }: { phone?: boolean; only?: string[] }) {
  const show = (id: string) => !only || only.includes(id);
  const fonts = POST_FONTS.slice(0, phone ? 6 : 9);
  return (
    <div style={{ display: "grid", gap: 12 }}>
      {show("texto") && (
        <Group id="texto">
          <H>Texto</H>
          <Sub>Letra</Sub>
          <div style={{ display: "grid", gridTemplateColumns: `repeat(${phone ? 3 : 3}, 1fr)`, gap: 6 }}>
            {fonts.map(f => (
              <span key={f} style={{ height: 52, borderRadius: 12, display: "grid", placeItems: "center", gap: 0, textAlign: "center", padding: "4px 6px",
                background: f === "Quicksand" ? "rgba(198,244,50,.12)" : "rgba(255,255,255,.06)", boxShadow: f === "Quicksand" ? `inset 0 0 0 2px ${LIMA}` : undefined, color: "#f4f2f7" }}>
                <span style={{ fontFamily: postFontFamily(f), fontSize: 18, lineHeight: 1 }}>Aa</span>
                <span style={{ font: `500 10.5px ${UI}`, color: "rgba(244,242,247,.6)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: "100%" }}>{f}</span>
              </span>
            ))}
          </div>
          <Sub>Color</Sub>
          <Swatches colors={POST_COLORS.slice(0, phone ? 8 : 12)} on="#ff4f94" big={phone} />
          <Sub>Tamaño</Sub>
          <div style={{ display: "flex", gap: 6 }}>
            {[["Chico", 13], ["Normal", 16], ["Grande", 20]].map(([l, sz]) => (
              <span key={l} style={{ flex: 1, height: 44, borderRadius: 12, display: "grid", placeItems: "center", color: "#f4f2f7", font: `600 ${sz}px ${UI}`,
                background: l === "Normal" ? "rgba(198,244,50,.12)" : "rgba(255,255,255,.06)", boxShadow: l === "Normal" ? `inset 0 0 0 2px ${LIMA}` : undefined }}>{l}</span>
            ))}
          </div>
        </Group>
      )}
      {show("globo") && (
        <Group id="globo">
          <H>Globo</H>
          <Swatches colors={POST_BGS.slice(0, phone ? 8 : 12)} on="#ffffff" big={phone} />
        </Group>
      )}
      {show("anim") && (
        <Group id="anim">
          <H note="las cuentas nuevas: Pro">Animación</H>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 6 }}>
            {[undefined, "glow", "shimmer", "rainbow", "bounce", "wave", "shake"].map((f, i) => (
              <span key={i} style={{ height: 50, borderRadius: 12, display: "grid", placeItems: "center", background: "rgba(255,255,255,.06)", color: "#fff", font: `700 18px ${UI}`,
                boxShadow: !f ? `inset 0 0 0 2px ${LIMA}` : undefined }}>
                {f ? <PostText text="Aa" fx={f as never} color="#ff4f94" /> : "Aa"}
              </span>
            ))}
          </div>
        </Group>
      )}
      {show("caja") && (
        <Group id="caja">
          <H pro note="pruébalas: se ven arriba">Caja</H>
          <div style={{ display: "grid", gridTemplateColumns: `repeat(${phone ? 2 : 3}, 1fr)`, gap: 8 }}>
            {BOX_TEMPLATES.slice(0, phone ? 4 : 6).map((t, i) => {
              const { name, ...rest } = t;
              return (
                <div key={name} style={{ borderRadius: 12, padding: 6, background: i === 3 ? "rgba(198,244,50,.1)" : "rgba(255,255,255,.05)", boxShadow: i === 3 ? `inset 0 0 0 2px ${LIMA}` : undefined, display: "grid", gap: 4 }}>
                  <div style={{ height: 58, overflow: "hidden", borderRadius: 8, pointerEvents: "none" }}>
                    <LookFrame look={{ frame: { ...rest, id: `t${i}` } }} handle="nico" live={false} compact><span style={{ font: `600 11px ${UI}`, color: rest.ink }}>hola</span></LookFrame>
                  </div>
                  <span style={{ font: `600 12px ${UI}`, color: "#f4f2f7", padding: "0 2px" }}>{name}</span>
                </div>
              );
            })}
          </div>
          <div style={{ marginTop: 8, height: 40, borderRadius: 12, display: "grid", placeItems: "center", border: "1.5px dashed rgba(255,255,255,.18)", color: "rgba(244,242,247,.75)", font: `600 13px ${UI}` }}>+ Crear mi caja</div>
        </Group>
      )}
      {show("blinkies") && (
        <Group id="blinkies">
          <H pro note="hasta 12">Blinkies</H>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {BLINKIE_TEMPLATES.slice(0, phone ? 4 : 6).map((b, i) => (
              <span key={i} style={{ padding: 4, borderRadius: 8, boxShadow: i === 0 ? `0 0 0 2px ${LIMA}` : "inset 0 0 0 1px rgba(255,255,255,.08)" }}>
                <Blinkie b={{ ...b, id: `x${i}` } as B} scale={phone ? 0.95 : 1} />
              </span>
            ))}
          </div>
          <div style={{ marginTop: 8, height: 40, borderRadius: 12, display: "grid", placeItems: "center", border: "1.5px dashed rgba(255,255,255,.18)", color: "rgba(244,242,247,.75)", font: `600 13px ${UI}` }}>+ Crear un blinkie</div>
        </Group>
      )}
      {show("mascota") && (
        <Group id="mascota">
          <H pro note="hasta 3">Mascota</H>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {PETS.map(pt => (
              <span key={pt.id} style={{ width: 64, height: 72, borderRadius: 12, display: "grid", placeItems: "center", gap: 2, background: pt.id === "fox" ? "rgba(198,244,50,.12)" : "rgba(255,255,255,.06)",
                boxShadow: pt.id === "fox" ? `inset 0 0 0 2px ${LIMA}` : undefined }}>
                <span style={{ width: 40, height: 40, backgroundImage: `url(${pt.sheet})`, backgroundSize: `${pt.cols * 40}px auto`, backgroundPosition: "0 0", imageRendering: "pixelated" }} />
                <span style={{ font: `600 11px ${UI}`, color: "#f4f2f7" }}>{pt.label}</span>
              </span>
            ))}
          </div>
        </Group>
      )}
    </div>
  );
}

const KAWAII = PRESETS.find(p => p.id === "kawaii")!;

function DesignDesk() {
  return (
    <div style={{ width: 1040, height: 700, borderRadius: 26, overflow: "hidden", display: "flex", flexDirection: "column", background: "linear-gradient(180deg,#1c1d20,#161719)",
      boxShadow: "0 0 0 .5px rgba(0,0,0,.8), 0 0 0 1px rgba(255,255,255,.06), 0 24px 60px rgba(0,0,0,.6)" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "14px 16px 10px" }}>
        <h2 style={{ margin: 0, flex: 1, font: `300 28px ${UI}`, letterSpacing: "-.03em", color: "#f3f4f5" }}>Diseñar post</h2>
        <span style={{ font: `500 12px ${UI}`, color: "rgba(244,242,247,.5)" }}>Probando Kawaii · tiene cosas Pro</span>
        <span style={{ width: 34, height: 34, borderRadius: 17, display: "grid", placeItems: "center", background: "rgba(255,255,255,.08)", color: "#f4f2f7" }}><Close /></span>
      </div>
      <div style={{ flex: 1, minHeight: 0, display: "grid", gridTemplateColumns: "400px 1fr" }}>
        {/* left: the post, fixed */}
        <div style={{ padding: "4px 16px 16px", display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ font: `700 11px ${UI}`, letterSpacing: ".08em", color: "rgba(244,242,247,.55)" }}>ASÍ VA A SALIR</div>
          <div style={{ borderRadius: 18, padding: "18px 14px", background: "#141318", minHeight: 210 }}><Post p={KAWAII} /></div>
          <div style={{ borderRadius: 14, padding: "10px 12px", background: "#232327", display: "grid", gap: 6 }}>
            <div style={{ font: `600 13px ${UI}`, color: "#f4f2f7" }}>Tu texto</div>
            <div style={{ font: `500 14px ${UI}`, color: "rgba(244,242,247,.8)", padding: "8px 10px", borderRadius: 10, background: "rgba(255,255,255,.05)" }}>{TEXT}</div>
          </div>
          <span style={{ flex: 1 }} />
          <div style={{ display: "flex", gap: 8 }}>
            <span style={{ flex: 1, height: 44, borderRadius: 22, display: "grid", placeItems: "center", background: "rgba(255,255,255,.08)", color: "#f4f2f7", font: `650 14px ${UI}` }}>Guardar diseño</span>
            <span style={{ flex: 1.3, height: 44, borderRadius: 22, display: "grid", placeItems: "center", color: "#1b2400", font: `750 14px ${UI}`,
              background: "linear-gradient(180deg,#f4ffcc,#d6fb5e 45%,#bfe92a 52%,#d2f852)" }}>Usar en mi post</span>
          </div>
        </div>
        {/* right: sections, one page */}
        <div style={{ minHeight: 0, display: "flex", flexDirection: "column", borderLeft: "1px solid rgba(255,255,255,.06)" }}>
          <nav aria-label="Secciones" style={{ display: "flex", gap: 6, padding: "4px 16px 10px" }}>
            {SECTIONS.map((s, i) => (
              <span key={s.id} style={{ display: "inline-flex", alignItems: "center", gap: 5, height: 34, padding: "0 13px", borderRadius: 17, font: `650 13px ${UI}`,
                color: i === 0 ? "#1b2400" : "#f4f2f7", background: i === 0 ? LIMA : "rgba(255,255,255,.07)" }}>
                {s.label}{s.pro && <span style={{ color: i === 0 ? "#1b2400" : LIMA, display: "flex" }}><Lock size={10} /></span>}
              </span>
            ))}
          </nav>
          <div style={{ flex: 1, overflow: "hidden", padding: "0 16px 16px" }}><Sections /></div>
        </div>
      </div>
    </div>
  );
}

function PhoneFrame({ children, bg = "#141318" }: { children: React.ReactNode; bg?: string }) {
  return <div style={{ width: 390, height: 844, position: "relative", overflow: "hidden", background: bg, color: "#f4f2f7", fontFamily: UI }}>{children}</div>;
}
const Keyboard = () => (
  <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 270, background: "#2b2b30", display: "grid", alignContent: "center", gap: 10, padding: "0 6px" }}>
    {["qwertyuiop", "asdfghjklñ", "zxcvbnm"].map(r => (
      <div key={r} style={{ display: "flex", justifyContent: "center", gap: 5 }}>
        {r.split("").map(k => <span key={k} style={{ width: 32, height: 42, borderRadius: 6, background: "#4a4a50", display: "grid", placeItems: "center", font: `500 18px ${UI}` }}>{k}</span>)}
      </div>
    ))}
  </div>
);

function DesignPhone({ sheet }: { sheet?: boolean }) {
  return (
    <PhoneFrame bg="linear-gradient(180deg,#1c1d20,#161719)">
      <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "54px 14px 8px" }}>
        <span style={{ width: 36, height: 36, borderRadius: 18, display: "grid", placeItems: "center", background: "rgba(255,255,255,.08)" }}><Close /></span>
        <h2 style={{ margin: 0, flex: 1, textAlign: "center", font: `700 17px ${UI}` }}>Diseñar post</h2>
        <span style={{ height: 36, padding: "0 14px", borderRadius: 18, display: "grid", placeItems: "center", font: `750 14px ${UI}`, color: "#1b2400", background: LIMA }}>Usar</span>
      </div>
      <div style={{ margin: "4px 12px 0", borderRadius: 18, padding: "16px 12px", background: "#141318", boxShadow: "inset 0 0 0 1px rgba(255,255,255,.06)" }}><Post p={KAWAII} /></div>
      <nav style={{ display: "flex", gap: 6, padding: "12px 12px 8px", overflow: "hidden" }}>
        {SECTIONS.map((s, i) => (
          <span key={s.id} style={{ flex: "none", display: "inline-flex", alignItems: "center", gap: 5, height: 40, padding: "0 14px", borderRadius: 20, font: `650 14px ${UI}`,
            color: i === 3 ? "#1b2400" : "#f4f2f7", background: i === 3 ? LIMA : "rgba(255,255,255,.07)" }}>
            {s.label}{s.pro && <span style={{ display: "flex", color: i === 3 ? "#1b2400" : LIMA }}><Lock size={10} /></span>}
          </span>
        ))}
      </nav>
      <div style={{ padding: "0 12px", height: 470, overflow: "hidden", position: "relative", zIndex: 0, isolation: "isolate" }}><Sections phone only={["caja", "blinkies", "mascota"]} /></div>
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, padding: "10px 12px 30px", background: "linear-gradient(180deg,rgba(22,23,25,0),#161719 30%)", display: "flex", gap: 8 }}>
        <span style={{ flex: 1, height: 48, borderRadius: 24, display: "grid", placeItems: "center", background: "rgba(255,255,255,.1)", font: `650 15px ${UI}` }}>Guardar diseño</span>
      </div>
      {sheet && (
        <div style={{ position: "absolute", inset: 0, zIndex: 50, background: "rgba(10,12,16,.55)", display: "flex", alignItems: "flex-end" }}>
          <div style={{ width: "100%", borderRadius: "26px 26px 0 0", padding: "18px 18px 34px", background: "linear-gradient(180deg,#1c1d20,#161719)", display: "grid", gap: 12,
            boxShadow: "0 -12px 40px rgba(0,0,0,.5)" }}>
            <span style={{ justifySelf: "center", width: 40, height: 5, borderRadius: 3, background: "rgba(255,255,255,.2)" }} />
            <div style={{ font: `750 21px ${UI}`, letterSpacing: "-.01em" }}>Tu diseño usa cosas Pro</div>
            <div style={{ font: `500 14px/1.4 ${UI}`, color: "rgba(244,242,247,.7)" }}>Caja Kawaii, 1 blinkie y el zorrito son de myLand Pro. Hazte Pro y se publica tal cual lo ves.</div>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {["Caja", "Blinkies", "Mascota"].map(x => <span key={x} style={{ display: "inline-flex", alignItems: "center", gap: 5, height: 28, padding: "0 10px", borderRadius: 14, font: `650 12.5px ${UI}`, background: "rgba(198,244,50,.12)", color: LIMA }}><Lock size={10} />{x}</span>)}
            </div>
            <span style={{ height: 52, borderRadius: 26, display: "grid", placeItems: "center", font: `800 16px ${UI}`, color: "#1b2400", background: "linear-gradient(180deg,#f4ffcc,#d6fb5e 45%,#bfe92a 52%,#d2f852)" }}>Hazte Pro · 3,49 USD/mes</span>
            <span style={{ height: 46, borderRadius: 23, display: "grid", placeItems: "center", font: `650 15px ${UI}`, background: "rgba(255,255,255,.08)" }}>Usar solo lo gratis</span>
            <span style={{ textAlign: "center", font: `500 12px ${UI}`, color: "rgba(244,242,247,.5)" }}>Tu diseño queda guardado: si pagas, se aplica solo.</span>
          </div>
        </div>
      )}
    </PhoneFrame>
  );
}

export default function PostsMock() {
  const [v, setV] = useState<string | null>(null);
  useEffect(() => {
    document.documentElement.setAttribute("data-gf-theme", "dark");
    setV(new URLSearchParams(location.search).get("v") ?? "composer-desk");
  }, []);
  if (!v) return null;
  const desk: React.CSSProperties = { minHeight: "100vh", display: "grid", placeItems: "center", background: "radial-gradient(120% 90% at 50% 0%, #3a3550, #121116)", fontFamily: UI, padding: 30 };

  if (v === "composer-desk" || v === "picker-desk") return (
    <div style={desk} data-shot>
      <div style={{ width: 640, height: 760, borderRadius: 26, overflow: "hidden", display: "flex", flexDirection: "column", background: "linear-gradient(180deg,#1c1d20,#161719)",
        boxShadow: "0 0 0 .5px rgba(0,0,0,.8), 0 0 0 1px rgba(255,255,255,.06), 0 24px 60px rgba(0,0,0,.6)", position: "relative" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "14px 16px 10px" }}>
          <h2 style={{ margin: 0, flex: 1, font: `300 30px ${UI}`, letterSpacing: "-.03em", color: "#f3f4f5" }}>Social</h2>
          <span style={{ display: "flex", padding: 3, gap: 2, borderRadius: 999, background: "rgba(0,0,0,.25)" }}>
            {["Feed", "Explorar", "Salas"].map((t, i) => <span key={t} style={{ height: 30, padding: "0 14px", borderRadius: 999, display: "grid", placeItems: "center", font: `600 13px ${UI}`, color: i === 0 ? "#1b2400" : "#f4f2f7", background: i === 0 ? LIMA : "transparent" }}>{t}</span>)}
          </span>
        </div>
        <div style={{ padding: "4px 16px", display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 10 }}>
          <Composer />
          {v === "picker-desk" ? null : <>
            <FeedPost who="geral" text="alguien para la sala de esta noche?" i={0} />
            <FeedPost who="theodoro" text="nuevo blinkie, quedó hermoso" i={1} />
          </>}
        </div>
        {v === "picker-desk" && (
          <div style={{ position: "absolute", left: 16, right: 16, top: 250, borderRadius: 20, padding: 14, background: "#1d1c22", boxShadow: "0 0 0 1px rgba(255,255,255,.1), 0 18px 50px rgba(0,0,0,.55)" }}>
            <div style={{ display: "flex", alignItems: "center", marginBottom: 10 }}>
              <b style={{ flex: 1, font: `700 15px ${UI}`, color: "#f4f2f7" }}>Elige un diseño</b>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6, color: "#f4f2f7", font: `600 13px ${UI}` }}>Cerrar <Chev up /></span>
            </div>
            <PickerGrid cols={4} />
          </div>
        )}
      </div>
    </div>
  );

  if (v === "composer-phone") return (
    <div data-shot style={{ width: 390 }}>
      <PhoneFrame bg="linear-gradient(180deg,#1c1d20,#161719)">
        <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "54px 14px 8px" }}>
          <span style={{ width: 36, height: 36, borderRadius: 18, display: "grid", placeItems: "center", background: "rgba(255,255,255,.08)" }}><Close /></span>
          <h2 style={{ margin: 0, flex: 1, textAlign: "center", font: `700 17px ${UI}` }}>Nuevo post</h2>
          <span style={{ width: 36 }} />
        </div>
        <div style={{ margin: "6px 12px 10px", borderRadius: 18, padding: "16px 12px", background: "#141318", boxShadow: "inset 0 0 0 1px rgba(255,255,255,.06)" }}><Post p={KAWAII} /></div>
        <div style={{ padding: "0 12px" }}><Composer phone /></div>
        <Keyboard />
      </PhoneFrame>
    </div>
  );

  if (v === "picker-phone") return (
    <div data-shot style={{ width: 390 }}>
      <PhoneFrame bg="linear-gradient(180deg,#1c1d20,#161719)">
        <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "54px 14px 8px" }}>
          <span style={{ width: 36, height: 36, borderRadius: 18, display: "grid", placeItems: "center", background: "rgba(255,255,255,.08)" }}><Close /></span>
          <h2 style={{ margin: 0, flex: 1, textAlign: "center", font: `700 17px ${UI}` }}>Nuevo post</h2>
          <span style={{ width: 36 }} />
        </div>
        <div style={{ margin: "6px 12px 10px", borderRadius: 18, padding: "16px 12px", background: "#141318", boxShadow: "inset 0 0 0 1px rgba(255,255,255,.06)" }}><Post p={KAWAII} /></div>
        <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, top: 300, borderRadius: "24px 24px 0 0", padding: "12px 12px 30px", background: "#1d1c22",
          boxShadow: "0 -10px 40px rgba(0,0,0,.5), inset 0 1px 0 rgba(255,255,255,.08)", overflow: "hidden" }}>
          <span style={{ display: "block", margin: "0 auto 10px", width: 40, height: 5, borderRadius: 3, background: "rgba(255,255,255,.2)" }} />
          <div style={{ display: "flex", alignItems: "center", marginBottom: 12 }}>
            <b style={{ flex: 1, font: `700 17px ${UI}` }}>Elige un diseño</b>
            <span style={{ font: `600 14px ${UI}`, color: LIMA }}>Listo</span>
          </div>
          <PickerGrid cols={2} />
        </div>
      </PhoneFrame>
    </div>
  );

  if (v === "design-desk") return <div style={desk} data-shot><DesignDesk /></div>;
  if (v === "design-phone") return <div data-shot style={{ width: 390 }}><DesignPhone /></div>;
  if (v === "paywall-phone") return <div data-shot style={{ width: 390 }}><DesignPhone sheet /></div>;
  return null;
}
