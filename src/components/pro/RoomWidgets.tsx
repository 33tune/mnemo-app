"use client";
/**
 * v6 (4f): the small room widgets — the visit counter (four digit styles) and the «Escuchando» status
 * (what you are listening to, like a Messenger status). The board of notes lives in Notitas.tsx.
 */
import React from "react";
import { useProfileViews } from "@/hooks/useProfileViews";
import type { RoomWidgets } from "@/lib/proCore";

type CounterStyle = NonNullable<RoomWidgets["counter"]>["style"];
export const COUNTER_LABEL: Record<CounterStyle, string> = { odometer: "Rueditas", lcd: "Pantalla verde", pixel: "Píxeles", glitter: "Brillitos" };

export function CounterView({ value, style }: { value: number; style: CounterStyle }) {
  const digits = String(Math.max(0, Math.floor(value))).padStart(5, "0").split("");
  return (
    <span className={`v6-counter v6-counter--${style}`} aria-label={`${value} visitas`} data-mnemo-ui="">
      {digits.map((d, k) => <i key={k}>{d}</i>)}
      <small>visitas</small>
    </span>
  );
}

/** The counter of a room: its owner's visits. */
export function RoomCounter({ owner, style }: { owner: string; style: CounterStyle }) {
  const { total } = useProfileViews(owner);
  return <CounterView value={total} style={style} />;
}

export function ListeningView({ handle, text }: { handle: string; text: string }) {
  return (
    <span className="v6-listening" data-mnemo-ui="">
      <span className="v6-listening__pic" aria-hidden><svg width="22" height="22" viewBox="0 0 24 24" fill="#fff"><circle cx="12" cy="8" r="4.2" /><path d="M3.5 21c.8-4.6 4.2-7 8.5-7s7.7 2.4 8.5 7z" /></svg></span>
      <span style={{ minWidth: 0 }}>
        <b data-no-i18n="">{handle} <em>(Conectada)</em></b>
        <span className="v6-listening__line">♫ Escuchando: <span data-no-i18n="">{text || "…"}</span></span>
      </span>
    </span>
  );
}
