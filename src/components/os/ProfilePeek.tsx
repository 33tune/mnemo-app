"use client";
/**
 * MyLand OS (Etapa 4b) — Vista previa de un perfil (puente): hoja en el celular, ventana en la compu. Se abre desde
 * un avatar, una card o un @ dentro de Social sin perder el lugar. Muestra la foto de su card y:
 * Favorito · Ver su sala · Escribir en su muro · «Está en la sala X › Entrar».
 * Todo se lee directo de Supabase (perfil, foto de Explorar, tu favorito, su sala abierta): nada pasa por Vercel.
 */
import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { MlSheet } from "@/ui/os";
import { useEscLayer, useFocusReturn } from "@/ui/os/osLayers";
import { createClient } from "@/lib/supabase/client";
import { useViewerId } from "@/lib/viewer";
import { isVerifyError, requestVerify } from "@/lib/verify";
import { track } from "@/lib/track";
import { proList } from "@/lib/pro";
import { liveRooms, openChatRoom, type LiveRoom } from "@/lib/chatRooms";
import { HeartIcon } from "@/components/canvas/StatsRow";
import { CloseGlyph } from "@/components/gf/GfThemeButton";
import { OPEN_PEEK, announceFavorite, peekRoomHref, peekWallHref, registerPeekHost, type PeekTarget } from "@/lib/profilePeek";
import { avatarSrc } from "@/lib/thumbImages";

interface PeekData {
  userId: string | null;
  handle: string;
  name: string;
  thumb: string | null;
  photo: string | null;
  favorite: boolean;
  tier: "pro" | "founder" | null;
  room: LiveRoom | null;
  missing?: boolean;
}

async function loadPeek(t: PeekTarget, viewer: string | null): Promise<PeekData> {
  const sb = createClient();
  let userId = t.userId ?? null;
  let name = t.name ?? t.handle;
  let photo = t.photo ?? null;
  if (!userId || !t.name) {
    const { data } = await sb.from("profiles").select("user_id, handle, avatar_url").eq("handle", t.handle.toLowerCase()).maybeSingle();
    if (!data) return { userId: null, handle: t.handle, name, thumb: null, photo, favorite: false, tier: null, room: null, missing: true };
    userId = data.user_id as string;
    // Never profiles.display_name (a Google sign-up's real name, 2026-12-14): the @ until the card says otherwise.
    name = t.handle;
    photo = photo ?? (data.avatar_url as string | null);
  }
  const [card, fav, pros, rooms] = await Promise.all([
    t.thumb ? Promise.resolve({ data: { thumb: t.thumb } }) : sb.from("explore_cards").select("thumb").eq("user_id", userId).maybeSingle(),
    t.favorite !== undefined || !viewer || viewer === userId ? Promise.resolve({ data: t.favorite ? [{ id: 1 }] : [] })
      : sb.from("favorites").select("id").eq("user_id", viewer).eq("target_user_id", userId).limit(1),
    proList().catch(() => new Map()),
    liveRooms({ owner: userId }).catch(() => null),
  ]);
  const thumb = (card.data as { thumb?: string | null } | null)?.thumb || null;
  const room = (rooms ?? []).find(r => r.owner === userId) ?? null;
  return {
    userId, handle: t.handle, name, thumb, photo,
    favorite: Array.isArray(fav.data) && fav.data.length > 0,
    tier: (pros.get(userId)?.tier as "pro" | "founder" | undefined) ?? null,
    room,
  };
}

/** Mounted once in your own room (phone and computer). */
export function ProfilePeekHost({ phone, newTab }: { phone: boolean; newTab?: boolean }) {
  const [target, setTarget] = useState<PeekTarget | null>(null);
  useEffect(() => {
    const off = registerPeekHost();
    const on = (e: Event) => { const t = (e as CustomEvent<PeekTarget>).detail; setTarget(t); track("profile_view", { from: "peek", phone }); };
    window.addEventListener(OPEN_PEEK, on);
    return () => { off(); window.removeEventListener(OPEN_PEEK, on); };
  }, [phone]);
  if (!target || typeof document === "undefined") return null;
  // On <body>: a transformed / filtered parent never shifts or clips it.
  return createPortal(<ProfilePeek key={target.handle} target={target} phone={phone} newTab={newTab} onClose={() => setTarget(null)} />, document.body);
}

