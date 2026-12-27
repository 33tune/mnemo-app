"use client";
/**
 * Editor de celular (2026-11-26): a light guide to a card that works as a
 * "link in bio" — 4 steps (photo, name, your links, a style), a pill on top
 * that says what is next (tap = do it), a celebration the first time the 4
 * are done (copy your link / share), and a one-time note that the whole room
 * is edited in the desktop version (PC or Mac).
 */
import { TITLES_ON, TITLE_MAX } from "@/lib/wall";
import React, { useEffect, useState } from "react";
import { PremiumBadge } from "@/components/premium/PremiumBits";
import { openPaywall } from "@/components/pro/Paywall";
import { myPremiumNow, myProNow } from "@/lib/pro";
import type { ProfileCardData } from "@/types";
import type { ObjectId } from "@/lib/inspectorObjects";

const ACC = "#FF4F94";
const INK = "#F6F3F8";
const font = "var(--font-sans, system-ui), -apple-system, 'Segoe UI', sans-serif";

export interface GuideStep { id: "photo" | "name" | "links" | "style"; label: string; part: ObjectId; done: boolean }

export function guideSteps(card: ProfileCardData | undefined): GuideStep[] {
  const c = (card ?? {}) as ProfileCardData & Record<string, unknown>;
  const fx = (c.effects && typeof c.effects === "object" ? c.effects : {}) as Record<string, unknown>;
  const styled = Object.keys(fx).some(k => k !== "paused" && fx[k] && typeof fx[k] === "object" && (fx[k] as { enabled?: boolean }).enabled !== false);
  const links = (Array.isArray(c.contactLinks) && c.contactLinks.length > 0) || (Array.isArray(c.linkButtons) && c.linkButtons.length > 0);
  return [
    { id: "photo", label: "Tu foto", part: "photo", done: typeof c.photo === "string" && !!c.photo.trim() },
    { id: "name", label: "Tu nombre", part: "name", done: typeof c.name === "string" && !!c.name.trim() },
    { id: "links", label: "Tus redes", part: "links", done: links },
    { id: "style", label: "Un estilo", part: "cardFx", done: styled },
  ];
}

const VERB: Record<GuideStep["id"], string> = { photo: "Subir", name: "Escribir", links: "Agregar", style: "Elegir" };

/** "2 de 4 · Tus redes [Agregar]": the next step, on top of the card. */
export function PhoneGuidePill({ steps, top, onGo }: { steps: GuideStep[]; top: number; onGo: (s: GuideStep) => void }) {
  const done = steps.filter(s => s.done).length;
  const next = steps.find(s => !s.done);
  if (!next) return null;
  const pct = Math.round((done / steps.length) * 100);
  return (
    <button type="button" data-mnemo-ui="" data-export-skip="" onClick={() => onGo(next)} aria-label={`${done} de ${steps.length} listos. Falta: ${next.label}`}
      style={{ position: "fixed", top, left: "50%", transform: "translateX(-50%)", zIndex: 2147480950, display: "flex", alignItems: "center", gap: 10,
        padding: "6px 6px 6px 10px", borderRadius: 999, border: "none", background: "#fff", color: "#16141c", boxShadow: "0 8px 22px rgba(0,0,0,.3)",
        font: `700 13px ${font}`, whiteSpace: "nowrap", cursor: "pointer" }}>
      <span aria-hidden style={{ width: 24, height: 24, borderRadius: 12, display: "grid", placeItems: "center",
        background: `conic-gradient(${ACC} 0 ${pct}%, #e6e2ee 0)` }}>
        <span style={{ width: 16, height: 16, borderRadius: 8, background: "#fff" }} />
      </span>
      {done}/{steps.length} · {next.label}
      <span style={{ background: ACC, color: "#fff", borderRadius: 999, padding: "6px 12px", font: `700 12px ${font}` }}>{VERB[next.id]}</span>
    </button>
  );
}

