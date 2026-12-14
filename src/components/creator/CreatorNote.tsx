"use client";
/**
 * «Una nota del creador» (2026-12-14, pedido del usuario). Una sola vez por cuenta: a quienes ya tenían cuenta, la
 * próxima vez que entran; a las cuentas nuevas, apenas terminan el registro (nunca en login, registro ni al elegir el @).
 * El botón se habilita solo cuando el final real del texto se ve dentro de la caja con scroll.
 *
 * Persistencia: `user_metadata.creator_note_v1` en Supabase Auth (src/lib/creatorNote.ts). Costo:
 *  - cuenta que ya aceptó: 0 pedidos (la metadata viene en la sesión guardada);
 *  - cuenta que todavía no: 1 pedido a Auth por carga de página (getUser, para no repetirla si aceptó en otro
 *    dispositivo con una sesión vieja acá) y 1 al aceptar (updateUser). Sin polling, sin tablas, sin triggers.
 */
import React, { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { CREATOR_NOTE_KEY, CREATOR_NOTE_SKIP, creatorNoteAccepted, localAckKey, reachedEnd } from "@/lib/creatorNote";

const PARAGRAPHS = [
  "Hola! Soy la persona detrás de Myland :D",
  "Quería contarles algo que quizás no todos saben: llevo construyendo Myland hace un año, desde el diseño y las funciones hasta el mantenimiento de toda la plataforma. No hay una empresa detrás, ni un equipo ni inversores financiándolo xd. Soy yo solo trabajando todos los días para convertir esta idea en algo más grande.",
  "Y hoy Myland tiene una comunidad HERMOSA y gigante!! Aunque todavía estamos en una etapa muy temprana, hay muchísimas cosas que quiero incorporar y mejorar.",
  "Mantener este portal no es solamente programarlo xddd, también tiene costos de servidores, almacenamiento e infraestructura para que miles de personas puedan utilizarlo todos los días.",
  "Por eso existe PRO.",
  "Además de desbloquear más posibilidades, PRO es una forma de apoyar el proyecto y ayudarme a mantenerlo, desarrollarlo y hacerlo crecer :D",
  "No espero que todo el mundo pague ni se sienta obligado a hacerlo. Simplemente quiero que quienes disfrutan de Myland tengan la posibilidad de formar parte de este crecimiento!",
  "GRACIAS por formar parte de Myland!!!! ♡",
];

const readAck = (uid: string) => { try { return !!localStorage.getItem(localAckKey(uid)); } catch { return false; } };
const writeAck = (uid: string) => { try { localStorage.setItem(localAckKey(uid), "1"); } catch { /* blocked */ } };

export default function CreatorNote() {
  const path = usePathname() || "/";
  const [uid, setUid] = useState<string | null>(null);
  const [atEnd, setAtEnd] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const boxRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  // Una sola comprobación con Auth por cuenta y por carga de página (cambios de ruta y eventos de sesión no la repiten).
  const checked = useRef<Map<string, Promise<boolean | null>>>(new Map());
  const done = useRef<Set<string>>(new Set());

  const evaluate = useCallback(async () => {
    if (CREATOR_NOTE_SKIP.test(window.location.pathname)) { setUid(null); return; }
    const sb = createClient();
    const { data: { session } } = await sb.auth.getSession();
    const user = session?.user;
    if (!user) { setUid(null); return; }
    if (done.current.has(user.id) || creatorNoteAccepted(user.user_metadata) || readAck(user.id)) { done.current.add(user.id); setUid(null); return; }
    let p = checked.current.get(user.id);
    if (!p) {
      // The saved session can be older than an acceptance made on another device: Auth has the last word.
      // null = Auth didn't answer: show nothing now, ask again on the next page (never shown twice by mistake).
      p = sb.auth.getUser().then(({ data, error: e }) => (e || !data.user ? null : creatorNoteAccepted(data.user.user_metadata)), () => null);
      checked.current.set(user.id, p);
    }
    const accepted = await p;
    if (accepted === null) { checked.current.delete(user.id); return; }
    if (accepted) { writeAck(user.id); done.current.add(user.id); setUid(null); return; }
    if (CREATOR_NOTE_SKIP.test(window.location.pathname)) return;
    setUid(user.id);
  }, []);

  // On every route (a new account goes registro → /dashboard without reloading) and when a session starts.
  useEffect(() => {
    if (CREATOR_NOTE_SKIP.test(path)) { setUid(null); return; }
    const t = window.setTimeout(() => { void evaluate(); }, 600);
    return () => window.clearTimeout(t);
  }, [path, evaluate]);
  useEffect(() => {
    const { data: { subscription } } = createClient().auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT") window.setTimeout(() => { void evaluate(); }, 600);
    });
    return () => subscription.unsubscribe();
  }, [evaluate]);
  // Accepted in another tab of this browser: close here too.
  useEffect(() => {
    if (!uid) return;
    const onStorage = (e: StorageEvent) => { if (e.key === localAckKey(uid) && e.newValue) { done.current.add(uid); setUid(null); } };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [uid]);

  // The button waits for the real end of the text: the last line inside the scroll box, seen by the user.
  useEffect(() => {
    if (!uid) return;
    setAtEnd(false);
    const box = boxRef.current, end = endRef.current;
    if (!box || !end) return;
    const check = () => { if (reachedEnd(box.scrollTop, box.clientHeight, box.scrollHeight)) setAtEnd(true); };
    box.addEventListener("scroll", check, { passive: true });
    let io: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined") {
      io = new IntersectionObserver(es => { if (es.some(x => x.isIntersecting && x.intersectionRatio >= 0.99)) check(); }, { root: box, threshold: [0.99, 1] });
      io.observe(end);
    }
    box.focus({ preventScroll: true });
    return () => { box.removeEventListener("scroll", check); io?.disconnect(); };
  }, [uid]);

  if (!uid) return null;

  const accept = async () => {
    if (!atEnd || saving) return;
    setSaving(true); setError("");
    const { error: e } = await createClient().auth.updateUser({ data: { [CREATOR_NOTE_KEY]: new Date().toISOString() } }).catch(err => ({ error: err as Error }));
    if (e) { setSaving(false); setError("No pudimos guardarlo. Revisa tu conexión y prueba de nuevo."); return; }
    writeAck(uid); done.current.add(uid);
    setSaving(false); setUid(null);
  };

  const ready = atEnd && !saving;
  return (
    <div data-mnemo-ui="" data-export-skip=""
      style={{ position: "fixed", inset: 0, zIndex: 2147483100, background: "rgba(6,6,10,.66)", backdropFilter: "blur(4px)", WebkitBackdropFilter: "blur(4px)",
        display: "grid", placeItems: "center", padding: 16, fontFamily: "var(--ml-font, var(--gf-font, system-ui, sans-serif))", color: "#f5f3f7" }}>
      <div role="dialog" aria-modal="true" aria-labelledby="ml-cnote-title" aria-describedby="ml-cnote-body"
        style={{ width: "min(460px, 100%)", maxHeight: "calc(100dvh - 32px)", display: "flex", flexDirection: "column", boxSizing: "border-box", borderRadius: 28,
          background: "linear-gradient(180deg, #1d1b22 0%, #16151a 100%)", border: "1px solid rgba(255,255,255,.1)",
          boxShadow: "inset 0 1px 0 rgba(255,255,255,.08), 0 30px 80px rgba(0,0,0,.6)", overflow: "hidden" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "22px 24px 14px" }}>
          <img src="/app/icon-192.png" alt="" width={44} height={44} draggable={false}
            style={{ flex: "none", borderRadius: 13, boxShadow: "0 6px 18px rgba(0,0,0,.4)" }} />
          <div style={{ minWidth: 0 }}>
            <div style={{ font: "800 10.5px/1 var(--ml-font, system-ui)", letterSpacing: ".12em", color: "rgba(245,243,247,.5)", marginBottom: 6 }}>MYLAND</div>
            <h2 id="ml-cnote-title" style={{ margin: 0, fontSize: 22, lineHeight: 1.15, letterSpacing: "-.3px", fontWeight: 800 }}>Una nota del creador</h2>
          </div>
        </div>
        <div style={{ position: "relative", margin: "0 16px", flex: "1 1 auto", minHeight: 0, display: "flex" }}>
          <div ref={boxRef} id="ml-cnote-body" tabIndex={0}
            style={{ flex: 1, maxHeight: "min(300px, calc(100dvh - 260px))", minHeight: 140, overflowY: "auto", overscrollBehavior: "contain", WebkitOverflowScrolling: "touch",
              boxSizing: "border-box", padding: "16px 18px 18px", borderRadius: 18, outline: "none",
              background: "rgba(255,255,255,.04)", boxShadow: "inset 0 0 0 1px rgba(255,255,255,.07)" }}>
            {PARAGRAPHS.map((p, i) => (
              <p key={i} style={{ margin: i ? "12px 0 0" : 0, fontSize: 15, lineHeight: 1.55, color: i === PARAGRAPHS.length - 1 ? "#fff" : "rgba(245,243,247,.82)",
                fontWeight: i === 0 || i === 4 || i === PARAGRAPHS.length - 1 ? 700 : 450 }}>{p}</p>
            ))}
            <div ref={endRef} aria-hidden style={{ height: 1 }} />
          </div>
          {!atEnd && <div aria-hidden style={{ position: "absolute", left: 1, right: 1, bottom: 1, height: 44, borderRadius: "0 0 18px 18px", pointerEvents: "none",
            background: "linear-gradient(180deg, rgba(22,21,26,0), rgba(22,21,26,.92))" }} />}
        </div>
        <div style={{ padding: "16px 24px 22px" }}>
          <button type="button" onClick={accept} disabled={!ready} aria-disabled={!ready}
            style={{ width: "100%", minHeight: 50, padding: "0 18px", border: 0, borderRadius: 999, cursor: ready ? "pointer" : "not-allowed",
              background: ready ? "var(--ml-btn-pri, #f5f5f7)" : "rgba(255,255,255,.1)", color: ready ? "var(--ml-accent-ink, #121015)" : "rgba(245,243,247,.4)",
              font: "800 15px/1.25 var(--ml-font, system-ui, sans-serif)", transition: "background .25s, color .25s",
              boxShadow: ready ? "inset 0 1px 0 rgba(255,255,255,.6), 0 8px 22px rgba(0,0,0,.35)" : "none" }}>
            {saving ? "Guardando…" : "Entiendo y quiero formar parte de MyLand ♡"}
          </button>
          <div role="status" aria-live="polite" style={{ marginTop: 9, minHeight: 17, textAlign: "center", fontSize: 12.5, lineHeight: 1.35,
            color: error ? "#ff8a9a" : "rgba(245,243,247,.5)" }}>
            {error || (atEnd ? "" : "Lee hasta el final para continuar")}
          </div>
        </div>
      </div>
    </div>
  );
}
