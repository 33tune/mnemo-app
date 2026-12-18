"use client";
/**
 * Banco de prueba de Pocket OS con los componentes de producción. El «guardado» pasa por el mismo control que el editor
 * (pocketGate, como enqueueOp en CanvasBoard) y además se muestra lo que la base publicaría (_canvas_pocket_guard en
 * TypeScript: pocketPublished). ?plan=free|premium|pro  &visit=1 (ver como visita)  &app=mp3|settings|friends|wall  &ord=board,wall,… (orden del inicio)
 */
import React, { useCallback, useEffect, useState } from "react";
import type { ProfileCardData, ProPlayer } from "@/types";
import type { WallState } from "@/hooks/useWall";
import PocketOS, { type PocketPatch } from "@/components/pocket/PocketOS";
import RetroPlayer from "@/components/pro/RetroPlayer";
import { PaywallHost, openPaywall } from "@/components/pro/Paywall";
import { _devSetMyPlan, loadMyPro, myPremiumNow, myProNow, useMyPremium, useMyPro } from "@/lib/pro";
import { pocketGate, playerAllowed, stripPocketPremium, type PocketApp } from "@/lib/pocket";
import { WALL_W, WALL_H } from "@/lib/wall";
import type { NoteBoard } from "@/lib/noteIt";

const DEMO_NOTES: NoteBoard = { mode: "open", shown: true, pending: 1, notes: [
  { id: "n1", author: "a1", handle: "kiwi", paper: "pink", body: "te quedó hermosa", strokes: [], tilt: -2, approved: true, at: new Date().toISOString() },
  { id: "n2", author: "a2", handle: "mora", paper: "blue", body: "hola!", strokes: [], tilt: 3, approved: true, at: new Date().toISOString() },
  { id: "n3", author: "a3", handle: "toto", paper: "yellow", body: "", strokes: [], tilt: 1, approved: true, at: new Date().toISOString() },
] };

type Plan = "free" | "premium" | "pro";
/** A 6 s silent WAV (the engine plays any audio; real songs are MP3 from Storage). */
function silentWav(sec = 6): string {
  const rate = 8000, n = rate * sec, buf = new ArrayBuffer(44 + n), v = new DataView(buf);
  const w = (o: number, s: string) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  w(0, "RIFF"); v.setUint32(4, 36 + n, true); w(8, "WAVE"); w(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); w(36, "data"); v.setUint32(40, n, true);
  for (let i = 0; i < n; i++) v.setUint8(44 + i, 128);
  return URL.createObjectURL(new Blob([buf], { type: "audio/wav" }));
}
let SONG = "";
const tracksNow = () => [{ src: SONG + "#1", title: "Brillitos 2004" }, { src: SONG + "#2", title: "Nubes de cromo" }];
const POSTS = ["hola desde mi celular", "fijate el tema nuevo", "música en la sala"].map((body, i) => ({
  id: `p${i}`, wallOwner: "u", parentId: null, body, style: null, createdAt: new Date(Date.now() - i * 3_600_000).toISOString(),
  author: { id: `a${i}`, handle: ["lunita", "nico", "toto"][i], name: "", photo: null, pfpRadius: "50%", bg: ["#ff5c9a", "#1ba1e2", "#c6ff3a"][i], nameColor: "#fff" },
  likes: i * 3, replies: 0, liked: false, pinned: i === 0,
}));
const noop = () => {};
const W: WallState = { posts: POSTS, loaded: true, more: false, off: false, viewer: "me", isOwner: true, canWrite: true, replies: {},
  loadMore: noop, loadReplies: noop, post: async () => null, like: noop, remove: noop, report: async () => false, block: async () => false, pin: noop, repost: noop };

/** What the database guard would publish (same rule as supabase/migrations/20261214150000_pocket_guard.sql). */
function pocketPublished(card: ProfileCardData, plan: Plan) {
  const premium = plan !== "free", pro = plan === "pro";
  const pocket = premium ? card.pocket : stripPocketPremium(card.pocket);
  const proPlayer = card.proPlayer && !pro ? { ...card.proPlayer, on: false } : card.proPlayer;
  return { pocket, proPlayerOn: !!proPlayer?.on };
}

