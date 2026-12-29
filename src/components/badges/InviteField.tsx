"use client";
/** «¿Te invitó alguien?» en el registro de siempre: el código es el @ de quien invitó. Usa los colores de esa página. */
import React from "react";

export interface InviteProps { value: string; onChange: (v: string) => void; /** Quién es, cuando existe. */ who?: { handle: string; photo: string | null } | null; bad?: boolean }

export function InviteField({ value, onChange, who, bad }: InviteProps) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <label htmlFor="f-invite" style={{ font: "600 13px var(--font-sans)", color: "var(--ml-ink-2)" }}>¿Te invitó alguien? <span style={{ fontWeight: 500, color: "var(--ml-ink-3)" }}>Opcional</span></label>
      <div style={{ display: "flex", alignItems: "center", gap: 10, height: 54, borderRadius: 18, background: "var(--ml-field)", padding: "0 16px", boxShadow: bad ? "0 0 0 1.5px #FF5F57" : who ? "0 0 0 1.5px #2FC46F" : "0 0 0 1px var(--ml-line)" }}>
        {who?.photo && <span aria-hidden style={{ width: 32, height: 32, marginLeft: -4, flex: "none", borderRadius: 10, background: `url("${who.photo}") center/cover` }} />}
        <input id="f-invite" className="invf" value={value} onChange={e => onChange(e.target.value)} placeholder="Su código, por ejemplo luna" autoCapitalize="none" autoCorrect="off" spellCheck={false}
          style={{ flex: 1, minWidth: 0, border: "none", outline: "none", background: "none", color: "var(--ml-ink)", font: "550 16px var(--font-sans)" }} />
        {who && <span style={{ flex: "none", font: "600 13px var(--font-sans)", color: "var(--ml-ok)" }}>Te invitó @{who.handle}</span>}
      </div>
      {bad && <span role="alert" style={{ font: "550 12px var(--font-sans)", color: "var(--ml-bad)" }}>No encontramos ese código. Puedes seguir sin él.</span>}
    </div>
  );
}
