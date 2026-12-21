"use client";
/**
 * Widgets en la sala (2026-12-21): los tiles de las apps de Pocket OS puestos en la sala de la compu (src/lib/roomApps.ts).
 *
 * Cada tile se dibuja en coordenadas de la sala, con el look de myLand (brillo, relieve y textura de iOS 6 / Mac OS X)
 * y lo de adentro de la app, liviano: lo que ya está en la card (amigos, canciones) o una lectura con caché de 3 min
 * en el navegador (los 3 últimos posts del muro, la tapa del primer board, las notitas). Nada se lee si la app no
 * está puesta.
 *
 * Visita: tocar el tile abre esa app en el dorso de la card. Dueña (editor): arrastrar lo mueve (si no está fijo);
 * tocarlo abre su menú propio (Abrir, Fijar / Soltar, Tamaño, Configurar, Quitar de la sala).
 */
import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import "@/styles/room-apps.css";
import { Icon } from "@/components/pocket/pocketUi";
import { useFriends } from "@/components/pocket/PocketOS";
import { NotePile, usePocketNotes } from "@/components/pocket/PocketNotes";
import { useFirstBoard } from "@/components/pocket/MyBoard";
import { Avatar } from "@/components/wall/WallParts";
import { boardPic } from "@/lib/myBoard";
import { cleanBestFriends } from "@/lib/pocket";
import { apiJson } from "@/lib/api/direct";
import { roomAudio, useRoomAudio } from "@/lib/roomAudio";
import { tilePx, type Box, type RoomApp, type RoomAppId, type TileSize } from "@/lib/roomApps";
import type { WallPost } from "@/lib/wall";
import type { ProfileCardData } from "@/types";

export const APP_LABEL: Record<RoomAppId, string> = { wall: "Muro", board: "MyBoard", friends: "Amigos", notes: "Note it", mp3: "MP3" };
export const APP_ICON: Record<RoomAppId, "wall" | "board" | "friends" | "notes" | "mp3"> = { wall: "wall", board: "board", friends: "friends", notes: "notes", mp3: "mp3" };
const SIZE_LABEL: Record<TileSize, string> = { s: "Chico", m: "Mediano", w: "Ancho" };

// ── The wall's last posts: one read per owner every 3 minutes (no live channel in the room) ───────────────────────
const wallCache = new Map<string, { at: number; posts: WallPost[] }>();
function useLastPosts(owner: string, on: boolean): WallPost[] | undefined {
  const hit = wallCache.get(owner);
  const [posts, setPosts] = useState<WallPost[] | undefined>(hit && Date.now() - hit.at < 180_000 ? hit.posts : undefined);
  useEffect(() => {
    if (!on || !owner) return;
    const c = wallCache.get(owner);
    if (c && Date.now() - c.at < 180_000) { setPosts(c.posts); return; }
    let live = true;
    apiJson<{ posts: WallPost[] }>(`/api/wall?owner=${encodeURIComponent(owner)}`).then(d => {
      const list = (d?.posts ?? []).slice(0, 3);
      if (d) wallCache.set(owner, { at: Date.now(), posts: list });
      if (live) setPosts(list);
    }, () => { if (live) setPosts([]); });
    return () => { live = false; };
  }, [owner, on]);
  return posts;
}