/** «Primero el Feed» (2026-12-23, feedFirst.ts): the card can already be shown, so the next step is the people. */
export function FeedPill({ top, onGo }: { top: number; onGo: () => void }) {
  return (
    <button type="button" data-mnemo-ui="" data-export-skip="" onClick={onGo}
      style={{ position: "fixed", top, left: "50%", transform: "translateX(-50%)", zIndex: 2147480950, display: "flex", alignItems: "center", gap: 10,
        padding: "6px 6px 6px 14px", borderRadius: 999, border: "none", background: "#fff", color: "#16141c", boxShadow: "0 8px 22px rgba(0,0,0,.3)",
        font: `700 13px ${font}`, whiteSpace: "nowrap", cursor: "pointer" }}>
      <span>Tu card ya está online</span>
      <span style={{ background: ACC, color: "#fff", borderRadius: 999, padding: "6px 12px", font: `700 12px ${font}` }}>Ver el Feed</span>
    </button>
  );
}

function Sheet({ children, onClose, label }: { children: React.ReactNode; onClose: () => void; label: string }) {
  return (
    <div data-mnemo-ui="" data-export-skip="" role="dialog" aria-modal="true" aria-label={label}
      style={{ position: "fixed", inset: 0, zIndex: 2147481200, display: "flex", alignItems: "flex-end", background: "rgba(8,4,14,.55)" }}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div style={{ width: "100%", background: "#17131f", color: INK, borderRadius: "26px 26px 0 0", padding: "22px 18px calc(22px + env(safe-area-inset-bottom, 0px))",
        borderTop: "1px solid rgba(255,255,255,.1)", font: `500 15px ${font}`, boxSizing: "border-box" }}>
        {children}
      </div>
    </div>
  );
}

const CONFETTI = ["#FF4F94", "#ffd34f", "#7fd8ff", "#4be39a", "#ffffff", "#b48cff"];
const btn = (primary: boolean): React.CSSProperties => ({ width: "100%", height: 50, borderRadius: 25, border: primary ? "none" : "1px solid rgba(255,255,255,.18)",
  background: primary ? ACC : "rgba(255,255,255,.08)", color: "#fff", font: `800 15px ${font}`, display: "flex", alignItems: "center", justifyContent: "center", gap: 10, cursor: "pointer" });

/** The first time the 4 steps are done: a small celebration + share. */
/**
 * 2026-12-21: a free account (no Premium, no Pro) that copies its link sees a small notice on top, which blocks nothing
 * and leaves after 9 s: «Ver» opens the Premium paywall ("share"). The link is copied all the same.
 */
function ShareHint({ onSee, onClose }: { onSee: () => void; onClose: () => void }) {
  useEffect(() => { const t = window.setTimeout(onClose, 9000); return () => window.clearTimeout(t); }, [onClose]);
  return (
    <aside role="status" data-mnemo-ui="" data-export-skip=""
      style={{ position: "fixed", zIndex: 2147481300, left: 12, right: 12, top: "calc(14px + env(safe-area-inset-top, 0px))", maxWidth: 520, margin: "0 auto",
        display: "flex", alignItems: "center", gap: 10, padding: "10px 10px 10px 12px", borderRadius: 16, background: "rgba(23,19,31,.96)", color: INK,
        boxShadow: "0 0 0 1px rgba(205,238,62,.45), 0 12px 30px rgba(0,0,0,.5)", font: `600 13.5px/1.3 ${font}`, animation: "mn-hint-down .3s cubic-bezier(.2,.9,.3,1.2) both" }}>
      <PremiumBadge size={26} title={null} />
      <span style={{ flex: 1 }}>Dale brillo holo e insignia verificada antes de compartir tu link</span>
      <button type="button" onClick={onSee}
        style={{ flex: "none", height: 32, padding: "0 14px", border: 0, borderRadius: 999, background: "#CDEE3E", color: "#1B1320", font: `800 13px ${font}`, cursor: "pointer" }}>Ver</button>
      <button type="button" onClick={onClose} aria-label="Cerrar"
        style={{ flex: "none", width: 28, height: 28, border: 0, borderRadius: "50%", background: "rgba(255,255,255,.08)", color: "#fff", display: "grid", placeItems: "center", cursor: "pointer" }}>
        <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden><path d="M2.5 2.5l7 7m0-7l-7 7" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>
      </button>
    </aside>
  );
}

