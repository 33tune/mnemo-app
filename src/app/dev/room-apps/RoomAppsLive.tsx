"use client";
import React, { useRef, useState } from "react";
import { RoomAppsLayer } from "@/components/roomapps/RoomApps";
import WidgetsPanel from "@/components/pro/WidgetsPanel";
import { freeSpot, placeApp, type RoomApp, type RoomAppId } from "@/lib/roomApps";
import { roomBox } from "@/lib/roomBounds";
import type { ProfileCardData } from "@/types";

const CARD = { id: "c1", x: 1000, y: 420, w: 360, h: 560 } as unknown as ProfileCardData;
const OWNER = "00000000-0000-4000-8000-000000000000";

/** A room of 2560 × 1440 drawn at 0.5, a fake card, the real tiles and the real Widgets menu (placing works here). */
export default function RoomAppsLive() {
  const q = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
  const [apps, setApps] = useState<RoomApp[]>(() => q?.get("empty") ? [] : [
    { id: "wall", x: 1420, y: 420, size: "w" }, { id: "board", x: 1420, y: 742, size: "m" }, { id: "notes", x: 1744, y: 742, size: "s" },
    { id: "mp3", x: 640, y: 420, size: "m", pin: true }, { id: "friends", x: 640, y: 742, size: "m" },
  ]);
  const [opened, setOpened] = useState<string>("");
  const wrap = useRef<HTMLDivElement>(null);
  const S = 0.5, room = roomBox(CARD as unknown as { x: number; y: number; w: number; h: number });
  const place = (id: RoomAppId, at?: { x: number; y: number }) => {
    const r = wrap.current?.getBoundingClientRect();
    const p = at && r ? { x: (at.x - r.left) / S, y: (at.y - r.top) / S } : freeSpot(apps, id, CARD as never, room);
    setApps(placeApp(apps, id, p.x, p.y, room));
  };
  return (
    <div style={{ minHeight: "100vh", background: "linear-gradient(#cfd8e3,#9fb0c4)", fontFamily: "system-ui" }}>
      <div style={{ position: "absolute", left: 20, top: 20, width: 2560 * S, height: 1440 * S, overflow: "hidden", borderRadius: 12, boxShadow: "0 0 0 1px rgba(0,0,0,.2)" }}>
        <div ref={wrap} data-testid="room" style={{ position: "absolute", left: -room.x * S, top: -room.y * S, width: 4000, height: 3000, transform: `scale(${S})`, transformOrigin: "0 0" }}>
          <div style={{ position: "absolute", left: room.x, top: room.y, width: room.w, height: room.h, background: "radial-gradient(circle at 50% 40%,#f4efe6,#d9cfbf)" }} />
          <div style={{ position: "absolute", left: CARD.x, top: CARD.y, width: CARD.w, height: CARD.h, borderRadius: 28, background: "linear-gradient(160deg,#ff9ec7,#8a6cff)", boxShadow: "0 20px 40px rgba(0,0,0,.25)" }} />
          <RoomAppsLayer apps={apps} card={CARD} ownerUserId={OWNER} own={q?.get("visit") !== "1"} room={room} scale={() => S} onChange={setApps} onOpen={id => setOpened(id)} />
        </div>
      </div>
      <p data-testid="opened" style={{ position: "absolute", left: 20, top: 1440 * S + 30 }}>{opened ? `Abrir en el dorso: ${opened}` : ""}</p>
      <WidgetsPanel mode="dock" top={14} right={14} bottom={14} roomApps={apps} onPlace={place} onRoomApps={setApps} />
    </div>
  );
}
