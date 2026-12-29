"use client";
/**
 * Invitados (2026-12-29): quién invitó a cuántos, sus invitados con lo sospechoso marcado, el OK de los niveles 20, 50 y 100, y las
 * insignias que se dan a mano. Solo admins (`admin_invites`, `admin_invited`, `admin_invite_level`, `admin_invite_set`, `admin_badge`).
 */
import React, { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { badgeDef, type BadgeId } from "@/lib/badges";
import { BadgeIcon } from "@/components/badges/BadgeIcon";
import { C, Box, Loading, Profile, ago, badge, btn, chip, input, row } from "./adminUi";

type Inviter = { id: string; handle: string | null; n: number; waiting: number; refused: number; level: number; need: number | null };
type Person = { id: string; handle: string | null; at: string; state: "ok" | "wait" | "no"; why: string | null; flags: string[]; back: boolean };
const HAND: readonly BadgeId[] = ["swords", "trophy", "potion", "mic", "bug"];
const FLAG: Record<string, string> = { wifi: "misma conexión que quien invita", otra: "ese navegador ya usó otra cuenta", igual: "mismo aparato que otro invitado del día", sin: "sin dato de conexión" };
const WHY: Record<string, string> = { own: "el dispositivo de quien invita", dev: "el dispositivo de otro invitado", net: "más de 2 en la misma conexión", ban: "cuenta baneada", admin: "lo decidiste tú" };
const STATE = { ok: ["Suma", C.green], wait: ["Falta la card", C.amber], no: ["No suma", C.red] } as const;

function People({ of, onChange }: { of: Inviter; onChange: () => void }) {
  const [list, setList] = useState<Person[] | null>(null), [err, setErr] = useState<string | null>(null), [busy, setBusy] = useState(false);
  const load = useCallback(() => createClient().rpc("admin_invited", { p_inviter: of.id }).then(({ data, error }) => { if (error) setErr(error.message); else setList((data ?? []) as Person[]); }), [of.id]);
  useEffect(() => { void load(); }, [load]);
  const run = async (fn: string, args: Record<string, unknown>) => {
    setBusy(true); setErr(null);
    const { error } = await createClient().rpc(fn, args);
    if (error) setErr(error.message); else { await load(); onChange(); }
    setBusy(false);
  };
  if (!list) return <Loading err={err} />;
  const odd = list.filter(p => p.state === "ok" && p.flags.length).length, back = list.filter(p => p.state === "ok" && p.back).length;
  return (
    <div style={{ padding: "4px 0 14px" }}>
      <p style={{ margin: "0 0 10px", color: C.dim, fontSize: 13 }}>De los {of.n} que suman, con algo sospechoso: {odd}. Volvieron otro día: {back}.</p>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
        {of.need && <button type="button" disabled={busy} style={btn(C.text)} onClick={() => { void run("admin_invite_level", { p_inviter: of.id, p_level: of.need }); }}>Aprobar nivel {of.need}</button>}
        {of.level > 0 && <button type="button" disabled={busy} style={btn(C.red)} onClick={() => { void run("admin_invite_level", { p_inviter: of.id, p_level: 0 }); }}>Quitar el nivel {of.level}</button>}
      </div>
      {err && <p role="alert" style={{ color: C.red, fontSize: 13 }}>{err}</p>}
      {list.map(p => (
        <div key={p.id} style={row}>
          <Profile handle={p.handle} actor={p.id.slice(0, 6)} />
          <span style={{ color: STATE[p.state][1], fontSize: 13, fontWeight: 650 }}>{STATE[p.state][0]}{p.why && WHY[p.why] ? `: ${WHY[p.why]}` : ""}</span>
          <span style={{ color: C.dim, fontSize: 12.5 }}>{ago(p.at)}{p.back ? " · volvió" : ""}</span>
          {p.flags.map(f => <span key={f} style={{ color: C.amber, fontSize: 12.5 }}>{FLAG[f] ?? f}</span>)}
          <button type="button" disabled={busy} style={{ ...btn(), marginLeft: "auto", padding: "5px 10px" }} onClick={() => { void run("admin_invite_set", { p_invited: p.id, p_ok: p.state !== "ok" }); }}>{p.state === "ok" ? "Que no sume" : "Que sume"}</button>
        </div>
      ))}
    </div>
  );
}

function ByHand() {
  const [q, setQ] = useState(""), [who, setWho] = useState<{ handle: string; has: string[] } | null>(null), [msg, setMsg] = useState(""), [busy, setBusy] = useState(false);
  const call = async (handle: string, b?: BadgeId, on = true) => {
    setBusy(true); setMsg("");
    const { data, error } = await createClient().rpc("admin_badge", { p_handle: handle, p_badge: b ?? null, p_on: on });
    setBusy(false);
    if (error) setMsg(error.message); else if (!data) { setWho(null); setMsg("No existe esa cuenta."); } else setWho({ handle: handle.replace(/^@/, ""), has: data as string[] });
  };
  return (
    <Box title="Dar una insignia">
      <form style={{ display: "flex", gap: 8 }} onSubmit={e => { e.preventDefault(); if (q.trim()) void call(q.trim().toLowerCase()); }}>
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="@cuenta" aria-label="Cuenta" autoCapitalize="none" style={{ ...input, flex: "0 1 260px" }} />
        <button type="submit" disabled={busy} style={btn(C.text)}>Buscar</button>
      </form>
      {msg && <p role="alert" style={{ color: C.amber, fontSize: 13, margin: "10px 0 0" }}>{msg}</p>}
      {who && <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginTop: 12 }}>
        <Profile handle={who.handle} />
        {HAND.map(b => { const on = who.has.includes(b); return (
          <button key={b} type="button" disabled={busy} aria-pressed={on} style={{ ...chip(on), display: "inline-flex", alignItems: "center", gap: 7 }} onClick={() => { void call(who.handle, b, !on); }}><BadgeIcon art={b} size={16} />{badgeDef(b).name}</button>
        ); })}
      </div>}
    </Box>
  );
}

