"use client";
/** myland.lol/visita/<@>: su card, su mensaje y el registro ahí mismo. Quien se registra queda anotado (`rememberInvite`). */
import React, { useEffect, useState } from "react";
import { checkHandle, siteAuth, type HandleStatus } from "@/components/site/siteAuth";
import { HANDLE_RE } from "@/lib/handles";
import { emailTypoFix } from "@/lib/emailTypo";
import { rememberInvite } from "@/lib/badgesClient";
import type { InvitePage } from "@/lib/inviteData";
import { createClient } from "@/lib/supabase/client";
import { trackOnce } from "@/lib/track";
import type { ProfileCardData } from "@/types";
import { InviteForm, InviteScene } from "./InviteScene";
import { roomCss, StillCard } from "./BadgesHost";

export default function VisitClient({ page, card, wallpaper, bgColor }: { page: InvitePage; card: ProfileCardData; wallpaper?: string | null; bgColor?: string }) {
  const [vp, setVp] = useState<{ w: number; h: number } | null>(null), [mine, setMine] = useState(false);
  const [step, setStep] = useState<1 | 2>(1), [name, setName] = useState(""), [free, setFree] = useState<HandleStatus | null>(null);
  const [email, setEmail] = useState(""), [pass, setPass] = useState(""), [error, setError] = useState(""), [busy, setBusy] = useState(false), [sent, setSent] = useState(false);
  useEffect(() => {
    // Con el teclado abierto cambia solo el alto: la página no se mueve.
    const on = () => setVp(v => (v && v.w === innerWidth && innerHeight < v.h ? v : { w: innerWidth, h: innerHeight }));
    on(); window.addEventListener("resize", on);
    trackOnce("landing_view", { from: "visita" });
    createClient().auth.getSession().then(({ data }) => { if (data.session) setMine(true); else rememberInvite(page.handle); }, () => rememberInvite(page.handle));
    return () => window.removeEventListener("resize", on);
  }, [page.handle]);
  useEffect(() => {
    setFree(null);
    if (name.length < 3) return;
    let live = true;
    const t = window.setTimeout(() => { checkHandle(name).then(s => { if (live) setFree(s); }); }, 350);
    return () => { live = false; window.clearTimeout(t); };
  }, [name]);
  const next = async () => {
    if (busy) return;
    setError("");
    if (!HANDLE_RE.test(name)) { setError("Elige un nombre de 3 a 20 letras o números."); return; }
    if (free === "taken") { setError("Ese nombre ya está ocupado. Prueba con otro."); return; }
    if (step === 1) { setStep(2); return; }
    const mail = email.trim().toLowerCase(), fix = emailTypoFix(mail);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(mail)) { setError("Escribe un email válido."); return; }
    if (fix) { setError(`¿Quisiste decir ${fix}? Corrígelo para seguir.`); return; }
    if (pass.length < 8) { setError("La contraseña necesita 8 caracteres o más."); return; }
    setBusy(true);
    const r = await siteAuth.register({ email: mail, pass, handle: name });
    if (r.next) { window.location.assign(r.next); return; }
    setBusy(false);
    if (r.sent) setSent(true); else setError(r.error ?? "No pudimos crear tu cuenta. Prueba de nuevo.");
  };
  const google = async () => { if (busy) return; setError(""); setBusy(true); const e = await siteAuth.google(); setBusy(false); if (e) setError(e); };
  if (!vp) return <div style={{ position: "fixed", inset: 0, background: "#0c0912" }} />;
  const wide = vp.w >= 800, room = wide ? vp.h - 120 : vp.h - (step === 2 ? 540 : 340) - (page.look.msg ? 50 : 0);
  return (
    <main className="ml vis__live">
      <InviteScene live handle={page.handle} look={page.look} room={roomCss(wallpaper, bgColor)} w={vp.w} h={vp.h}
        card={w => (room < 110 ? null : <StillCard card={card} ownerId={page.id} maxW={w ? 440 : Math.min(300, vp.w - 110)} maxH={Math.min(room, w ? 620 : 460)} />)}>
        {mine ? <><a className="vis__go" href={`/${page.handle}`}>Ver su myLand</a><p className="vis__alt">Ya tienes cuenta. <a href="/dashboard">Ir a la mía</a></p></>
          : sent ? <p className="vis__msg" role="status">Te mandamos un correo a <b data-no-i18n="">{email.trim()}</b>. Ábrelo para activar tu cuenta.</p>
          : <InviteForm from={page.handle} step={step} name={name} onName={v => { setName(v.toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 20)); setError(""); }} free={free === "ok"} taken={free === "taken"} onNext={() => { void next(); }}
              email={email} onEmail={setEmail} pass={pass} onPass={setPass} error={error} busy={busy} onGoogle={() => { void google(); }} />}
      </InviteScene>
    </main>
  );
}
