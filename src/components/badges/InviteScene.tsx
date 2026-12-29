"use client";
/** La página de visita («@luna te invitó a su myLand»). La misma pieza es la página y, achicada, la vista previa del menú. */
import React from "react";
import { inviteBg, type InviteLook } from "@/lib/invite";

export function InviteScene({ handle, look, room, card, w, h, scale = 1, live, children }: {
  handle: string; look: InviteLook; /** El fondo de su sala (CSS). */ room: string;
  /** Su card, dibujada para `wide`. */ card: (wide: boolean) => React.ReactNode;
  w: number; h: number; scale?: number; /** La página de verdad: si no entra, baja. */ live?: boolean; /** El registro. */ children: React.ReactNode;
}) {
  const wide = w >= 800;
  return (
    <div style={{ width: w * scale, height: h * scale, overflow: "hidden", position: "relative" }}>
      <div className="vis" data-wide={wide || undefined} data-live={live || undefined} style={{ width: w, height: h, transform: scale === 1 ? undefined : `scale(${scale})`, transformOrigin: "0 0" }}>
        <div className="vis__bg" style={{ backgroundImage: inviteBg(look.bg, room) }} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <div className="vis__logo"><img src="/logo.webp" alt="" width={26} height={26} />myLand</div>
        <div className="vis__in">
          <div className="vis__card">{card(wide)}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {look.sticker && <img className="vis__pet" src={`/mascot/${look.sticker}.webp`} alt="" />}
          </div>
          <div className="vis__panel"><h1><b data-no-i18n="">@{handle}</b> te invitó a su myLand</h1>{look.msg && <p className="vis__msg" data-no-i18n="">{look.msg}</p>}{children}</div>
        </div>
      </div>
    </div>
  );
}

const Google = () => <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" /><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" /><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" /><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" /></svg>;

/** El registro adentro de la página: primero el nombre; después, mail y contraseña. */
export function InviteForm({ from, step, name, onName, free, taken, onNext, email, onEmail, pass, onPass, error, busy, onGoogle }: {
  from: string; step: 1 | 2; name: string; onName: (v: string) => void; free?: boolean; taken?: boolean; onNext: () => void;
  email?: string; onEmail?: (v: string) => void; pass?: string; onPass?: (v: string) => void; error?: string; busy?: boolean; onGoogle?: () => void;
}) {
  const submit = (e: React.FormEvent) => { e.preventDefault(); onNext(); };
  const Err = error ? <p className="vis__err" role="alert">{error}</p> : null;
  const Name = <label className="vis__field" data-ok={free || undefined}><span>myland.lol/</span><input value={name} onChange={e => onName(e.target.value)} placeholder="tu-nombre" aria-label="Tu nombre" autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="username" />{free ? <em>Libre</em> : taken && <em data-bad="">Ocupado</em>}</label>;
  if (step === 1) return <form className="vis__form" noValidate onSubmit={submit}>{Name}{Err}<button type="submit" className="vis__go">Crear el mío</button><p className="vis__alt">Es gratis. ¿Ya tienes cuenta? <a href="/login?mode=login">Entrar</a></p></form>;
  return (
    <form className="vis__form" noValidate onSubmit={submit}>{Name}
      <label className="vis__field"><input type="email" value={email} onChange={e => onEmail?.(e.target.value)} placeholder="tu@email.com" aria-label="Tu email" autoComplete="email" inputMode="email" autoFocus={!!onEmail} /></label>
      <label className="vis__field"><input type="password" value={pass} onChange={e => onPass?.(e.target.value)} placeholder="Contraseña (8 o más)" aria-label="Contraseña" autoComplete="new-password" /></label>
      {Err}
      <button type="submit" className="vis__go" disabled={busy}>{busy ? "Creando…" : "Crear mi myLand"}</button>
      <button type="button" className="vis__google" disabled={busy} onClick={onGoogle}><Google />Continuar con Google</button>
      <p className="vis__alt">Te invitó <b data-no-i18n="">@{from}</b>. Ya queda anotado, no hace falta su código.</p>
    </form>
  );
}
