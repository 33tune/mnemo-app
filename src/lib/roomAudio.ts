"use client";
/**
 * One audio engine per page (Pocket OS, 2026-12-14): the room's retro player and the MP3 app of Pocket OS play the
 * same songs with ONE HTMLAudioElement, one current song, one clock. Before, RetroPlayer made its own Audio per
 * instance; now both read and drive this store, so the room player and the phone always show the same song, time and
 * play state, and two never sound at once.
 *
 * The audio downloads only on play (preload none), playing pauses the room's own music (PAUSE_ROOM_MUSIC, as before),
 * and it stops when nobody shows it anymore (last subscriber gone, after a short grace for handovers like the room
 * player hiding while the MP3 app opens).
 */
import { useSyncExternalStore } from "react";

export const PAUSE_ROOM_MUSIC = "mnemo:pause-room-music";

export interface AudioTrack { src: string; title: string; artist?: string; cover?: string }
export interface AudioState {
  /** The list being played (the owner's proPlayer.tracks with a src). */
  tracks: AudioTrack[];
  i: number; playing: boolean; t: number; dur: number;
  loop: "off" | "list" | "one"; shuffle: boolean;
}

let state: AudioState = { tracks: [], i: 0, playing: false, t: 0, dur: 0, loop: "list", shuffle: false };
const subs = new Set<() => void>();
let audio: HTMLAudioElement | null = null;
let users = 0;
let stopTimer: number | null = null;

const emit = () => { for (const f of subs) f(); };
const set = (patch: Partial<AudioState>) => { state = { ...state, ...patch }; emit(); };

function el(): HTMLAudioElement {
  if (audio) return audio;
  const a = new Audio();
  a.preload = "none";
  let last = 0;
  a.addEventListener("timeupdate", () => { const now = a.currentTime; if (Math.abs(now - last) >= 0.25 || now < last) { last = now; set({ t: now }); } });
  a.addEventListener("loadedmetadata", () => set({ dur: isFinite(a.duration) ? a.duration : 0 }));
  a.addEventListener("pause", () => set({ playing: false }));
  a.addEventListener("play", () => set({ playing: true }));
  a.addEventListener("ended", () => next(true));
  audio = a;
  return a;
}

function load(k: number) {
  const tr = state.tracks[k];
  if (!tr) return;
  const a = el();
  if (a.src !== tr.src) { a.src = tr.src; set({ t: 0, dur: 0 }); }
  set({ i: k });
}

function next(auto = false, d = 1) {
  const n0 = state.tracks.length;
  if (!n0) return;
  if (auto && state.loop === "one") { const a = el(); a.currentTime = 0; a.play().catch(() => {}); return; }
  let n = state.i + d;
  if (state.shuffle && n0 > 1) { do n = Math.floor(Math.random() * n0); while (n === state.i); }
  if (n >= n0) {
    if (auto && state.loop === "off") { el().pause(); load(0); return; }
    n = 0;
  }
  if (n < 0) n = n0 - 1;
  const wasPlaying = auto || state.playing;
  load(n);
  if (wasPlaying) play();
}

function play() {
  if (!state.tracks.length) return;
  load(Math.min(state.i, state.tracks.length - 1));
  window.dispatchEvent(new Event(PAUSE_ROOM_MUSIC));
  el().play().catch(() => {});
}

export const roomAudio = {
  get: () => state,
  /** The list changed (songs added, removed or renamed): keep the song that is playing if it is still there. */
  setTracks(tracks: AudioTrack[], opts?: { loop?: AudioState["loop"]; shuffle?: boolean }) {
    const list = tracks.filter(t => t.src);
    const cur = state.tracks[state.i]?.src;
    const same = list.length === state.tracks.length && list.every((t, k) => t.src === state.tracks[k].src && t.title === state.tracks[k].title);
    const loop = opts?.loop ?? state.loop, shuffle = opts?.shuffle ?? state.shuffle;
    if (same) { if (loop !== state.loop || shuffle !== state.shuffle) set({ loop, shuffle }); return; }
    const k = cur ? list.findIndex(t => t.src === cur) : -1;
    if (k < 0 && state.playing) audio?.pause();
    if (k < 0 && audio) { audio.removeAttribute("src"); audio.load(); }
    set({ tracks: list, i: Math.max(0, k), loop, shuffle, ...(k < 0 ? { t: 0, dur: 0 } : {}) });
  },
  toggle() { if (state.playing) audio?.pause(); else play(); },
  play,
  pause() { audio?.pause(); },
  playAt(k: number) { load(k); play(); },
  go(d: number) { next(false, d); },
  /** Seconds. */
  seek(s: number) { const a = audio; if (a && isFinite(a.duration)) { a.currentTime = Math.max(0, Math.min(s, a.duration - 0.2)); set({ t: a.currentTime }); } },
  stop() { audio?.pause(); if (audio) audio.currentTime = 0; set({ t: 0 }); },
  /** Mounting a view of the player: the audio lives while at least one is mounted. */
  retain() {
    users++;
    if (stopTimer) { window.clearTimeout(stopTimer); stopTimer = null; }
    return () => {
      users--;
      if (users > 0) return;
      stopTimer = window.setTimeout(() => { stopTimer = null; if (users === 0) audio?.pause(); }, 400);
    };
  },
  subscribe(f: () => void) { subs.add(f); return () => { subs.delete(f); }; },
};

const server = (): AudioState => state;
export function useRoomAudio(): AudioState {
  return useSyncExternalStore(roomAudio.subscribe, roomAudio.get, server);
}

/** For tests: back to the start. */
export function _resetRoomAudio() { audio = null; users = 0; state = { tracks: [], i: 0, playing: false, t: 0, dur: 0, loop: "list", shuffle: false }; }