// ── Inside each tile ─────────────────────────────────────────────────────────────────────────────────────────────
function WallInside({ owner, size }: { owner: string; size: TileSize }) {
  const posts = useLastPosts(owner, true);
  if (size === "s") return <BigIcon id="wall" />;
  if (!posts) return <div className="ra-screen ra-screen--load" />;
  if (!posts.length) return <div className="ra-screen ra-empty">Todavía no hay posts</div>;
  return (
    <div className="ra-screen ra-posts">
      {posts.slice(0, size === "w" ? 3 : 2).map(p => (
        <div key={p.id} className="ra-post">
          <b data-no-i18n="">@{p.author.handle}</b>
          <span data-no-i18n="">{p.body}</span>
        </div>
      ))}
    </div>
  );
}
function BoardInside({ owner, size }: { owner: string; size: TileSize }) {
  const b = useFirstBoard(owner, true);
  const n = size === "s" ? 1 : size === "m" ? 4 : 6;
  const imgs = b ? b.imgs.slice(-n).reverse() : [];
  if (b === undefined) return <div className="ra-screen ra-screen--load" />;
  if (!imgs.length) return size === "s" ? <BigIcon id="board" /> : <div className="ra-screen ra-empty">{b ? "Este board no tiene imágenes." : "Todavía no hay boards"}</div>;
  return (
    <div className={`ra-screen ra-pics ra-pics--${size}`}>
      {imgs.map(m => <img key={m.id} src={boardPic(m.src, size === "w" ? 400 : 240)} alt="" loading="lazy" draggable={false} />)}
    </div>
  );
}
function FriendsInside({ card, owner, size }: { card: ProfileCardData; owner: string; size: TileSize }) {
  const { list } = useFriends(cleanBestFriends(card.bestFriends, owner));
  if (size === "s") return <BigIcon id="friends" badge={list.length || undefined} />;
  if (!list.length) return <div className="ra-screen ra-empty">Todavía no eligió amigos</div>;
  const n = size === "m" ? 6 : 9;
  return (
    <div className={`ra-screen ra-friends ra-friends--${size}`}>
      {list.slice(0, n).map(f => (
        <span key={f.id} className="ra-friend"><Avatar a={f} size={size === "w" ? 52 : 44} round /><em data-no-i18n="">@{f.handle}</em></span>
      ))}
    </div>
  );
}
function NotesInside({ owner, own, size }: { owner: string; own: boolean; size: TileSize }) {
  const n = usePocketNotes(owner, own);
  const s = size === "s" ? 70 : size === "m" ? 130 : 140;
  const { w, h } = tilePx(size);
  if (!n.on) return own ? <div className="ra-screen ra-empty">Préndela en Widgets › Note it</div> : <BigIcon id="notes" />;
  return (
    <div className="ra-notes">
      <NotePile notes={n.board?.notes ?? []} x={Math.round((w - s) / 2)} y={Math.round((h - 34 - s) / 2)} s={s} count={n.count || undefined} />
    </div>
  );
}
function Mp3Inside({ card, size }: { card: ProfileCardData; size: TileSize }) {
  const a = useRoomAudio();
  const tracks = (card.proPlayer?.tracks ?? []).filter(t => t.src);
  // The same songs as the room player and the dorso's MP3 (one audio for the page).
  useEffect(() => {
    if (!tracks.length) return;
    roomAudio.setTracks(tracks, { loop: card.proPlayer?.loop, shuffle: card.proPlayer?.shuffle });
    return roomAudio.retain();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the list's identity changes with the card
  }, [tracks.map(t => t.src + t.title).join("|")]);
  const cur = a.tracks[a.i];
  if (!tracks.length) return size === "s" ? <BigIcon id="mp3" /> : <div className="ra-screen ra-empty">Sin canciones</div>;
  const btn = (e: React.MouseEvent | React.PointerEvent) => { e.stopPropagation(); };
  return (
    <div className={`ra-mp3 ra-mp3--${size}`}>
      {size !== "s" && (
        <div className="ra-lcd">
          <b data-no-i18n="">{cur?.title ?? tracks[0].title}</b>
          {cur?.artist && <span data-no-i18n="">{cur.artist}</span>}
          <i style={{ width: `${a.dur ? Math.min(100, (a.t / a.dur) * 100) : 0}%` }} />
        </div>
      )}
      <div className="ra-mp3__btns" onPointerDown={btn} onClick={btn}>
        {size !== "s" && <button type="button" className="ra-orb ra-orb--sm" aria-label="Canción anterior" onClick={() => roomAudio.go(-1)}><Icon n="back" s={14} w={2.6} /></button>}
        <button type="button" className="ra-orb" aria-label={a.playing ? "Pausar" : "Reproducir"} onClick={() => roomAudio.toggle()}>
          <Icon n={a.playing ? "pause" : "play"} s={18} fill />
        </button>
        {size !== "s" && <button type="button" className="ra-orb ra-orb--sm" aria-label="Canción siguiente" onClick={() => roomAudio.go(1)}><Icon n="next" s={14} w={2.6} /></button>}
      </div>
    </div>
  );
}
function BigIcon({ id, badge }: { id: RoomAppId; badge?: number }) {
  return (
    <span className="ra-bigicon" aria-hidden="true">
      <Icon n={APP_ICON[id]} s={46} w={1.8} />
      {!!badge && <em>{badge}</em>}
    </span>
  );
}

