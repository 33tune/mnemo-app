"use client";
/**
 * Admin › Imágenes (2027-01-02, pedido del usuario): every picture the moderator flagged, to look at BEFORE anything is deleted.
 * Grid with two buttons per picture, a big viewer with keys (A / B / ← →), undo, «las demás están bien», and everything a person
 * uploaded. Hidden pictures live in the private bucket `moderation-hold`: they open with a signed address only an admin can ask for
 * (migration 20270102120000_moderation_hold.sql).
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { postImageAt } from "@/lib/postImages";
import { adminRpc } from "./adminRpc";
import { C, FONT, ago, fmtD, fmtN, Box, BanButton, btn, chip, badge } from "./adminUi";
import { bulkOk, canDelete, goneDay, okLabel, scoreOf, sortTodo, stateOf, whyOf, type Decision, type ImgRow, type ImgView } from "./imageReview";

type Banned = { user_id: string; handle: string | null; reason: string | null; banned_at: string };
type Counts = { todo: number; bans: number; waiting: number };
export type Person = { id: string; handle: string | null };
/** The database and the signed addresses; the bench (/dev/admin?img=1) brings its own. */
export type ImagesApi = { rpc: typeof adminRpc; sign: (paths: string[]) => Promise<Record<string, string>> };
const real: ImagesApi = {
  rpc: adminRpc,
  sign: async paths => {
    const { data } = await createClient().storage.from("moderation-hold").createSignedUrls(paths, 3600);
    return Object.fromEntries((data ?? []).filter(x => x.path && x.signedUrl).map(x => [x.path as string, x.signedUrl]));
  },
};
const PAGE = 60;
const VIEWS: [ImgView, string][] = [["todo", "Por revisar"], ["bans", "Baneos"], ["deleted", "Borradas"], ["passed", "Pasaron el filtro"]];
const HINT: Record<ImgView, string> = {
  todo: "Nada se borra hasta que decidas. Lo escondido solo lo ves tú; lo dudoso, los demás lo ven borroso.",
  bans: "Lo que marcó el moderador de cada cuenta baneada.",
  deleted: "Lo que borras queda guardado 30 días, por si te arrepientes.",
  passed: "Lo último que se subió y el moderador dejó pasar. Las fotos de los posts están en Muros › Con imagen.",
};
const CLEAR = "ml_admin_img_clear";
const publicUrl = (path: string) => `${process.env.NEXT_PUBLIC_SUPABASE_URL || ""}/storage/v1/object/public/canvas-assets/${path.split("/").map(encodeURIComponent).join("/")}`;