export default function AdminInvites() {
  const [list, setList] = useState<Inviter[] | null>(null), [err, setErr] = useState<string | null>(null), [open, setOpen] = useState<string | null>(null);
  const load = useCallback(() => { createClient().rpc("admin_invites").then(({ data, error }) => { if (error) setErr(error.message); else setList((data ?? []) as Inviter[]); }); }, []);
  useEffect(load, [load]);
  if (!list) return <Loading err={err} />;
  const Row = (i: Inviter) => (
    <div key={i.id}>
      <div style={row}>
        <Profile handle={i.handle} actor={i.id.slice(0, 6)} />
        <span style={{ fontSize: 13 }}><b>{i.n}</b> suman</span>
        <span style={{ color: C.dim, fontSize: 13 }}>{i.waiting} esperan · {i.refused} no suman</span>
        {i.need && <span style={badge(C.amber)}>NIVEL {i.need}</span>}
        <button type="button" aria-expanded={open === i.id} style={{ ...btn(), marginLeft: "auto", padding: "5px 10px" }} onClick={() => setOpen(o => (o === i.id ? null : i.id))}>{open === i.id ? "Cerrar" : "Ver invitados"}</button>
      </div>
      {open === i.id && <People of={i} onChange={load} />}
    </div>
  );
  const need = list.filter(i => i.need), rest = list.filter(i => !i.need);
  return (
    <div style={{ display: "grid", gap: 14 }}>
      <Box title="Esperan tu OK">{need.length ? need.map(Row) : <span style={{ color: C.dim }}>Nadie llegó a 20, 50 o 100 sin revisar.</span>}</Box>
      <Box title="Los que más invitaron">{rest.length ? rest.map(Row) : <span style={{ color: C.dim }}>Todavía no hay invitados.</span>}</Box>
      <ByHand />
    </div>
  );
}