/** The tile itself (also used, without data, by the Widgets menu). */
export function TileFace({ id, size, children, label, pinned, preview }: {
  id: RoomAppId | "pets" | "player"; size: TileSize; children?: React.ReactNode; label: string; pinned?: boolean; preview?: boolean;
}) {
  return (
    <span className={`ra-face ra-face--${id} ra-face--${size}${preview ? " ra-face--preview" : ""}`}>
      <span className="ra-face__body">{children}</span>
      <span className="ra-face__bar">
        <span className="ra-face__label" data-no-i18n="">{label}</span>
        {pinned && <span className="ra-face__pin" title="Fijo"><Icon n="pin" s={12} w={2.2} /></span>}
      </span>
    </span>
  );
}

// ── The context menu (Mac OS X: a white translucent menu, blue highlighted row) ─────────────────────────────────
export interface MenuAction { label: string; onPick: () => void; danger?: boolean; on?: boolean; disabled?: boolean }
export function AquaMenu({ x, y, title, groups, onClose }: { x: number; y: number; title?: string; groups: MenuAction[][]; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ x, y });
  useEffect(() => {
    const el = ref.current;
    if (el) {
      const r = el.getBoundingClientRect();
      setPos({ x: Math.max(8, Math.min(x, window.innerWidth - r.width - 8)), y: Math.max(8, Math.min(y, window.innerHeight - r.height - 8)) });
      el.querySelector<HTMLButtonElement>("button:not([disabled])")?.focus();
    }
    const down = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) onClose(); };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.stopPropagation(); onClose(); return; }
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      const items = [...(ref.current?.querySelectorAll<HTMLButtonElement>("button:not([disabled])") ?? [])];
      const k = items.indexOf(document.activeElement as HTMLButtonElement);
      items[(k + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length]?.focus();
      e.preventDefault();
    };
    window.addEventListener("pointerdown", down, true);
    window.addEventListener("keydown", key, true);
    return () => { window.removeEventListener("pointerdown", down, true); window.removeEventListener("keydown", key, true); };
  }, [x, y, onClose]);
  return createPortal(
    <div ref={ref} className="ra-menu" role="menu" aria-label={title} data-mnemo-ui="" data-export-skip="" style={{ left: pos.x, top: pos.y }}
      onPointerDown={e => e.stopPropagation()} onMouseDown={e => e.stopPropagation()}>
      {title && <div className="ra-menu__title" data-no-i18n="">{title}</div>}
      {groups.filter(g => g.length).map((g, i) => (
        <React.Fragment key={i}>
          {i > 0 && <hr />}
          {g.map(a => (
            <button key={a.label} type="button" role={a.on === undefined ? "menuitem" : "menuitemradio"} aria-checked={a.on} disabled={a.disabled}
              className={`ra-menu__item${a.danger ? " ra-menu__item--danger" : ""}`} onClick={() => { a.onPick(); onClose(); }}>
              <span className="ra-menu__check" aria-hidden="true">{a.on ? <Icon n="check" s={12} w={2.6} /> : null}</span>{a.label}
            </button>
          ))}
        </React.Fragment>
      ))}
    </div>,
    document.body,
  );
}

