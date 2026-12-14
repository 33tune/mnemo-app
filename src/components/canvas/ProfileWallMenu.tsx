"use client";
/**
 * The wall's button (2026-11-26; alone since 2026-12-14): icon or your image, shape, size, color; dragged on the card
 * like the other blocks. It is a part of the card (Tarjeta › Botón del muro), on the front.
 * The rest of the old «Muro» menu (show it, who writes, Fragmentos, background, effects, texts) moved to Pocket OS ›
 * Personalizar (src/components/pocket/PocketSettings.tsx), with the same controls and the same fields.
 */
import { useResourceSettings } from "@/hooks/useResources";
import React from "react";
import type { CardEffects, CommentsBoxStyle, ProfileCardData, WallButtonIcon } from "@/types";
import { SliderRow, ColorRow, SwitchRow, GroupLabel, Tabs, ChoiceTiles, UploadField, FontField, MenuNote } from "@/ui";
import { useWallSettings } from "@/hooks/useWall";
import { uploadToStorage } from "@/lib/storage";
import { CANVAS_FONTS } from "@/lib/fontList";
import { COMMENTS_RADIUS } from "@/lib/comments";
import { resolveWallLook, wallModes, wallOwnBg } from "@/lib/wall";
import { wallButtonSize } from "@/lib/profileCardLayout";
import { flipButtonOf, WALL_ICONS } from "@/components/wall/FlipControl";
import ProfileBackgroundMenu from "./ProfileBackgroundMenu";
import { CardEffectsSection } from "./ProfileEffectsMenu";

type Patch = Partial<Pick<ProfileCardData, "commentsBox" | "wallEffects">>;
interface SectionProps { card: ProfileCardData; onChange: (p: Patch) => void }

function useWallStyle({ card, onChange }: SectionProps) {
  const raw = card.commentsBox;
  const setStyle = (patch: Partial<CommentsBoxStyle>) => {
    const next: CommentsBoxStyle = { ...raw, ...patch };
    for (const k of Object.keys(next) as (keyof CommentsBoxStyle)[]) if (next[k] === undefined) delete next[k];
    onChange({ commentsBox: Object.keys(next).length ? next : undefined });
  };
  const setWallEffects = (fx: CardEffects) => onChange({ wallEffects: Object.keys(fx).length ? fx : undefined });
  return { raw, setStyle, setWallEffects };
}

const stack: React.CSSProperties = { display: "flex", flexDirection: "column", gap: 10 };

// ── Botón ────────────────────────────────────────────────────────────────────
const ICON_DRAW: Record<WallButtonIcon, React.ReactNode> = {
  feed: <g transform="translate(14 2) scale(1.15)" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="4.5" y="3.5" width="15" height="17" rx="2.6" /><path d="M8 8h8M8 11.5h8M8 15h5" /></g>,
  stack: <g transform="translate(14 2) scale(1.15)" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="4" y="9" width="16" height="11" rx="2.5" /><path d="M6.5 6h11M9 3h6" /><path d="M8 13.5h8M8 16.5h5" /></g>,
  bubble: <g transform="translate(14 2) scale(1.15)" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 11.5c0 4-3.6 7-8 7-1.2 0-2.3-.2-3.3-.6L4 19.5l1.3-3.6C4.5 14.7 4 13.2 4 11.5c0-4 3.6-7 8-7s8 3 8 7Z" /><path d="M8.5 10h7M8.5 13h4.5" /></g>,
  pencil: <g transform="translate(14 2) scale(1.15)" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 3.5h9l5 5v12H5z" /><path d="M14 3.5v5h5" /><path d="M8.5 13h7M8.5 16.5h4" /></g>,
};
const ICON_LABEL: Record<WallButtonIcon, string> = { feed: "Feed", stack: "Posts", bubble: "Globo", pencil: "Nota" };

export function WallButtonSection(p: SectionProps) {
  const { raw, setStyle } = useWallStyle(p);
  const b = flipButtonOf(raw);
  const setButton = (patch: Partial<NonNullable<CommentsBoxStyle["button"]>>) => {
    const next = { ...raw?.button, ...patch };
    for (const k of Object.keys(next) as (keyof typeof next)[]) if (next[k] === undefined) delete next[k];
    setStyle({ button: Object.keys(next).length ? next : undefined });
  };
  const onImage = async (f: File) => {
    const { publicUrl } = await uploadToStorage(f);
    setButton({ image: publicUrl });
  };
  return (
    <div style={stack}>
      <MenuNote>Arrástralo sobre la card para cambiarlo de lugar; se acomoda solo para no tapar nada.</MenuNote>
      {!b.image && (
        <ChoiceTiles label="Ícono" columns={4} value={b.icon} onChange={id => setButton({ icon: id === "feed" ? undefined : id as WallButtonIcon })}
          options={WALL_ICONS.map(id => ({ id, label: ICON_LABEL[id], draw: ICON_DRAW[id] }))} />
      )}
      <UploadField kind="avatar" value={b.image} label="Tu imagen" caption="Imagen" accept="image/*,image/gif" compact
        onFile={onImage} onRemove={() => setButton({ image: undefined })} />
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <GroupLabel>Forma</GroupLabel>
        <Tabs label="Forma del botón" variant="pill" active={b.shape} onChange={id => setButton({ shape: id === "circle" ? undefined : "none" })}
          tabs={[{ id: "circle", label: "Círculo" }, { id: "none", label: "Suelto" }]} />
      </div>
      <SliderRow label="Tamaño" icon="maximize" min={24} max={64} step={1} value={wallButtonSize(p.card)} fmt={v => `${Math.round(v)} px`}
        defaultValue={34} onChange={v => setButton({ size: v === 34 ? undefined : v })} />
      <ColorRow label="Color" value={b.color ?? "#16141c"} onChange={v => setButton({ color: v })}
        state={b.color ? "modified" : undefined} onReset={() => setButton({ color: undefined })} />
    </div>
  );
}
