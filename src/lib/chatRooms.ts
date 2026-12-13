"use client";
/**
 * Salas de chat con tema (2026-12-01): rooms that last 30 min, 1 h or 3 h and whose messages are deleted when they end.
 * Everything talks to Supabase directly (RPCs chat_* + a private Realtime channel "chatroom:<id>"): nothing goes
 * through Vercel. Migración 20261201150000_chat_rooms.sql.
 */
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Blinkie } from "@/lib/proCore";

export interface LiveRoom {
  id: string; owner: string; handle: string; topic: string; private: boolean; max_members: number; seated: number;
  created_at: string; ends_at: string; my_state: MemberState | null; faces: string[]; tier: "pro" | "founder" | null;
  style?: RoomStyle | null; rules?: string | null;
}
/** Personalizar (2026-12-01): the room's look. Everything optional: missing = Aero. */
export interface RoomStyle {
  theme?: RoomTheme; accent?: string; frame?: "vidrio" | "gel" | "fino" | "none"; bg?: RoomBg;
  /** 2026-12-01 (estilos como las cajas): any bar / background color, font, message bubbles, corners, own blinkies. */
  bar?: string; body?: string; font?: RoomFont; round?: "rectas" | "suaves" | "redondas"; bubbles?: boolean; blinkies?: Blinkie[];
}
export type RoomFont = "sistema" | "tahoma" | "redonda" | "mono" | "serif";
/** A saved room style (Personalizar › Tus estilos). */
export interface RoomDesign extends RoomStyle { id: string; name: string }
export type RoomTheme = "aero" | "aqua" | "rosa" | "noche" | "lima" | "grafito";
export type RoomBg = "tema" | "cielo" | "nubes" | "blanco" | "noche" | "cuadros" | "puntos" | "rayas" | "color";
export interface ChatPrefs { style: RoomStyle; rules: string | null; designs: RoomDesign[] }
export type MemberState = "in" | "left" | "requested" | "kicked";
export interface ChatMsg { id: number; user_id: string; handle: string; body: string; at: string; deco?: Blinkie[] | null }
export interface ChatMember { user_id: string; handle: string; state: MemberState; muted: boolean; online: boolean }
export interface RoomDetail {
  id: string; owner: string; handle: string; topic: string; private: boolean; in_feed: boolean; max_members: number;
  created_at: string; ends_at: string; ended_at: string | null; msg_count: number; people: number; seated: number;
  my_state: MemberState | null; mine: boolean; invite: string | null; tier: "pro" | "founder" | null;
  style: RoomStyle | null; rules: string | null;
  members: ChatMember[]; messages: ChatMsg[];
}
export interface ChatRules {
  tier: "pro" | "founder" | null; beta_closed: boolean; verified: boolean; live: number; max_live: number; max_members: number;
  minutes: number[]; trials_left: number | null; can_open: boolean;
}
export type JoinResult = "in" | "requested" | "full" | "ended" | "blocked";

const db = () => createClient();

export async function liveRooms(opts: { owner?: string; feed?: boolean; limit?: number } = {}): Promise<LiveRoom[] | null> {
  const { data, error } = await db().rpc("chat_live_v2", { p_owner: opts.owner ?? null, p_feed: !!opts.feed, p_limit: opts.limit ?? 40 });
  if (error) return null;
  return (data ?? []) as LiveRoom[];
}
export async function chatRules(): Promise<ChatRules | null> {
  const { data, error } = await db().rpc("chat_rules");
  return error ? null : (data as ChatRules);
}
export async function roomDetail(id: string): Promise<RoomDetail | null> {
  const { data, error } = await db().rpc("chat_room", { p_room: id });
  return error || !data ? null : (data as RoomDetail);
}
export async function openRoom(topic: string, minutes: number, priv: boolean, inFeed: boolean, rules?: string | null): Promise<{ id?: string; error?: string }> {
  const { data, error } = await db().rpc("chat_open_v2", { p_topic: topic, p_minutes: minutes, p_private: priv, p_in_feed: inFeed, p_rules: rules ?? null });
  return error ? { error: error.message } : { id: data as string };
}
export async function joinRoom(id: string, code?: string | null): Promise<{ state?: JoinResult; error?: string }> {
  const { data, error } = await db().rpc("chat_join", { p_room: id, p_code: code ?? null });
  return error ? { error: error.message } : { state: data as JoinResult };
}
export const pingRoom = (id: string) => db().rpc("chat_ping", { p_room: id }).then(() => undefined, () => undefined);
export const leaveRoom = (id: string) => db().rpc("chat_leave", { p_room: id }).then(() => undefined, () => undefined);
export async function sendMsg(id: string, body: string, deco?: Blinkie[] | null): Promise<string | null> {
  const { error } = await db().rpc("chat_send_v2", { p_room: id, p_body: body, p_deco: deco?.length ? deco : null });
  return error ? error.message : null;
}
export const deleteMsg = (msg: number) => db().rpc("chat_delete", { p_msg: msg }).then(({ error }) => !error, () => false);
export const moderate = (room: string, user: string, action: "kick" | "block" | "mute" | "unmute" | "accept" | "reject") =>
  db().rpc("chat_moderate", { p_room: room, p_user: user, p_action: action }).then(({ error }) => (error ? error.message : null), () => "error");