// ── The layer in the room ────────────────────────────────────────────────────────────────────────────────────────
export function RoomAppsLayer({ apps, card, ownerUserId, own, room, scale, onChange, onOpen }: {
  apps: RoomApp[]; card: ProfileCardData; ownerUserId: string;
  /** The owner in the editor: move and the menu. */
  own: boolean; room: Box;
  /** Screen px per room px (the room can be drawn smaller than 1:1). */
  scale: () => number;
  onChange?: (next: RoomApp[]) => void;
  /** Open the app on the back of the card. */
  onOpen: (id: RoomAppId) => void;
}) {
  const [drag, setDrag] = useState<{ id: RoomAppId; x: number; y: number } | null>(null);
  const [menu, setMenu] = useState<{ id: RoomAppId; x: number; y: number } | null>(null);
  const down = (a: RoomApp, e: React.PointerEvent) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    const sx = e.clientX, sy = e.clientY, k = scale() || 1;
    let moved = false, last = { x: a.x, y: a.y };
    const { w, h } = tilePx(a.size);
    const move = (ev: PointerEvent) => {
      if (!own || a.pin) return;
      if (!moved && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 5) return;
      moved = true;
      last = {
        x: Math.round(Math.max(room.x, Math.min(room.x + room.w - w, a.x + (ev.clientX - sx) / k))),
        y: Math.round(Math.max(room.y, Math.min(room.y + room.h - h, a.y + (ev.clientY - sy) / k))),
      };
      setDrag({ id: a.id, ...last });
    };
    const up = (ev: PointerEvent) => {
      window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up);
      setDrag(null);
      if (moved) { onChange?.(apps.map(x => (x.id === a.id ? { ...x, ...last } : x))); return; }
      if (own) setMenu({ id: a.id, x: ev.clientX, y: ev.clientY });
      else onOpen(a.id);
    };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up);
  };
  const m = menu && apps.find(a => a.id === menu.id);
  const set = (id: RoomAppId, patch: Partial<RoomApp>) => onChange?.(apps.map(x => {
    if (x.id !== id) return x;
    const n = { ...x, ...patch };
    if (!n.pin) delete n.pin;
    const { w, h } = tilePx(n.size);
    return { ...n, x: Math.round(Math.max(room.x, Math.min(room.x + room.w - w, n.x))), y: Math.round(Math.max(room.y, Math.min(room.y + room.h - h, n.y))) };
  }));
  return (
    <>
      {apps.map(a => {
        const p = drag?.id === a.id ? drag : a;
        const { w, h } = tilePx(a.size);
        const inside = a.id === "wall" ? <WallInside owner={ownerUserId} size={a.size} />
          : a.id === "board" ? <BoardInside owner={ownerUserId} size={a.size} />
          : a.id === "friends" ? <FriendsInside card={card} owner={ownerUserId} size={a.size} />
          : a.id === "notes" ? <NotesInside owner={ownerUserId} own={own} size={a.size} />
          : <Mp3Inside card={card} size={a.size} />;
        return (
          <div key={a.id} data-room-el="" data-room-app={a.id} className={`ra-tile${drag?.id === a.id ? " ra-tile--drag" : ""}${own && !a.pin ? " ra-tile--movable" : ""}`}
            role="button" tabIndex={0} aria-haspopup={own ? "menu" : undefined}
            aria-label={own ? `${APP_LABEL[a.id]}: opciones` : `Abrir ${APP_LABEL[a.id]}`}
            style={{ left: p.x, top: p.y, width: w, height: h }}
            onPointerDown={e => down(a, e)} onMouseDown={e => e.stopPropagation()}
            onKeyDown={e => {
              if (e.key !== "Enter" && e.key !== " ") return;
              e.preventDefault(); e.stopPropagation();
              if (own) { const r = e.currentTarget.getBoundingClientRect(); setMenu({ id: a.id, x: r.left + 12, y: r.top + 12 }); } else onOpen(a.id);
            }}>
            <TileFace id={a.id} size={a.size} label={APP_LABEL[a.id]} pinned={own && a.pin}>{inside}</TileFace>
          </div>
        );
      })}
      {m && menu && (
        <AquaMenu x={menu.x} y={menu.y} title={APP_LABEL[m.id]} onClose={() => setMenu(null)} groups={[
          [{ label: "Abrir", onPick: () => onOpen(m.id) }],
          [{ label: m.pin ? "Soltar (se puede mover)" : "Fijar en su lugar", onPick: () => set(m.id, { pin: !m.pin }) }],
          (["s", "m", "w"] as TileSize[]).map(s => ({ label: `${SIZE_LABEL[s]} ${s === "s" ? "1×1" : s === "m" ? "2×2" : "4×2"}`, on: m.size === s, onPick: () => set(m.id, { size: s }) })),
          [{ label: "Configurar", onPick: () => onOpen(m.id) }],
          [{ label: "Quitar de la sala", danger: true, onPick: () => onChange?.(apps.filter(x => x.id !== m.id)) }],
        ]} />
      )}
    </>
  );
}