function ProfilePeek({ target, phone, newTab, onClose }: { target: PeekTarget; phone: boolean; newTab?: boolean; onClose: () => void }) {
  const viewer = useViewerId();
  const [d, setD] = useState<PeekData | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let alive = true;
    loadPeek(target, viewer ?? null).then(x => { if (alive) setD(x); }, () => { if (alive) setD({ userId: null, handle: target.handle, name: target.name ?? target.handle, thumb: target.thumb ?? null, photo: target.photo ?? null, favorite: !!target.favorite, tier: null, room: null }); });
    return () => { alive = false; };
  }, [target, viewer]);

  const toggleFav = useCallback(async () => {
    if (!d?.userId || !viewer || busy) return;
    const next = !d.favorite;
    setBusy(true);
    setD(x => (x ? { ...x, favorite: next } : x));
    track(next ? "favorite_add" : "favorite_remove", { from: "peek" });
    const sb = createClient();
    const { error } = next
      ? await sb.from("favorites").insert({ user_id: viewer, target_user_id: d.userId })
      : await sb.from("favorites").delete().eq("user_id", viewer).eq("target_user_id", d.userId);
    if (error && !(next && error.code === "23505")) {
      setD(x => (x ? { ...x, favorite: !next } : x));
      if (next && isVerifyError(error)) requestVerify();
    } else announceFavorite(d.userId, next);
    setBusy(false);
  }, [d, viewer, busy]);

  const mine = !!d?.userId && d.userId === viewer;
  const tab = newTab ? { target: "_blank", rel: "noreferrer" } : {};
  const body = (
    <div className="ml-peek">
      <div className="ml-peek__pic">
        {d?.thumb || target.thumb
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={(d?.thumb || target.thumb)!} alt="" draggable={false} />
          : d && (d.photo
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={avatarSrc(d.photo)} alt="" draggable={false} className="ml-peek__avatar" />
            : <span className="ml-peek__letter" aria-hidden>{(d.name || d.handle).slice(0, 1).toUpperCase()}</span>)}
        {!d && <span className="gf-skel" style={{ position: "absolute", inset: 0 }} />}
      </div>
      <div className="ml-peek__who">
        <b data-no-i18n="">{d?.name ?? target.name ?? target.handle}</b>
        <span data-no-i18n="">@{target.handle}</span>
        {d?.tier && <span className="ml-peek__tier">{d.tier === "founder" ? "Fundador" : "Pro"}</span>}
      </div>
      {d?.missing ? (
        <p className="ml-peek__note">Esta cuenta ya no existe.</p>
      ) : (
        <>
          {d?.room && (
            <div className="ml-peek__room">
              <span>Está en la sala <b data-no-i18n="">«{d.room.topic}»</b></span>
              <button type="button" className="gf-btn gf-btn--lima" onClick={() => { const id = d.room!.id; onClose(); track("chatroom_open", { from: "peek" }); openChatRoom(id); }}>Entrar</button>
            </div>
          )}
          <div className="ml-peek__acts">
            {!mine && viewer && (
              <button type="button" className="gf-btn ml-peek__fav" aria-pressed={!!d?.favorite} disabled={!d?.userId || busy} onClick={toggleFav}>
                <HeartIcon size={15} filled={!!d?.favorite} />{d?.favorite ? "En favoritos" : "Favorito"}
              </button>
            )}
            <a className="gf-btn" href={peekRoomHref(target.handle)} {...tab}>Ver su sala</a>
            <a className="gf-btn" href={peekWallHref(target.handle)} {...tab}>{mine ? "Ver mi muro" : "Escribir en su muro"}</a>
          </div>
        </>
      )}
    </div>
  );
  if (phone) return <MlSheet open onClose={onClose} title={`@${target.handle}`} doneLabel="Cerrar">{body}</MlSheet>;
  return <PeekWindow handle={target.handle} onClose={onClose}>{body}</PeekWindow>;
}

function PeekWindow({ handle, onClose, children }: { handle: string; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEscLayer(true, () => { onClose(); return true; });
  useFocusReturn(ref);
  return (
    <div className="ml-peekwrap" data-mnemo-ui="" data-export-skip="" onPointerDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={`Vista previa de @${handle}`} className="gf-win ml-peekwin">
        <div className="gf-head">
          <h2 className="gf-title gf-title--sm" data-no-i18n="">@{handle}</h2>
          <button type="button" className="gf-btn gf-btn--round" onClick={onClose} aria-label="Cerrar" title="Cerrar (esc)"><CloseGlyph /></button>
        </div>
        {children}
      </div>
    </div>
  );
}