export default function AdminImages({ api = real, start = null, onCount }: { api?: ImagesApi; start?: Person | null; onCount?: (n: number) => void }) {
  const [view, setView] = useState<ImgView>("todo");
  const [person, setPerson] = useState<Person | null>(start);
  const [rows, setRows] = useState<ImgRow[] | null>(null);
  const [banned, setBanned] = useState<Banned[]>([]);
  const [counts, setCounts] = useState<Counts | null>(null);
  const [more, setMore] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [clear, setClear] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const [toast, setToast] = useState<{ text: string; undo?: ImgRow[] } | null>(null);
  const [signed, setSigned] = useState<Record<string, string>>({});
  const run = useRef(0);

  useEffect(() => { try { setClear(localStorage.getItem(CLEAR) === "1"); } catch { /* ignore */ } }, []);
  useEffect(() => { if (!toast) return; const t = window.setTimeout(() => setToast(null), 7000); return () => window.clearTimeout(t); }, [toast]);

  const count = useCallback(() => api.rpc("admin_images_counts").then(({ data }) => { if (data) { setCounts(data as Counts); onCount?.((data as Counts).todo); } }), [api, onCount]);
  const load = useCallback(async (before?: string) => {
    const mine = before ? run.current : ++run.current;
    const { data, error } = await api.rpc("admin_images", { p_view: person ? "user" : view, p_user: person?.id ?? null, p_before: before ?? null, p_limit: PAGE });
    if (mine !== run.current) return;
    if (error) { setErr(error.message); return; }
    setErr(null);
    const list = (data ?? []) as ImgRow[];
    setMore(list.length === PAGE);
    setRows(r => { const have = new Set(before ? r?.map(x => x.id) : []); const all = before ? [...(r ?? []), ...list.filter(x => !have.has(x.id))] : list; return view === "todo" && !person ? sortTodo(all) : all; });
  }, [api, view, person]);
  useEffect(() => { setRows(null); setOpen(null); setAsking(false); void load(); void count(); }, [load, count]);
  useEffect(() => { if (view === "bans") api.rpc("admin_banned").then(({ data }) => setBanned((data ?? []) as Banned[])); }, [api, view]);

  // The private ones need an address: the light copies all together, the big one when it is opened (and the next, so it is already there).
  const at = rows?.findIndex(r => r.id === open) ?? -1;
  const wanted = useMemo(() => {
    const s = new Set<string>();
    for (const r of rows ?? []) if (r.bucket === "moderation-hold") s.add(r.light);
    for (const r of at >= 0 ? [rows![at], rows![at + 1]] : []) if (r?.bucket === "moderation-hold") s.add(r.path);
    return [...s].filter(p => !(p in signed));
  }, [rows, at, signed]);
  useEffect(() => {
    if (!wanted.length) return;
    let on = true;
    // A path without an address is kept as "": it is not asked for again and again.
    api.sign(wanted).then(got => { if (on) setSigned(s => ({ ...s, ...Object.fromEntries(wanted.map(p => [p, got[p] ?? ""])) })); }, () => {});
    return () => { on = false; };
  }, [api, wanted]);
  const urlOf = (r: ImgRow, big: boolean): string | null => {
    if (r.src) return big ? r.src : postImageAt(r.src, 400);
    if (!r.bucket) return null;
    const p = big ? r.path : r.light;
    return r.bucket === "moderation-hold" ? signed[p] || null : publicUrl(p);
  };

  /** At once on the screen, then in the database. If it fails, they come back. */
  const decide = (list: ImgRow[], d: Decision) => {
    if (!list.length || !rows) return;
    const ids = new Set(list.map(r => r.id)), before = rows, lifts = d === "ok" && list.some(r => okLabel(r) === "Devolver y desbanear");
    if (open && ids.has(open)) {
      const i = rows.findIndex(r => r.id === open), next = rows.slice(i + 1).find(r => !ids.has(r.id)) ?? [...rows.slice(0, i)].reverse().find(r => !ids.has(r.id));
      setOpen(next?.id ?? null);
    }
    setRows(rows.filter(r => !ids.has(r.id)));
    setAsking(false);
    const n = list.length, post = list.every(r => r.kind === "post");
    setToast({ text: lifts ? "Devuelta, y la cuenta ya no está baneada" : d === "delete" ? (n > 1 ? `${n} borradas` : "Borrada") : post ? "Vista" : n > 1 ? `${n} están bien` : "Está bien: se ve normal", undo: lifts ? undefined : list });
    void api.rpc("admin_images_decide", { p_ids: [...ids], p_decision: d }).then(({ error }) => {
      if (error) { setRows(before); setToast({ text: `No se guardó: ${error.message}` }); return; }
      void count();
      if (more && before.length === list.length) void load(); // the page is done: bring the next one
    });
  };
  const undo = (list: ImgRow[]) => {
    setToast(null);
    void api.rpc("admin_images_decide", { p_ids: list.map(r => r.id), p_decision: "review" }).then(({ error }) => {
      if (error) setToast({ text: `No se pudo deshacer: ${error.message}` });
      void load(); void count();
    });
  };
  const unban = (id: string) => void api.rpc("admin_unban", { p_user: id }).then(({ error }) => {
    if (error) { setErr(error.message); return; }
    setBanned(b => b.filter(x => x.user_id !== id)); setRows(r => r?.map(x => (x.owner_id === id ? { ...x, banned: false, ban_reason: null } : x)) ?? r);
    setToast({ text: "La cuenta ya no está baneada" }); void count();
  });
  const onBanned = (id: string) => { setRows(r => r?.map(x => (x.owner_id === id ? { ...x, banned: true } : x)) ?? r); setToast({ text: "Cuenta baneada" }); void count(); };

  // A picture that doesn't open was just moved (hidden or given back): ask again where it is, not more than once every 15 s.
  const lostAt = useRef(0);
  const onLost = () => { if (Date.now() - lostAt.current < 15_000) return; lostAt.current = Date.now(); window.setTimeout(() => { setSigned({}); void load(); }, 2500); };

  const go = (r: ImgRow) => { if (r.owner_id) { setOpen(null); setPerson({ id: r.owner_id, handle: r.handle }); } };
  const rest = view === "todo" && !person ? bulkOk(rows ?? []) : [];
  const tiles = (list: ImgRow[]) => (
    <div style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fill, minmax(min(190px, calc(50% - 5px)), 1fr))" }}>
      {list.map(r => <Tile key={r.id} r={r} url={urlOf(r, false)} clear={clear} onOpen={() => setOpen(r.id)} onDecide={d => decide([r], d)} onPerson={person ? undefined : () => go(r)} onLost={onLost} />)}
    </div>
  );
  const who = person && rows?.find(r => r.owner_id === person.id);

  return (
    <div style={{ display: "grid", gap: 12 }}>
      {person ? (
        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <button type="button" onClick={() => setPerson(null)} style={btn()}>← Volver</button>
          <b style={{ fontSize: 16 }}>Todo lo que subió @{person.handle ?? "?"}</b>
          {who?.banned && <span style={{ ...badge(C.red), marginLeft: 0 }}>BANEADA</span>}
          <span style={{ marginLeft: "auto", display: "flex", gap: 8, flexWrap: "wrap" }}>
            {person.handle && !who?.banned && <a href={`/${person.handle}`} target="_blank" rel="noreferrer" style={{ ...btn(), textDecoration: "none" }}>Ver su perfil</a>}
            {who && (who.banned ? <button type="button" onClick={() => unban(person.id)} style={btn(C.green)}>Desbanear</button> : <BanButton userId={person.id} handle={person.handle} onDone={() => onBanned(person.id)} />)}
          </span>
        </div>
      ) : (
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {VIEWS.map(([k, l]) => {
            const n = k === "todo" ? counts?.todo : k === "bans" ? counts?.bans : undefined;
            return <button key={k} type="button" aria-pressed={view === k} onClick={() => setView(k)} style={{ ...chip(view === k), padding: "9px 14px" }}>{l}{n ? ` · ${fmtN(n)}` : ""}</button>;
          })}
        </div>
      )}
      <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", color: C.dim, fontSize: 13 }}>
        {!person && <span style={{ flex: "1 1 260px" }}>{HINT[view]}</span>}
        <label style={{ display: "flex", gap: 8, alignItems: "center", cursor: "pointer", color: C.text, minHeight: 32 }}>
          <input type="checkbox" checked={clear} onChange={e => { setClear(e.target.checked); try { localStorage.setItem(CLEAR, e.target.checked ? "1" : "0"); } catch { /* ignore */ } }} style={{ width: 17, height: 17, accentColor: "#fff" }} />
          Ver sin desenfoque
        </label>
      </div>

      {err && <Box><span style={{ color: C.red }}>{err}</span></Box>}
      {!rows && !err && <Box><span style={{ color: C.dim }}>Cargando…</span></Box>}
      {rows && !rows.length && !(view === "bans" && banned.length) && <Box><span style={{ color: C.dim }}>{view === "todo" && !person ? "Todo revisado. No hay nada pendiente." : "No hay imágenes."}</span></Box>}
      {rows && (view === "bans" && !person ? banned.map(b => {
        const list = rows.filter(r => r.owner_id === b.user_id);
        return (
          <Box key={b.user_id}>
            <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", marginBottom: list.length ? 12 : 0 }}>
              <div style={{ flex: "1 1 220px", display: "grid", gap: 3 }}>
                <b style={{ fontSize: 15 }}>@{b.handle ?? "?"}</b>
                <span style={{ color: C.dim, fontSize: 12.5 }}>{b.reason || "Sin motivo"} · {fmtD(b.banned_at)}</span>
              </div>
              <button type="button" onClick={() => setPerson({ id: b.user_id, handle: b.handle })} style={btn()}>Ver todo lo que subió</button>
              <button type="button" onClick={() => unban(b.user_id)} style={btn(C.green)}>Desbanear</button>
            </div>
            {list.length > 0 && tiles(list)}
          </Box>
        );
      }) : rows.length > 0 && tiles(rows))}
      {more && rows && rows.length > 0 && <button type="button" onClick={() => void load(rows.reduce((m, r) => (r.at < m ? r.at : m), rows[0].at))} style={{ ...btn(), justifySelf: "center", padding: "11px 22px" }}>Ver más</button>}

      {rest.length > 1 && !open && (
        <div style={{ position: "sticky", bottom: 12, display: "flex", gap: 8, alignItems: "center", justifyContent: "center", flexWrap: "wrap", padding: 10, borderRadius: 16, background: "#25242b", boxShadow: `inset 0 0 0 1px ${C.line}, 0 12px 30px rgba(0,0,0,.45)` }}>
          {asking ? (
            <>
              <span style={{ fontSize: 13.5 }}>¿Seguro que las {fmtN(rest.length)} están bien?</span>
              <button type="button" onClick={() => decide(rest, "ok")} style={btn(C.text)}>Sí, están bien</button>
              <button type="button" onClick={() => setAsking(false)} style={btn()}>Cancelar</button>
            </>
          ) : <button type="button" onClick={() => setAsking(true)} style={{ ...btn(C.text), padding: "11px 18px" }}>Las demás están bien ({fmtN(rest.length)})</button>}
        </div>
      )}
      {open && at >= 0 && rows && (
        <Viewer r={rows[at]} n={at + 1} of={rows.length} url={urlOf(rows[at], true)} next={rows[at + 1] ? urlOf(rows[at + 1], true) : null}
          onClose={() => setOpen(null)} onGo={d => { const t = rows[at + d]; if (t) setOpen(t.id); }} onDecide={d => decide([rows[at]], d)}
          onPerson={person ? undefined : () => go(rows[at])} onUnban={unban} onBanned={onBanned} onLost={onLost} />
      )}
      {toast && (
        <div role="status" style={{ position: "fixed", left: "50%", top: "calc(16px + env(safe-area-inset-top))", transform: "translateX(-50%)", zIndex: 60, display: "flex", gap: 14, alignItems: "center", width: "max-content", maxWidth: "calc(100vw - 24px)", boxSizing: "border-box",
          padding: "10px 16px", borderRadius: 14, background: "#f5f5f7", color: "#121015", font: `600 14px ${FONT}`, boxShadow: "0 12px 34px rgba(0,0,0,.5)" }}>
          <span>{toast.text}</span>
          {toast.undo && <button type="button" onClick={() => undo(toast.undo!)} style={{ border: 0, background: "none", padding: "6px 0", cursor: "pointer", color: "#121015", font: `750 14px ${FONT}`, textDecoration: "underline" }}>Deshacer</button>}
        </div>
      )}
    </div>
  );
}