export async function myChatPrefs(): Promise<ChatPrefs | null> {
  const { data, error } = await db().rpc("chat_my_prefs");
  if (error || !data) return null;
  const d = data as { style?: RoomStyle | null; rules?: string | null; designs?: RoomDesign[] | null };
  return { style: d.style ?? {}, rules: d.rules ?? null, designs: Array.isArray(d.designs) ? d.designs : [] };
}
/** room null = my default look + all my open rooms. */
export async function saveLook(room: string | null, style: RoomStyle, rules: string | null): Promise<boolean> {
  const { error } = await db().rpc("chat_save_look", { p_room: room, p_style: style, p_rules: rules });
  if (!error) roomsChanged();
  return !error;
}

export async function saveDesigns(designs: RoomDesign[]): Promise<RoomDesign[] | null> {
  const { data, error } = await db().rpc("chat_save_designs", { p_designs: designs });
  return error ? null : ((data ?? []) as RoomDesign[]);
}
export const MAX_ROOM_DESIGNS = 8;
export const MAX_ROOM_BLINKIES = 4;

/** Who sees what while things are being tried (2026-12-01): ui_flags() — admins see Salas and Widgets first. */
export interface UiFlags { admin: boolean; salas: boolean; widgets: boolean; alma: boolean }
let flagsP: Promise<UiFlags> | null = null;
let flagsV: UiFlags | null = null;
export function loadUiFlags(): Promise<UiFlags> {
  if (!flagsP) flagsP = Promise.resolve(db().rpc("ui_flags")).then(({ data }) => (flagsV = { admin: false, salas: false, widgets: false, alma: false, ...((data ?? {}) as Partial<UiFlags>) }), () => (flagsV = { admin: false, salas: false, widgets: false, alma: false }));
  return flagsP;
}
export function useUiFlags(): UiFlags | null {
  const [f, setF] = useState<UiFlags | null>(flagsV);
  useEffect(() => { let alive = true; void loadUiFlags().then(v => { if (alive) setF(v); }); return () => { alive = false; }; }, []);
  return f;
}

export const endRoom = (id: string) => db().rpc("chat_end", { p_room: id }).then(({ error }) => !error, () => false);

/** Live rooms, re-read every 90 s while the tab is visible. */
export function useLiveRooms(opts: { owner?: string | null; feed?: boolean; enabled?: boolean } = {}): LiveRoom[] | null {
  const { owner, feed, enabled = true } = opts;
  const [rooms, setRooms] = useState<LiveRoom[] | null>(null);
  useEffect(() => {
    if (!enabled || owner === null) return;
    let alive = true;
    const read = () => liveRooms({ owner: owner ?? undefined, feed }).then(r => { if (alive && r) setRooms(r); });
    read();
    const iv = window.setInterval(() => { if (document.visibilityState === "visible") read(); }, 90_000); // 2026-12-11 (Supabase logs): was 30 s
    const again = () => read();
    window.addEventListener(ROOMS_CHANGED, again);
    return () => { alive = false; window.clearInterval(iv); window.removeEventListener(ROOMS_CHANGED, again); };
  }, [owner, feed, enabled]);
  return rooms;
}

/** Opening a room window from anywhere: <ChatRoomHost/> listens. */
export const OPEN_ROOM = "ml-open-chatroom";
export const OPEN_CREATE = "ml-open-chatroom-create";
export const ROOMS_CHANGED = "ml-chatrooms-changed";
export function openChatRoom(id: string, code?: string | null) {
  window.dispatchEvent(new CustomEvent(OPEN_ROOM, { detail: { id, code: code ?? null } }));
}
export function openCreateRoom() { window.dispatchEvent(new Event(OPEN_CREATE)); }
export function roomsChanged() { window.dispatchEvent(new Event(ROOMS_CHANGED)); }

/** The link someone shares: the owner's page with ?sala=<id> (and &k=<code> for a private room). */
export function roomLink(handle: string, id: string, invite?: string | null): string {
  const base = typeof window !== "undefined" ? window.location.origin : "";
  return `${base}/${handle}?sala=${id}${invite ? `&k=${invite}` : ""}`;
}

export function minutesLeft(endsAt: string, now = Date.now()): number {
  return Math.max(0, Math.ceil((Date.parse(endsAt) - now) / 60_000));
}
export function fmtLeft(min: number): string {
  if (min >= 60) { const h = Math.floor(min / 60), m = min % 60; return m ? `${h} h ${m} min` : `${h} h`; }
  return `${min} min`;
}
export function fmtClock(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  const mm = String(m).padStart(h ? 2 : 1, "0"), ss = String(r).padStart(2, "0");
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

/** Server error codes → what the person reads. */
export function chatError(code: string | undefined | null): string {
  const c = code ?? "";
  if (c.includes("chat_beta")) return "Las salas están en prueba. Muy pronto podrás abrir la tuya.";
  if (c.includes("chat_trials_used")) return "Usaste tus 3 salas de prueba. Con Pro abres salas cuando quieras.";
  if (c.includes("chat_live_limit")) return "Ya tienes el máximo de salas abiertas a la vez.";
  if (c.includes("bad_topic")) return "El tema debe tener entre 3 y 80 caracteres.";
  if (c.includes("muted")) return "Te silenciaron en esta sala.";
  if (c.includes("slow_down")) return "Más despacio.";
  if (c.includes("ended")) return "La sala ya terminó.";
  if (c.includes("not_in_room")) return "Ya no estás en la sala.";
  if (c.includes("too_long")) return "Máximo 500 caracteres.";
  return "No se pudo. Prueba de nuevo.";
}