export function CardReadySheet({ handle, onShare, onClose }: { handle: string; onShare?: () => void; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  const [hint, setHint] = useState(false);
  const url = `https://www.myland.lol/${handle}`;
  const copy = async () => {
    try { await navigator.clipboard.writeText(url); } catch { /* the link is on screen anyway */ }
    setCopied(true);
    if (!myPremiumNow() && !myProNow()?.tier) setHint(true);
  };
  return (
    <>
      <style>{`@keyframes mn-confetti{0%{transform:translateY(-20vh) rotate(0)}100%{transform:translateY(105vh) rotate(720deg)}}
        @keyframes mn-hint-down{from{opacity:0;transform:translateY(-14px)}to{opacity:1;transform:none}}
        @media (prefers-reduced-motion: reduce){[role=status][data-mnemo-ui]{animation:none!important}}
        @media (prefers-reduced-motion: reduce){[data-confetti]{display:none}}`}</style>
      <div aria-hidden data-confetti="" style={{ position: "fixed", inset: 0, zIndex: 2147481210, pointerEvents: "none", overflow: "hidden" }}>
        {Array.from({ length: 28 }, (_, i) => (
          <span key={i} style={{ position: "absolute", left: `${(i * 37) % 100}%`, top: 0, width: 8, height: 14, borderRadius: 2,
            background: CONFETTI[i % CONFETTI.length], animation: `mn-confetti ${2.2 + (i % 5) * 0.35}s ${(i % 7) * 0.12}s cubic-bezier(.3,.6,.5,1) both` }} />
        ))}
      </div>
      <Sheet label="Tu card está lista" onClose={onClose}>
        <div style={{ textAlign: "center", font: `800 24px ${font}` }}>¡Tu card está lista!</div>
        <div style={{ textAlign: "center", color: "rgba(246,243,248,.6)", margin: "6px 0 18px" }}>myland.lol/{handle}</div>
        <button type="button" style={btn(true)} onClick={copy}>{copied ? "¡Copiado! Pégalo en tu bio" : "Copiar link para tu bio"}</button>
        {onShare && <button type="button" style={{ ...btn(false), marginTop: 10 }} onClick={() => { onClose(); onShare(); }}>Subir como historia</button>}
        <button type="button" onClick={onClose} style={{ width: "100%", marginTop: 12, border: "none", background: "transparent", color: "rgba(246,243,248,.6)", font: `600 14px ${font}`, cursor: "pointer" }}>Seguir decorando</button>
      </Sheet>
      {hint && <ShareHint onClose={() => setHint(false)} onSee={() => { setHint(false); openPaywall("share"); }} />}
    </>
  );
}

/** Once: the whole room (images, GIFs, texts, layers) lives in the desktop version. */
export function DesktopTipSheet({ onClose }: { onClose: () => void }) {
  return (
    <Sheet label="Versión de escritorio" onClose={onClose}>
      <div style={{ width: 60, height: 60, borderRadius: 18, background: "#fff", color: "#16141c", display: "grid", placeItems: "center", marginBottom: 14 }}>
        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M8 20h8M12 16v4" /></svg>
      </div>
      <div style={{ font: `800 21px/1.25 ${font}` }}>Tu sala completa, en la versión de escritorio</div>
      <p style={{ margin: "10px 0 16px", color: "rgba(246,243,248,.7)", lineHeight: 1.5 }}>
        Imágenes, GIFs, textos y capas alrededor de tu card. Entra a <b style={{ color: INK }}>myland.lol</b> desde tu PC o Mac con la misma cuenta: lo que hiciste acá ya está ahí.
      </p>
      <button type="button" style={btn(true)} onClick={onClose}>Entendido</button>
    </Sheet>
  );
}

const READY_KEY = "mnemo_card_ready_v1";
const DESK_KEY = "mnemo_desktop_tip_v1";
export const seen = (k: "ready" | "desk") => { try { return !!localStorage.getItem(k === "ready" ? READY_KEY : DESK_KEY); } catch { return true; } };
export const markSeen = (k: "ready" | "desk") => { try { localStorage.setItem(k === "ready" ? READY_KEY : DESK_KEY, "1"); } catch { /* ignore */ } };

const FIRST_POST_KEY = "mnemo_first_post_v1";
export const firstPostSeen = () => { try { return !!localStorage.getItem(FIRST_POST_KEY); } catch { return true; } };
export const markFirstPostSeen = () => { try { localStorage.setItem(FIRST_POST_KEY, "1"); } catch { /* ignore */ } };
const IDEAS = ["¡Hola! Soy nueva/o en myLand", "¿Qué música están escuchando?", "Miren mi card", "Busco amigos por acá"];

/**
 * Primer post (2026-12-01, pedido del usuario: las cuentas que postean vuelven 4 veces más que las que solo hacen su
 * card). Once, when the card is done and the person never wrote: a text box with ideas, one tap to publish on their
 * own wall (it shows in the Feed).
 */
export function FirstPostSheet({ onPost, onClose, toFeed }: { onPost: (text: string) => Promise<string | null>; onClose: () => void;
  /** «Primero el Feed»: closing it leads to the Feed, and the buttons say so. */
  toFeed?: boolean }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const send = async () => {
    const t = text.trim();
    if (!t || busy) return;
    setBusy(true); setErr(null);
    const e = await onPost(t);
    setBusy(false);
    if (e) setErr(e); else setDone(true);
  };
  return (
    <Sheet label="Tu primer post" onClose={onClose}>
      <div style={{ maxWidth: 460, margin: "0 auto" }}>
        {done ? <>
          <div style={{ textAlign: "center", font: `800 22px ${font}` }}>¡Listo! Ya estás en el Feed</div>
          <p style={{ textAlign: "center", color: "rgba(246,243,248,.65)", margin: "8px 0 18px", lineHeight: 1.5 }}>
            Cuando alguien te deje un like o te responda, te va a aparecer en Avisos.
          </p>
          <button type="button" style={btn(true)} onClick={onClose}>{toFeed ? "Ver el Feed" : "Genial"}</button>
        </> : <>
          <div style={{ font: `800 22px ${font}` }}>Ahora saluda a la comunidad</div>
          <p style={{ margin: "6px 0 14px", color: "rgba(246,243,248,.65)", lineHeight: 1.45 }}>
            Tu primer post aparece en el Feed: así la gente conoce tu card y te deja likes.
          </p>
          <textarea value={text} onChange={e => { setText(e.target.value); setErr(null); }} rows={3} maxLength={TITLES_ON ? TITLE_MAX : 280} autoFocus
            placeholder="Escribe algo…" aria-label="Tu primer post"
            style={{ width: "100%", boxSizing: "border-box", resize: "none", borderRadius: 16, border: "1px solid rgba(255,255,255,.16)",
              background: "rgba(255,255,255,.07)", color: INK, padding: "12px 14px", font: `500 16px/1.4 ${font}`, outline: "none" }} />
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, margin: "10px 0 14px" }}>
            {IDEAS.map(i => (
              <button key={i} type="button" onClick={() => setText(i)}
                style={{ border: "1px solid rgba(255,255,255,.16)", background: "rgba(255,255,255,.06)", color: INK, borderRadius: 999, padding: "7px 12px", font: `600 13px ${font}`, cursor: "pointer" }}>
                {i}
              </button>
            ))}
          </div>
          {err && <div role="alert" style={{ color: "#ff8a80", font: `600 13px ${font}`, marginBottom: 10 }}>{err}</div>}
          <button type="button" style={{ ...btn(true), opacity: text.trim() && !busy ? 1 : 0.5 }} disabled={!text.trim() || busy} onClick={send}>
            {busy ? "Publicando…" : "Publicar mi primer post"}
          </button>
          <button type="button" onClick={onClose} style={{ width: "100%", marginTop: 12, border: "none", background: "transparent", color: "rgba(246,243,248,.6)", font: `600 14px ${font}`, cursor: "pointer" }}>{toFeed ? "Solo quiero mirar el Feed" : "Ahora no"}</button>
        </>}
      </div>
    </Sheet>
  );
}