const Pic = ({ url, alt, style, onLost }: { url: string; alt: string; style: React.CSSProperties; onLost: () => void }) => (
  // data-mod-review: the shield that hides flagged pictures everywhere leaves this one alone.
  // eslint-disable-next-line @next/next/no-img-element
  <img data-mod-review="" src={url} alt={alt} loading="lazy" decoding="async" onError={onLost} style={style} />
);
const YES: React.CSSProperties = { border: "none", background: "rgba(74,222,128,.16)", color: C.green }, NOPE: React.CSSProperties = { border: "none", background: "rgba(255,91,107,.16)", color: "#ff8591" };

function Tile({ r, url, clear, onOpen, onDecide, onPerson, onLost }: { onLost: () => void; r: ImgRow; url: string | null; clear: boolean; onOpen: () => void; onDecide: (d: Decision) => void; onPerson?: () => void }) {
  const ok = okLabel(r), del = canDelete(r), passed = r.verdict === "ok", score = scoreOf(r), gone = goneDay(r);
  const act: React.CSSProperties = { flex: 1, minWidth: 0, minHeight: 42, borderRadius: 10, cursor: "pointer", font: `700 13px ${FONT}`, padding: "0 6px" };
  return (
    <div style={{ display: "flex", flexDirection: "column", background: C.panel, borderRadius: 14, overflow: "hidden", boxShadow: `inset 0 0 0 ${r.action === "ban" && r.state === "held" ? `2px ${C.red}` : `1px ${C.line}`}` }}>
      <button type="button" onClick={onOpen} disabled={!r.bucket && !r.src} aria-label={`Ver la imagen de @${r.handle ?? "?"}`}
        style={{ position: "relative", aspectRatio: "1", border: 0, padding: 0, margin: 2, borderRadius: 12, overflow: "hidden", background: "#0a0a0c", cursor: r.bucket || r.src ? "zoom-in" : "default", color: C.dim, font: `500 12.5px ${FONT}` }}>
        {url ? <Pic onLost={onLost} url={url} alt="" style={{ width: "100%", height: "100%", objectFit: "contain", display: "block", filter: clear || passed ? "none" : "blur(18px)" }} /> : r.bucket ? "Cargando…" : "El archivo ya no está"}
      </button>
      <div style={{ padding: "8px 10px 10px", display: "grid", gap: 3, fontSize: 12, color: C.dim, flex: 1, alignContent: "start" }}>
        <div style={{ display: "flex", gap: 6, alignItems: "center", minWidth: 0 }}>
          {onPerson && r.owner_id ? <button type="button" onClick={onPerson} title="Ver todo lo que subió" style={{ border: 0, background: "none", padding: 0, cursor: "pointer", color: C.text, font: `700 13.5px ${FONT}`, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>@{r.handle ?? "?"}</button>
            : <b style={{ color: C.text, fontSize: 13.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>@{r.handle ?? "?"}</b>}
          {r.banned && <span style={{ ...badge(C.red), marginLeft: 0, flex: "none" }}>BANEADA</span>}
          <span style={{ marginLeft: "auto", flex: "none" }}>{ago(r.at).replace("hace ", "")}</span>
        </div>
        {!passed && <span style={{ color: r.verdict === "doubt" ? C.amber : "#ff8591", fontWeight: 650 }}>{whyOf(r)}{score && <span style={{ color: C.dim, fontWeight: 500 }}> · {score}</span>}</span>}
        <span>{stateOf(r)}{gone ? ` · se va el ${gone.toLocaleDateString("es-AR", { day: "numeric", month: "numeric" })}` : ""}</span>
      </div>
      {(ok || del) && (
        <div style={{ display: "flex", gap: 6, padding: "0 8px 8px" }}>
          {ok && <button type="button" onClick={() => onDecide("ok")} style={{ ...act, ...YES, flex: ok.length > 12 ? 2 : 1 }}>{ok}</button>}
          {del && <button type="button" onClick={() => onDecide("delete")} style={{ ...act, ...NOPE }}>Borrar</button>}
        </div>
      )}
    </div>
  );
}

/** One at a time, big. A = está bien, B = borrar, ← → = move, Esc = close. Deciding goes to the next one. */
function Viewer({ r, n, of, url, next, onClose, onGo, onDecide, onPerson, onUnban, onBanned, onLost }: {
  r: ImgRow; n: number; of: number; url: string | null; next: string | null; onClose: () => void; onGo: (d: 1 | -1) => void; onDecide: (d: Decision) => void;
  onPerson?: () => void; onUnban: (id: string) => void; onBanned: (id: string) => void; onLost: () => void;
}) {
  const ok = okLabel(r), del = canDelete(r), gone = goneDay(r), score = scoreOf(r);
  const box = useRef<HTMLDivElement>(null);
  const keys = useRef<(e: KeyboardEvent) => void>(() => {});
  keys.current = e => {
    if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement)?.closest?.("input, textarea")) return;
    const k = e.key.toLowerCase();
    if (k === "escape") onClose(); else if (k === "arrowright") onGo(1); else if (k === "arrowleft") onGo(-1);
    else if (k === "a" && ok && !e.repeat) onDecide("ok"); else if ((k === "b" || k === "delete") && del && !e.repeat) onDecide("delete"); else return;
    e.preventDefault();
  };
  useEffect(() => {
    const on = (e: KeyboardEvent) => keys.current(e);
    window.addEventListener("keydown", on); box.current?.focus();
    return () => window.removeEventListener("keydown", on);
  }, []);
  useEffect(() => { if (next) { const i = new Image(); i.src = next; } }, [next]);
  const big: React.CSSProperties = { flex: 1, minHeight: 50, borderRadius: 13, cursor: "pointer", font: `750 15px ${FONT}`, padding: "0 10px" };
  const nav: React.CSSProperties = { ...btn(), width: 42, height: 42, padding: 0, fontSize: 17 };
  const key = (k: string) => <kbd className="ml-admin-key" style={{ marginLeft: 8, padding: "1px 6px", borderRadius: 5, font: `700 11px ${FONT}`, background: "rgba(255,255,255,.14)" }}>{k}</kbd>;
  return (
    <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label={`Imagen de @${r.handle ?? "?"}`} className="ml-admin-viewer"
      style={{ position: "fixed", inset: 0, zIndex: 50, background: "#08080a", outline: "none" }}>
      <style>{`.ml-admin-viewer{display:grid;grid-template-rows:minmax(0,1fr) auto}.ml-admin-info{padding:12px 14px calc(14px + env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:10px;background:${C.side};max-height:56vh;overflow-y:auto}
        @media (min-width:900px){.ml-admin-viewer{grid-template:minmax(0,1fr)/minmax(0,1fr) 340px}.ml-admin-info{max-height:none;padding:20px;gap:16px}}@media (hover:none){.ml-admin-key{display:none}}`}</style>
      <div style={{ position: "relative", minWidth: 0, minHeight: 0, display: "grid", placeItems: "center", padding: 10 }}>
        {url ? <Pic onLost={onLost} key={r.id} url={url} alt={`Imagen de @${r.handle ?? "?"}`} style={{ position: "absolute", inset: 10, width: "calc(100% - 20px)", height: "calc(100% - 20px)", objectFit: "contain" }} /> : <span style={{ color: C.dim }}>Cargando…</span>}
      </div>
      <div className="ml-admin-info">
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <button type="button" aria-label="Anterior" disabled={n === 1} onClick={() => onGo(-1)} style={{ ...nav, opacity: n === 1 ? 0.35 : 1 }}>←</button>
          <button type="button" aria-label="Siguiente" disabled={n === of} onClick={() => onGo(1)} style={{ ...nav, opacity: n === of ? 0.35 : 1 }}>→</button>
          <span style={{ color: C.dim, fontSize: 13 }}>{fmtN(n)} de {fmtN(of)}</span>
          <button type="button" onClick={onClose} style={{ ...btn(), marginLeft: "auto", height: 42 }}>Cerrar</button>
        </div>
        <div style={{ display: "grid", gap: 4, fontSize: 13, color: C.dim }}>
          <div style={{ color: C.text, fontSize: 16, fontWeight: 750 }}>@{r.handle ?? "?"}{r.banned && <span style={badge(C.red)}>BANEADA</span>}</div>
          <span><b style={{ color: r.verdict === "ok" ? C.text : r.verdict === "doubt" ? C.amber : "#ff8591" }}>{whyOf(r)}</b>{score && ` · ${score}`}</span>
          <span>{stateOf(r)} · {fmtD(r.at)}</span>
          {gone && <span>Se borra del todo el {gone.toLocaleDateString("es-AR", { day: "numeric", month: "long" })}</span>}
          {r.strikes > 1 && <span>Le marcaron {r.strikes} imágenes prohibidas</span>}
          {r.banned && r.ban_reason && <span>Motivo del baneo: {r.ban_reason}</span>}
        </div>
        {(ok || del) && (
          <div style={{ display: "flex", gap: 8 }}>
            {ok && <button type="button" onClick={() => onDecide("ok")} style={{ ...big, ...YES }}>{ok}{key("A")}</button>}
            {del && <button type="button" onClick={() => onDecide("delete")} style={{ ...big, ...NOPE }}>Borrar{key("B")}</button>}
          </div>
        )}
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {onPerson && r.owner_id && <button type="button" onClick={onPerson} style={btn()}>Ver todo lo que subió</button>}
          {r.owner_id && (r.banned ? <button type="button" onClick={() => onUnban(r.owner_id!)} style={btn(C.green)}>Desbanear</button>
            : <BanButton key={r.id} userId={r.owner_id} handle={r.handle} onDone={() => onBanned(r.owner_id!)} />)}
        </div>
      </div>
    </div>
  );
}
