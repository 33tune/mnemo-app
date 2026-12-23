"use client";
/** Vos › Cuenta (2026-12-23): cambiar el @ y el correo, cada uno una vez cada 14 días. */
import React, { useEffect, useState } from "react";
import { MlButton } from "@/ui/os";
import { useHandleChange } from "@/lib/handleChange";
import { EMAIL_OFF, confirmEmailChange, loadEmailInfo, startEmailChange, type EmailInfo } from "@/lib/emailChange";
import { emailTypoFix } from "@/lib/emailTypo";

function Field({ label, ...rest }: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="ml-vos__field">
      <span>{label}</span>
      <input autoCapitalize="none" autoCorrect="off" spellCheck={false} {...rest} />
    </label>
  );
}
const Note = ({ children, warn }: { children: React.ReactNode; warn?: boolean }) =>
  <p className="ml-vos__note" role={warn ? "alert" : undefined} data-warn={warn ? "" : undefined}>{children}</p>;
const day = (d: Date) => d.toLocaleDateString();

export function ChangeHandle() {
  const h = useHandleChange();
  if (!h.current) return null;
  if (h.waitUntil) return <Note>Podrás cambiarlo de nuevo el {day(h.waitUntil)}.</Note>;
  return (
    <form className="ml-vos__form" onSubmit={e => { e.preventDefault(); void h.change(); }}>
      <Field label="Nuevo @" value={h.value} onChange={e => h.setValue(e.target.value)} placeholder={h.current} maxLength={21} autoComplete="off" />
      {h.msg && <Note warn>{h.msg}</Note>}
      <MlButton type="submit" variant="primary" block loading={h.busy} disabled={!h.value.trim()}>Cambiar mi @</MlButton>
      <Note>Solo una vez cada 14 días. Tu @ viejo te sigue llevando a tu perfil durante 14 días y nadie más puede tomarlo.</Note>
    </form>
  );
}

export function useEmailChange(wants: boolean): EmailInfo {
  const [info, setInfo] = useState<EmailInfo>(EMAIL_OFF);
  useEffect(() => {
    if (!wants || info.on) return;
    let live = true;
    void loadEmailInfo().then(i => { if (live) setInfo(i); });
    return () => { live = false; };
  }, [wants, info.on]);
  return info;
}

export function ChangeEmail({ info }: { info: EmailInfo }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"form" | "code" | "done">("form");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const wait = info.next && Date.parse(info.next) > Date.now() ? new Date(info.next) : null;
  const fix = emailTypoFix(email);
  const run = async (job: () => Promise<string | null>, then: () => void) => {
    setMsg(null); setBusy(true);
    const err = await job();
    setBusy(false);
    if (err) setMsg(err); else then();
  };
  const now = info.email && <Note>Tu correo ahora: <b data-no-i18n="">{info.email}</b></Note>;
  if (step === "done") return <Note><span>Listo. Desde ahora entras con</span> <b data-no-i18n="">{email}</b></Note>;
  if (info.google) return <>{now}<Note>Entras con Google: tu correo es el de esa cuenta.</Note></>;
  if (wait) return <>{now}<Note>Podrás cambiarlo de nuevo el {day(wait)}.</Note></>;
  if (step === "code") return (
    <form className="ml-vos__form" onSubmit={e => { e.preventDefault(); void run(() => confirmEmailChange(code), () => setStep("done")); }}>
      <Note><span>Te mandamos un código a</span> <b data-no-i18n="">{email}</b></Note>
      <Field label="Código" value={code} onChange={e => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" autoFocus />
      {msg && <Note warn>{msg}</Note>}
      <MlButton type="submit" variant="primary" block loading={busy} disabled={code.length !== 6}>Confirmar correo</MlButton>
      <MlButton variant="tertiary" block onClick={() => { setStep("form"); setCode(""); setMsg(null); }}>Usar otro email</MlButton>
      <Note>¿No llega? Fíjate en spam o promociones.</Note>
    </form>
  );
  return (
    <form className="ml-vos__form" onSubmit={e => { e.preventDefault(); void run(() => startEmailChange(email, password), () => { setPassword(""); setStep("code"); }); }}>
      {now}
      <Field label="Nuevo correo" type="email" inputMode="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value.trim().toLowerCase())} />
      {fix && <button type="button" className="ml-vos__fix" onClick={() => setEmail(fix)}><span>¿Quisiste decir</span> <b data-no-i18n="">{fix}</b>?</button>}
      <Field label="Tu contraseña actual" type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} />
      {msg && <Note warn>{msg}</Note>}
      <MlButton type="submit" variant="primary" block loading={busy} disabled={!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || !password || !!fix?.length && email.endsWith(".con")}>Mandarme el código</MlButton>
      <Note>Solo una vez cada 14 días. Te mandamos un código al correo nuevo para confirmarlo.</Note>
    </form>
  );
}