export default function PocketLive() {
  const [plan, setPlanState] = useState<Plan>("free");
  const [visit, setVisit] = useState(false);
  const [app, setApp] = useState<PocketApp | undefined>();
  const [ready, setReady] = useState(false);
  const [card, setCard] = useState<ProfileCardData>(() => ({
    id: "c1", handle: "lunita", name: "lunita", photo: "", status: "", photoX: 0, photoY: 0, photoSize: "md", textX: 0, textY: 0,
    commentsBox: { font: "Space Mono", accent: "#C6FF3A" }, pocket: { wp: "negro" },
    proPlayer: { on: false, skin: "ipod", tracks: [] },
  } as unknown as ProfileCardData));
  const [log, setLog] = useState<string[]>([]);
  const [demoNotes, setDemoNotes] = useState<NoteBoard | undefined>();
  const myPro = useMyPro(); const myPrem = useMyPremium();
  const setPlan = useCallback((p: Plan) => { setPlanState(p); _devSetMyPlan(p === "pro" ? "pro" : null, p !== "free"); }, []);

  useEffect(() => {
    if (!SONG) SONG = silentWav();
    const q = new URLSearchParams(location.search);
    const p = (q.get("plan") as Plan) || "free";
    if (q.get("visit") === "1") setVisit(true);
    if (q.get("app")) setApp(q.get("app") as PocketApp);
    // Pocket OS 2: ?l=mosaico|kawaii|grilla|fotoblog|aero (a Premium theme) · &dk=0|1 · &wp=0..3 · &notes=1 (Note it demo)
    const ord = q.get("ord");
    if (ord) setCard(c => ({ ...c, pocket: { ...(c.pocket ?? {}), ord: ord.split(",") } } as ProfileCardData));
    const l = q.get("l");
    if (l) setCard(c => ({ ...c, pocket: { ...(c.pocket ?? {}), l, ...(q.get("dk") || q.get("wp") || q.get("c") ? { os: { [l]: { ...(q.get("dk") ? { dk: q.get("dk") === "1" } : {}), ...(q.get("wp") ? { wp: Number(q.get("wp")) } : {}), ...(q.get("c") ? { c: `#${q.get("c")}` } : {}) } } } : {}) } } as ProfileCardData));
    // Contrast checks: the Dock's own text color / background / forced light-dark (&ink=ffffff&bg=ffffff&th=dark).
    if (q.get("ink") || q.get("bg") || q.get("th") || q.get("dwp")) setCard(c => ({ ...c,
      commentsBox: { ...(c.commentsBox ?? {}), ...(q.get("ink") ? { color: `#${q.get("ink")}` } : {}), ...(q.get("bg") ? { bg: `#${q.get("bg")}`, bgMode: "own" } : {}) },
      pocket: { ...(c.pocket ?? {}), ...(q.get("th") ? { th: q.get("th") } : {}), ...(q.get("dwp") ? { wp: q.get("dwp") } : {}) } } as ProfileCardData));
    if (q.get("notes") === "1") setDemoNotes(DEMO_NOTES);
    if (q.get("songs") === "1" || p === "pro") setCard(c => ({ ...c, proPlayer: { on: true, skin: "ipod", tracks: tracksNow() } }));
    const dev = { setPlan, card: () => card };
    (window as unknown as { __pocketDev: unknown }).__pocketDev = dev;
    // The real store loads first (no session here → no plan); then the plan picked for the test.
    loadMyPro().finally(() => { setPlan(p); setReady(true); });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { (window as unknown as { __pocketDev: { card: () => ProfileCardData; setPlan: (p: Plan) => void } }).__pocketDev = { setPlan, card: () => card }; }, [card, setPlan]);

  // The editor's path: the same gate as CanvasBoard › enqueueOp, then the change.
  const onPatch = (patch: PocketPatch) => {
    const why = pocketGate(card, patch, { premium: myPremiumNow(), tier: myProNow()?.tier });
    if (why) { setLog(l => [`BLOQUEADO (${why}): ${Object.keys(patch).join(", ")}`, ...l].slice(0, 8)); openPaywall(why); return; }
    setLog(l => [`guardado: ${JSON.stringify(patch).slice(0, 140)}`, ...l].slice(0, 8));
    setCard(c => ({ ...c, ...patch }));
  };
  const onUploadSong = async (f: File) => ({ src: SONG + "#" + f.name, title: f.name.replace(/\.mp3$/i, "").slice(0, 60) || "Canción" });

  if (!ready) return null;
  const ownerPremium = plan !== "free", ownerPlayer = playerAllowed(plan === "pro" ? "pro" : null);
  // The room player shows only when the owner's plan has it and it is on (CanvasBoard › roomPlayer).
  const roomPlayer: ProPlayer | null = ownerPlayer && card.proPlayer?.on && (!visit || card.proPlayer.tracks.length > 0) ? card.proPlayer : null;
  const pub = pocketPublished(card, plan);
  return (
    <div style={{ minHeight: "100vh", background: "#2a2830", color: "#f5f5f7", font: "13px system-ui, sans-serif", display: "flex", flexWrap: "wrap", gap: 24, padding: 20, alignItems: "flex-start" }}>
      <div data-testid="phone" style={{ position: "relative", width: WALL_W, height: WALL_H, borderRadius: 20, overflow: "hidden", background: "linear-gradient(160deg,#ffd6f0,#b98bff 45%,#3b2a6b)" }}>
        <PocketOS key={`${visit}-${!!demoNotes}`} card={card} ownerUserId="00000000-0000-4000-8000-000000000001" ownerHandle="lunita" own={!visit}
          ownerPremium={visit ? ownerPremium : !!myPrem} ownerPlayer={ownerPlayer} w={{ ...W, isOwner: !visit }} count={3}
          wallInk="#f5f5f7" wallBg="#3b2a6b" wallAccent="#C6FF3A" backLight={false} resources={[]}
          onPatch={visit ? undefined : onPatch} onUploadSong={onUploadSong} onFlip={noop} startApp={app} demoNotes={demoNotes} />
      </div>
      <div style={{ display: "grid", gap: 10, maxWidth: 520 }}>
        <div data-testid="plan">Plan: <b>{plan}</b> · tier={myPro?.tier ?? "ninguno"} · premium={String(!!myPrem)} · {visit ? "VISITA" : "DUEÑA"}</div>
        <div data-testid="room">{roomPlayer ? <RetroPlayer player={roomPlayer} owner="lunita" fixedCompact /> : <i>(sin reproductor en la sala)</i>}</div>
        <pre data-testid="saved" style={{ whiteSpace: "pre-wrap", margin: 0 }}>{JSON.stringify({ pocket: card.pocket, commentsBox: card.commentsBox, wallEffects: card.wallEffects, proPlayer: card.proPlayer && { ...card.proPlayer, tracks: card.proPlayer.tracks.map(t => t.title) }, bestFriends: card.bestFriends }, null, 1)}</pre>
        <pre data-testid="published" style={{ whiteSpace: "pre-wrap", margin: 0, color: "#c6ff3a" }}>publicado (guardia de la base): {JSON.stringify(pub)}</pre>
        <pre data-testid="log" style={{ whiteSpace: "pre-wrap", margin: 0, color: "#ffb43b" }}>{log.join("\n")}</pre>
      </div>
      <PaywallHost />
    </div>
  );
}
