"use client";
import { PremiumGiftOpen, XmasAd, myWaitingGift, type GotGift } from "@/components/sales/PremiumGift";
import { xmasOn } from "@/lib/premiumGift";
import { askPocketWidgets } from "@/components/pocket/pocketStart";
import { sessionUser } from "@/lib/supabase/sessionUser";
import { stampOps } from "@/lib/opStamp";
import { THUMB_PATH } from "@/lib/thumbImages";
import { useState, useRef, useMemo, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { CanvasImage as CanvasImageType, CanvasCard, CanvasText, CanvasGallery, ProfileCardData, CanvasMedia, GuestbookCardData, SocialCardData, MusicCardData, LinksCardData, StatsCardData, TextFont, CanvasState, CanvasMode, CanvasElement, PublishState, ProfileCardVariant, ProPlayer, SpaceFont, SpaceCursor, SharedWidgetKind, Placement, HiddenMap, PlacementMap, CardFormat } from "@/types";
import { resolveCardSize, centerCardPosition } from "@/lib/cardGeometry";
import { resolveBulkDeleteIds, isMarqueeSelectable } from "@/lib/canvasSelectionGuards";
import { shouldImageIgnorePointerEvents, nextIdInHitCycle, resolveImageMouseDownTarget } from "@/lib/hitStack";
import { resolveClickAfterDrag } from "@/lib/dragClickGuard";
import { clampPositionToBounds } from "@/lib/viewportBounds";
import GuestbookWidget from "./GuestbookWidget";
import GuestbookMenu from "./GuestbookMenu";
import SocialCardWidget from "./SocialCardWidget";
import MusicCardWidget from "./MusicCardWidget";
import LinksCardWidget from "./LinksCardWidget";
import StatsCardWidget from "./StatsCardWidget";
import MediaCardWidget from "./MediaCardWidget";
import ResizeHandles from "./ResizeHandles";
import Topbar from "./Topbar";
import CardMenu from "./CardMenu";
import GalleryWidget from "./GalleryWidget";
import ProfileCard, { CANVAS_TOP_OFFSET, EDITOR_CHROME_TOP } from "./ProfileCard";
import { CanvasChromeButton } from "./CanvasChromeButton";
import { resolveSideSpot, resolveOpenerSpot, type ChromeBox, type ChromeCanvas } from "@/lib/openerPlacement";
import { renderContent, textColor, isLight } from "./CardContent";
import { useParallax } from "@/hooks/useParallax";
import { useDragDrop } from "@/hooks/useDragDrop";
import type { ResizeHandle, DragUpResult } from "@/hooks/useDragDrop";
import { uploadToStorage } from "@/lib/storage";
import { BoardPickSheet } from "@/components/feed/Fragments";
import { queueOrphanedAssets } from "@/lib/storage/queueOrphanedAssets";
import { bgImageStyle, detectBgModeFromFile } from "@/lib/bgStyle";
import { splitPlacementPatch, mergeMobileState, filterHiddenDesktop, SHARED_WIDGET_KINDS } from "@/lib/mobileMerge";
import { WidgetBoundary } from "@/components/error/WidgetBoundary";
import { trackRender } from "@/lib/perfDebug";
import EditorTour, { TOUR_KEY, type TourStep } from "./EditorTour";
import NewsDialog, { CatchUpSkip, proAdCounted, proAdDue, premiumCatchUpDue, premiumCatchUpSeen } from "./NewsDialog";
import DiscordNews, { DISCORD_URL, discordNewsDue } from "./DiscordNews";
import UpdateNews, { updateNewsDue } from "./UpdateNews";
import { StudioTopBar } from "@/components/os/studio/StudioTopBar";
import { StudioDock } from "@/components/os/studio/StudioDock";
import { StudioPill, type PillRect } from "@/components/os/studio/StudioPill";
import { StudioWhich, type WhichItem } from "@/components/os/studio/StudioWhich";
import { getProfileCardEffects } from "@/lib/profileCardEffects";
import { cardBaseColor } from "@/lib/cardColors";
import { DeskEditorTools, DeskScopeSwitch } from "@/components/os/studio/DeskEditorTools";
import { DeskStudioDock } from "@/components/os/studio/DeskStudioDock";
import { DeskFiles, type DeskRoomRow } from "@/components/os/studio/DeskFiles";
import { DeskContextMenu } from "@/components/os/studio/DeskContextMenu";
import { hidePartPatch } from "@/components/os/studio/StudioFiles";
import {
  DESK_STUDIO_DOCK_H, deskAppObject, deskDockApps, deskDockKey, deskElementMenu, deskFilesSpace, deskPartMenu, deskStickerMenu,
  type DeskMenuAction, type DeskMenuEntry,
} from "@/components/os/studio/deskStudio";
import {
  STUDIO_DOCK_H, STUDIO_HOLD_MS, STUDIO_HOLD_SLOP, studioApps, studioPill, studioPlaceOf, studioTab, studioWinHeight,
  type StudioApp, type StudioAppId, type StudioScope, type StudioWin,
} from "@/components/os/studio/studioLogic";
import { stickerRect } from "@/lib/stickerGeometry";
import { BetaBanner, BugReport } from "@/components/beta/BetaBits";
import { useIsMobile } from "@/hooks/useIsMobile";
import { mobileView, cardViewRect, phoneScreenRect, onPhoneScreen, type MobileFit } from "@/lib/mobileFit";
import { desktopViewFit, dropOutsideRoomElements, roomBox } from "@/lib/roomBounds";
import { imageSlots, withinImageLimit } from "@/lib/canvasLimits";
import { pocketGate, type PocketApp } from "@/lib/pocket";
import { decoLockedForMe, myLimits, myKeepLimits, myCreatedAtNow, myProNow, musicLockedForMe, myNewFreeAccount, loadMyPro, useMyPro, useMyPremium, myPremiumNow, premiumLockedForMe, premiumUse, usesPremium, premiumChips, stripPremiumFx, premiumFxUsed } from "@/lib/pro";
import { communityRoom, isCommunityAsset } from "@/lib/premiumCore";
import { PremiumUseBar } from "@/components/premium/PremiumUseBar";
import { PremiumPaywall, ProEndedNotice } from "@/components/premium/PremiumPaywall";
import { loadMyLocked, lockExtras, clearMyLocked, type LockedRow } from "@/lib/proLocked";
import { KeepDecoHost, askBeforeDelete } from "@/components/premium/KeepDeco";
import { PaywallHost, openPaywall, LockedNotice, type ProSegment, type PaywallReason } from "@/components/pro/Paywall";
import { RecoveryNudge, NUDGE_TO_PAYWALL, nudgePlan } from "@/components/sales/RecoveryNudge";
import { nudgeDue } from "@/lib/paywallMemory";
import { useUiFlags } from "@/lib/uiFlags";
import WidgetsPanel from "@/components/pro/WidgetsPanel";
import { RoomAppsLayer } from "@/components/roomapps/RoomApps";
import { cleanRoomApps, freeSpot, placeApp, roomAppsValue, shiftWidgets, widgetLayerId, widgetLayers, widgetOfLayerId, type RoomApp, type RoomAppId } from "@/lib/roomApps";
import { useProOf } from "@/components/pro/ProBits";
import { PAUSE_ROOM_MUSIC } from "@/components/pro/RetroPlayer";
import { OPEN_PRO_STUDIO } from "@/components/pro/DesignPicker";
import { OPEN_POST_DESIGNER } from "@/lib/postDesign";
import ProPanel from "@/components/pro/ProPanel";
import { roomPetsShown } from "@/lib/proCore";
import Pet from "@/components/pro/Pet";
import { safeTextHtml, storedTextToPlain } from "@/lib/safeText";
import { withPublished, hasUnpublishedChanges } from "@/lib/publishedState";
import { analytics } from "@/lib/analytics";
import { CANVAS_FONTS, getFontStyle as getCanvasFontStyle } from "@/lib/fontList";
import { SELECTION_Z_BOOST, GROUP_BOUNDS_Z } from "@/lib/canvasZIndex";
import { shouldSkipCanvasShortcut, canvasShortcutAllowed, shouldFocusCanvasOnMouseDown, isEventFromNode, CANVAS_ATTR, CHROME_ATTR, type GuardElement } from "@/lib/editorGuards";
import { resolveNudgeKey, nudgeMove, nudgeResize, cycleSelection, isMacPlatform } from "@/lib/canvasNudge";
import { clampProfileCardSize } from "@/lib/profileCardLayout";
import { getTextMeasurer } from "@/lib/textMeasure";
import { T as UIT, Icon, type IconName, ActionButton, SliderRow, ColorRow, MenuSection, MenuNote, INSPECTOR_TITLE_ID } from "@/ui";
import { INSPECTOR_COLLAPSED_W, INSPECTOR_SHEET_COLLAPSED_H, INSPECTOR_EXPAND_ID } from "@/ui/InspectorShell";
import { isSearchShortcut, openSettingsSearch } from "@/ui/SettingsSearch";
import { inspectorLayout, inspectorViewOffset, inspectorSheetHeight, inspectorSheetOffset, freezeViewOffset, shouldFreezeOnPointerDown, stickyElementOffset, SHEET_OPENER_RESERVE } from "@/lib/inspectorViewOffset";
import { useEditorSelection, profileTargetId, targetId, elementTarget, elementEditButtonId, elementInspectorId, profileInspectorId, type ElementTargetKind } from "@/lib/editorSelection";
import { resizeMinimums } from "@/lib/resizeMath";
import { CANVAS_TEXT_DEFAULTS } from "@/lib/canvasText";
import { resolvePartClick, isPartRole, PART_ROLES, type PartClick, type PartRole } from "@/lib/partNavigation";
import { snapNudgeDelta } from "@/lib/gridSnap";
import { inspectorObject, chipLabel } from "@/lib/inspectorObjects";
import { partIcon } from "./ObjectList";
import type { CardSticker } from "@/types";
import type { MeasureSpec } from "./ElementInspectorParts";
import { EditorHost, type ProfileEditorFacts, RAIL_LAYERS_BUTTON_ID, LAYERS_PANEL_ID, SEARCH_PANEL_ID, RAIL_SEARCH_BUTTON_ID } from "./EditorHost";
import { toLayerItems, visualOrder, reorder as reorderLayers, moveWithinLayer, setLayer as setElementLayer, bringToFront, layerLabels, positionAfter, LAYER_NAMES as LAYER_TITLES, type LayerItem, type LayerPatch } from "@/lib/layerOrder";
import type { LayerRow } from "./LayersPanel";
import { RAIL_ADD_BUTTON_ID } from "./EditorRail";
import { CanvasGrid, useGridPreference, useGridSnapPreference, GRID_STEP } from "./CanvasGrid";
import type { RoomOp } from "./RoomInspector";
import ShareCardDialog from "@/components/share/ShareCardDialog";
import { useCommentCount } from "@/hooks/useComments";
import { useUnreadActivity } from "@/hooks/useWall";
import WallPanel from "@/components/wall/WallPanel";
import { resourcesOf } from "@/lib/resources";
import { takeExploreReopen } from "@/lib/exploreMemory";
import { startRoomPace } from "@/lib/roomPace";
import { ComposeSheet } from "@/components/wall/AvatarDock";
import { VisitorBar, VisitorCta, VisitorDock } from "@/components/os/Visitor";
import { wallShown } from "@/lib/wall";
import { cardIsLight } from "@/lib/cardColors";
import ExplorePanel, { ExploreButton } from "@/components/explore/ExplorePanel";
import FeedPanel from "@/components/feed/FeedPanel";
import { roomBgOf } from "@/lib/roomBack";
import { PhoneDock, PHONE_DOCK_H } from "@/components/os/PhoneDock";
import { DeskDock, DESK_DOCK_H } from "@/components/os/DeskDock";
import { MenuBar, MENU_BAR_H, type MenuDef } from "@/components/os/MenuBar";
import { VosPanel, useLang, type VosPage } from "@/components/os/VosPanel";
import { PhoneSocial, PhoneWall, type SocialView } from "@/components/os/PhoneSocial";
import { DeskSocial } from "@/components/os/DeskSocial";
import { ProfilePeekHost } from "@/components/os/ProfilePeek";
import { socialFromQuery, stripSocialQuery } from "@/lib/socialRoute";
import type { ExploreTab } from "@/lib/explore";
import { HomeActions, copyMyLink } from "@/components/os/HomeActions";
import { ShellToasts, shellToast } from "@/components/os/ShellToast";
import { BADGES_ON, BADGES, fireNow, shownBadges, type BadgeAct, type BadgeLook } from "@/lib/badges";
import { claimInvite, joinDiscordBadge, newArts, seeArts, useMyBadges } from "@/lib/badgesClient";
import { BadgesHost, badgesSheetH, badgesWinW, roomCss, useArtsSync, useWon, WonDialog, type BadgesOpen } from "@/components/badges/BadgesHost";
import { SavedHost } from "@/components/social/SavedHost";
import { onOpenWall, showWall } from "@/lib/socialTabs";
import { useShellShortcuts } from "@/components/os/useShellShortcuts";
import type { DeskDockId, PhoneDockId } from "@/components/os/shellLogic";
import { gfFromEditor } from "@/lib/gfTheme";
import { useEditorTheme } from "@/lib/useEditorTheme";
/** MyLand OS (Etapa 2): the phone's places = the Dock (Inicio · Social · Editar · Vos) + Estudio Pro (from Vos). */
type PhoneTab = PhoneDockId | "pro";
import { isFinished as cardIsFinished, publicCardOf } from "@/lib/explore";
import { feedFirstArm, feedFirstSeen, feedPillDue, markFeedFirstSeen, plansWait } from "@/lib/feedFirst";
import { cardInSight, publishExploreThumb } from "@/lib/export/exploreThumb";
import { stickerEditing } from "@/lib/stickerEditing";
import { renewIfRefused, saveWait } from "@/lib/saveRetry";
import { VerifyPill } from "@/components/verify/Verify";
import type { ObjectId } from "@/lib/inspectorObjects";
import { guideSteps, PhoneGuidePill, FeedPill, CardReadySheet, DesktopTipSheet, FirstPostSheet, firstPostSeen, markFirstPostSeen, seen as guideSeen, markSeen as guideMarkSeen } from "@/components/explore/PhoneGuide";
import { TITLES_ON, TITLE_MAX, wallError } from "@/lib/wall";
import { track, trackOnce, markVisit } from "@/lib/track";
import { crumb } from "@/lib/crashProbe";
import {
  createEditorHistory, snap, ABSENT, isSystemLayoutWrite, mergeQueuedPatches, bindEditorHistory, isTextEntry,
  HISTORY_TEXT_IDLE_MS, ownHistoryStep, inOwnHistoryStep, undoShortcutOwner, historyShortcut, type EditorHistory, type HistoryEntry, type Snap,
} from "@/lib/editorHistory";
import { elementOps, historyOps, opElementId, entryLabel, type ElementOp } from "@/lib/objectControllers";

const MONO = "'Space Mono', monospace";
const SANS = "'DM Sans', sans-serif";


// Returns true when a global canvas shortcut must NOT run: focus/target is
// an editable field, OR anywhere inside an editor panel (MenuPanel's
// `data-mnemo-editor` root) — Block 1 P0 fix: a focused <button>/Toggle in
// a config menu used to let Backspace delete the card being edited and
// Ctrl+Z pop the canvas undo stack. See editorGuards.ts.
function isEditingInput(e?: Event): boolean {
  return shouldSkipCanvasShortcut(
    (e?.target ?? null) as GuardElement | null,
    document.activeElement as GuardElement | null,
  );
}

const MAX_FILE_BYTES = 20 * 1024 * 1024; // 20 MB per image
const LAYER_NAMES = ["Back", "Mid", "Front"] as const;

const CANVAS_H = 3000;
/** Element kinds Ctrl+V / Ctrl+D create (unchanged since before Phase C). */
const PASTEABLE_KINDS: ReadonlySet<string> = new Set(["card", "image", "text", "gallery", "media"]);
/** Space-wide settings that are also saved on the space row (undo / redo
 * keeps that row in step, like the original write did). */
const GLOBAL_SETTING_OF_OP: Record<string, "spaceMusic" | "spaceCursor" | undefined> = {
  set_space_music: "spaceMusic", set_space_cursor: "spaceCursor",
};
const MOBILE_CANVAS_W = 390;
/** Editor de celular: the top bar's height (undo / redo / ver / publicar). */
const PHONE_BAR_H = 56;
const PHONE_TIP_KEY = "mnemo_phone_tip_v1";
/** Editor de celular: a block dragged with the finger opens its part. */
const BLOCK_PART: Record<string, string> = { pfp: "photo", identity: "name", location: "location", views: "views", about: "about", links: "links", buttons: "buttons", wall: "wallButton", badges: "" };

function isSpaceCanvas(mode: CanvasMode): boolean {
  return mode === "space" || mode === "space_mobile";
}


function getFontStyle(font: TextFont): string {
  return getCanvasFontStyle(font);
}

async function blobToBase64(url: string): Promise<string> {
  if (!url || !url.startsWith("blob:")) return url ?? "";
  try {
    const res = await fetch(url);
    const blob = await res.blob();
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror   = reject;
      reader.readAsDataURL(blob);
    });
  } catch { return ""; }
}

function adaptivePad(br: number): number {
  return Math.max(14, Math.min(br * 0.75, 32));
}

type DrawingRect   = { startX:number; startY:number; currentX:number; currentY:number } | null;
type SelectionRect = { startX:number; startY:number; currentX:number; currentY:number } | null;

type CanvasOp =
  | { type: "add_card";       card: CanvasCard }
  | { type: "update_card";    id: string; patch: Partial<CanvasCard> }
  | { type: "delete_card";    id: string }
  | { type: "add_image";      image: CanvasImageType }
  | { type: "update_image";   id: string; patch: Partial<CanvasImageType> }
  | { type: "delete_image";   id: string }
  | { type: "add_text";       text: CanvasText }
  | { type: "update_text";    id: string; patch: Partial<CanvasText> }
  | { type: "delete_text";    id: string }
  | { type: "add_gallery";    gallery: CanvasGallery }
  | { type: "update_gallery"; id: string; patch: Partial<CanvasGallery> }
  | { type: "delete_gallery"; id: string }
  | { type: "add_profile";    profile: ProfileCardData }
  | { type: "update_profile"; id: string; patch: Partial<ProfileCardData> }
  | { type: "delete_profile"; id: string }
  | { type: "add_media";          media:      CanvasMedia }
  | { type: "update_media";       id: string; patch: Partial<CanvasMedia> }
  | { type: "delete_media";       id: string }
  | { type: "add_guestbook";      guestbook:  GuestbookCardData }
  | { type: "update_guestbook";   id: string; patch: Partial<GuestbookCardData> }
  | { type: "delete_guestbook";   id: string }
  | { type: "add_social";       social:    SocialCardData }
  | { type: "update_social";    id: string; patch: Partial<SocialCardData> }
  | { type: "delete_social";    id: string }
  | { type: "add_music";        music:     MusicCardData }
  | { type: "update_music";     id: string; patch: Partial<MusicCardData> }
  | { type: "delete_music";     id: string }
  | { type: "add_links";        links:     LinksCardData }
  | { type: "update_links";     id: string; patch: Partial<LinksCardData> }
  | { type: "delete_links";     id: string }
  | { type: "add_stats";        stats:     StatsCardData }
  | { type: "update_stats";     id: string; patch: Partial<StatsCardData> }
  | { type: "delete_stats";     id: string }
  | { type: "set_bg";                    value: string }
  | { type: "set_wallpaper";            value: string }
  | { type: "set_wallpaper_blur";       value: number }
  | { type: "set_wallpaper_brightness"; value: number }
  | { type: "set_wallpaper_vignette";   value: number }
  | { type: "set_space_music";          value: import("@/types").SpaceMusic  | undefined }
  | { type: "set_space_font";           value: import("@/types").SpaceFont   | undefined }
  | { type: "set_space_cursor";         value: SpaceCursor | undefined }
  | { type: "move_elements";   moves: Array<{ id: string; elementType: string; x: number; y: number }> }
  // Shared-widget overlay ops (MY LAND Desktop/Mobile unification) — not yet enqueued anywhere.
  | { type: "update_placement"; widgetType: SharedWidgetKind; id: string; patch: Partial<Placement> }
  | { type: "hide_widget";       widgetType: SharedWidgetKind; id: string }
  | { type: "show_widget";       widgetType: SharedWidgetKind; id: string };

type QueuedOp = { op: CanvasOp; canvas_type: CanvasMode };

// Pure reducer for op replay — does not touch React state.
function reduceOp(els: CanvasElement[], op: CanvasOp): CanvasElement[] {
  switch (op.type) {
    case "add_card":       return [...els, { ...op.card,    elementType: "card"    as const }];
    case "update_card":    return els.map(e => e.elementType==="card"    && e.id===op.id ? { ...e, ...op.patch } : e);
    case "delete_card":    return els.filter(e => !(e.elementType==="card"    && e.id===op.id));
    case "add_image":      return [...els, { ...op.image,   elementType: "image"   as const }];
    case "update_image":   return els.map(e => e.elementType==="image"   && e.id===op.id ? { ...e, ...op.patch } : e);
    case "delete_image":   return els.filter(e => !(e.elementType==="image"   && e.id===op.id));
    case "add_text":       return [...els, { ...op.text,    elementType: "text"    as const }];
    case "update_text":    return els.map(e => e.elementType==="text"    && e.id===op.id ? { ...e, ...op.patch } : e);
    case "delete_text":    return els.filter(e => !(e.elementType==="text"    && e.id===op.id));
    case "add_gallery":    return [...els, { ...op.gallery, elementType: "gallery" as const }];
    case "update_gallery": return els.map(e => e.elementType==="gallery" && e.id===op.id ? { ...e, ...op.patch } : e);
    case "delete_gallery": return els.filter(e => !(e.elementType==="gallery" && e.id===op.id));
    case "add_profile":    return [...els, { ...op.profile, elementType: "profile" as const }];
    case "update_profile": return els.map(e => e.elementType==="profile" && e.id===op.id ? { ...e, ...op.patch } : e);
    case "delete_profile": return els.filter(e => !(e.elementType==="profile" && e.id===op.id));
    case "add_media":          return [...els, { ...op.media,      elementType: "media"     as const }];
    case "update_media":       return els.map(e => e.elementType==="media"     && e.id===op.id ? { ...e, ...op.patch } : e);
    case "delete_media":       return els.filter(e => !(e.elementType==="media"     && e.id===op.id));
    case "add_guestbook":      return els.some(e => e.id === op.guestbook.id) ? els : [...els, { ...op.guestbook, elementType: "guestbook" as const }];
    case "update_guestbook":   return els.map(e => e.elementType==="guestbook"  && e.id===op.id ? { ...e, ...op.patch } : e);
    case "delete_guestbook":   return els.filter(e => !(e.elementType==="guestbook"  && e.id===op.id));
    case "add_social":         return els.some(e => e.id === op.social.id) ? els : [...els, { ...op.social, elementType: "social" as const }];
    case "update_social":      return els.map(e => e.elementType==="social"     && e.id===op.id ? { ...e, ...op.patch } : e);
    case "delete_social":      return els.filter(e => !(e.elementType==="social"     && e.id===op.id));
    case "add_music":          return els.some(e => e.id === op.music.id) ? els : [...els, { ...op.music, elementType: "music" as const }];
    case "update_music":       return els.map(e => e.elementType==="music"      && e.id===op.id ? { ...e, ...op.patch } : e);
    case "delete_music":       return els.filter(e => !(e.elementType==="music"      && e.id===op.id));
    case "add_links":          return els.some(e => e.id === op.links.id) ? els : [...els, { ...op.links, elementType: "links" as const }];
    case "update_links":       return els.map(e => e.elementType==="links"      && e.id===op.id ? { ...e, ...op.patch } : e);
    case "delete_links":       return els.filter(e => !(e.elementType==="links"      && e.id===op.id));
    case "add_stats":          return els.some(e => e.id === op.stats.id) ? els : [...els, { ...op.stats, elementType: "stats" as const }];
    case "update_stats":       return els.map(e => e.elementType==="stats"      && e.id===op.id ? { ...e, ...op.patch } : e);
    case "delete_stats":       return els.filter(e => !(e.elementType==="stats"      && e.id===op.id));
    case "move_elements":      return els.map(e => { const m = op.moves.find(m => m.id===e.id); return m ? { ...e, x: m.x, y: m.y } as CanvasElement : e; });
    default:                return els;
  }
}

// Pure reducer for op replay — folds hide_widget/show_widget ops into a HiddenMap.
function reduceHidden(hidden: HiddenMap, op: CanvasOp): HiddenMap {
  switch (op.type) {
    case "hide_widget": {
      const ids = hidden[op.widgetType] ?? [];
      if (ids.includes(op.id)) return hidden;
      return { ...hidden, [op.widgetType]: [...ids, op.id] };
    }
    case "show_widget": {
      const ids = hidden[op.widgetType];
      if (!ids || !ids.includes(op.id)) return hidden;
      return { ...hidden, [op.widgetType]: ids.filter(id => id !== op.id) };
    }
    default:
      return hidden;
  }
}

// Pure reducer for op replay — folds update_placement ops into a PlacementMap.
function reducePlacements(placements: PlacementMap, op: CanvasOp): PlacementMap {
  if (op.type !== "update_placement") return placements;
  const existing = placements[op.widgetType]?.[op.id];
  const merged: Placement = { ...existing, ...op.patch } as Placement;
  return {
    ...placements,
    [op.widgetType]: { ...placements[op.widgetType], [op.id]: merged },
  };
}

// elementType values that are also valid SharedWidgetKind values (the 7 shared widgets).
const SHARED_ELEMENT_TYPES = new Set<string>([
  "profile", "guestbook", "social", "music", "links", "stats", "gallery",
]);

// Replays a HiddenMap + PlacementMap onto a list of elements: drops shared
// widgets hidden in the current view, and applies per-widget placement
// overrides. Non-shared elements (cards, images, texts, medias, ...) pass through.
function applyHiddenAndPlacements(els: CanvasElement[], hidden: HiddenMap, placements: PlacementMap): CanvasElement[] {
  return els
    .filter(e => {
      if (!SHARED_ELEMENT_TYPES.has(e.elementType)) return true;
      const kind = e.elementType as SharedWidgetKind;
      return !hidden[kind]?.includes(e.id);
    })
    .map(e => {
      if (!SHARED_ELEMENT_TYPES.has(e.elementType)) return e;
      const kind = e.elementType as SharedWidgetKind;
      const placement = placements[kind]?.[e.id];
      return placement ? ({ ...e, ...placement } as CanvasElement) : e;
    });
}

// Splits a flat CanvasElement[] into the per-type arrays mergeMobileState/
// filterHiddenDesktop expect on a CanvasState.
function elementsToStateArrays(elements: CanvasElement[]) {
  return {
    cards:       elements.filter(e => e.elementType === "card")      as CanvasCard[],
    images:      elements.filter(e => e.elementType === "image")     as CanvasImageType[],
    texts:       elements.filter(e => e.elementType === "text")      as CanvasText[],
    galleries:   elements.filter(e => e.elementType === "gallery")   as CanvasGallery[],
    profiles:    elements.filter(e => e.elementType === "profile")   as ProfileCardData[],
    medias:      elements.filter(e => e.elementType === "media")     as CanvasMedia[],
    guestbooks:  elements.filter(e => e.elementType === "guestbook") as GuestbookCardData[],
    socialCards: elements.filter(e => e.elementType === "social")    as SocialCardData[],
    musicCards:  elements.filter(e => e.elementType === "music")     as MusicCardData[],
    linksCards:  elements.filter(e => e.elementType === "links")     as LinksCardData[],
    statsCards:  elements.filter(e => e.elementType === "stats")     as StatsCardData[],
  };
}

// Flattens a CanvasState's per-type arrays back into a CanvasElement[].
function stateArraysToElements(s: CanvasState): CanvasElement[] {
  return [
    ...s.cards.map(c       => ({ ...c, elementType: "card"      as const })),
    ...s.images.map(i      => ({ ...i, elementType: "image"     as const })),
    ...s.texts.map(t       => ({ ...t, elementType: "text"      as const })),
    ...s.galleries.map(g   => ({ ...g, elementType: "gallery"   as const })),
    ...s.profiles.map(p    => ({ ...p, elementType: "profile"   as const })),
    ...s.medias.map(m      => ({ ...m, elementType: "media"     as const })),
    ...s.guestbooks.map(g  => ({ ...g, elementType: "guestbook" as const })),
    ...s.socialCards.map(c => ({ ...c, elementType: "social"    as const })),
    ...s.musicCards.map(c  => ({ ...c, elementType: "music"     as const })),
    ...s.linksCards.map(c  => ({ ...c, elementType: "links"     as const })),
    ...s.statsCards.map(c  => ({ ...c, elementType: "stats"     as const })),
  ];
}

// Maps each "delete_<kind>" op type to its shared-widget kind.
const DELETE_OP_WIDGET_KIND = {
  delete_profile:   "profile",
  delete_guestbook: "guestbook",
  delete_social:    "social",
  delete_music:     "music",
  delete_links:     "links",
  delete_stats:     "stats",
  delete_gallery:   "gallery",
} as const satisfies Record<string, SharedWidgetKind>;

// space_mobile only: an "add_<kind>" op also persists a placement override to
// space_mobile (so the widget keeps the spot it was dropped at on Mobile),
// while the add itself (content + its dropped coords as desktop default) goes to space.
function splitAddOp<T extends { id: string }>(
  addOp: CanvasOp,
  widgetType: SharedWidgetKind,
  item: T,
  mode: CanvasMode,
): QueuedOp[] {
  if (mode !== "space_mobile") return [{ op: addOp, canvas_type: mode }];
  const { placement } = splitPlacementPatch<Record<string, unknown>>(item as unknown as Record<string, unknown>);
  return [
    { op: addOp, canvas_type: "space" },
    { op: { type: "update_placement", widgetType, id: item.id, patch: placement }, canvas_type: "space_mobile" },
  ];
}

// space_mobile only: splits an "update_<kind>" patch into its placement part
// (persisted as update_placement to space_mobile) and its content part
// (persisted as the original op, forced to space).
function splitSharedUpdate(
  op: CanvasOp,
  opType: string,
  id: string,
  patch: Record<string, unknown>,
  widgetType: SharedWidgetKind,
  mode: CanvasMode,
): QueuedOp[] {
  if (mode !== "space_mobile") return [{ op, canvas_type: mode }];

  const { placement, content } = splitPlacementPatch<Record<string, unknown>>(patch);
  const result: QueuedOp[] = [];
  if (Object.keys(content).length > 0) {
    result.push({ op: { type: opType, id, patch: content } as CanvasOp, canvas_type: "space" });
  }
  if (Object.keys(placement).length > 0) {
    result.push({ op: { type: "update_placement", widgetType, id, patch: placement }, canvas_type: "space_mobile" });
  }
  return result.length > 0 ? result : [{ op, canvas_type: "space" }];
}

// Decides which op(s) to persist to canvas_ops for a given local op + canvas mode.
// Local in-memory state is always updated via applyOp(op) with the ORIGINAL op —
// this only changes what gets written to canvas_ops, for the shared-widget overlay
// (see src/lib/mobileMerge.ts). Not yet consumed by the load effect.
function buildPersistedOps(op: CanvasOp, mode: CanvasMode): QueuedOp[] {
  switch (op.type) {
    case "set_space_cursor":
    case "set_space_music":
    case "set_space_font":
      return [{ op, canvas_type: "space" }];

    case "delete_profile":
    case "delete_guestbook":
    case "delete_social":
    case "delete_music":
    case "delete_links":
    case "delete_stats":
    case "delete_gallery": {
      if (!isSpaceCanvas(mode)) return [{ op, canvas_type: mode }];
      return [{ op: { type: "hide_widget", widgetType: DELETE_OP_WIDGET_KIND[op.type], id: op.id }, canvas_type: mode }];
    }

    case "add_profile":   return splitAddOp(op, "profile",   op.profile,   mode);
    case "add_guestbook": return splitAddOp(op, "guestbook", op.guestbook, mode);
    case "add_social":    return splitAddOp(op, "social",    op.social,    mode);
    case "add_music":     return splitAddOp(op, "music",     op.music,     mode);
    case "add_links":     return splitAddOp(op, "links",     op.links,     mode);
    case "add_stats":     return splitAddOp(op, "stats",     op.stats,     mode);
    case "add_gallery":   return splitAddOp(op, "gallery",   op.gallery,   mode);

    case "update_profile":   return splitSharedUpdate(op, op.type, op.id, op.patch as unknown as Record<string, unknown>, "profile",   mode);
    case "update_guestbook": return splitSharedUpdate(op, op.type, op.id, op.patch as unknown as Record<string, unknown>, "guestbook", mode);
    case "update_social":    return splitSharedUpdate(op, op.type, op.id, op.patch as unknown as Record<string, unknown>, "social",    mode);
    case "update_music":     return splitSharedUpdate(op, op.type, op.id, op.patch as unknown as Record<string, unknown>, "music",     mode);
    case "update_links":     return splitSharedUpdate(op, op.type, op.id, op.patch as unknown as Record<string, unknown>, "links",     mode);
    case "update_stats":     return splitSharedUpdate(op, op.type, op.id, op.patch as unknown as Record<string, unknown>, "stats",     mode);
    case "update_gallery":   return splitSharedUpdate(op, op.type, op.id, op.patch as unknown as Record<string, unknown>, "gallery",   mode);

    // space_mobile only: a multi-element move (group drag, or dragging the
    // ProfileCard along with its stacked modules) splits per element — shared
    // widget moves become update_placement ops (so they survive reload via
    // placementsMap), while non-shared elements (cards/images/texts/medias,
    // which are space_mobile's own per-view content) keep moving via move_elements.
    case "move_elements": {
      if (mode !== "space_mobile") return [{ op, canvas_type: mode }];
      const sharedKinds: readonly string[] = SHARED_WIDGET_KINDS;
      const result: QueuedOp[] = [];
      const nonSharedMoves = op.moves.filter(m => {
        if (!sharedKinds.includes(m.elementType)) return true;
        result.push({
          op: { type: "update_placement", widgetType: m.elementType as SharedWidgetKind, id: m.id, patch: { x: m.x, y: m.y } },
          canvas_type: "space_mobile",
        });
        return false;
      });
      if (nonSharedMoves.length > 0) {
        result.push({ op: { ...op, moves: nonSharedMoves }, canvas_type: "space_mobile" });
      }
      return result;
    }

    default:
      return [{ op, canvas_type: mode }];
  }
}

/** Capas: the name of a room widget's row. */
const WIDGET_ROW_NAME: Record<RoomAppId | "player", string> = { wall: "Muro", board: "MyBoard", friends: "Amigos", notes: "Note it", shelf: "Intereses", player: "Reproductor MP3" };

export default function CanvasBoard({
  userHandle = "",
  canEdit = true,
  viewerLoggedIn = false,
  initialState,
  ownerUserId,
  mobileFit,
  phoneEdit: phoneEditProp = false,
}: {
  userHandle?: string;
  canEdit?: boolean;
  viewerLoggedIn?: boolean;
  initialState?: CanvasState;
  ownerUserId?: string;
  /** Phones (public view only): show this crop of the room around the card
   * (mobileFit.ts) instead of the whole room. */
  mobileFit?: Pick<MobileFit, "card">;
  /** Editor de celular (2026-11-23): the owner edits their CARD from a phone —
   * the card fitted above a bottom sheet with the card's inspector; the room
   * is shown (as the phone profile shows it) but never edited here. */
  phoneEdit?: boolean;
}) {
  const phoneEdit = canEdit && phoneEditProp;
  const [wallpaper,            setWallpaper]            = useState("");
  const [wallpaperLoaded,      setWallpaperLoaded]      = useState(true);
  const [wallpaperBlur,        setWallpaperBlur]        = useState(0);
  const [wallpaperBrightness,  setWallpaperBrightness]  = useState(100);
  const [wallpaperVignette,    setWallpaperVignette]    = useState(0);
  const [bgColor,          setBgColor]          = useState("#0a0a0c");
  const [spaceMusic,       setSpaceMusic]       = useState<import("@/types").SpaceMusic | undefined>(undefined);
  const [spaceFont,        setSpaceFont]        = useState<import("@/types").SpaceFont  | undefined>(undefined);
  const [spaceCursor,      setSpaceCursor]      = useState<SpaceCursor | undefined>(undefined);
  const [hiddenMap,        setHiddenMap]        = useState<HiddenMap>({});
  const [placementsMap,    setPlacementsMap]    = useState<PlacementMap>({});
  const [hovLayerKey,      setHovLayerKey]      = useState<string|null>(null);
  const [currentUserId,    setCurrentUserId]    = useState<string | undefined>(undefined);
  const [authResolved,     setAuthResolved]     = useState(false);
  const [elements,      setElements]      = useState<CanvasElement[]>([]);
  // Editor v3 Phase B (D1): ONE source of truth for the canvas selection and
  // for what the inspector edits (editorSelection.ts). `setSelectedIds`
  // keeps the old useState contract, so every selection writer is unchanged;
  // an inspector whose element leaves the selection closes in the same update.
  const editorSel = useEditorSelection();
  const { selectedIds, setSelectedIds } = editorSel;
  const [creatingCard,  setCreatingCard]  = useState(false);
  const [addingText,    setAddingText]    = useState(false);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [drawingRect,   setDrawingRect]   = useState<DrawingRect>(null);
  const [selRect,       setSelRect]       = useState<SelectionRect>(null);
  const [cardMenuId,    setCardMenuId]    = useState<string | null>(null);
  const [cardMenuRect,  setCardMenuRect]  = useState<DOMRect | null>(null);
  const [cardMenuTab,   setCardMenuTab]   = useState<"type"|"style"|"layer">("type");
  const [gbMenuId,      setGbMenuId]      = useState<string | null>(null);
  const [gbMenuRect,    setGbMenuRect]    = useState<DOMRect | null>(null);
  const gbBgFileRef   = useRef<HTMLInputElement>(null);
  const gbBgIdRef     = useRef<string | null>(null);
  const [editingId,     setEditingId]     = useState<string | null>(null);
  const [menuOpen,      setMenuOpen]      = useState(false);
  const [isLoading,     setIsLoading]     = useState(false);
  const [publishState,  setPublishState]  = useState<PublishState>("idle");
  // Bug fix (2026-09-30): "space" is the canvas [handle]/page.tsx actually
  // publishes (queried by `type="space"`) and the only one `publishSpace`/
  // `isSpaceCanvas` treat as editable/publishable ("Mobile View editing is
  // retired — 'space' is the only editable composition now", see
  // switchMode() below) — i.e. it IS MyLand. `"home"` is a real, separate,
  // separate canvas, but it was never meant to be the canvas /dashboard
  // lands on. It only looked that way while the Analytics tab defaulted to
  // covering the screen on mount regardless of which canvas sat underneath
  // it — removing that overlay (Product closeout phase) surfaced the fact
  // that the default canvasMode was never actually switched to "space" on
  // load, so owners opening /dashboard landed on "home" (a canvas nothing
  // publishes or ever presents as MyLand) instead of their real profile.
  const [canvasMode,    setCanvasMode]    = useState<CanvasMode>("space");

  const cards        = useMemo(() => elements.filter(e => e.elementType === "card")        as (CanvasCard        & { elementType: "card" })[], [elements]);
  const images       = useMemo(() => elements.filter(e => e.elementType === "image")       as (CanvasImageType   & { elementType: "image" })[], [elements]);
  const texts        = useMemo(() => elements.filter(e => e.elementType === "text")        as (CanvasText        & { elementType: "text" })[], [elements]);
  const galleries    = useMemo(() => elements.filter(e => e.elementType === "gallery")     as (CanvasGallery     & { elementType: "gallery" })[], [elements]);
  const profiles     = useMemo(() => elements.filter(e => e.elementType === "profile")     as (ProfileCardData   & { elementType: "profile" })[], [elements]);
  const medias       = useMemo(() => elements.filter(e => e.elementType === "media")       as (CanvasMedia       & { elementType: "media" })[], [elements]);
  const guestbooks   = useMemo(() => elements.filter(e => e.elementType === "guestbook")   as (GuestbookCardData & { elementType: "guestbook" })[], [elements]);
  const socialCards  = useMemo(() => elements.filter(e => e.elementType === "social")      as (SocialCardData    & { elementType: "social" })[], [elements]);
  const musicCards   = useMemo(() => elements.filter(e => e.elementType === "music")       as (MusicCardData     & { elementType: "music" })[], [elements]);
  const linksCards   = useMemo(() => elements.filter(e => e.elementType === "links")       as (LinksCardData     & { elementType: "links" })[], [elements]);
  const statsCards   = useMemo(() => elements.filter(e => e.elementType === "stats")       as (StatsCardData     & { elementType: "stats" })[], [elements]);

  const trashRef          = useRef<HTMLDivElement>(null);
  /** The canvas mode whose load finished completely (see the ensure-card effect). */
  const fullyLoadedModeRef = useRef<string | null>(null);
  const canvasWrapperRef  = useRef<HTMLDivElement>(null);
  const cardDivRefs    = useRef<Record<string, HTMLDivElement | null>>({});
  const bgImageRef     = useRef<HTMLInputElement>(null);
  const bgCardId       = useRef<string | null>(null);
  const wallpaperRef   = useRef<HTMLInputElement>(null);
  const imageRef       = useRef<HTMLInputElement>(null);
  const [boardImagePick, setBoardImagePick] = useState(false);
  const spaceFontRef   = useRef<HTMLInputElement>(null);
  const spaceMusicRef  = useRef<HTMLInputElement>(null);
  const spaceCursorRef = useRef<HTMLInputElement>(null);
  const spaceAudioRef       = useRef<HTMLAudioElement>(null);
  const globalSaveTimerRef  = useRef<ReturnType<typeof setTimeout> | null>(null);
  const zCounter       = useRef(10);
  const textElRefs     = useRef<Record<string, HTMLDivElement | null>>({});
  const imgElRefs      = useRef<Map<string, HTMLDivElement>>(new Map());
  const selChangedRef  = useRef(false);
  // ── Keyboard / clipboard / drag ──────────────────────────────────────────────
  const internalClipboard = useRef<CanvasElement[]>([]);
  // Editor v3 Phase C (D3): the global undo / redo history (editorHistory.ts)
  // — replaces the old Array<() => void> undo stack (add / delete only).
  // Every write is recorded from enqueueOp; one gesture = one entry.
  const historyRef        = useRef<EditorHistory | null>(null);
  if (!historyRef.current) historyRef.current = createEditorHistory();
  /** State at the start of the current pointer / nudge gesture: the "before"
   * of writes that only happen at its end (a drag persists on mouseup, after
   * the live setElements already moved the element). */
  const gestureBaselineRef = useRef<{ elements: CanvasElement[]; room: Record<string, unknown> } | null>(null);
  /** Room settings by their set_* op type (the "before" of a set_* write). */
  const roomRef           = useRef<Record<string, unknown>>({});
  /** False until the user's first pointer / key interaction: load-time
   * writes are never undo steps. */
  const historyArmedRef   = useRef(false);
  /** True while a focusout is being dispatched (a field committing on blur). */
  const blurCommitRef     = useRef(false);
  /** When the last undo / redo was applied (Phase D: topbar buttons). */
  const lastHistoryApplyRef = useRef(0);
  const lastMousePosRef   = useRef({ x: 0, y: 0 });
  const dragCounterRef    = useRef(0);
  // Live refs updated each render so [] effects always see current values
  const elementsRef       = useRef(elements);
  const selIdsRef         = useRef(selectedIds);
  const canInteractRef    = useRef(false);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const enqueueOpRef      = useRef<(op: any, opts?: { record?: boolean }) => void>(() => {});
  const canvasIdRef       = useRef<string | null>(null);
  const savingRef         = useRef(false);
  const lastSavedStateRef = useRef<CanvasState | null>(null);
  // The room's last published snapshot (publishedState.ts): kept on every
  // save of the "space" row so visitors only ever see what was published.
  const publishedRef = useRef<CanvasState | null>(null);
  // Auto-publish (2026-11-25): every edit goes live ~2.5 s after the last one.
  // editCount restarts the wait on each edit; dirtyRef catches edits made while
  // a publish is in flight (they go out in the next one).
  const [editCount, setEditCount] = useState(0);
  const dirtyRef = useRef(false);
  const publishingRef = useRef(false);
  const firstPublishTrackedRef = useRef(false);
  const publishSpaceRef = useRef<() => Promise<void>>(async () => {});
  // ── Mode switching ───────────────────────────────────────────────────────────
  const canvasModeRef  = useRef<CanvasMode>("space");
  // ── Ops queue ────────────────────────────────────────────────────────────────
  const hasLoadedRef       = useRef(false);
  const sessionIdRef       = useRef(0);
  const userInteractedRef  = useRef(false);
  const opsQueueRef  = useRef<QueuedOp[]>([]);
  const flushingRef  = useRef(false);
  // Ops go out in batches (2026-11-27: one insert per edit — every step of a
  // slider — plus a count after each one brought the database down under a
  // traffic spike). A flush waits for a short pause in the edits (or 2 s at
  // most); leaving the page or hiding the tab sends what is left right away.
  const flushTimerRef = useRef<number | null>(null);
  // Saves refused in a row, and when the next try may go (saveRetry.ts): of the changes, and of what visitors see.
  const flushFailsRef = useRef(0), flushAfterRef = useRef(0), publishFailsRef = useRef(0);
  const flushFirstAtRef = useRef(0);
  const opsSinceCompactRef = useRef(0);
  // The latest flushOps (it compacts from the CURRENT elements: an old closure
  // would save an old room).
  const flushOpsRef = useRef<() => Promise<void>>(async () => {});
  const clientIdRef       = useRef(crypto.randomUUID());
  const firstEditRef = useRef(false); // fires analytics.canvasEdit once per session

  // ── Viewport size — the editor's canvas is bound to the real viewport
  // (Stage 3B.4-C), not a fixed logical document. Reactive to resize so
  // width/height limits stay correct without a reload. space_mobile keeps
  // its own fixed logical size (MOBILE_CANVAS_W / CANVAS_H) untouched.
  const [viewportW, setViewportW] = useState(typeof window !== "undefined" ? window.innerWidth  : 1920);
  const [viewportH, setViewportH] = useState(typeof window !== "undefined" ? window.innerHeight : 1080);
  useEffect(() => {
    const onResize = () => { setViewportW(window.innerWidth); setViewportH(window.innerHeight); };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const isMobile     = useIsMobile();
  const isReadOnly   = !canEdit;
  // Block pointer interactions on touch-only devices — drag/resize/rotate require mouse
  // MyLand OS (Etapa 2): on a computer the owner lands on Inicio (the room as visitors see it, the menu bar and the
  // Dock) when the card is finished; Editar (the Dock, ⌘E) opens the editor and "‹ Inicio" goes back. In Inicio
  // nothing on the canvas can be grabbed.
  const deskShell = canEdit && !phoneEdit && !mobileFit;
  const [deskHome, setDeskHome] = useState(false);
  const canInteract  = canEdit && !isMobile && !phoneEdit && !deskHome;
  const [isDragOver,  setIsDragOver]  = useState(false);

  // Mobile canvas uses a fixed 390px logical width; desktop uses the live viewport width
  const effectiveW = canvasMode === "space_mobile" ? MOBILE_CANVAS_W : viewportW;
  // Mobile canvas keeps its own fixed logical height (matches MOBILE_CANVAS_H); desktop
  // is bound to the live viewport height — no more scrolling past a fixed CANVAS_H.
  const effectiveH = canvasMode === "space_mobile" ? CANVAS_H : viewportH;

  // ── Public view: one screen, never a scroll (2026-10-27) ──
  // Desktop: the card centered under the bar, at real size unless it doesn't
  // fit, with the room around it as the owner placed it (roomBounds.ts).
  // Phones: the card alone, filling the screen (mobileFit.ts). Measured after mount —
  // the server can't know the screen and a hydrated style keeps the server's
  // values — so the view stays hidden until then.
  const [viewerScreen, setViewerScreen] = useState<{ w: number; h: number } | null>(null);
  useEffect(() => {
    if (canEdit && !phoneEdit) return;
    // Editor de celular: the on-screen keyboard shrinks innerHeight — keep the
    // layout (card + sheet) where it was while a field is being typed in.
    const typing = () => { const a = document.activeElement as HTMLElement | null; return !!a && (a.tagName === "INPUT" || a.tagName === "TEXTAREA" || a.isContentEditable); };
    const measure = () => setViewerScreen(prev => (phoneEdit && prev && prev.w === window.innerWidth && window.innerHeight < prev.h && typing())
      ? prev : { w: window.innerWidth, h: window.innerHeight });
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [canEdit, phoneEdit]);
  // Phones: the card as it is really drawn there (its content may need more
  // than the stored h) — measured, so nothing of it or its stickers is cut.
  const [mobileCardH, setMobileCardH] = useState<number | null>(null);
  const measureCard = !!mobileFit || phoneEdit;
  const cardCountForMeasure = elements.filter(e => e.elementType === "profile").length;
  useEffect(() => {
    if (!measureCard || !viewerScreen) return;
    const el = canvasWrapperRef.current?.querySelector<HTMLElement>("[data-profile-card]");
    if (!el) { setMobileCardH(-1); return; }
    const read = () => setMobileCardH(el.offsetHeight);
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, [measureCard, viewerScreen, cardCountForMeasure]);
  // Editor de celular: no text selection / callouts on a long press, no page
  // zoom or bounce while dragging on the card (editor.css, html[data-phone-edit]).
  useEffect(() => {
    if (!phoneEdit) return;
    const html = document.documentElement;
    html.setAttribute("data-phone-edit", "");
    return () => html.removeAttribute("data-phone-edit");
  }, [phoneEdit]);
  // Editor de celular: a first-visit tip (once per browser).
  const [phoneTip, setPhoneTip] = useState(false);
  useEffect(() => {
    if (!phoneEdit) return;
    try { if (!localStorage.getItem(PHONE_TIP_KEY)) setPhoneTip(true); } catch { /* storage blocked: no tip */ }
  }, [phoneEdit]);
  const closePhoneTip = useCallback((how: "done" | "skip") => {
    setPhoneTip(t => {
      if (t) { try { localStorage.setItem(PHONE_TIP_KEY, "1"); } catch { /* ignore */ } track(how === "done" ? "tour_done" : "tour_skip", { phone: true }); }
      return false;
    });
  }, []);
  // Editor de celular: the sheet (expanded / collapsed to its bar).
  const [phoneSheetOpen, setPhoneSheetOpen] = useState(false);
  // MyLand OS (Etapa 3a) — el Estudio: el espacio elegido arriba (Card · Muro · Sala), la ventana abierta (null = el
  // Dock) y la parte tocada una vez (su pastilla). «Ajustes finos ⤢» sigue siendo la hoja completa (phoneSheetOpen).
  const [studioScope, setStudioScope] = useState<StudioScope>("card");
  /** Insignias e Invitar (2026-12-29): qué ventana está abierta. */
  const [badgesOpen, setBadgesOpen] = useState<BadgesOpen>(null);
  const [badgesTall, setBadgesTall] = useState(false);
  const [studioWin, setStudioWin] = useState<StudioWin | null>(null);
  const [studioSel, setStudioSel] = useState<ObjectId | null>(null);
  const studioSelRef = useRef<ObjectId | null>(null);
  studioSelRef.current = studioSel;
  const studioWinRef = useRef<StudioWin | null>(null);
  studioWinRef.current = studioWin;
  const [studioSelRect, setStudioSelRect] = useState<PillRect | null>(null);
  const [whichItems, setWhichItems] = useState<WhichItem[] | null>(null);
  const studioHoldFiredRef = useRef(false);
  // Estudio Pro abierto desde la Sala (Mascotas / Versiones) en su pestaña.
  const [proTab, setProTab] = useState<"mascota" | "salas" | undefined>(undefined);
  // Vista previa (2026-11-23, pedido del usuario): the card as visitors see it
  // — no bar, no sheet, no zoom; the card behaves like on the profile.
  // Celular (2026-11-26): three tabs — Inicio (the room as visitors see it,
  // the old "vista previa"), Explorar and Editar (the card editor).
  const [phoneTab, setPhoneTab] = useState<PhoneTab>("editar");
  const phonePreview = phoneEdit && phoneTab !== "editar";
  useEffect(() => { if (phoneTab !== "pro") setProTab(undefined); }, [phoneTab]);
  // The tabs live in the browser's history too (2026-11-26): the phone's back
  // gesture / button goes from Editar or Explorar back to Inicio instead of
  // leaving myLand.
  const phoneTabRef = useRef<PhoneTab>("editar");
  phoneTabRef.current = phoneTab;
  const goPhoneTab = useCallback((t: PhoneTab) => {
    if (t === phoneTabRef.current) return;
    try {
      const st = window.history.state as { mlTab?: PhoneTab } | null;
      if (t === "inicio") { if (st?.mlTab) { window.history.back(); return; } }
      else if (st?.mlTab) window.history.replaceState({ ...st, mlTab: t }, "");
      else window.history.pushState({ ...(st ?? {}), mlTab: t }, "");
    } catch { /* history blocked: the tabs still work */ }
    setPhoneTab(t);
  }, []);
  useEffect(() => {
    if (!phoneEdit) return;
    const onPop = (e: PopStateEvent) => setPhoneTab((e.state as { mlTab?: PhoneTab } | null)?.mlTab ?? "inicio");
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [phoneEdit]);
  const setPhonePreview = useCallback((v: boolean) => goPhoneTab(v ? "inicio" : "editar"), [goPhoneTab]);
  // Crash probe crumbs (src/lib/crashProbe.ts): what was on screen if Safari kills the page.
  useEffect(() => { if (phoneEdit) crumb(`tab:${phoneTab}`); }, [phoneEdit, phoneTab]);
  useEffect(() => { if (phoneEdit) crumb(phoneSheetOpen ? "sheet:open" : "sheet:closed"); }, [phoneEdit, phoneSheetOpen]);
  // Explorar (2026-11-26): the panel that replaced the favorites bar.
  const [exploreOpen, setExploreOpen] = useState(false);
  // Feed (2026-11-28): its own panel next to Explorar (only one open at a time).
  const [feedOpen, setFeedOpen] = useState(false);
  // De visita (compu, con cuenta) abren Social, la misma ventana que en la sala propia (2026-12-31): `visitView` queda para un muro.
  const [visitView, setVisitView] = useState<SocialView | null>(null);
  const toggleExplore = useCallback(() => { showWall(null); setVisitView(null); setFeedOpen(false); setExploreOpen(o => !o); }, []);
  const toggleFeed = useCallback(() => { showWall(null); setVisitView(null); setExploreOpen(false); setFeedOpen(o => !o); }, []);
  // La sala a 30 dibujos por segundo, todo junto (roomPace.ts).
  useEffect(() => startRoomPace(), []);
  // The notch / status bar (env(safe-area-inset-top)): the top bar grows by it.
  const [safeTop, setSafeTop] = useState(0);
  useEffect(() => {
    if (!phoneEdit) return;
    const probe = document.createElement("div");
    probe.style.cssText = "position:fixed;top:0;left:0;width:0;visibility:hidden;pointer-events:none;height:env(safe-area-inset-top,0px)";
    document.body.appendChild(probe);
    const read = () => setSafeTop(Math.round(probe.getBoundingClientRect().height));
    read();
    window.addEventListener("resize", read);
    return () => { window.removeEventListener("resize", read); probe.remove(); };
  }, [phoneEdit]);
  // Inicio / Explorar: room for the bell on top (Inicio also fits the card above
  // its Copiar link / Compartir pills and the tabs, so nothing covers it).
  const phoneBarH = phonePreview ? safeTop + 64 : PHONE_BAR_H + safeTop;
  // Editor de celular — zoom (2026-11-23, pedido del usuario): null = the
  // whole card; else a point of the room (cx, cy) shown k times bigger than
  // the whole-card fit. Set by tapping a part (auto) or by − / +.
  const [phoneZoom, setPhoneZoom] = useState<{ cx: number; cy: number; k: number } | null>(null);
  const phoneFitRef = useRef<{ s: number; areaH: number; vw: number } | null>(null);
  const phoneScreenH = viewerScreen?.h ?? viewportH;
  const phoneSheetH = !phoneEdit ? 0 : badgesOpen === "badges" ? badgesSheetH(badgesTall, phoneScreenH) : phonePreview ? PHONE_DOCK_H + 70 : phoneSheetOpen ? Math.round(Math.max(240, Math.min(phoneScreenH * 0.52, phoneScreenH - phoneBarH - 230))) : studioWin ? studioWinHeight(!!studioWin.tall, phoneScreenH) : STUDIO_DOCK_H;
  const viewFit = phoneEdit ? (() => {
    // Editor de celular: the card (and its stickers) fitted between the top
    // bar and the sheet — the same geometry the phone profile uses.
    const vw = viewerScreen?.w ?? viewportW, vh = viewerScreen?.h ?? viewportH;
    const card = elements.find(e => e.elementType === "profile" && e.isPublic) as ProfileCardData | undefined;
    const areaH = Math.max(120, vh - phoneBarH - phoneSheetH);
    const rect = card ? cardViewRect(card, mobileCardH && mobileCardH > 0 ? mobileCardH : card.h) : { x: 0, y: 0, w: vw, h: vh };
    const fit = mobileView(vw, areaH, rect);
    const s0 = Math.min(fit.s, 1.25);
    phoneFitRef.current = { s: s0, areaH, vw };
    // Zoomed: the point stays inside the card, so the view never wanders off it.
    const z = phoneZoom && card && !phonePreview ? {
      k: phoneZoom.k,
      cx: Math.max(card.x, Math.min(card.x + card.w, phoneZoom.cx)),
      cy: Math.max(card.y, Math.min(card.y + (mobileCardH && mobileCardH > 0 ? mobileCardH : card.h), phoneZoom.cy)),
    } : null;
    const s = z ? s0 * z.k : s0;
    const cx = z ? z.cx : rect.x + rect.w / 2, cy = z ? z.cy : rect.y + rect.h / 2;
    const tx = vw / 2 - cx * s, ty = phoneBarH + areaH / 2 - cy * s;
    let roomW = vw, roomH = vh;
    for (const e of elements) {
      const b = e as { x: number; y: number; w?: number; h?: number };
      roomW = Math.max(roomW, b.x + (b.w ?? 200));
      roomH = Math.max(roomH, b.y + (b.h ?? 200));
    }
    return { ready: !!viewerScreen && (!card || mobileCardH != null), vw, vh, s, tx, ty, roomW, roomH };
  })() : !canEdit ? (() => {
    const vw = viewerScreen?.w ?? 1440, vh = viewerScreen?.h ?? 900;
    const card = elements.find(e => e.elementType === "profile" && e.isPublic) as ProfileCardData | undefined;
    // Notas removed (2026-11-25): the card alone is framed.
    const withNote = <R extends { x: number; y: number; w: number; h: number }>(r: R): R => r;
    const fit = mobileFit
      ? mobileView(vw, vh, withNote(card && mobileCardH && mobileCardH > 0 ? cardViewRect(card, mobileCardH) : mobileFit.card))
      // No top bar on the public profile any more (the pill floats): the whole height is the room's.
      : desktopViewFit(vw, vh, card ? withNote({ x: card.x, y: card.y, w: card.w, h: card.h }) : null, 0);
    // The wrapper holds every element (it is never scrolled, only moved).
    let roomW = vw, roomH = vh;
    for (const e of elements) {
      const b = e as { x: number; y: number; w?: number; h?: number };
      roomW = Math.max(roomW, b.x + (b.w ?? 200));
      roomH = Math.max(roomH, b.y + (b.h ?? 200));
    }
    return { ready: !!viewerScreen && (!mobileFit || mobileCardH != null), vw, vh, ...fit, roomW, roomH };
  })() : null;
  // Public view: the wallpaper follows the room (where the owner placed things
  // over it in the editor), not the viewer's screen corner — so the part of it
  // behind the card is the same on a phone and on any computer. Needs the
  // image's own size to scale it with the view.
  const [wallpaperSize, setWallpaperSize] = useState<{ w: number; h: number } | null>(null);
  useEffect(() => {
    if ((canEdit && !phoneEdit) || !wallpaper) { setWallpaperSize(null); return; }
    let live = true;
    const im = new Image();
    im.onload = () => { if (live && im.naturalWidth > 0) setWallpaperSize({ w: im.naturalWidth, h: im.naturalHeight }); };
    im.src = wallpaper;
    return () => { live = false; };
  }, [canEdit, phoneEdit, wallpaper]);
  // The effective canvas width for edit mode and animation center calculations
  const viewerW = viewFit ? viewFit.roomW : effectiveW;

  // Live ref assignments — always current by the time any event handler fires
  elementsRef.current    = elements;
  selIdsRef.current      = selectedIds;
  canInteractRef.current = canInteract;

  // Performance debug — enable in browser: window.__MNEMO_DEBUG_PERF = true
  const _perfRenderCount = useRef(0);
  _perfRenderCount.current++;
  if (process.env.NODE_ENV !== "production") {
    trackRender("CanvasBoard", { elements: elements.length, selectedIds: selectedIds.size });
  }

  function toCanvasCoords(clientX: number, clientY: number) {
    const rect = canvasWrapperRef.current?.getBoundingClientRect();
    if (!rect) return { x: clientX, y: clientY };
    return {
      x: clientX - rect.left,
      y: clientY - rect.top + (canvasWrapperRef.current?.parentElement?.scrollTop ?? 0),
    };
  }

  function viewCenter() {
    return { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  }

  function clampToViewport(x: number, y: number, w: number, h: number) {
    return clampPositionToBounds({ x, y, w, h }, { w: effectiveW, h: effectiveH, topOffset: 0 });
  }

  // ── Inspector (menu redesign Phase 2 → Editor v3 Phase B) ─────────────────
  // What the inspector edits lives in the editor selection (editorSel.target,
  // editorSelection.ts); EditorHost mounts it (below, portaled to <body>).
  // The canvas VIEW offset and the FAB shift are decided here. Phase B only
  // opens it for the ProfileCard.
  const inspectorCardId = profileTargetId(editorSel.target);
  const inspectorCardIdRef = useRef<string | null>(null);
  inspectorCardIdRef.current = inspectorCardId;
  const { openProfile, openRoom, openLayers, openSearch, openComments, openElement, closeInspector, setObject: setInspectorObject } = editorSel;
  /** Editor v3 Phase G: the element (card, text, image, Music) any inspector
   * is editing — focus / collapse / view-freeze logic is the same for all. */
  const inspectorTargetElId = targetId(editorSel.target);
  const inspectorTargetElIdRef = useRef<string | null>(null);
  inspectorTargetElIdRef.current = inspectorTargetElId;
  /** Any inspector (the card's or "Tu sala") is open — F6 / Esc layering. */
  const inspectorOpenRef = useRef(false);
  inspectorOpenRef.current = !!editorSel.target;
  // 2.4.11: the bottom sheet collapses to a bar (the dock never does) when
  // focus goes to the canvas and the sheet would hide it — "card": focus on
  // the canvas / card while the sheet covers the card; "focus": a focused
  // element inside the canvas (a Music play button, a link…) under the
  // sheet. Focus entering the inspector clears it (review B-A11y-1: a stale
  // request collapsed the sheet under the field being edited). Only
  // "expand" / focus back in the inspector reopen it.
  const [inspectorCollapseReq, setInspectorCollapseReq] = useState<false | "card" | "focus">(false);
  const focusInspectorTitle = useCallback(() => {
    requestAnimationFrame(() => document.getElementById(INSPECTOR_TITLE_ID)?.focus({ preventScroll: true }));
  }, []);
  const expandInspector = useCallback(() => {
    setInspectorCollapseReq(false);
    focusInspectorTitle();
  }, [focusInspectorTitle]);
  const inspectorCollapsedRef = useRef(false);
  const expandInspectorRef = useRef(expandInspector);
  expandInspectorRef.current = expandInspector;
  // "Editar": opens the inspector, or — already open — expands it / moves
  // focus to its h2. Never closes it. Stable (ProfileCard's memo comparator
  // does not look at callbacks).
  const handleEditActivate = useCallback((cardId: string) => {
    if (inspectorCardIdRef.current !== cardId) {
      setInspectorCollapseReq(false);
      // The gear is on the card even when it is not selected: select it first
      // (the menu only opens for the selection).
      setSelectedIds(new Set([cardId]));
      openProfile(cardId);
      return;
    }
    if (inspectorCollapsedRef.current) { expandInspectorRef.current(); return; }
    // Engranaje (2026-11-28, pedido del usuario): the card's gear opens AND closes its menu.
    closeInspector();
  }, [openProfile, closeInspector]);
  // Phase G: "Editar" of a free text / image / Music — same contract as the
  // card's (opens; already open → expands / focuses the h2; never closes).
  const handleElementEdit = useCallback((kind: ElementTargetKind, id: string) => {
    if (inspectorTargetElIdRef.current !== id) {
      setInspectorCollapseReq(false);
      openElement(kind, id);
      return;
    }
    if (inspectorCollapsedRef.current) { expandInspectorRef.current(); return; }
    document.getElementById(INSPECTOR_TITLE_ID)?.focus({ preventScroll: true });
  }, [openElement]);
  const handleInspectorClose = useCallback(() => {
    setInspectorCollapseReq(false);
    closeInspector();
  }, [closeInspector]);
  // Render-time facts of the open card (Links fit verdict, views), reported
  // by ProfileCard — the host never recomputes the composition.
  const [profileFacts, setProfileFacts] = useState<{ id: string; facts: ProfileEditorFacts } | null>(null);
  const handleEditorFacts = useCallback((cardId: string, facts: ProfileEditorFacts) => {
    setProfileFacts(p => p && p.id === cardId && p.facts.linksFits === facts.linksFits && p.facts.viewCount === facts.viewCount
      ? p : { id: cardId, facts });
  }, []);
  // (The inspector closes when its card leaves the selection inside the
  // selection reducer itself — no effect, no render with a stale inspector.)
  useEffect(() => {
    if (!inspectorTargetElId) return;
    const onFocusIn = (e: FocusEvent) => {
      const t = e.target as HTMLElement | null;
      const wrapper = canvasWrapperRef.current;
      // Closure B-A11y: the collapsed bar lives inside the aside too —
      // focusing it must NOT expand the sheet (the bar would unmount under
      // the focus); only activating it does (onExpand).
      if (t?.id === INSPECTOR_EXPAND_ID) return;
      if (t?.closest?.('aside[aria-label="Inspector"]')) { setInspectorCollapseReq(false); return; }
      // A11y r2: focus anywhere INSIDE the canvas (wrapper, "Editar", a
      // toolbar, a link in a card) counts — the sheet must not cover it.
      if (!t || !wrapper?.contains(t)) return;
      const sheetH = appliedViewRef.current?.sheetH ?? 0;
      const underSheet = t !== wrapper && sheetH > 0 && t.getBoundingClientRect().bottom > window.innerHeight - sheetH;
      setInspectorCollapseReq(underSheet ? "focus" : "card");
    };
    document.addEventListener("focusin", onFocusIn);
    return () => document.removeEventListener("focusin", onFocusIn);
  }, [inspectorTargetElId]);

  const inspectorEnabled = canEdit;
  // space_mobile edits a fixed 390px logical canvas (legacy, untouched): the
  // inspector opens there too, but never moves that canvas.
  const viewOffsetEnabled = canEdit && canvasMode !== "space_mobile" && !phoneEdit;
  const inspLayout = inspectorLayout({
    viewportW, inspectorW: UIT.ui.size.inspectorW, sheetBreakpoint: UIT.ui.breakpoint.inspectorSheet,
  });
  // Editor v3 Phase D: the editor shell — the glass topbar (whenever the
  // owner edits the canvas) and the tool rail (wide viewports only: the
  // narrow layout of the design has none, the "+" stays a floating button).
  const editorShell = canEdit;
  const railShown = editorShell && canInteract && inspLayout.mode === "dock";
  /** MyLand OS (Etapa 3b): the computer's editor — menu bar, «Mi card» on the left, folder tabs, Dock. It replaces
   * the tool rail and the topbar capsules (same functions: deskStudio.ts › DESK_RELOCATION). */
  const deskStudio = railShown;
  // «Mi card» fija a la izquierda en la compu ancha; con ✕ se guarda (vuelve desde el Dock o Ventana › Mi card).
  const [deskFilesHidden, setDeskFilesHidden] = useState(false);
  const deskFilesPinned = deskStudio && !deskFilesHidden && deskFilesSpace(viewportW) > 0;
  const [deskFilesOpen, setDeskFilesOpen] = useState(false);
  const deskFilesSearchRef = useRef<HTMLInputElement>(null);
  const [deskCtx, setDeskCtx] = useState<{ x: number; y: number; title: string; items: DeskMenuEntry[]; run: (a: DeskMenuAction) => void } | null>(null);
  const railW = deskFilesPinned ? deskFilesSpace(viewportW) : 0;
  /** "Tu sala" (target kind "room") is open. */
  const roomOpen = editorSel.target?.kind === "room";
  /** Editor v3 Phase E: Capas (the Layers panel) is open. */
  const layersOpen = editorSel.target?.kind === "layers";
  // Compartir tu card (2026-11-04): story image / video (ShareCardDialog).
  const [shareOpen, setShareOpen] = useState(false);
  const shareReturnRef = useRef<HTMLElement | null>(null);
  function openShare() {
    shareReturnRef.current = document.activeElement as HTMLElement | null;
    // The card at rest: no selection ring, no inspector over it.
    if (canEdit) { setSelectedIds(new Set()); closeInspector(); }
    setShareOpen(true);
  }
  const searchOpen = editorSel.target?.kind === "search";
  // Muro (2026-11-25): the card turns to its wall (the button / tab on the
  // card, a sideways swipe on a phone, or ?muro=1), and "tu celular" (the mini
  // card at the bottom-left: Feed, Mi muro, Avisos).
  const [wallOpen, setWallOpen] = useState(false);
  const [wallClosing, setWallClosing] = useState(false);
  const [wallTab, setWallTab] = useState<"wall" | "resources" | "settings">("wall");
  // Widgets en la sala (2026-12-21): «Abrir» opens that app (big) on the back of the card.
  const [wallApp, setWallApp] = useState<PocketApp | undefined>(undefined);
  /** Each openWall: a new number, so an open phone goes to the asked app again (Personalizar from the editor). */
  const [wallNonce, setWallNonce] = useState(0);
  /** Pocket OS (2026-12-14): Avisos live in Social (phone: Social's screen; computer: Social's window). */
  const [noticesOn, setNoticesOn] = useState(false);
  const noticesRef = useRef<(() => void) | null>(null);
  const wallOwnerId = canEdit ? currentUserId : ownerUserId;
  const wallCount = useCommentCount(wallOwnerId || undefined);
  const unreadActivity = useUnreadActivity(canEdit && (phoneEdit || !mobileFit));
  const openWall = useCallback((tab: "wall" | "resources" | "settings" = "wall", app?: PocketApp) => { setWallTab(tab); setWallApp(app); setWallNonce(n => n + 1); setWallClosing(false); setWallOpen(true); }, []);
  const toggleWall = useCallback(() => { if (wallOpen) setWallClosing(true); else openWall(); }, [wallOpen, openWall]);
  useEffect(() => { if (wallOpen) { crumb("wall"); track("wall_flip", { own: !!canEdit, tab: wallTab }); } }, [wallOpen]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (shareOpen) crumb("share"); }, [shareOpen]);
  // Retención (visitTrail): which editor panel is open (room, layers, image, text…).
  useEffect(() => { const k = editorSel.target?.kind; if (k && k !== "profile") crumb(`panel:${k}`); }, [editorSel.target?.kind]); // eslint-disable-line react-hooks/exhaustive-deps
  // Explorar recuerda dónde estabas (2026-11-28): a card opened from Explorar
  // opens with Explorar still there on a computer (phones show the profile).
  // Con cuenta no: Social a pantalla completa taparía la card que se vino a ver (Explorar se abre donde estaba igual).
  useEffect(() => { if (!canEdit && !mobileFit && authResolved && !currentUserId && takeExploreReopen()) setExploreOpen(true); }, [authResolved]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (exploreOpen) { crumb("explore"); track("explore_open", { own: !!canEdit, phone: !!phoneEdit }); } }, [exploreOpen]); // eslint-disable-line react-hooks/exhaustive-deps
  /** Muro v2: the editor's Tarjeta › Muro part is open — the card shows its back while you edit it. */
  const editingObject = canEdit && !phonePreview && editorSel.target?.kind === "profile" ? editorSel.target.objectId : null;
  /** Muro v3: a part of the Muro tab is open (Botón lives on the front; the rest show the back). */
  const commentsStyleOpen = false;
  const inspectorProfile = inspectorCardId && inspectorEnabled
    ? elements.find(el => el.elementType === "profile" && el.id === inspectorCardId) as ProfileCardData | undefined
    : undefined;
  const sheetMode = inspLayout.mode === "sheet";
  // Phase G: a text / image / Music inspector (only a rendered, editable one).
  const inspectorElTarget = elementTarget(editorSel.target);
  const inspectorElement = inspectorElTarget && inspectorEnabled && canInteract
    ? elements.find(el => el.id === inspectorElTarget.id && el.elementType === inspectorElTarget.kind)
    : undefined;
  // The box the view offset keeps visible: the card, or the element (a free
  // text has no stored size — its last rendered box, like its chrome).
  const inspectorBox: { x: number; y: number; w: number; h: number } | undefined = inspectorProfile
    ?? (inspectorElement
      ? (inspectorElement.elementType === "text" ? textChromeBox(inspectorElement) : inspectorElement as { x: number; y: number; w: number; h: number })
      : undefined);
  // Dock: translate LEFT (dx) so the card is centered beside the inspector.
  // Sheet (narrow): the sheet sits BELOW the card, never over it — as tall
  // as the room under the card allows — and the canvas moves UP (dy).
  const elementOffsetRef = useRef<{ key: string; d: number } | null>(null);
  // (Declared before computedView: the element offset reads them.)
  const [viewGesture, setViewGesture] = useState(false);
  const appliedViewRef = useRef<{ dx: number; dy: number; sheetH: number; covered: boolean } | null>(null);
  const computedView = (() => {
    // "Tu sala" moves nothing (it is about the whole room); as a sheet it
    // takes the max share of the viewport.
    // Phase E: Capas, like Tu sala, is about the whole room — nothing moves.
    if ((roomOpen || layersOpen || searchOpen) && sheetMode) return { dx: 0, dy: 0, sheetH: inspectorSheetHeight({ viewportH, topOffset: UIT.ui.size.editorTopbarH, boxH: 0 }), covered: false };
    if (!inspectorBox) return { dx: 0, dy: 0, sheetH: 0, covered: false };
    // Phase G (review G-R MAYOR 1): a free element moves — the smallest
    // shift that uncovers it, KEPT while it still shows it (moving it, its
    // Medidas, typing in a text never slide the room); the card keeps its
    // constant centering offset below.
    if (inspectorElement && !inspectorProfile) {
      const key = `${inspectorElement.id}:${sheetMode ? "y" : "x"}`;
      // Closure G-R (MENOR A): during a pointer gesture the view is frozen —
      // the previous offset is the APPLIED one and nothing is remembered, so
      // a drag that goes under the dock and comes back releases with no slide.
      const applied = appliedViewRef.current;
      const prev = viewGesture
        ? (applied ? (sheetMode ? applied.dy : applied.dx) : undefined)
        : elementOffsetRef.current?.key === key ? elementOffsetRef.current.d : undefined;
      const remember = (d: number) => { if (!viewGesture) elementOffsetRef.current = { key, d }; };
      if (!sheetMode) {
        const o = viewOffsetEnabled
          ? stickyElementOffset({ prev, start: inspectorBox.x, size: inspectorBox.w, visibleStart: railW, visibleEnd: viewportW - (inspLayout.width + UIT.ui.size.dockMargin) })
          : { d: 0, covered: false };
        remember(o.d);
        return { dx: o.d, dy: 0, sheetH: 0, covered: o.covered };
      }
      const sheetH = inspectorSheetHeight({ viewportH, topOffset: UIT.ui.size.editorTopbarH, boxH: inspectorBox.h });
      const o = viewOffsetEnabled
        ? stickyElementOffset({ prev, start: inspectorBox.y, size: inspectorBox.h, visibleStart: UIT.ui.size.editorTopbarH + SHEET_OPENER_RESERVE, visibleEnd: viewportH - sheetH })
        : { d: 0, covered: false };
      remember(o.d);
      return { dx: 0, dy: o.d, sheetH, covered: o.covered };
    }
    if (!sheetMode) {
      const o = viewOffsetEnabled
        // Phase D: the visible area runs from the rail to the floating dock.
        ? inspectorViewOffset({ viewportW, inspectorW: inspLayout.width + UIT.ui.size.dockMargin, left: railW, box: { x: inspectorBox.x, w: inspectorBox.w } })
        : { dx: 0, covered: false };
      return { dx: o.dx, dy: 0, sheetH: 0, covered: o.covered };
    }
    const sheetH = inspectorSheetHeight({ viewportH, topOffset: UIT.ui.size.editorTopbarH, boxH: inspectorBox.h });
    const box = { y: inspectorBox.y, h: inspectorBox.h };
    const o = viewOffsetEnabled
      ? inspectorSheetOffset({ viewportH, topOffset: UIT.ui.size.editorTopbarH, sheetH, box })
      // space_mobile: no offset and, as before, never "covered" (review B-R3).
      : { dy: 0, covered: false };
    return { dx: 0, dy: o.dy, sheetH, covered: o.covered };
  })();
  // The view (offset, and the sheet's height) is FROZEN for the whole
  // pointer gesture (marquee, drag, resize, selecting another element):
  // recomputed — and animated — only after the pointer is released, so the
  // canvas never slides under a pressed pointer (shouldFreezeOnPointerDown).
  const inspView = freezeViewOffset(appliedViewRef.current ?? computedView, computedView, viewGesture);
  appliedViewRef.current = inspView;
  // Insignias / Invitar (compu): la card se corre al centro de lo que queda libre, como con el inspector.
  const badgesW = badgesWinW(badgesOpen, viewportW, (elements.find(e => e.elementType === "profile") as ProfileCardData | undefined)?.w ?? 340);
  const viewDx = inspView.dx || (badgesOpen && !phoneEdit ? Math.round((badgesW + 20) / 2) : 0);
  const viewDy = inspView.dy;
  const inspectorCollapsed = !!inspectorBox && sheetMode
    && (inspectorCollapseReq === "focus" || (inspectorCollapseReq === "card" && inspView.covered));
  inspectorCollapsedRef.current = inspectorCollapsed;
  useEffect(() => {
    if (!viewOffsetEnabled) return;
    // Review r2: freeze whenever an inspector is open (also from a zero
    // offset), and settle any running offset transition at once
    // (data-view-gesture → transition: none, editor.css) so the wrapper's
    // rect — what toCanvasCoords/getElementsAtPoint read — is already final
    // when the gesture's mousedown handlers run.
    const down = () => {
      const applied = appliedViewRef.current;
      if (!shouldFreezeOnPointerDown(!!inspectorTargetElIdRef.current, applied ? applied.dx + applied.dy : 0)) return;
      canvasWrapperRef.current?.setAttribute("data-view-gesture", "");
      setViewGesture(true);
    };
    const up = () => {
      canvasWrapperRef.current?.removeAttribute("data-view-gesture");
      setViewGesture(false);
    };
    window.addEventListener("pointerdown", down, true);
    window.addEventListener("pointerup", up, true);
    window.addEventListener("pointercancel", up, true);
    return () => {
      window.removeEventListener("pointerdown", down, true);
      window.removeEventListener("pointerup", up, true);
      window.removeEventListener("pointercancel", up, true);
    };
  }, [viewOffsetEnabled]);
  const inspectorHostLayout = phoneEdit
    // Editor de celular: always the bottom sheet, its own height (the card's
    // view is fitted above it), collapsed only by its own close button.
    ? { mode: "sheet" as const, width: viewportW, height: phoneSheetH, collapsed: !phoneSheetOpen }
    : { mode: inspLayout.mode, width: inspLayout.width, height: inspView.sheetH, collapsed: inspectorCollapsed };
  // The FAB ("+"/trash) and its menus are fixed to the bottom-right corner,
  // under the inspector: they move LEFT by the dock's width, or UP by the
  // sheet's height, while it's open.
  // Review D-R1: "Tu sala" also opens on touch devices (no canvas editing
  // there, but the room settings were reachable from "+" before Phase D).
  const roomShown = roomOpen && canEdit;
  const inspectorShown = ((!!inspectorProfile || !!inspectorElement || layersOpen || searchOpen || commentsStyleOpen) && canInteract) || roomShown || (phoneEdit && !!editorSel.target);
  // First-visit tour (EditorTour.tsx): its step follows what the user does.
  const [tourStep, setTourStep] = useState<TourStep | null>(null);
  /** The guide only counts while it is drawn (the computer's editor): in Inicio it never hides the menu bar or the Dock. */
  const tourOn = !!tourStep && railShown;
  const [newsOpen, setNewsOpen] = useState(false);
  // Comunidad en Discord (2026-12-03): once per browser for everyone (own room or any profile); that visit no other news.
  const [discordOpen, setDiscordOpen] = useState(false);
  // Novedades de Pocket OS 2 (2026-12-21): once per browser, own room, someone who already used myLand; instead of the Pro ad.
  const [updateOpen, setUpdateOpen] = useState(false);
  /** Salió «Lo nuevo» en esta entrada: «Tienes N insignias» espera a la próxima (dos ventanas seguidas cansan). */
  const updateShownRef = useRef(false);
  // Navidad (2026-12-24): mientras dura, en la sala propia el único anuncio es el de regalar Premium. Un regalo recibido va antes.
  const [xmasAd, setXmasAd] = useState(false);
  const [gotGift, setGotGift] = useState<GotGift | null>(null);
  /** True = the season's ad takes this visit's turn (the usual news and Pro ad stay quiet). */
  const xmasTurn = () => { if (!xmasOn()) return false; setXmasAd(true); return true; };
  useEffect(() => {
    if (!canEdit || !authResolved) return;
    void myWaitingGift().then(g => { if (g) setGotGift(g); }, () => undefined);
  }, [canEdit, authResolved]);
  // …y un rato después (2026-12-21, pedido del usuario), una vez por navegador: el paywall a quien no tiene el plan, después
  // de curiosear las novedades. Sin Premium = Premium (temas del dorso); Premium sin Pro = Pro (widgets / MyBoard).
  // Espera ~2,5 min en la página; si hay otra ventana abierta, vuelve a probar a los 30 s.
  const paywallBusyRef = useRef(false);
  /** «Primero el Feed»: no timed paywall over the Feed (it tries again 30 s later). */
  const feedVisitRef = useRef(false);
  useEffect(() => {
    if (!canEdit || !authResolved) return;
    const KEY = "mnemo_paywall_2026_12_21_pocket2";
    try { if (localStorage.getItem(KEY)) return; } catch { return; }
    let t = 0;
    const fire = () => {
      // En Navidad el turno es del regalo: este paywall espera a que termine.
      if (xmasOn()) return;
      if (document.hidden || paywallBusyRef.current || feedVisitRef.current) { t = window.setTimeout(fire, 30_000); return; }
      if (myProNow()) { try { localStorage.setItem(KEY, "1"); } catch { /* blocked */ } return; }
      try { localStorage.setItem(KEY, "1"); } catch { /* blocked */ }
      openPaywall(!myPremiumNow() ? "pocket" : phoneEdit ? "myboard" : "roomWidgets");
    };
    t = window.setTimeout(fire, 150_000);
    return () => window.clearTimeout(t);
  }, [canEdit, authResolved, phoneEdit]);
  useEffect(() => {
    if (!discordNewsDue() || (canEdit && (updateNewsDue() || xmasOn()))) return;
    const t = window.setTimeout(() => setDiscordOpen(true), 1200);
    return () => window.clearTimeout(t);
  }, []);
  // Auto-publish: ~2.5 s after the last edit (and right away when the tab is
  // hidden or the page is left), whatever is pending goes live.
  useEffect(() => {
    if (!canEdit || publishState !== "pending" || !isSpaceCanvas(canvasMode)) return;
    const id = window.setTimeout(() => { void publishSpaceRef.current(); }, 2500 + saveWait(publishFailsRef.current));
    return () => window.clearTimeout(id);
  }, [canEdit, publishState, editCount, canvasMode]);
  useEffect(() => {
    if (!canEdit) return;
    const now = () => { if (document.visibilityState === "hidden" && dirtyRef.current) void publishSpaceRef.current(); };
    const leave = () => { if (dirtyRef.current) void publishSpaceRef.current(); };
    document.addEventListener("visibilitychange", now); window.addEventListener("pagehide", leave);
    return () => { document.removeEventListener("visibilitychange", now); window.removeEventListener("pagehide", leave); };
  }, [canEdit]);
  const cardSelected = elements.some(el => el.elementType === "profile" && selectedIds.has(el.id));
  useEffect(() => {
    if (tourStep === "card" && (cardSelected || inspectorProfile)) setTourStep("part");
    else if (tourStep === "part" && inspectorProfile) setTourStep("add");
    else if (tourStep === "add" && menuOpen) setTourStep("publish");
  }, [tourStep, cardSelected, inspectorProfile, menuOpen]);
  const fabShift = inspectorShown && !sheetMode ? (inspectorCollapsed ? INSPECTOR_COLLAPSED_W : inspLayout.width + UIT.ui.size.dockMargin) : 0;
  const fabLift = inspectorShown && sheetMode ? (inspectorCollapsed ? INSPECTOR_SHEET_COLLAPSED_H : inspView.sheetH) : 0;
  // Review B-UX-1: lifted above an EXPANDED sheet the FAB and its menus land
  // on the card (narrow screens; the design's screen 10 has no FAB) — they
  // hide while the sheet is expanded and come back when it collapses or
  // closes. The trash still appears during a drag.
  const fabHidden = inspectorShown && sheetMode && !inspectorCollapsed;
  // Closure B-UX/R: menus hidden with the FAB are closed, not just hidden —
  // otherwise they reappear open when the sheet collapses or closes.
  useEffect(() => {
    if (fabHidden) setMenuOpen(false);
  }, [fabHidden]);

  // ── Editor shell state (Phase D) ──────────────────────────────────────────
  // Deshacer / Rehacer in the topbar follow the history (Phase C).
  const [histFlags, setHistFlags] = useState({ canUndo: false, canRedo: false });
  useEffect(() => {
    const h = historyRef.current!;
    const update = () => setHistFlags(f => (f.canUndo === h.canUndo() && f.canRedo === h.canRedo() ? f : { canUndo: h.canUndo(), canRedo: h.canRedo() }));
    update();
    return h.subscribe(update);
  }, []);
  // Lienzo › Mostrar cuadrícula (local editor preference).
  const [gridOn, setGridOn] = useGridPreference();
  // Editor v3 Phase I: Lienzo › Ajustar a la cuadrícula (local preference).
  // Snaps drag / resize / nudge in the editor (gridSnap.ts); never in
  // space_mobile (legacy 390px canvas) nor without pointer editing.
  const [gridSnapOn, setGridSnapOn] = useGridSnapPreference();
  const snapStep = gridSnapOn && canEdit && canInteract && canvasMode !== "space_mobile" ? GRID_STEP : 0;
  const snapStepRef = useRef(snapStep);
  snapStepRef.current = snapStep;
  // Rail tools from the keyboard (canvas focus only — see the key handler).
  const railKeyRef = useRef<((key: string) => boolean) | null>(null);
  railKeyRef.current = (key: string) => {
    if (!editorShell || !canInteract) return false;
    if (key === "v") { setAddingText(false); setMenuOpen(false); return true; }
    if (key === "a") { setMenuOpen(m => !m); return true; }
    if (key === "l") { if (editorSel.target?.kind === "layers") closeInspector(); else { setMenuOpen(false); openLayers(); } return true; }
    if (deskStudio && /^[1-9]$/.test(key)) {
      const app = deskDockApps(studioScope, !!uiFlags?.widgets)[Number(key) - 1];
      if (app) { deskStudioApp(app); return true; }
    }
    return false;
  };

  const router = useRouter();

  const { handleMouseMoveParallax, getParallaxStyle: parallaxStyleOf } = useParallax();
  // Editor v3 Phase I (review I-R MAYOR 2): while the grid is shown or
  // snapping is on, the editor drops the mouse parallax so what you see sits
  // on the lines you snap to (useParallax untouched; the public view keeps it).
  const parallaxNeutral = canEdit && (gridOn || gridSnapOn);
  const getParallaxStyle: typeof parallaxStyleOf = (layer, depth) =>
    parallaxNeutral ? { transform: "translate(0px, 0px)", willChange: "transform", transition: "none" } : parallaxStyleOf(layer, depth);
  const {
    dragging, resizing, rotating, overTrash, didDrag,
    startDrag, startGroupResize, startSingleResize, startRotate,
    handleDragMove, handleDragUp,
  } = useDragDrop({
    elements, setElements,
    trashRef,
    canvasBounds: { w: effectiveW, h: effectiveH, topOffset: 0 },
    snapStep,
  });

  // ── SpaceFont injection — load custom font into document.fonts when spaceFont changes ──
  useEffect(() => {
    if (!spaceFont?.url || typeof window === "undefined") return;
    const face = new FontFace(spaceFont.name, `url(${spaceFont.url})`);
    face.load().then(loaded => {
      document.fonts.add(loaded);
    }).catch(() => {});
  }, [spaceFont?.url, spaceFont?.name]);

  // ── Global space settings auto-save — persists cursor/music/font to space canvas.data ──
  // Runs in edit mode only; debounced 800ms to batch rapid changes.
  // Bug (2026-11-28, @mximo777: "pongo la música, salgo y se borra"): this ran
  // on mount with the still-empty values, and when the space took more than
  // 800 ms to load it wrote "no music / font / cursor" over the saved ones.
  // It now waits until the space has loaded (the loaded values equal the row,
  // so that run writes nothing).
  useEffect(() => {
    if (!canEdit || !hasLoadedRef.current) return;
    const cursor = spaceCursor;
    const music  = spaceMusic;
    const font   = spaceFont;
    if (globalSaveTimerRef.current) clearTimeout(globalSaveTimerRef.current);
    globalSaveTimerRef.current = setTimeout(async () => {
      if (!hasLoadedRef.current) return;
      try {
        const supabase = createClient();
        const user = await sessionUser(supabase);
        if (!user) return;
        const { data: canvas } = await supabase
          .from("canvases")
          .select("id, data")
          .eq("user_id", user.id)
          .eq("type", "space")
          .maybeSingle();
        if (!canvas) return;
        const prev = (canvas.data ?? {}) as import("@/types").CanvasState;
        // Nothing changed (e.g. the values that were just loaded): don't write.
        if (JSON.stringify([prev.spaceMusic ?? null, prev.spaceFont ?? null, prev.spaceCursor ?? null]) === JSON.stringify([music ?? null, font ?? null, cursor ?? null])) return;
        const merged: import("@/types").CanvasState = { ...prev, spaceMusic: music, spaceFont: font, spaceCursor: cursor };
        // Never touch updated_at here: the editor loads only the ops newer than
        // updated_at, so bumping it without folding those ops into data would
        // drop every unpublished edit on the next load.
        await supabase.from("canvases").update({ data: merged }).eq("id", canvas.id);
      } catch { /* non-blocking */ }
    }, 800);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spaceCursor, spaceMusic, spaceFont, canEdit]);

  // ── SpaceCursor — inject global cursor style into document.head ──
  useEffect(() => {
    const STYLE_ID = "mnemo-custom-cursor";
    document.getElementById(STYLE_ID)?.remove();
    if (!spaceCursor?.url) {
      document.documentElement.style.removeProperty("cursor");
      return;
    }
    const cursorVal = `url("${spaceCursor.url}") 0 0, auto`;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    // html+body+* ensures coverage even when child elements have their own cursor styles
    style.textContent = `html, body, * { cursor: ${cursorVal} !important; }`;
    document.head.appendChild(style);
    // Belt-and-suspenders: also set directly on documentElement
    document.documentElement.style.setProperty("cursor", cursorVal, "important");
    return () => {
      document.getElementById(STYLE_ID)?.remove();
      document.documentElement.style.removeProperty("cursor");
    };
  }, [spaceCursor?.url]);

  // 2026-11-30: the room music plays once (no loop) and pauses when a Pro player starts.
  useEffect(() => {
    const pause = () => spaceAudioRef.current?.pause();
    window.addEventListener(PAUSE_ROOM_MUSIC, pause);
    return () => window.removeEventListener(PAUSE_ROOM_MUSIC, pause);
  }, []);

  // ── SpaceMusic autoplay — attempt immediately; fall back to first interaction ──
  useEffect(() => {
    const audio = spaceAudioRef.current;
    if (!audio || !spaceMusic?.url) return;
    // Started once (by autoplay or the first touch) = never restarted by a later click (it plays once, 2026-11-30).
    let started = false;
    const drop = () => {
      document.removeEventListener("click",   onInteract);
      document.removeEventListener("keydown", onInteract);
      document.removeEventListener("scroll",  onInteract);
    };
    const onInteract = () => { if (started) return; audio.play().then(() => { started = true; drop(); }).catch(() => {}); };
    audio.play().then(() => { started = true; drop(); }).catch(() => {});
    document.addEventListener("click",   onInteract, { once: true });
    document.addEventListener("keydown", onInteract, { once: true });
    document.addEventListener("scroll",  onInteract, { once: true, passive: true });
    return drop;
  }, [spaceMusic?.url]);

  // ── Auth — fetch once on mount ──
  useEffect(() => {
    sessionUser(createClient()).then(user => {
      if (user) loadMyPro();
      // Quién me invitó: en la primera entrada de la cuenta (mail o Google). La base decide si vale.
      if (user && canEdit) void claimInvite();
      setCurrentUserId(user?.id ?? undefined);
      setAuthResolved(true);
      // Maintenance cleanup ("Product closeout" follow-up): the deleted
      // AnalyticsCanvas.tsx used to persist its 6 stat-cards' drag layout to
      // this localStorage key — the ONLY piece of state Analytics ever wrote
      // anywhere (confirmed by audit: useAnalytics.ts was always read-only
      // against profile_views, and no canvas_ops/canvases row was ever
      // written by anything Analytics-related). Nothing reads this key
      // anymore now that the component is gone — remove it outright rather
      // than leave genuinely dead state sitting in the user's browser.
      if (user?.id) {
        try { localStorage.removeItem(`mnemo-analytics-layout-${user.id}`); } catch { /* ignore */ }
      }
      // Storage cleanup (runStorageCleanup.ts): at most once a day, a while
      // after the editor opened — removes the owner's files nothing uses any
      // more (older than a day). Never blocks or breaks the editor.
      if (canEdit && user?.id) {
        const key = `mnemo-storage-gc-${user.id}`;
        let last = 0;
        try { last = Number(localStorage.getItem(key)) || 0; } catch { /* ignore */ }
        if (Date.now() - last > 24 * 60 * 60 * 1000) {
          setTimeout(() => {
            try { localStorage.setItem(key, String(Date.now())); } catch { /* ignore */ }
            fetch("/api/storage/cleanup", { method: "POST" }).catch(() => { /* next time */ });
          }, 20_000);
        }
      }
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── URL-driven view init — restore view/mode from ?view= param after auth ────
  const urlViewInitRef = useRef(false);
  useEffect(() => {
    if (!authResolved || urlViewInitRef.current) return;
    urlViewInitRef.current = true;
    const v = new URLSearchParams(window.location.search).get("view");
    if (v === "space") handleModeChange("space");
    else if (v === "space_mobile") handleModeChange("space_mobile");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authResolved]);

  // Mirror currentUserId into a ref so markActive never captures stale state.
  const currentUserIdRef     = useRef<string | undefined>(undefined);
  const lastActivityWriteRef = useRef(0);
  const lastProfileWriteRef  = useRef(0);
  useEffect(() => { currentUserIdRef.current = currentUserId; }, [currentUserId]);

  // A visitor on someone's profile counts as active today (own analytics).
  useEffect(() => { if (!canEdit) markVisit(); }, [canEdit]);
  useEffect(() => {
    if (!authResolved || !canEdit) return;
    markVisit(true);
    trackOnce("editor_open", phoneEdit ? { phone: true } : undefined);
    // The phone has no tour (it has the 4-step guide); its news open once the
    // card is known (below): only someone with a finished card gets them.
    if (phoneEdit) return;
    try {
      if (!localStorage.getItem(TOUR_KEY)) setTourStep("card");
      // Anuncio Pro (2026-12-01): first entry and every third one after, only for non-Pro (render gate below);
      // it waits while the tour runs.
      // Novedades (2026-12-21): to everyone who enters their own room, whatever else; the Pro ad waits for another visit.
      if (updateNewsDue()) setUpdateOpen(true);
      else if (xmasTurn()) { /* regalar Premium */ }
      else if (discordNewsDue()) { /* the Discord invitation shows instead */ }
      else if (proAdDue() || premiumCatchUpDue()) setNewsOpen(true);
    } catch { /* storage blocked: no tour, no news */ }
  }, [authResolved, canEdit]);
  // Se cerró un paywall automático en esta carga: el de los planes (al terminar la card) espera a otra entrada.
  const newsShownRef = useRef(false);
  const closeNews = useCallback(() => { newsShownRef.current = true; setNewsOpen(false); }, []);
  const endTour = () => { try { localStorage.setItem(TOUR_KEY, "1"); } catch { /* ignore */ } setTourStep(null); };

  // ── Elementos visibles (en space/space_mobile, solo isPublic:true) ──────────
  const inSpace      = isSpaceCanvas(canvasMode);
  const visCards     = useMemo(() => inSpace ? cards.filter(c => c.isPublic)              : cards,        [inSpace, cards]);
  // Phones (2026-11-06): every image / text that is inside what the screen
  // shows (before the view is measured, only what touches the card) — the
  // rest is not drawn, so never downloaded.
  const phoneArea = mobileFit
    ? (viewFit?.ready ? phoneScreenRect(viewFit.vw, viewFit.vh, viewFit) : mobileFit.card)
    // Editor de celular: what the screen shows (before measuring: nothing but the card).
    : phoneEdit ? (viewFit?.ready ? phoneScreenRect(viewFit.vw, viewFit.vh, viewFit) : { x: 0, y: 0, w: 0, h: 0 })
    : null;
  const phoneAreaKey = phoneArea ? `${Math.round(phoneArea.x)},${Math.round(phoneArea.y)},${Math.round(phoneArea.w)},${Math.round(phoneArea.h)}` : "";
  const visImages    = useMemo(() => (inSpace ? images.filter(i => i.isPublic) : images).filter(img => img.src && (img.src.startsWith("http") || img.src.startsWith("blob:")
    // Phones get light copies of our pictures (thumbImages.ts › phonePictures, "/api/thumb?…"):
    // they were dropped here (2026-11-28, faexiu's room was gone on phones).
    || img.src.startsWith(THUMB_PATH + "?")))
    .filter(img => !phoneArea || onPhoneScreen(img, phoneArea)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [inSpace, images, phoneAreaKey]);
  const visTexts     = useMemo(() => (inSpace ? texts.filter(t => t.isPublic) : texts).filter(t => !phoneArea || onPhoneScreen(t as never, phoneArea, true)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [inSpace, texts, phoneAreaKey]);
  const visGalleries = useMemo(() => inSpace ? galleries.filter(g => g.isPublic)          : galleries,    [inSpace, galleries]);
  const visProfiles  = useMemo(() => inSpace ? profiles.filter(p => p.isPublic)           : profiles,     [inSpace, profiles]);

  // ── myLand Pro (2026-11-30): the room owner's Pro (me in the editor) → player, pet, menu ──
  const myPro = useMyPro();
  const ownerPro = useProOf(canEdit ? null : ownerUserId);
  const roomPro = canEdit ? myPro : ownerPro;
  const [proOpen, setProOpen] = useState(false);
  const deskPanelRef = useRef<((k: DeskPanel, force?: boolean) => void) | null>(null);
  // Widgets (2026-12-01): music player + room pets, out of Estudio Pro (only admins see it for now: ui_flags).
  const [widgetsOpen, setWidgetsOpen] = useState(false);
  const uiFlags = useUiFlags();
  // "Abrir Estudio" from the post writer's design menu.
  useEffect(() => {
    const open = () => {
      if (phoneEdit) { goPhoneTab("pro"); return; }
      // MyLand OS: one desk panel at a time (closes Social, Vos and Widgets too).
      if (deskPanelRef.current) { deskPanelRef.current("pro", true); return; }
      setFeedOpen(false); setExploreOpen(false); setProOpen(true);
    };
    window.addEventListener(OPEN_PRO_STUDIO, open);
    return () => window.removeEventListener(OPEN_PRO_STUDIO, open);
  }, [phoneEdit, goPhoneTab]);
  const cardPlayer = visProfiles[0]?.proPlayer;
  // Computer: drawn by RoomAppsLayer (moved and resized there, like the room's widgets).
  const roomPlayer = roomPro && cardPlayer?.on && (canEdit || cardPlayer.tracks.length > 0) ? cardPlayer : null;
  // 2026-12-01: up to 3 pets in a room (roomPets; the first format had one: roomPet).
  const roomPets = roomPro ? roomPetsShown(roomPro.prefs) : [];
  const roomPet = roomPets.length > 0;
  // Widgets en la sala (2026-12-21, src/lib/roomApps.ts): the real Pocket OS apps (Muro, MyBoard, Amigos, Note it) in
  // the computer's room, freely resizable, next to the player. Drawn only while the owner is Pro per the database
  // (roomPro, like the player); placing or changing them is Pro too.
  const roomAppsRaw = visProfiles[0]?.roomApps;
  const roomAppsList = useMemo(() => cleanRoomApps(roomAppsRaw) ?? [], [roomAppsRaw]);
  const roomAppsShown = roomPro && !mobileFit && !phoneEdit ? roomAppsList : [];
  const widgetPlayer = roomPlayer && !mobileFit && !phoneEdit ? roomPlayer : null;
  /** Capas: the widget row picked in the list (widgets are not canvas elements: kept apart from selectedIds). */
  const [layerWidgetSel, setLayerWidgetSel] = useState<string | null>(null);
  /** A room widget is in use (second click): images let clicks through meanwhile (they stay drawn above it). */
  const [widgetUsing, setWidgetUsing] = useState(false);
  const widgetCardRef = useRef<{ apps: RoomApp[]; player: ProPlayer | null; card: ProfileCardData } | null>(null);
  widgetCardRef.current = visProfiles[0] && (roomAppsShown.length || widgetPlayer) ? { apps: roomAppsShown, player: widgetPlayer, card: visProfiles[0] } : null;
  const roomScale = () => viewFit?.s ?? 1;
  function clientToRoom(x: number, y: number) {
    const r = canvasWrapperRef.current?.getBoundingClientRect();
    const k = roomScale() || 1;
    return r ? { x: (x - r.left) / k, y: (y - r.top) / k } : null;
  }
  function saveRoomApps(next: RoomApp[]) {
    const c = visProfiles[0];
    if (!c) return;
    if (!myPro) { openPaywall("roomWidgets"); return; }
    updateProfile(c.id, { roomApps: roomAppsValue(next) });
  }
  function placeRoomApp(id: RoomAppId, at?: { x: number; y: number }) {
    const c = visProfiles[0];
    if (!c) return;
    if (!myPro) { openPaywall("roomWidgets"); return; }
    const room = roomBox(c);
    const pl = c.proPlayer?.on ? [{ x: c.proPlayer.x ?? c.x + c.w + 40, y: c.proPlayer.y ?? c.y, w: 380 * (c.proPlayer.scale ?? 0.8), h: 600 * (c.proPlayer.scale ?? 0.8) }] : [];
    const p = at ? clientToRoom(at.x, at.y) : freeSpot(roomAppsList, id, c, room, pl);
    if (p) saveRoomApps(placeApp(roomAppsList, id, p.x, p.y, room));
  }
  async function uploadSong(file: File): Promise<{ src: string; title: string } | null> {
    try {
      const r = await uploadToStorage(file);
      return { src: r.publicUrl, title: file.name.replace(/\.mp3$/i, "").slice(0, 60) || "Canción" };
    } catch { return null; }
  }
  // MyLand OS (Etapa 5): ?editar=1 (Editar in your Dock on someone else's profile) opens the editor, not Inicio.
  const wantsEditor = () => {
    try {
      const sp = new URLSearchParams(window.location.search);
      if (sp.get("editar") !== "1") return false;
      sp.delete("editar");
      const q = sp.toString();
      window.history.replaceState(window.history.state, "", window.location.pathname + (q ? `?${q}` : "") + window.location.hash);
      return true;
    } catch { return false; }
  };
  // Celular (2026-11-26): a finished card opens on Inicio (your room); an
  // unfinished one goes straight to the editor. Decided once per visit.
  const phoneTabDecided = useRef(false);
  useEffect(() => {
    if (!phoneEdit || isLoading || phoneTabDecided.current || !visProfiles.length) return;
    phoneTabDecided.current = true;
    const finished = cardIsFinished(visProfiles[0], { images, texts, wallpaper } as unknown as CanvasState);
    if (!wantsEditor() && finished) setPhoneTab("inicio");
    // Anuncio Pro: on phones too (every third entry).
    if (updateNewsDue()) setUpdateOpen(true);
    else if (xmasTurn()) { /* regalar Premium */ }
    else if (discordNewsDue()) { /* the Discord invitation shows instead */ }
    else if (proAdDue() || premiumCatchUpDue()) setNewsOpen(true);
  }, [phoneEdit, isLoading, visProfiles, images, texts, wallpaper]);
  // Compu (MyLand OS, Etapa 2): the same rule — a finished card opens on Inicio, an unfinished one in the editor.
  const deskHomeDecided = useRef(false);
  useEffect(() => {
    if (!deskShell || isLoading || deskHomeDecided.current || !visProfiles.length) return;
    deskHomeDecided.current = true;
    if (!wantsEditor() && cardIsFinished(visProfiles[0], { images, texts, wallpaper } as unknown as CanvasState)) setDeskHome(true);
  }, [deskShell, isLoading, visProfiles, images, texts, wallpaper]);
  // MyLand OS (Etapa 4b): /social, /social/explorar?tab=… land here with ?social= (next.config.ts):
  // Social opens on that view, after the first tab was decided (so Inicio does not replace it).
  const [socialTab, setSocialTab] = useState<ExploreTab | undefined>(undefined);
  const socialRouteDone = useRef(false);
  useEffect(() => {
    if (socialRouteDone.current || !canEdit || isLoading || !visProfiles.length) return;
    socialRouteDone.current = true;
    const r = socialFromQuery(window.location.search);
    if (!r) return;
    try { window.history.replaceState(window.history.state, "", window.location.pathname + stripSocialQuery(window.location.search) + window.location.hash); } catch { /* */ }
    setSocialView(r.view);
    if (r.tab) setSocialTab(r.tab);
    if (phoneEdit) goPhoneTab("social");
    else if (deskShell) toggleDeskPanel(r.view, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canEdit, isLoading, visProfiles, phoneEdit, deskShell]);
  // Explorar over the whole phone screen: the room behind sleeps (hidden +
  // effects paused), so the phone only draws the grid — the same reason the
  // card sleeps behind the Muro (iPhones reload the page when out of memory).
  // (Feed too, 2026-11-28: a full screen over the room.)
  const phoneExploreShown = (phoneEdit && (phoneTab === "social" || phoneTab === "pro" || phoneTab === "vos")) || (!canEdit && !!mobileFit && (exploreOpen || feedOpen));
  useEffect(() => {
    const el = canvasWrapperRef.current;
    if (!el || !phoneExploreShown) return;
    el.setAttribute("data-fx-paused", ""); el.style.visibility = "hidden";
    return () => { el.removeAttribute("data-fx-paused"); el.style.visibility = ""; };
  }, [phoneExploreShown]);
  // Guía de 4 pasos + festejo + aviso de escritorio (2026-11-26).
  const steps = useMemo(() => guideSteps(visProfiles[0]), [visProfiles]);
  const allDone = steps.every(st => st.done);
  const doneAtLoad = useRef<boolean | null>(null);
  const [readyOpen, setReadyOpen] = useState(false);
  const [deskTipOpen, setDeskTipOpen] = useState(false);
  useEffect(() => {
    if (!phoneEdit || isLoading || !visProfiles.length) return;
    if (doneAtLoad.current === null) { doneAtLoad.current = allDone; return; }
    if (allDone && !doneAtLoad.current && !guideSeen("ready")) { guideMarkSeen("ready"); doneAtLoad.current = true; setReadyOpen(true); }
  }, [phoneEdit, isLoading, visProfiles.length, allDone]);
  // Paywall de cuentas nuevas (2026-12-01): a new free account keeps 3 images / 3 stickers / no music — the rest waits
  // 3 days in pro_locked (and a notice says so); once Pro, everything comes back. Runs once per editor load.
  const [lockedRow, setLockedRow] = useState<LockedRow | null>(null);
  // Someone who had Pro (a Paddle subscription of theirs exists): their notice is «Tu Pro terminó», not the free one.
  const [exPro, setExPro] = useState(false);
  useEffect(() => {
    if (!lockedRow || !currentUserId) return;
    createClient().from("paddle_subscriptions").select("id", { count: "exact", head: true })
      .then(({ count }) => setExPro((count ?? 0) > 0), () => {});
  }, [lockedRow, currentUserId]);
  const lockedDone = useRef(false);
  useEffect(() => {
    if (!canEdit || isLoading || myPro === undefined || !currentUserId || !visProfiles[0] || lockedDone.current) return;
    lockedDone.current = true;
    const prof = visProfiles[0];
    void (async () => {
      const row = await loadMyLocked(currentUserId);
      if (myPro) {
        if (!row) return;
        for (const im of row.images) enqueueOp({ type: "add_image", image: im as CanvasImageType });
        if (row.stickers.length) updateProfile(prof.id, { stickers: [...(prof.stickers ?? []), ...(row.stickers as import("@/types").CardSticker[])] });
        if (row.music?.url && !spaceMusic?.url) enqueueOp({ type: "set_space_music", value: row.music as import("@/types").SpaceMusic });
        window.setTimeout(() => { void clearMyLocked(currentUserId); }, 15000);
        return;
      }
      if (!myNewFreeAccount()) { if (row) setLockedRow(row); return; }
      const lim = myKeepLimits();
      const extraImages = images.slice(lim.images).map(({ elementType: _e, ...im }) => im);
      const stickers = prof.stickers ?? [];
      const extraStickers = stickers.slice(lim.stickers);
      const music = spaceMusic?.url ? spaceMusic : null;
      if (extraImages.length || extraStickers.length || music) {
        if (await lockExtras(extraImages, extraStickers, music)) {
          for (const im of extraImages) enqueueOp({ type: "delete_image", id: im.id });
          if (extraStickers.length) updateProfile(prof.id, { stickers: stickers.slice(0, lim.stickers) });
          if (music) enqueueOp({ type: "set_space_music", value: undefined });
        }
        const again = await loadMyLocked(currentUserId);
        if (again) setLockedRow(again);
      } else if (row) setLockedRow(row);
    })();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canEdit, isLoading, myPro, currentUserId, visProfiles.length]);
  // myLand Premium (2026-12-10): a free account of the Premium era tries Premium things in its editor; the bar says
  // they only show there. Closing it hides it until what is used changes.
  useMyPremium();
  const premUse = useMemo(() => premiumUse({ profiles: visProfiles.slice(0, 1), images, spaceMusic }), [visProfiles, images, spaceMusic]);
  const premKey = premiumChips(premUse).join("|");
  const [premClosed, setPremClosed] = useState<string | null>(null);
  const premBarOn = !!canEdit && inSpace && !isLoading && !!visProfiles[0] && premiumLockedForMe() && usesPremium(premUse) && premClosed !== premKey;
  const stripPremium = () => {
    const prof = visProfiles[0]; if (!prof) return;
    updateProfile(prof.id, { effects: stripPremiumFx(prof.effects), stickers: [] });
    for (const im of images) enqueueOp({ type: "delete_image", id: im.id });
    track("premium_strip", { fx: premUse.fx.length, stickers: premUse.stickers, images: premUse.images });
  };
  // The personal Pro ad (NewsDialog): who posts a lot hears about reach and post decoration; who decorates a lot,
  // about more stickers / images / music.
  const [adSegment, setAdSegment] = useState<ProSegment>("general");
  useEffect(() => {
    if (!newsOpen || !currentUserId) return;
    const stickers = visProfiles[0]?.stickers?.length ?? 0;
    void createClient().from("comments").select("id", { count: "exact", head: true }).eq("author_user_id", currentUserId)
      .then(({ count }) => setAdSegment((count ?? 0) >= 5 ? "poster" : stickers >= 5 || images.length >= 3 ? "decorator" : "general"), () => {});
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [newsOpen, currentUserId]);
  // Primer post (2026-12-01): who finished the card and never wrote is asked once to say hi (posting = 4× more return).
  const [firstPostOpen, setFirstPostOpen] = useState(false);
  const firstPostAsked = useRef(false);
  const askFirstPost = useCallback(async (): Promise<boolean> => {
    if (firstPostAsked.current || firstPostSeen() || !canEdit || !currentUserId) return false;
    firstPostAsked.current = true;
    const { count, error } = await createClient().from("comments").select("id", { count: "exact", head: true }).eq("author_user_id", currentUserId);
    if (error || (count ?? 0) > 0) { if (!error) markFirstPostSeen(); return false; }
    markFirstPostSeen();
    setFirstPostOpen(true);
    return true;
  }, [canEdit, currentUserId]);
  const cardDone = !!visProfiles[0] && cardIsFinished(visProfiles[0], { images, texts, wallpaper } as unknown as CanvasState);
  // Planes al terminar la card (2026-12-17, pedido del usuario): una cuenta nueva sin Premium que termina su card en
  // esta visita ve UNA vez Gratis · Premium · Pro, cuando lo último ya quedó publicado. En el celular sale después del
  // festejo y antes de «Ahora saluda a la comunidad». Por cuenta y navegador: "due" al terminar, "seen" al mostrarse
  // (si se recarga antes de verlo, sale en la próxima entrada).
  const plansKey = currentUserId ? `ml_plans_card:${currentUserId}` : null;
  const [plansDue, setPlansDue] = useState(false);
  const [plansOpen, setPlansOpen] = useState(false);
  const [plansDueAtLoad, setPlansDueAtLoad] = useState(false);
  const cardDoneAtLoad = useRef<boolean | null>(null);
  useEffect(() => {
    if (!plansKey) return;
    try { const due = localStorage.getItem(plansKey) === "due"; setPlansDue(due); setPlansDueAtLoad(due); } catch { /* storage blocked: never shown */ }
  }, [plansKey]);
  useEffect(() => {
    if (!canEdit || isLoading || !visProfiles[0] || !plansKey) return;
    if (cardDoneAtLoad.current === null) { cardDoneAtLoad.current = cardDone; return; }
    if (!cardDone || cardDoneAtLoad.current) return;
    cardDoneAtLoad.current = true;
    try { if (!localStorage.getItem(plansKey)) { localStorage.setItem(plansKey, "due"); setPlansDue(true); } } catch { /* storage blocked */ }
  }, [canEdit, isLoading, cardDone, plansKey, visProfiles]);
  const [socialView, setSocialView] = useState<SocialView>("feed");
  // Prueba A/B «primero el Feed» (2026-12-23, src/lib/feedFirst.ts): in the "feed" group the end of the card leads to the
  // Feed, and the plans wait until the person comes back from it. Control and everyone else: as before.
  const feedArm = myPro === undefined ? null : feedFirstArm(currentUserId, myCreatedAtNow());
  const feedOnScreen = phoneEdit ? phoneTab === "social" : feedOpen || exploreOpen;
  const feedShown = phoneEdit ? phoneTab === "social" && socialView === "feed" && !noticesOn : feedOpen;
  const [feedSeen, setFeedSeen] = useState(true);
  const [feedLanding, setFeedLanding] = useState(false);
  useEffect(() => { if (currentUserId) setFeedSeen(feedFirstSeen(currentUserId)); }, [currentUserId]);
  useEffect(() => {
    if (!feedShown || !currentUserId || feedSeen) return;
    markFeedFirstSeen(currentUserId); setFeedSeen(true);
  }, [feedShown, currentUserId, feedSeen]);
  useEffect(() => { if (!feedOnScreen) setFeedLanding(false); }, [feedOnScreen]);
  feedVisitRef.current = feedArm === "feed" && feedOnScreen;
  const goFeedFirst = () => {
    setFeedLanding(true);
    setNoticesOn(false); setSocialView("feed");
    if (phoneEdit) {
      setPhoneZoom(null); setPhoneSheetOpen(false); setStudioWin(null); setStudioSel(null);
      if (wallOpen) setWallOpen(false);
      goPhoneTab("social");
    } else if (deskShell) {
      if (wallOpen) setWallClosing(true);
      if (!deskHome && !railShown) goDeskHome();
      toggleDeskPanel("feed", true);
    }
  };
  const plansWanted = plansDue && myPro === null && premiumLockedForMe()
    && !plansWait({ arm: feedArm, feedSeen, feedOnScreen, dueAtLoad: plansDueAtLoad });
  useEffect(() => {
    if (!plansWanted || !plansKey || plansOpen || readyOpen || newsOpen || tourOn || shareOpen || lockedRow || firstPostOpen) return;
    if (publishState === "pending" || publishState === "publishing" || newsShownRef.current) return;
    const t = window.setTimeout(() => {
      try { localStorage.setItem(plansKey, "seen"); } catch { /* storage blocked */ }
      premiumCatchUpSeen();
      setPlansDue(false);
      setPlansOpen(true);
    }, 900);
    return () => window.clearTimeout(t);
  }, [plansWanted, plansKey, plansOpen, readyOpen, newsOpen, tourOn, shareOpen, lockedRow, firstPostOpen, publishState]);
  // Recordatorio liviano (2026-12-17, RecoveryNudge): justo después de que la card se publicó, si cerró un paywall
  // contextual hace entre 12 h y 14 días (paywallMemory). Una vez por carga como mucho; nunca con otro diálogo abierto.
  const [nudge, setNudge] = useState<string | null>(null);
  const nudgeTried = useRef(false);
  useEffect(() => {
    if (publishState !== "success" || nudgeTried.current || !canEdit || myPro !== null) return;
    if (newsOpen || plansOpen || plansWanted || lockedRow || firstPostOpen || tourOn || shareOpen || readyOpen || newsShownRef.current) return;
    nudgeTried.current = true;
    const r = nudgeDue();
    if (!r || !NUDGE_TO_PAYWALL[r] || (nudgePlan(r) === "premium" && myPremiumNow())) return;
    window.setTimeout(() => setNudge(r), 900);
  }, [publishState, canEdit, myPro, newsOpen, plansOpen, plansWanted, lockedRow, firstPostOpen, tourOn, shareOpen, readyOpen]);
  useEffect(() => {
    if (!canEdit || isLoading || !cardDone || readyOpen || newsOpen || tourOn || shareOpen || plansWanted || plansOpen || firstPostAsked.current || firstPostSeen()) return;
    const t = window.setTimeout(() => { void askFirstPost(); }, 2500);
    return () => window.clearTimeout(t);
  }, [canEdit, isLoading, cardDone, readyOpen, newsOpen, tourOn, shareOpen, plansWanted, plansOpen, askFirstPost]);
  const postFirst = async (text: string) => {
    if (!currentUserId) return "Inicia sesión para escribir.";
    const { error } = await createClient().rpc("post_wall_v2", { p_owner: currentUserId, p_body: text, p_parent: null, p_style: null, p_attach: null, ...(TITLES_ON && text.length <= TITLE_MAX ? { p_title: text } : null) });
    if (error) return wallError(error.message);
    track("wall_post", { first: true });
    return null;
  };
  useEffect(() => {
    if (!phoneEdit || isLoading || phoneTab !== "inicio" || readyOpen || newsOpen || guideSeen("desk")) return;
    const t = window.setTimeout(() => setDeskTipOpen(true), 1500);
    return () => window.clearTimeout(t);
  }, [phoneEdit, isLoading, phoneTab, readyOpen, newsOpen]);
  // Muro v3: the button only turns the card (it never opens the menu). Opening a part of the card (the front) while
  // the back shows turns the card back; the back's look is edited in Pocket OS › Personalizar (2026-12-14).
  const lastEditingObject = useRef<string | null>(null);
  useEffect(() => {
    const prev = lastEditingObject.current;
    lastEditingObject.current = editingObject;
    if (!editingObject || editingObject === prev) return;
    if (wallOpen) setWallClosing(true);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editingObject]);
  const wallCard = visProfiles[0] as ProfileCardData | undefined;
  // Closed to visits (commentsBox.hidden): its owner still gets in from the editor — the switch to open it again is inside.
  const wallOn = (canEdit ? !!wallCard : wallShown(wallCard)) && !!wallOwnerId;
  const wallButtonProp = useMemo(
    () => (wallOn ? { onFlip: toggleWall, active: editingObject === "wallButton" } : undefined),
    [wallOn, toggleWall, editingObject],
  );
  // ?muro=1 opens the card already turned (links from the Feed and Avisos).
  const muroParamDone = useRef(false);
  useEffect(() => {
    if (muroParamDone.current || isLoading || !wallOn || !wallCard) return;
    const muroQ = typeof window === "undefined" ? null : new URLSearchParams(location.search).get("muro");
    if (muroQ !== "1" && muroQ !== "recursos") { muroParamDone.current = true; return; }
    muroParamDone.current = true;
    const tabQ = new URLSearchParams(location.search).get("tab");
    // ?muro=recursos (2026-11-28) opens the Recursos tab; the Feed moved to Explorar. ?tab=news (old links, the
    // avatar's dot): Avisos, now in Social.
    const t = window.setTimeout(() => { if (tabQ === "news" && canEdit) noticesRef.current?.(); else openWall(muroQ === "recursos" ? "resources" : "wall"); }, 900);
    return () => window.clearTimeout(t);
  }, [isLoading, wallOn, wallCard, openWall]);
  // Recursos (2026-11-28): what the back's Recursos tab shows — the card's
  // stickers and the room's visible images (never the photo nor the card's background).
  const wallResources = useMemo(() => resourcesOf(visProfiles[0]?.stickers, visImages), [visProfiles, visImages]);
  /** Borrar (editor): out of the card / room; the viewer already removed its reposts and comments. */
  const deleteResource = useCallback((key: string) => {
    const prof = visProfiles[0];
    if (key.startsWith("st:") && prof) updateProfile(prof.id, { stickers: (prof.stickers ?? []).filter(st => st.id !== key.slice(3)) });
    else if (key.startsWith("im:")) enqueueOp({ type: "delete_image", id: key.slice(3) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visProfiles]);
  // A sideways swipe on the card (touch) turns it.
  useEffect(() => {
    if (!wallOn || !wallCard || (canEdit && !phonePreview)) return;
    const el = document.querySelector<HTMLElement>(`[data-profile-card][data-card-id="${wallCard.id}"]`);
    if (!el) return;
    let start: { x: number; y: number; t: number } | null = null;
    const down = (e: TouchEvent) => { const t = e.touches[0]; start = e.touches.length === 1 && t ? { x: t.clientX, y: t.clientY, t: Date.now() } : null; };
    const up = (e: TouchEvent) => {
      const t = e.changedTouches[0];
      if (!start || !t) return;
      const dx = t.clientX - start.x, dy = t.clientY - start.y;
      if (Math.abs(dx) > 70 && Math.abs(dy) < 45 && Date.now() - start.t < 700) openWall("wall");
      start = null;
    };
    el.addEventListener("touchstart", down, { passive: true });
    el.addEventListener("touchend", up, { passive: true });
    return () => { el.removeEventListener("touchstart", down); el.removeEventListener("touchend", up); };
  }, [wallOn, wallCard, canEdit, phonePreview, openWall, isLoading]);
  const visMedias      = useMemo(() => inSpace ? medias.filter(m => m.isPublic)             : medias,       [inSpace, medias]);
  const visGuestbooks  = useMemo(() => inSpace ? guestbooks.filter(g => g.isPublic)         : guestbooks,   [inSpace, guestbooks]);
  const visSocialCards = useMemo(() => inSpace ? socialCards.filter(c => c.isPublic)        : socialCards,  [inSpace, socialCards]);
  const visMusicCards  = useMemo(() => inSpace ? musicCards.filter(c => c.isPublic)         : musicCards,   [inSpace, musicCards]);
  const visLinksCards  = useMemo(() => inSpace ? linksCards.filter(c => c.isPublic)         : linksCards,   [inSpace, linksCards]);
  const visStatsCards  = useMemo(() => inSpace ? statsCards.filter(c => c.isPublic)         : statsCards,   [inSpace, statsCards]);

  // ── Editor v3 Phase E: Layers ─────────────────────────────────────────────
  // The rendered elements (same sets the canvas maps over) and ONE writer for
  // every stacking change: the patches layerOrder.ts builds go out through the
  // existing update_* ops (elementOps), as a single undo step — persisted and
  // undoable like any other edit (the old double click only set local state).
  const visibleIds = useMemo(() => new Set<string>([
    ...visProfiles, ...visMusicCards, ...visImages, ...visTexts, ...visCards, ...visGalleries,
    ...visMedias, ...visGuestbooks, ...visSocialCards, ...visLinksCards, ...visStatsCards,
  ].map(e => e.id)), [visProfiles, visMusicCards, visImages, visTexts, visCards, visGalleries, visMedias, visGuestbooks, visSocialCards, visLinksCards, visStatsCards]);
  const visibleIdsRef = useRef(visibleIds);
  visibleIdsRef.current = visibleIds;
  // Capas (2026-12-21): the room's widgets are rows too, painted in the same zIndex + layer × 100 space as the images
  // (an image can go above or below any widget). They live in the card (roomApps / proPlayer), not as elements.
  const widgetItemsNow = (): LayerItem[] => {
    const c = widgetCardRef.current;
    if (!c) return [];
    const base = elementsRef.current.length + 100;
    return widgetLayers(c.apps, c.player, c.card).map((w, i) => ({ id: widgetLayerId(w.key), kind: "widget" as const, zIndex: w.zIndex, layer: w.layer, dom: base + i }));
  };
  const layerItemsNow = () => [...toLayerItems(elementsRef.current.filter(e => visibleIdsRef.current.has(e.id))), ...widgetItemsNow()];
  function applyLayerPatches(patches: LayerPatch[]) {
    if (!patches.length) return;
    const els = patches.filter((p): p is LayerPatch & { kind: Exclude<LayerPatch["kind"], "widget"> } => p.kind !== "widget");
    const ws = patches.filter(p => p.kind === "widget");
    ownHistoryStep(() => {
      els.forEach(p => enqueueOpRef.current(elementOps.update(p.kind, p.id, p.patch)));
      if (ws.length) writeWidgetLayers(ws);
    });
  }
  /** Widget patches → the card: each one keeps both its zIndex and its layer (so a default one gets pinned where it is). */
  function writeWidgetLayers(ws: LayerPatch[]) {
    const c = widgetCardRef.current;
    const card = visProfiles[0];
    if (!c || !card) return;
    const now = new Map(widgetItemsNow().map(i => [i.id, i] as const));
    const at = (key: string, p: LayerPatch) => { const it = now.get(p.id)!; return { zIndex: p.patch.zIndex ?? it.zIndex, layer: p.patch.layer ?? it.layer }; };
    let apps: RoomApp[] | null = null;
    let player = c.player ? { ...card.proPlayer! } : null;
    for (const p of ws) {
      const key = widgetOfLayerId(p.id);
      if (!key || !now.has(p.id)) continue;
      if (key === "player") { if (player) player = { ...player, ...at(key, p) }; continue; }
      apps = (apps ?? c.apps).map(a => (a.id === key ? { ...a, ...at(key, p) } : a));
    }
    const patch: Partial<ProfileCardData> = {};
    if (apps) patch.roomApps = roomAppsValue(apps);
    if (player && c.player && (player.zIndex !== card.proPlayer?.zIndex || player.layer !== card.proPlayer?.layer)) patch.proPlayer = player;
    if (Object.keys(patch).length) updateProfile(card.id, patch);
  }
  /** Capas: write + say where the element ended up (role=status — the list
   * reorders silently otherwise). */
  function applyLayerChange(id: string, patches: LayerPatch[]) {
    const items = layerItemsNow();
    applyLayerPatches(patches);
    const at = positionAfter(items, patches, id);
    const label = layerLabels(elementsRef.current.filter(e => visibleIdsRef.current.has(e.id))).get(id);
    if (!label || !at) return;
    const { name, detail } = label;
    announceRef.current?.(`${name}${detail ? ` ${detail}` : ""}: ${at.position} de ${at.count} en ${LAYER_TITLES[at.layer]}`);
  }

  // ── Editor v3 Phase G: writers of the text / image / Music inspectors ─────
  /** "Eliminar" / "Quitar" in an element inspector: the SAME path and undo as
   * Delete (one history entry; undo re-adds it, selected). Focus goes to the
   * canvas (the inspector unmounts with the element), where Ctrl/⌘+Z works. */
  /** Capas opened from an element inspector: where its focus returns. */
  const layersFromElementRef = useRef<string | null>(null);
  // Closure G-V: once Capas is closed by ANY path (Cerrar / Esc consume it
  // in layersReturnFocus first; another target replacing Capas does not),
  // forget it — a later Capas from the rail returns focus to the rail.
  useEffect(() => { if (!layersOpen) layersFromElementRef.current = null; }, [layersOpen]);
  function deleteFromInspector(id: string) {
    const el = elementsRef.current.find(e => e.id === id);
    if (!el) return;
    if (el.elementType === "image") askBeforeDelete("images", () => removeFromInspector(el)); else removeFromInspector(el);
  }
  function removeFromInspector(el: CanvasElement) {
    historyRef.current?.close();
    enqueueOpRef.current(elementOps.remove(el.elementType, el.id));
    historyRef.current?.close();
    setSelectedIds(new Set());
    canvasWrapperRef.current?.focus({ preventScroll: true });
    const what = el.elementType === "music" ? "Music eliminado" : el.elementType === "image" ? "Imagen eliminada" : el.elementType === "text" ? "Texto eliminado" : "Elemento eliminado";
    announceRef.current?.(`${what}. ${isMacPlatform() ? "⌘Z" : "Ctrl+Z"} para deshacer`);
  }
  /** Bloquear (inspector): persisted, one undo step — same write as Capas. */
  function toggleLockFromInspector(id: string) {
    const el = elementsRef.current.find(e => e.id === id);
    if (!el || el.elementType === "profile") return;
    ownHistoryStep(() => enqueueOpRef.current(elementOps.update(el.elementType, id, { locked: !(el as { locked?: boolean }).locked })));
  }
  /** Imagen › Reemplazar: uploads first, then ONE update_image (src, its
   * storage path, natural size, transparency, and the height that keeps the
   * new ratio at the same width) — one undo step that brings the old image
   * back. The old file stays in storage (undo needs it). */
  function replaceImage(id: string, file: File) {
    // Another picture in its place is a new one.
    if (decoLockedForMe()) { openPaywall("images"); return; }
    if (file.size > MAX_FILE_BYTES) { announceRef.current?.("La imagen supera los 20 MB"); return; }
    const localUrl = URL.createObjectURL(file);
    const probe = new Image();
    const fail = () => { URL.revokeObjectURL(localUrl); announceRef.current?.("No se pudo reemplazar la imagen"); };
    probe.onerror = fail;
    probe.onload = () => {
      const nw = probe.naturalWidth, nh = probe.naturalHeight;
      URL.revokeObjectURL(localUrl);
      announceRef.current?.("Subiendo imagen…");
      uploadToStorage(file).then(({ publicUrl, storagePath }) => {
        const cur = elementsRef.current.find(e => e.id === id && e.elementType === "image") as (CanvasImageType & { elementType: "image" }) | undefined;
        if (!publicUrl || !cur) { announceRef.current?.("No se pudo reemplazar la imagen"); return; }
        // Same width, the new ratio — but never taller than the room below it
        // (then narrower, same ratio).
        const maxH = Math.max(resizeMinimums("image").minH, Math.round(effectiveH - cur.y));
        let w = cur.w, h = nw > 0 && nh > 0 ? Math.max(resizeMinimums("image").minH, Math.round(cur.w * nh / nw)) : cur.h;
        if (h > maxH && nh > 0) { h = maxH; w = Math.max(resizeMinimums("image").minW, Math.round(maxH * nw / nh)); }
        ownHistoryStep(() => enqueueOpRef.current({ type: "update_image", id, patch: {
          src: publicUrl, storage_path: storagePath, isLocal: false, naturalW: nw, naturalH: nh, isTransparent: file.type !== "image/jpeg", w, h,
        } }));
        announceRef.current?.("Imagen reemplazada");
      }).catch(() => announceRef.current?.("No se pudo reemplazar la imagen"));
    };
    probe.src = localUrl;
  }
  /** Medidas of an element inspector: the real ranges (the bounds the drag
   * clamps to — topOffset 44, R1) and the drag's own writers
   * (setElementGeometry). A free text has position and rotation only (its
   * size is the font size, in Tipografía). None in space_mobile (legacy). */
  /** Ctrl/⌘+arrows on the ProfileCard: the same content floor as the
   * resize handles (profileCardLayout.ts). Undefined for other elements. */
  function profileClampFor(el: { elementType: string }): ((w: number, h: number) => { w: number; h: number }) | undefined {
    if (el.elementType !== "profile") return undefined;
    const card = el as unknown as ProfileCardData;
    return (w, h) => clampProfileCardSize(card, w, h, { measure: getTextMeasurer(), startW: card.w });
  }

  function measuresFor(el: CanvasElement): MeasureSpec | undefined {
    if (canvasMode === "space_mobile") return undefined;
    const top = CANVAS_TOP_OFFSET;
    const isText = el.elementType === "text";
    const box = isText ? textChromeBox(el) : el as { x: number; y: number; w: number; h: number };
    const mins = resizeMinimums(el.elementType);
    // The drag clamps a text by its stored size (none → 0, applyGroupDragDelta),
    // so its X/Y range is the whole canvas — the same bounds, no false "ajustado".
    const clampW = isText ? 0 : box.w, clampH = isText ? 0 : box.h;
    return {
      x: el.x, y: el.y, w: isText ? undefined : box.w, h: isText ? undefined : box.h,
      rotation: (el as { rotation?: number }).rotation ?? 0,
      range: {
        maxX: Math.max(0, Math.round(effectiveW - clampW)), minY: top, maxY: Math.max(top, Math.round(effectiveH - clampH)),
        minW: mins.minW, maxW: Math.round(effectiveW), minH: mins.minH, maxH: Math.round(effectiveH - top),
      },
      onGeometry: g => setElementGeometry(el.id, g),
    };
  }
  /** "Ordenar en Capas": the selection stays — Capas opens on it. */
  function openLayersFromInspector() {
    layersFromElementRef.current = inspectorTargetElIdRef.current;
    setMenuOpen(false);
    openLayers();
  }

  // Iteration 0: "+" menu / MyLand focus targets (Esc and item activation
  // return focus to their opener instead of <body>).
  const addBtnRef = useRef<HTMLButtonElement>(null);
  function closeAddMenu() {
    setMenuOpen(false);
    requestAnimationFrame(() => (addBtnRef.current ?? document.getElementById(RAIL_ADD_BUTTON_ID))?.focus({ preventScroll: true }));
  }

  // ── Iteration 0: canvas keyboard (O1) + status announcements ─────────────────
  // Live region text for keyboard actions on the canvas (selection, move,
  // resize, delete). Always mounted while editing; polite; debounced 250ms;
  // cleared then set so an identical message is announced again. Only
  // keyboard paths call announce() — mouse drags never do.
  const [canvasStatus, setCanvasStatus] = useState("");
  // Platform modifier for the visible/ARIA shortcut help — resolved after
  // mount so server and client render the same markup.
  const [isMacUi, setIsMacUi] = useState(false);
  useEffect(() => { setIsMacUi(isMacPlatform()); }, []);

  // ── MyLand OS (Etapa 2): the shell — Dock, menu bar, Vos, Social ──────────────────────────────────────────────
  const myHandle = (userHandle || "").replace(/^@/, "");
  const [composeOpen, setComposeOpen] = useState(false);
  /** Diseñar post (2026-12-09): el escritor se abre directo en «Diseñar post». */
  const [composeDesign, setComposeDesign] = useState(false);
  useEffect(() => {
    const open = () => { setComposeDesign(true); setComposeOpen(true); };
    window.addEventListener(OPEN_POST_DESIGNER, open);
    return () => window.removeEventListener(OPEN_POST_DESIGNER, open);
  }, []);
  const [bugOpen, setBugOpen] = useState(false);
  /** Compu: Vos as a side panel (Feed / Explorar / Pro / Widgets already had theirs). */
  const [vosOpen, setVosOpen] = useState<VosPage | true | false>(false);
  const [shellTheme, setShellTheme] = useEditorTheme();
  const [shellLang, setShellLang] = useLang();
  const deskPanelTop = deskHome || railShown ? MENU_BAR_H + 12 : sheetMode ? UIT.ui.size.editorTopbarH + UIT.ui.size.dockMargin : UIT.ui.size.dockMargin;
  const deskPanelBottom = deskHome ? DESK_DOCK_H + 18 : UIT.ui.size.dockMargin;
  const closeDeskPanels = () => { setExploreOpen(false); setFeedOpen(false); setProOpen(false); setWidgetsOpen(false); setVosOpen(false); setNoticesOn(false); setBadgesOpen(null); };
  type DeskPanel = "feed" | "explorar" | "pro" | "widgets" | "vos";
  const deskPanelOpen: Record<DeskPanel, boolean> = { feed: feedOpen, explorar: exploreOpen, pro: proOpen, widgets: widgetsOpen, vos: !!vosOpen };
  const toggleDeskPanel = (k: DeskPanel, force?: boolean) => {
    const open = force ?? !deskPanelOpen[k];
    closeDeskPanels();
    if (!open) return;
    if (k === "feed") setFeedOpen(true); else if (k === "explorar") setExploreOpen(true);
    else if (k === "pro") setProOpen(true); else if (k === "widgets") setWidgetsOpen(true); else setVosOpen(true);
  };
  deskPanelRef.current = deskShell ? toggleDeskPanel : null;
  // The back of the card floats over everything (WallPanel's z-index): any panel or window that opens turns the card
  // back to its front, so the Feed, Explorar, Post… are on top and the card is as it was.
  const openPanels = Object.entries({ feedOpen, exploreOpen, proOpen, widgetsOpen, vosOpen: !!vosOpen, noticesOn, composeOpen, shareOpen, discordOpen, bugOpen, badges: !!badgesOpen,
    phoneTab: !!phoneEdit && (phoneTab === "social" || phoneTab === "pro") }).filter(([, on]) => on).map(([k]) => k).join();
  // The timed paywall waits while something else is on screen (a window, a panel, the guide, another notice).
  paywallBusyRef.current = composeOpen || shareOpen || discordOpen || bugOpen || !!badgesOpen || updateOpen || newsOpen || plansOpen || tourOn || readyOpen
    || !!lockedRow || firstPostOpen;
  const panelsBefore = useRef(openPanels);
  useEffect(() => {
    // ANY panel that opens, even with another one already open (Post over Explorar left the back on top of both).
    const before = panelsBefore.current.split(",");
    if (wallOpen && openPanels && openPanels.split(",").some(k => !before.includes(k))) setWallClosing(true);
    panelsBefore.current = openPanels;
  }, [openPanels, wallOpen]);
  // And the other way: turning the card closes what was open.
  useEffect(() => {
    if (!wallOpen) return;
    closeDeskPanels(); setComposeOpen(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wallOpen, wallNonce]);
  /** Compu: back to Inicio (the room as visitors see it); nothing stays selected. */
  const goDeskHome = () => { setSelectedIds(new Set()); closeInspector(); setMenuOpen(false); setAddingText(false); setDeskHome(true); };
  const openDeskEditor = () => { closeDeskPanels(); if (wallOpen) setWallClosing(true); setDeskHome(false); };
  /** Avisos (Pocket OS, 2026-12-14): inside Social — the bell, the Dock, the menus, ⌥2 and Vos › Avisos open (or close)
   * them there. They left the back of the card. */
  const openNotices = () => {
    if (phoneEdit) {
      if (phoneTabRef.current === "social" && noticesOn) { setNoticesOn(false); return; }
      if (wallOpen) setWallOpen(false);
      setNoticesOn(true); goPhoneTab("social"); return;
    }
    const socialOpen = feedOpen || exploreOpen;
    if (noticesOn && socialOpen) { setNoticesOn(false); return; }
    if (wallOpen) setWallClosing(true);
    if (!deskHome && !railShown) goDeskHome();
    if (!socialOpen) toggleDeskPanel(socialView === "explorar" ? "explorar" : "feed", true);
    setNoticesOn(true); // after toggleDeskPanel (it closes the panels, Avisos included)
  };
  noticesRef.current = openNotices;
  // Muros en grande (2026-12-28): whoever asks for one («Ver en grande», «Ver su muro») gets Social open on it.
  const openWallRef = useRef(() => {});
  const visitSocial: SocialView | null = currentUserId && feedOpen ? "feed" : currentUserId && exploreOpen ? "explorar" : visitView;
  openWallRef.current = () => {
    if (!canEdit) { if (wallOpen) setWallClosing(true); setFeedOpen(false); setExploreOpen(false); setVisitView(v => v ?? "feed"); return; }
    setNoticesOn(false);
    if (phoneEdit) { if (wallOpen) setWallOpen(false); goPhoneTab("social"); return; }
    if (wallOpen) setWallClosing(true);
    if (!deskHome && !railShown) goDeskHome();
    if (!feedOpen && !exploreOpen) toggleDeskPanel(socialView === "explorar" ? "explorar" : "feed", true);
  };
  useEffect(() => onOpenWall(() => openWallRef.current()), []);
  const socialMe = useMemo(() => (currentUserId ? { id: currentUserId, ...(canEdit && visProfiles[0] ? { card: visProfiles[0], room: roomBgOf({ wallpaper, bgColor }) } : null) } : null),
    [currentUserId, canEdit, visProfiles[0], wallpaper, bgColor]); // eslint-disable-line react-hooks/exhaustive-deps
  /** An aviso about a fragment: your wall's Fragmentos (phone: from Inicio, where the wall opens). */
  const noticeResources = () => {
    setNoticesOn(false);
    if (phoneEdit) goPhoneTab("inicio"); else closeDeskPanels();
    openWall("resources");
  };
  // La tienda (2026-12-29, antes «myLand Pro»): su página, con la vuelta a la sala.
  const openStore = () => { window.location.href = "/store?from=menu"; };
  const openPro = () => {
    if (myPro === null && !uiFlags?.widgets) { openStore(); return; }
    if (phoneEdit) goPhoneTab("pro"); else toggleDeskPanel("pro", true);
  };
  const openGuide = () => {
    if (phoneEdit) {
      goPhoneTab("editar");
      try { localStorage.removeItem(PHONE_TIP_KEY); } catch { /* storage blocked */ }
      setPhoneTip(true);
      return;
    }
    try { localStorage.removeItem(TOUR_KEY); } catch { /* storage blocked */ }
    openDeskEditor();
    setTourStep("card");
  };
  const proLabel = myPro ? (myPro.tier === "founder" ? (myPro.serial ? `Fundador #${String(myPro.serial).padStart(4, "0")}` : "Fundador") : "Pro") : "Gratis";
  // ── Insignias e Invitar (2026-12-29) ──
  const badgeCard = visProfiles[0] as ProfileCardData | undefined;
  const { stats: badgeStatsNow, reload: reloadBadges } = useMyBadges(canEdit ? currentUserId : undefined);
  const badgesOn = BADGES_ON && canEdit && !!badgeStatsNow && !!badgeCard;
  const setBadgeLook = (l: BadgeLook) => { if (badgeCard && badgeStatsNow) updateProfile(badgeCard.id, { badges: { ...l, arts: shownBadges(l, badgeStatsNow), fire: fireNow(badgeStatsNow) } }); };
  // Subió de nivel (o terminó un plan): el dibujo de la card cambia solo, sin paso de historia ni paywall.
  useArtsSync(badgesOn ? badgeCard : undefined, badgeStatsNow, (id, badges) => enqueueOp({ type: "update_profile", id, patch: { badges } }, { record: false, system: true }));
  const openBadges = (o: BadgesOpen) => {
    setPhoneZoom(null); setStudioWin(null); setStudioSel(null); setPhoneSheetOpen(false); setBadgesTall(false);
    if (!phoneEdit) { closeDeskPanels(); closeInspector(); setMenuOpen(false); }
    if (wallOpen) setWallClosing(true);
    setBadgesOpen(o);
  };
  const openBadgesRef = useRef(openBadges); openBadgesRef.current = openBadges;
  const badgesPart = useMemo(() => (badgesOn && !phonePreview ? { onOpen: () => openBadgesRef.current("badges"), active: badgesOpen === "badges" } : undefined), [badgesOn, phonePreview, badgesOpen]);
  // Una ventana a la vez: abrir el inspector (compu) u otra del Estudio (celular) cierra la de insignias.
  const otherWin = phoneEdit ? !!studioWin || phoneSheetOpen : inspectorShown;
  useEffect(() => { if (otherWin) setBadgesOpen(null); }, [otherWin]);
  const onBadgeAct = (a: BadgeAct) => {
    if (a === "invite") openBadges("invite");
    else if (a === "premium") openPaywall("badge");
    else if (a === "gift") openPaywall("gift");
    else if (a === "bug") setBugOpen(true);
    else if (a === "discord") { window.open(DISCORD_URL, "_blank", "noopener"); void joinDiscordBadge().then(reloadBadges); }
    else window.location.href = `/store?from=badge&plan=${a === "founder" ? "founder" : "pro"}`;
  };
  // «Ganaste una insignia»: una vez por insignia, cuando no hay otra ventana. A una cuenta de hoy no le sale por las que ya trae.
  const [wonSeen, setWonSeen] = useState(0);
  const won = useMemo(() => {
    if (!badgesOn || !currentUserId || !badgeStatsNow) return null;
    const all = shownBadges({ on: BADGES.map(b => b.id) }, badgeStatsNow), got = newArts(currentUserId, all);
    if (got.first && Date.now() - Date.parse(myCreatedAtNow() ?? "") < 86_400_000) { seeArts(currentUserId, all); return null; }
    if (got.first && !got.arts.length) seeArts(currentUserId, []);
    return got.arts.length ? got : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [badgesOn, currentUserId, badgeStatsNow, wonSeen]);
  const wonShown = useWon(!!won, paywallBusyRef.current || updateShownRef.current || xmasAd || wallOpen || feedOpen || exploreOpen || proOpen || widgetsOpen || !!vosOpen || isLoading);
  const closeWon = useCallback(() => { if (won && currentUserId) seeArts(currentUserId, won.arts); setWonSeen(n => n + 1); }, [won, currentUserId]);
  // Recién compró Fundador y ya había elegido insignias: la suya se pone sola, primera. Una vez; si después la saca, queda sacada.
  const plateFor = won && !won.first && won.arts.includes("crown") && badgeCard?.badges && !badgeCard.badges.on.includes("crown") ? badgeCard.badges : null;
  useEffect(() => { if (plateFor) setBadgeLook({ ...plateFor, on: ["crown", ...plateFor.on] }); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plateFor]);
  const vosProps = {
    ...(badgesOn ? { onBadges: () => { if (phoneEdit) goPhoneTab("inicio"); openBadges("badges"); }, onInvite: () => openBadges("invite"), invited: badgeStatsNow?.invites } : null),
    handle: myHandle, name: visProfiles[0]?.name, avatarUrl: visProfiles[0]?.photo || null, unread: unreadActivity, proLabel,
    onNotices: openNotices, onCompose: () => setComposeOpen(true), onPro: myPro ? openPro : undefined, onStore: openStore, onGuide: openGuide,
    onNews: (_w: "discord") => setDiscordOpen(true),
    onBug: () => setBugOpen(true), onLogout: () => { void handleLogout(); }, onCopyLink: () => { void copyMyLink(myHandle); },
    onShare: visProfiles.length ? openShare : undefined,
  };
  const runDeskDock = (id: DeskDockId) => {
    switch (id) {
      case "inicio": closeDeskPanels(); if (wallOpen) setWallClosing(true); if (!deskHome) goDeskHome(); break;
      case "social": if (feedOpen || exploreOpen) closeDeskPanels(); else toggleDeskPanel(socialView === "explorar" ? "explorar" : "feed", true); break;
      case "editar": openDeskEditor(); break;
      case "post": setComposeDesign(false); setComposeOpen(o => !o); break;
      case "feed": setSocialView("feed"); toggleDeskPanel("feed"); break;
      case "explorar": setSocialView("explorar"); toggleDeskPanel("explorar"); break;
      case "favoritos": toggleDeskPanel("explorar", true); break;
      case "muro": if (wallOpen) setWallClosing(true); else openWall("wall"); break;
      case "avisos": openNotices(); break;
      case "widgets": toggleDeskPanel("widgets"); break;
      case "insignias": if (badgesOpen === "badges") setBadgesOpen(null); else openBadges("badges"); break;
      case "invitar": if (badgesOpen === "invite") setBadgesOpen(null); else openBadges("invite"); break;
    }
  };
  const runShortcut = (k: "editor" | "copyLink" | "compose" | "social" | "notices" | "closeAll") => {
    if (k === "editor") { if (deskHome) openDeskEditor(); else goDeskHome(); }
    else if (k === "copyLink") void copyMyLink(myHandle);
    else if (k === "compose") setComposeOpen(true);
    else if (k === "social") { if (!deskHome) goDeskHome(); runDeskDock("social"); }
    else if (k === "notices") openNotices();
    else { closeDeskPanels(); setComposeOpen(false); if (wallOpen) setWallClosing(true); }
  };
  useShellShortcuts(deskShell && !isLoading && !shareOpen, isMacUi, runShortcut);
  const mk = (mac: string, pc: string) => (isMacUi ? mac : pc);
  const deskMenus: MenuDef[] = [
    { label: "myLand", logo: true, items: [
      { label: "Acerca de myLand", run: () => shellToast("myLand · tu rincón de internet") },
      { label: "Novedades", run: () => { closeDeskPanels(); setVosOpen("news"); } },
      { label: "Store…", run: openStore },
      ...(myPro ? [{ label: "Estudio Pro…", run: openPro }] : []),
      "sep",
      { label: "Salir", run: () => { void handleLogout(); } },
    ] },
    { label: "Archivo", items: [
      { label: "Copiar mi link", keys: mk("⇧⌘C", "Ctrl+Shift+C"), run: () => { void copyMyLink(myHandle); } },
      { label: "Compartir como historia", run: openShare, disabled: !visProfiles.length },
      { label: "Ver mi perfil público", run: () => { window.open(`/${myHandle}`, "_blank", "noopener"); } },
    ] },
    { label: "Editar", items: [
      { label: deskHome ? "Abrir el editor" : "Volver a Inicio", keys: mk("⌘E", "Ctrl+E"), run: () => runShortcut("editor") },
      { label: "Escribir en mi muro", keys: mk("⌥N", "Alt+N"), run: () => setComposeOpen(true) },
    ] },
    { label: "Ver", items: [
      { label: "Social", keys: mk("⌥1", "Alt+1"), run: () => runShortcut("social") },
      { label: "Avisos", keys: mk("⌥2", "Alt+2"), run: openNotices },
      "sep",
      { label: "Modo oscuro", checked: gfFromEditor(shellTheme) === "dark", run: () => setShellTheme("limeDark") },
      { label: "Modo claro", checked: gfFromEditor(shellTheme) === "light", run: () => setShellTheme("limeLight") },
      { label: "Apariencia…", run: () => { closeDeskPanels(); setVosOpen("look"); } },
      "sep",
      { label: "Español", checked: shellLang === "es", run: () => setShellLang("es") },
      { label: "English", checked: shellLang === "en", run: () => setShellLang("en") },
    ] },
    { label: "Ventana", items: [
      { label: "Feed", run: () => runDeskDock("feed") },
      { label: "Explorar", run: () => runDeskDock("explorar") },
      { label: "Favoritos", run: () => runDeskDock("favoritos") },
      { label: "Mi muro", run: () => runDeskDock("muro") },
      { label: "Vos", run: () => toggleDeskPanel("vos", true) },
      ...(uiFlags?.widgets ? [{ label: "Widgets", run: () => runDeskDock("widgets") }] : []),
      "sep",
      { label: "Cerrar todas", keys: mk("⌥W", "Alt+W"), run: () => runShortcut("closeAll") },
    ] },
    { label: "Ayuda", items: [
      { label: "Guía", run: openGuide },
      { label: "Novedades", run: () => { closeDeskPanels(); setVosOpen("news"); } },
      { label: "Reportar un error", run: () => setBugOpen(true) },
      { label: "Términos y privacidad", run: () => { window.open("/terminos", "_blank", "noopener"); } },
    ] },
  ];
  // The canvas focus ring is for keyboard users only: Chrome counts a
  // programmatic focus() after a click as :focus-visible, which drew a white
  // frame around the whole canvas on every click (2026-10-27). The ring shows
  // only after Tab (data-kbd-nav on <html>); any pointer press hides it.
  useEffect(() => {
    if (!canEdit) return;
    const root = document.documentElement;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Tab") root.setAttribute("data-kbd-nav", ""); };
    const onPointer = () => root.removeAttribute("data-kbd-nav");
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("pointerdown", onPointer, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("pointerdown", onPointer, true);
      root.removeAttribute("data-kbd-nav");
    };
  }, [canEdit]);
  const announceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const announceRef = useRef<((text: string) => void) | null>(null);
  announceRef.current = (text: string) => {
    if (announceTimerRef.current) clearTimeout(announceTimerRef.current);
    announceTimerRef.current = setTimeout(() => {
      setCanvasStatus("");
      requestAnimationFrame(() => setCanvasStatus(text));
    }, 250);
  };
  useEffect(() => () => { if (announceTimerRef.current) clearTimeout(announceTimerRef.current); }, []);

  // A room holds up to 10 images (canvasLimits.ts). Past that, adding one
  // says why instead of silently doing nothing.
  // Dropped files still loading count too (two quick drops can't pass it).
  const loadingImagesRef = useRef(0);
  const imageCount = () => elementsRef.current.filter(e => e.elementType === "image").length + loadingImagesRef.current;
  const sayImageLimit = () => {
    // 2026-12-01: a free account at its limit sees the paywall (Pro accounts keep the plain note).
    if (!myProNow()) { openPaywall("images"); return; }
    const msg = `Tu sala puede tener hasta ${myLimits().images} imágenes. Borra alguna para agregar otra.`;
    announceRef.current?.(msg);
    if (typeof window !== "undefined") window.alert(msg);
  };

  // A keyboard move/resize in progress (keydown applied locally, not yet
  // persisted). Flushed on keyup / window blur / selection change.
  const pendingNudgeRef = useRef<
    | { kind: "move"; start: Record<string, { x: number; y: number; type: string }> }
    | { kind: "resize"; id: string; type: string; dims: { w?: number; h?: number; x?: number; y?: number; size?: number } }
    | null
  >(null);
  const flushNudgeRef = useRef<(() => void) | null>(null);
  flushNudgeRef.current = () => {
    const p = pendingNudgeRef.current;
    if (!p) return;
    pendingNudgeRef.current = null;
    if (p.kind === "move") {
      const moved: DragUpResult["moved"] = [];
      for (const [id, st] of Object.entries(p.start)) {
        const el = elementsRef.current.find(e => e.id === id);
        if (!el || (el.x === st.x && el.y === st.y)) continue;
        moved.push({ id, type: st.type as DragUpResult["moved"][number]["type"], x: el.x, y: el.y, startX: st.x, startY: st.y });
      }
      if (moved.length) persistDragResult({ wasDeleted: false, moved, rotated: null, resized: null }, []);
    } else {
      persistDragResult({ wasDeleted: false, moved: [], rotated: null, resized: { id: p.id, type: p.type as NonNullable<DragUpResult["resized"]>["type"], ...p.dims } }, []);
    }
  };
  useEffect(() => { flushNudgeRef.current?.(); }, [selectedIds]);

  function canvasElementLabel(el: CanvasElement): string {
    switch (el.elementType) {
      case "profile": return "Card de presentación";
      case "music":   return "Music";
      case "image":   return "Imagen";
      case "text":    return "Texto";
      case "gallery": return "Galería";
      case "media":   return "Media";
      case "card":    return "Card";
      case "social":  return "Social";
      case "links":   return "Links";
      case "stats":   return "Stats";
      case "guestbook": return "Guestbook";
      default:        return "Elemento";
    }
  }

  // Selectable elements in paint order (bottom → top), for `[` / `]`.
  function keyboardSelectionOrder(): CanvasElement[] {
    const ids = new Set<string>([
      ...visProfiles, ...visMusicCards, ...visImages, ...visTexts, ...visCards, ...visGalleries,
      ...visMedias, ...visGuestbooks, ...visSocialCards, ...visLinksCards, ...visStatsCards,
    ].map(e => e.id));
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const z = (e: CanvasElement) => ((e as any).zIndex ?? 0) + ((e as any).layer ?? 0) * 100;
    return elementsRef.current.filter(e => ids.has(e.id)).sort((a, b) => z(a) - z(b));
  }

  // Handles arrows / Ctrl(⌘)+arrows / [ / ] / Enter for the canvas. Called
  // by the window keydown handler AFTER the positive guard passed (focus is
  // on the canvas). Returns true when it consumed the key.
  const canvasKeyRef = useRef<((e: KeyboardEvent) => boolean) | null>(null);
  canvasKeyRef.current = (e: KeyboardEvent) => {
    if (canvasMode === "space_mobile") return false;
    if (dragging || resizing || rotating) return false;

    // Minimal keyboard selection (full object navigation: Iteration 1).
    // AltGr (= Ctrl+Alt on Windows) produces "[" / "]" on Spanish/LatAm
    // layouts — allowed; plain Ctrl or ⌘ combos are not ours.
    if ((e.key === "]" || e.key === "[") && !e.metaKey && (!e.ctrlKey || e.altKey)) {
      const order = keyboardSelectionOrder();
      const cur = selIdsRef.current.size === 1 ? [...selIdsRef.current][0] : null;
      const nextId = cycleSelection(order.map(o => o.id), cur, e.key === "]" ? 1 : -1);
      if (!nextId) return false;
      e.preventDefault();
      setSelectedIds(new Set([nextId]));
      const idx = order.findIndex(o => o.id === nextId);
      announceRef.current?.(`Seleccionado: ${canvasElementLabel(order[idx])}, ${idx + 1} de ${order.length}`);
      return true;
    }
    if (e.key === "Enter" && selIdsRef.current.size === 0 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const prof = visProfiles[0];
      if (!prof) return false;
      e.preventDefault();
      setSelectedIds(new Set([prof.id]));
      announceRef.current?.("Seleccionado: Card de presentación. Tab para ir a Editar");
      return true;
    }

    const isMac = isMacPlatform();
    const action = resolveNudgeKey(e, isMac);
    if (!action) return false;
    const ids = selIdsRef.current;
    // No selection: let the arrow scroll the canvas container as usual.
    if (!ids.size) return false;
    const bounds = { w: effectiveW, h: effectiveH, topOffset: 0 };
    const els = elementsRef.current;

    if (action.kind === "move") {
      const sel = els.filter(el => ids.has(el.id));
      if (sel.length === 1 && sel[0].elementType === "profile") {
        e.preventDefault();
        announceRef.current?.(`La card de presentación está siempre centrada. ${isMac ? "⌘" : "Ctrl"} + flechas cambia su tamaño`);
        return true;
      }
      // Phase I: with snapping on, an arrow goes to the next grid line (the
      // first movable selected element leads; the group keeps its offsets).
      // Shift + arrow keeps its free 10px step.
      let { dx: mdx, dy: mdy } = action;
      const lead = snapStepRef.current > 0 && !e.shiftKey
        ? sel.find(el => el.elementType !== "profile" && !(el as { locked?: boolean }).locked) : undefined;
      if (lead) {
        if (mdx) mdx = snapNudgeDelta(lead.x, Math.sign(mdx), snapStepRef.current);
        if (mdy) mdy = snapNudgeDelta(lead.y, Math.sign(mdy), snapStepRef.current);
      }
      const next = nudgeMove(els, ids, mdx, mdy, bounds);
      e.preventDefault();
      if (next === els) { announceRef.current?.("Elemento bloqueado"); return true; }
      const p = pendingNudgeRef.current;
      if (!p || p.kind !== "move") {
        flushNudgeRef.current?.();
        const start: Record<string, { x: number; y: number; type: string }> = {};
        els.forEach(el => { if (ids.has(el.id) && el.elementType !== "profile" && !(el as { locked?: boolean }).locked) start[el.id] = { x: el.x, y: el.y, type: el.elementType }; });
        pendingNudgeRef.current = { kind: "move", start };
      }
      elementsRef.current = next;
      setElements(next);
      const moved = next.filter(el => ids.has(el.id) && el.elementType !== "profile");
      if (moved.length === 1) announceRef.current?.(`${canvasElementLabel(moved[0])}: x ${Math.round(moved[0].x)}, y ${Math.round(moved[0].y)}`);
      else announceRef.current?.(`${moved.length} elementos movidos`);
      return true;
    }

    // resize — single selection only
    e.preventDefault();
    if (ids.size !== 1) { announceRef.current?.("Para cambiar el tamaño selecciona un solo elemento"); return true; }
    const el = els.find(x => ids.has(x.id));
    if (!el) return true;
    // Phase I: with snapping on, Ctrl/⌘+arrow moves the right / bottom edge to
    // the next grid line (not the ProfileCard — always centered — nor a
    // text's font size). Shift keeps the free 10px step.
    let rdx = action.dx, rdy = action.dy;
    if (snapStepRef.current > 0 && !e.shiftKey && el.elementType !== "profile" && el.elementType !== "text") {
      // Same width / height fallback as nudgeResize (80 × 60).
      const box = el as { x: number; y: number; w?: number; h?: number };
      const bw = Number.isFinite(box.w) && (box.w ?? 0) > 0 ? (box.w as number) : 80;
      const bh = Number.isFinite(box.h) && (box.h ?? 0) > 0 ? (box.h as number) : 60;
      if (rdx) rdx = snapNudgeDelta(box.x + bw, Math.sign(rdx), snapStepRef.current);
      if (rdy) rdy = snapNudgeDelta(box.y + bh, Math.sign(rdy), snapStepRef.current);
    }
    const r = nudgeResize(el as Parameters<typeof nudgeResize>[0], rdx, rdy, bounds, profileClampFor(el));
    if (!r) { announceRef.current?.("Elemento bloqueado"); return true; }
    const p = pendingNudgeRef.current;
    if (!p || p.kind !== "resize" || p.id !== el.id) flushNudgeRef.current?.();
    const dims = r.kind === "text" ? { size: r.size } : { w: r.w, h: r.h, x: r.x, y: r.y };
    pendingNudgeRef.current = { kind: "resize", id: el.id, type: el.elementType, dims };
    const next = els.map(x => x.id === el.id ? ({ ...x, ...dims } as CanvasElement) : x);
    elementsRef.current = next;
    setElements(next);
    announceRef.current?.(r.kind === "text"
      ? `${canvasElementLabel(el)}: tamaño ${r.size} px`
      : `${canvasElementLabel(el)}: ${Math.round(r.w)} × ${Math.round(r.h)} px`);
    return true;
  };

  // Iteration 0 (O1 "Medidas"): numeric X/Y/W/H for a free-position element
  // (Music today), written through the same functions + persistence as the
  // keyboard nudge and the mouse drag (nudgeMove/nudgeResize →
  // persistDragResult). Rotation goes through the same op the rotate drag
  // persists.
  function setElementGeometry(id: string, target: { x?: number; y?: number; w?: number; h?: number; rotation?: number }) {
    // Phase C (review C-R2): the writes below mutate elementsRef before
    // persisting — the history needs the state before them as its baseline
    // (a pointer gesture already provides one; Enter in Medidas doesn't).
    if (gestureBaselineRef.current) return setElementGeometryNow(id, target);
    historyRef.current?.close();
    gestureBaselineRef.current = { elements: elementsRef.current, room: { ...roomRef.current } };
    try { setElementGeometryNow(id, target); } finally { historyRef.current?.close(); gestureBaselineRef.current = null; }
  }
  function setElementGeometryNow(id: string, target: { x?: number; y?: number; w?: number; h?: number; rotation?: number }) {
    const el = elementsRef.current.find(e => e.id === id);
    if (!el || !canInteract) return;
    if ((el as { locked?: boolean }).locked) return;
    const bounds = { w: effectiveW, h: effectiveH, topOffset: 0 };
    if (target.rotation !== undefined && (el.elementType === "music" || el.elementType === "image" || el.elementType === "text")) {
      // Phase G: Medidas of images and free texts write rotation like Music.
      enqueueOpRef.current(elementOps.update(el.elementType, id, { rotation: target.rotation }));
      return;
    }
    if (target.x !== undefined || target.y !== undefined) {
      const dx = (target.x ?? el.x) - el.x, dy = (target.y ?? el.y) - el.y;
      const next = nudgeMove(elementsRef.current, new Set([id]), dx, dy, bounds);
      const moved = next.find(e => e.id === id);
      if (!moved || (moved.x === el.x && moved.y === el.y)) return;
      elementsRef.current = next;
      setElements(next);
      persistDragResult({ wasDeleted: false, moved: [{ id, type: el.elementType as DragUpResult["moved"][number]["type"], x: moved.x, y: moved.y, startX: el.x, startY: el.y }], rotated: null, resized: null }, []);
      return;
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const cur = el as any;
    const dw = target.w !== undefined ? target.w - (cur.w ?? 0) : 0;
    const dh = target.h !== undefined ? target.h - (cur.h ?? 0) : 0;
    if (!dw && !dh) return;
    const r = dw ? nudgeResize(cur, dw, 0, bounds, profileClampFor(cur)) : nudgeResize(cur, 0, dh, bounds, profileClampFor(cur));
    if (!r || r.kind !== "box") return;
    const dims = { w: r.w, h: r.h, x: r.x, y: r.y };
    const next = elementsRef.current.map(x => x.id === id ? ({ ...x, ...dims } as CanvasElement) : x);
    elementsRef.current = next;
    setElements(next);
    persistDragResult({ wasDeleted: false, moved: [], rotated: null, resized: { id, type: el.elementType as NonNullable<DragUpResult["resized"]>["type"], ...dims } }, []);
  }

  // Review r2: canvas bounds for the chrome placement resolvers
  // (openerPlacement.ts) — the same bounds the drag clamps to.
  // Review D: in the editor shell the chrome also clears the 60px glass
  // topbar and the tool rail (placement only — geometry keeps 44, R1).
  const chromeCanvas: ChromeCanvas = { w: effectiveW, h: effectiveH, topOffset: editorShell ? EDITOR_CHROME_TOP : 44, left: railW };
  // Free text has no stored w/h: its box comes from the last rendered size.
  function textChromeBox(txt: CanvasText): ChromeBox {
    const el = textElRefs.current[txt.id];
    return { x: txt.x, y: txt.y, w: el?.offsetWidth || 100, h: el?.offsetHeight || Math.round((txt.size ?? 16) * 1.2) };
  }

  // Clicking the canvas focuses it (Iteration 0): every mousedown handler
  // inside preventDefault()s, so focus used to stay on <body> (or on the
  // last focused menu control) — indistinguishable from "a panel just
  // closed". Capture phase, so it runs before those handlers; focus() does
  // not affect the mouse events, so drag/resize/selection are unchanged.
  function onCanvasMouseDownCapture(e: React.MouseEvent) {
    if (!canInteract || !canEdit) return;
    const wrapper = canvasWrapperRef.current;
    // React propagates capture events from portaled panels through the
    // card's fiber tree — only real DOM descendants count.
    if (!wrapper || !isEventFromNode(wrapper, e.target)) return;
    const t = e.target as HTMLElement;
    // Review r2 (Critic-2): a pointer press on canvas chrome (layers,
    // corners, lock, LINK...) must not leave focus on that UI button —
    // Delete/arrows/Ctrl+Z would silently stop working. preventDefault keeps
    // the button from taking focus (its click still fires) and focus goes to
    // the canvas. Keyboard activation never passes here.
    if (t.closest?.(`[${CHROME_ATTR}]`)) {
      e.preventDefault();
      if (document.activeElement !== wrapper) wrapper.focus({ preventScroll: true });
      return;
    }
    if (!shouldFocusCanvasOnMouseDown(t as unknown as GuardElement)) return;
    // The free text being edited keeps its caret.
    if (t.closest?.("[data-mnemo-text-editing]")) return;
    if (document.activeElement !== wrapper) wrapper.focus({ preventScroll: true });
  }

  // ── Persistencia ─────────────────────────────────────────────────────────────

  function loadWallpaper(src: string) {
    if (!src) {
      setWallpaper("");
      setWallpaperLoaded(true);
      return;
    }
    setWallpaperLoaded(false);
    const expected = src;
    const img = new Image();
    img.onload = () => {
      if (expected !== src) return;
      setWallpaper(src);
      setWallpaperLoaded(true);
    };
    img.onerror = () => {
      setWallpaper("");
      setWallpaperLoaded(true);
    };
    img.src = src;
  }

  // buildSaveState: pure — converts blob URLs to base64 for a given elements snapshot.
  // Always pass an explicit snapshot; never reads from live state.
  async function buildSaveState(snapshot: CanvasElement[]): Promise<CanvasState> {
    const safe = (url: string) => blobToBase64(url);
    // space_mobile never persists shared-widget content (profile/guestbook/social/
    // music/links/stats/gallery) — it's sourced from "space" at load time via
    // mergeMobileState, so persisting it here would re-introduce stale duplicates.
    const sharedSnapshot = canvasModeRef.current === "space_mobile"
      ? snapshot.filter(e => !SHARED_ELEMENT_TYPES.has(e.elementType))
      : snapshot;
    const sCards       = snapshot.filter(e => e.elementType === "card")      as (CanvasCard        & { elementType: "card" })[];
    const sImages      = snapshot.filter(e => e.elementType === "image")     as (CanvasImageType   & { elementType: "image" })[];
    const sTexts       = snapshot.filter(e => e.elementType === "text")      as (CanvasText        & { elementType: "text" })[];
    const sGalleries   = sharedSnapshot.filter(e => e.elementType === "gallery")   as (CanvasGallery     & { elementType: "gallery" })[];
    const sProfiles    = sharedSnapshot.filter(e => e.elementType === "profile")   as (ProfileCardData   & { elementType: "profile" })[];
    const sMedias      = snapshot.filter(e => e.elementType === "media")     as (CanvasMedia       & { elementType: "media" })[];
    const sGuestbooks  = sharedSnapshot.filter(e => e.elementType === "guestbook") as (GuestbookCardData & { elementType: "guestbook" })[];
    const sSocialCards = sharedSnapshot.filter(e => e.elementType === "social")    as (SocialCardData    & { elementType: "social" })[];
    const sMusicCards  = sharedSnapshot.filter(e => e.elementType === "music")     as (MusicCardData     & { elementType: "music" })[];
    const sLinksCards  = sharedSnapshot.filter(e => e.elementType === "links")     as (LinksCardData     & { elementType: "links" })[];
    const sStatsCards  = sharedSnapshot.filter(e => e.elementType === "stats")     as (StatsCardData     & { elementType: "stats" })[];
    return {
      cards:       await Promise.all(sCards.map(async c => ({ ...c, bgImage: await safe(c.bgImage) }))),
      images:      await Promise.all(sImages.map(async i => ({ ...i, src: await safe(i.src) }))),
      texts:       sTexts,
      galleries:   await Promise.all(sGalleries.map(async g => ({ ...g, images: await Promise.all(g.images.map(async gi => ({ ...gi, src: await safe(gi.src) }))) }))),
      profiles:    await Promise.all(sProfiles.map(async p => ({ ...p, photo: await safe(p.photo), bgImage: await safe(p.bgImage) }))),
      medias:      sMedias,
      guestbooks:  sGuestbooks,
      socialCards: sSocialCards,
      musicCards:  sMusicCards,
      linksCards:  sLinksCards,
      statsCards:  sStatsCards,
      bgColor,
      wallpaper:            await safe(wallpaper),
      wallpaperBlur,
      wallpaperBrightness,
      wallpaperVignette,
      spaceMusic,
      spaceFont,
      spaceCursor,
      hidden:      hiddenMap,
      placements:  placementsMap,
    };
  }

  function applyOp(op: CanvasOp) {
    switch (op.type) {
      case "add_card":
        setElements(p => p.some(e => e.id === op.card.id) ? p : [...p, { ...op.card, elementType: "card" as const }]); break;
      case "update_card":
        setElements(p => p.map(e => e.elementType === "card" && e.id === op.id ? { ...e, ...op.patch } : e)); break;
      case "delete_card":
        setElements(p => p.filter(e => !(e.elementType === "card" && e.id === op.id))); break;

      case "add_image":
        setElements(p => p.some(e => e.id === op.image.id) ? p : [...p, { ...op.image, elementType: "image" as const }]); break;
      case "update_image":
        setElements(p => p.map(e => e.elementType === "image" && e.id === op.id ? { ...e, ...op.patch } : e)); break;
      case "delete_image": {
        console.log("[DELETE_IMAGE OP]", op.id, elements.find(e => e.elementType === "image" && e.id === op.id)?.elementType);
        setElements(p => p.filter(e => !(e.elementType === "image" && e.id === op.id))); break;
      }

      case "add_text":
        setElements(p => p.some(e => e.id === op.text.id) ? p : [...p, { ...op.text, elementType: "text" as const }]); break;
      case "update_text":
        setElements(p => p.map(e => e.elementType === "text" && e.id === op.id ? { ...e, ...op.patch } : e)); break;
      case "delete_text":
        setElements(p => p.filter(e => !(e.elementType === "text" && e.id === op.id))); break;

      case "add_gallery":
        setElements(p => p.some(e => e.id === op.gallery.id) ? p : [...p, { ...op.gallery, elementType: "gallery" as const }]); break;
      case "update_gallery":
        setElements(p => p.map(e => e.elementType === "gallery" && e.id === op.id ? { ...e, ...op.patch } : e)); break;
      case "delete_gallery":
        setElements(p => p.filter(e => !(e.elementType === "gallery" && e.id === op.id))); break;

      case "add_profile":
        setElements(p => p.some(e => e.id === op.profile.id) ? p : [...p, { ...op.profile, elementType: "profile" as const }]); break;
      case "update_profile":
        setElements(p => p.map(e => e.elementType === "profile" && e.id === op.id ? { ...e, ...op.patch } : e)); break;
      case "delete_profile":
        setElements(p => p.filter(e => !(e.elementType === "profile" && e.id === op.id))); break;

      case "add_media":
        setElements(p => p.some(e => e.id === op.media.id) ? p : [...p, { ...op.media, elementType: "media" as const }]); break;
      case "update_media":
        setElements(p => p.map(e => e.elementType === "media" && e.id === op.id ? { ...e, ...op.patch } : e)); break;
      case "delete_media":
        setElements(p => p.filter(e => !(e.elementType === "media" && e.id === op.id))); break;

      case "add_guestbook":
        setElements(p => p.some(e => e.id === op.guestbook.id) ? p : [...p, { ...op.guestbook, elementType: "guestbook" as const }]); break;
      case "update_guestbook":
        setElements(p => p.map(e => e.elementType === "guestbook" && e.id === op.id ? { ...e, ...op.patch } : e)); break;
      case "delete_guestbook":
        setElements(p => p.filter(e => !(e.elementType === "guestbook" && e.id === op.id))); break;

      case "add_social":
        setElements(p => p.some(e => e.id === op.social.id) ? p : [...p, { ...op.social, elementType: "social" as const }]); break;
      case "update_social":
        setElements(p => p.map(e => e.elementType === "social" && e.id === op.id ? { ...e, ...op.patch } : e)); break;
      case "delete_social":
        setElements(p => p.filter(e => !(e.elementType === "social" && e.id === op.id))); break;

      case "add_music":
        setElements(p => p.some(e => e.id === op.music.id) ? p : [...p, { ...op.music, elementType: "music" as const }]); break;
      case "update_music":
        setElements(p => p.map(e => e.elementType === "music" && e.id === op.id ? { ...e, ...op.patch } : e)); break;
      case "delete_music":
        setElements(p => p.filter(e => !(e.elementType === "music" && e.id === op.id))); break;

      case "add_links":
        setElements(p => p.some(e => e.id === op.links.id) ? p : [...p, { ...op.links, elementType: "links" as const }]); break;
      case "update_links":
        setElements(p => p.map(e => e.elementType === "links" && e.id === op.id ? { ...e, ...op.patch } : e)); break;
      case "delete_links":
        setElements(p => p.filter(e => !(e.elementType === "links" && e.id === op.id))); break;

      case "add_stats":
        setElements(p => p.some(e => e.id === op.stats.id) ? p : [...p, { ...op.stats, elementType: "stats" as const }]); break;
      case "update_stats":
        setElements(p => p.map(e => e.elementType === "stats" && e.id === op.id ? { ...e, ...op.patch } : e)); break;
      case "delete_stats":
        setElements(p => p.filter(e => !(e.elementType === "stats" && e.id === op.id))); break;

      case "set_bg":
        setBgColor(op.value);
        break;
      case "set_wallpaper":
        setWallpaper(op.value); setWallpaperLoaded(true);
        break;
      case "set_wallpaper_blur":       setWallpaperBlur(op.value);       break;
      case "set_wallpaper_brightness": setWallpaperBrightness(op.value); break;
      case "set_wallpaper_vignette":   setWallpaperVignette(op.value);   break;
      case "set_space_music":          setSpaceMusic(op.value);          break;
      case "set_space_font":           setSpaceFont(op.value);           break;
      case "set_space_cursor":         setSpaceCursor(op.value);         break;
      case "move_elements":
        setElements(p => p.map(e => {
          const m = op.moves.find(m => m.id === e.id);
          return m ? { ...e, x: m.x, y: m.y } as CanvasElement : e;
        }));
        break;
    }
  }

  function markActive(isProfileUpdate = false) {
    const uid = currentUserIdRef.current;
    if (!uid) return;
    const now = Date.now();
    const patch: Record<string, string> = {};

    if (now - lastActivityWriteRef.current > 30_000) {
      patch.last_active_at = new Date().toISOString();
      lastActivityWriteRef.current = now;
    }
    if (isProfileUpdate && now - lastProfileWriteRef.current > 30_000) {
      patch.last_profile_update_at = new Date().toISOString();
      lastProfileWriteRef.current = now;
    }
    if (Object.keys(patch).length === 0) return;
    // profiles has no last_active_at / last_profile_update_at columns (every
    // write was a 400): nothing is sent until they exist.
    void patch;
  }

  // ── History (Editor v3 Phase C) ──────────────────────────────────────────
  roomRef.current = {
    set_bg: bgColor, set_wallpaper: wallpaper, set_wallpaper_blur: wallpaperBlur,
    set_wallpaper_brightness: wallpaperBrightness, set_wallpaper_vignette: wallpaperVignette,
    set_space_music: spaceMusic, set_space_font: spaceFont, set_space_cursor: spaceCursor,
  };
  /** An element's state before the current gesture (its start, for gestures
   * that write only at the end) or right now. */
  function beforeOfElement(id: string): Snap {
    const base = gestureBaselineRef.current?.elements ?? elementsRef.current;
    const el = base.find(e => e.id === id);
    return el ? snap(el) : ABSENT;
  }
  /** Records one write into the open history entry: "before" the first time
   * a target is touched in the gesture, "after" = this op applied to the
   * target's latest state in the entry (several writes chain correctly
   * within one task, before React re-renders). */
  function recordOp(op: CanvasOp) {
    const h = historyRef.current!;
    // Review C-6: nothing is an undo step before the user's first
    // interaction (load-time seeding, the free-layout defaults effect).
    if (!historyArmedRef.current) return;
    if (isSystemLayoutWrite(op as { type: string; patch?: unknown }, {
      // Phase D: right after an undo / redo (e.g. from the topbar button,
      // itself a pointer gesture) the card's re-centering is a system write.
      pointerActive: h.isPointerActive() && Date.now() - lastHistoryApplyRef.current > 1000, entryOpen: h.isOpen(),
    })) return;
    // Review C-4: typing pauses longer than slider arrows ("blur o pausa").
    const idle = isTextEntry(document.activeElement as HTMLElement | null) ? HISTORY_TEXT_IDLE_MS : undefined;
    const baseline = gestureBaselineRef.current;
    // Review C-3: a field committing on blur (Hex, NumberField, a link)
    // when the user clicks something else is its OWN step: it is recorded
    // against the gesture baseline, then the baseline moves past it.
    const blurCommit = blurCommitRef.current || inOwnHistoryStep();
    if (op.type.startsWith("set_")) {
      const key = `room:${op.type}`;
      const room = baseline?.room ?? roomRef.current;
      const after = snap((op as { value: unknown }).value);
      h.record(key, snap(room[op.type]), after, idle);
      if (blurCommit && baseline) baseline.room = { ...baseline.room, [op.type]: after.value };
      return;
    }
    const ids = op.type === "move_elements" ? op.moves.map(m => m.id) : [opElementId(op as ElementOp)].filter((i): i is string => !!i);
    for (const id of ids) {
      const key = `el:${id}`;
      const prev = h.pendingAfter(key) ?? beforeOfElement(id);
      let after: Snap;
      if (op.type === "move_elements") {
        const m = op.moves.find(mv => mv.id === id)!;
        after = prev.present ? snap({ ...(prev.value as object), x: m.x, y: m.y }) : prev;
      } else {
        const next = reduceOp(prev.present ? [prev.value as CanvasElement] : [], op).filter(e => e.id === id).pop();
        after = next ? snap(next) : ABSENT;
      }
      h.record(key, beforeOfElement(id), after, idle);
      if (blurCommit && baseline) {
        const rest = baseline.elements.filter(e => e.id !== id);
        baseline.elements = after.present ? [...rest, after.value as CanvasElement] : rest;
      }
    }
  }
  /** Writes an undone / redone entry back through the existing ops (so
   * persistence, Publish and the public view stay unchanged), without
   * recording it again. Only the keys the entry changed are written. */
  function applyHistoryEntry(entry: HistoryEntry, dir: "undo" | "redo") {
    const { ops, addedIds, removedIds } = historyOps(entry, dir, id => elementsRef.current.find(e => e.id === id));
    const shared: readonly string[] = SHARED_WIDGET_KINDS;
    for (const op of ops) {
      // Review C-R4: in the space canvases a deleted shared widget was
      // persisted as hide_widget — bringing it back must un-hide it too
      // (show_widget, an existing op), or it vanishes again on reload.
      const kind = op.type.startsWith("add_") ? op.type.slice(4) : null;
      if (kind && shared.includes(kind) && isSpaceCanvas(canvasModeRef.current)) {
        enqueueOp({ type: "show_widget", widgetType: kind as SharedWidgetKind, id: opElementId(op)! }, { record: false });
      }
      enqueueOp(op as unknown as CanvasOp, { record: false, undo: true });
      const global = GLOBAL_SETTING_OF_OP[op.type];
      if (global) saveGlobalSettingsToSpace({ [global]: (op as { value?: unknown }).value }).catch(() => {});
    }
    // Review C-1: only steps that bring elements back or remove them touch
    // the selection (a deleted element reappears selected, as the old undo
    // did; an undone add just leaves the selection). A plain property change
    // never moves it — the inspector stays on the object being edited.
    const cur = selIdsRef.current;
    if (addedIds.length) setSelectedIds(new Set(addedIds));
    else if (removedIds.some(id => cur.has(id))) setSelectedIds(new Set([...cur].filter(id => !removedIds.includes(id))));
    // …and focus never falls to <body> (a control that unmounted with the
    // step, a closed inspector): the inspector's h2 if open, else the canvas.
    requestAnimationFrame(() => {
      const a = document.activeElement;
      if (a && a !== document.body) return;
      const h2 = inspectorOpenRef.current ? document.getElementById(INSPECTOR_TITLE_ID) : null;
      (h2 ?? canvasWrapperRef.current)?.focus({ preventScroll: true });
    });
  }
  function runHistory(dir: "undo" | "redo") {
    const h = historyRef.current!;
    lastHistoryApplyRef.current = Date.now();
    const entry = dir === "undo" ? h.undo() : h.redo();
    if (!entry) { announceRef.current?.(dir === "undo" ? "Nada para deshacer" : "Nada para rehacer"); return; }
    applyHistoryEntry(entry, dir);
    // Review C-5: say WHAT changed (it may be out of view).
    announceRef.current?.(`${dir === "undo" ? "Deshecho" : "Rehecho"}: ${entryLabel(entry)}`);
  }
  const runHistoryRef = useRef(runHistory);
  runHistoryRef.current = runHistory;

  // myLand Premium (2026-12-09): a new account without Premium can't turn on a Premium effect or add a sticker or a
  // room image: the paywall opens and nothing changes (closing it leaves the card as it was).
  // 2026-12-21: the visit counter is Premium too (only turning it ON: a card that already shows it keeps it), and a
  // sticker or room image from the community gallery fits within communityRoom() (0 until the gallery exists).
  // 2026-12-28: an account from before Premium keeps the stickers and images it has, and can't add new ones either (decoLockedForMe).
  // Its effects stay as they were. Undoing a delete is not adding.
  function premiumBlock(op: CanvasOp): PaywallReason | null {
    if (op.type === "add_image") {
      const room = communityRoom(elementsRef.current);
      return isCommunityAsset(op.image?.src) && room.images > 0 ? null : "images";
    }
    if (op.type !== "update_profile") return null;
    const cur = elementsRef.current.find(e => e.elementType === "profile" && e.id === op.id) as unknown as ProfileCardData | undefined;
    const era = premiumLockedForMe();
    if (era && op.patch.effects !== undefined) {
      const before = premiumFxUsed(cur?.effects);
      if (premiumFxUsed(op.patch.effects).some(l => !before.includes(l))) return "cardFx";
    }
    if (Array.isArray(op.patch.stickers) && op.patch.stickers.length > (cur?.stickers?.length ?? 0)) {
      const before = new Set((cur?.stickers ?? []).map(s => s.id));
      const added = op.patch.stickers.filter(s => !before.has(s.id));
      const room = communityRoom(elementsRef.current);
      const ok = added.every(s => isCommunityAsset(s.src)) && added.length <= room.stickers;
      if (!ok) return "stickers";
    }
    if (era && op.patch.showViews === true && !cur?.showViews) return "views";
    return null;
  }
  // Pocket OS (2026-12-14), every account: a theme or icon change needs Premium, turning the player on needs Pro /
  // Fundador. Nothing is applied without it (the base also strips it from what's published: _canvas_pocket_guard).
  function pocketBlock(op: CanvasOp): PaywallReason | null {
    if (op.type !== "update_profile") return null;
    const cur = elementsRef.current.find(e => e.elementType === "profile" && e.id === op.id) as unknown as ProfileCardData | undefined;
    return pocketGate(cur, op.patch, { premium: myPremiumNow(), tier: myProNow()?.tier });
  }
  /** `system`: the app's own re-centering, not a choice of the person — no paywall (the plan may not be read yet). `undo`: ⌘Z / redo. */
  function enqueueOp(op: CanvasOp, opts: { record?: boolean; system?: boolean; undo?: boolean } = {}) {
    if (!canEdit) return;
    if (!opts.system && (premiumLockedForMe() || (decoLockedForMe() && !opts.undo))) { const why = premiumBlock(op); if (why) { openPaywall(why); return; } }
    if (!opts.system) { const why = pocketBlock(op); if (why) { openPaywall(why); return; } }
    userInteractedRef.current = true;
    if (opts.record !== false) recordOp(op);
    if (!firstEditRef.current && currentUserId) {
      firstEditRef.current = true;
      analytics.canvasEdit(currentUserId, op.type);
    }
    // Deleting an image never removes its file right away: undo brings the
    // element back with the same src (it came back invisible when the file
    // was gone — bug of 2026-10-26), and the published room may still show
    // it until the next publish. Files no canvas references any more are
    // queued by queueOrphanedAssets on compaction and collected later.
    applyOp(op);
    const persistedOps = buildPersistedOps(op, canvasModeRef.current);
    for (const { op: pOp } of persistedOps) {
      if (pOp.type === "hide_widget" || pOp.type === "show_widget") {
        setHiddenMap(h => reduceHidden(h, pOp));
      } else if (pOp.type === "update_placement") {
        setPlacementsMap(p => reducePlacements(p, pOp));
      }
    }
    opsQueueRef.current.push(...persistedOps);
    if (isSpaceCanvas(canvasModeRef.current)) {
      dirtyRef.current = true;
      setPublishState(s => (s === "publishing" ? s : "pending"));
      setEditCount(c => c + 1);
    }
    markActive(op.type === "update_profile" || isSpaceCanvas(canvasModeRef.current));

    scheduleFlush();
  }
  function scheduleFlush() {
    const now = Date.now();
    if (flushTimerRef.current === null) flushFirstAtRef.current = now;
    else window.clearTimeout(flushTimerRef.current);
    const wait = Math.max(now - flushFirstAtRef.current >= 2000 ? 0 : 600, flushAfterRef.current - now);
    flushTimerRef.current = window.setTimeout(() => { flushTimerRef.current = null; void flushOpsRef.current(); }, wait);
  }
  enqueueOpRef.current = enqueueOp;


  // ── Keyboard shortcuts (DELETE / Ctrl+C / Ctrl+V / Ctrl+D / Ctrl+Z) ──────────
  useEffect(() => {
    // Viewport → canvas coordinate conversion (accounts for scroll)
    function toCanvasPos(clientX: number, clientY: number) {
      const rect   = canvasWrapperRef.current?.getBoundingClientRect();
      const scroll = canvasWrapperRef.current?.parentElement?.scrollTop ?? 0;
      if (!rect) return null;
      return { x: clientX - rect.left, y: clientY - rect.top + scroll };
    }

    // Paste items centered on mousePos (or +24px offset). Phase C: the adds
    // are recorded by enqueueOp as ONE history entry (closed around it).
    function pasteItems(all: CanvasElement[], mousePos: { x: number; y: number } | null) {
      const { kept: items, dropped } = withinImageLimit(all, imageCount(), myLimits().images);
      if (dropped) sayImageLimit();
      if (!items.length) return;
      historyRef.current?.close();
      let dx = 24, dy = 24;
      if (mousePos) {
        const xs = items.map(el => (el as { x: number }).x);
        const ys = items.map(el => (el as { y: number }).y);
        const ws = items.map(el => (el as { w?: number }).w ?? 0);
        const hs = items.map(el => (el as { h?: number }).h ?? 0);
        const cx = (Math.min(...xs) + Math.max(...xs.map((x, i) => x + ws[i]))) / 2;
        const cy = (Math.min(...ys) + Math.max(...ys.map((y, i) => y + hs[i]))) / 2;
        dx = mousePos.x - cx;
        dy = mousePos.y - cy;
      }
      const newIds: string[] = [];
      items.forEach(el => {
        const newId = crypto.randomUUID();
        newIds.push(newId);
        zCounter.current += 1;
        const base = {
          ...el, id: newId,
          x: (el as { x: number }).x + dx,
          y: (el as { y: number }).y + dy,
          zIndex: zCounter.current,
          // Don't inherit storage_path: pasted images share the src URL with the
          // original; if the copy is deleted we must not remove the shared file.
          ...(el.elementType === "image" ? { storage_path: undefined, isLocal: false } : {}),
        };
        // Same kinds as before (cards / images / texts / galleries / media);
        // the add op itself comes from the element controller.
        if (PASTEABLE_KINDS.has(el.elementType)) enqueueOpRef.current(elementOps.add(base as CanvasElement));
      });
      setSelectedIds(new Set(newIds));
      historyRef.current?.close();
    }

    function handler(e: KeyboardEvent) {
      if (!canInteractRef.current) return;

      // Escape — clear selection. Non-destructive, so it keeps the old
      // NEGATIVE guard (anything but text fields / editor surfaces), which
      // also covers focus on <body>.
      // Phase 2: F6 moves focus between the canvas and the open inspector
      // (both ways — it runs before the editor guard on purpose).
      if (e.key === "F6" && inspectorOpenRef.current) {
        const active = document.activeElement as HTMLElement | null;
        const inInspector = !!active?.closest?.('aside[aria-label="Inspector"]');
        e.preventDefault();
        if (inInspector) canvasWrapperRef.current?.focus({ preventScroll: true });
        else if (inspectorCollapsedRef.current) expandInspectorRef.current();
        else document.getElementById(INSPECTOR_TITLE_ID)?.focus({ preventScroll: true });
        return;
      }

      // Phase C: Ctrl/⌘+Z undoes, Ctrl/⌘+Shift+Z / Ctrl+Y redo — the global
      // history, with focus on the canvas OR on an editor surface (the
      // inspector, a popover, a menu), so a style change is undone right
      // where it was made. Inside a text field the browser's own text undo
      // wins; with focus on <body> nothing happens (undoShortcutOwner).
      const histKey = historyShortcut(e);
      if (histKey) {
        const owner = undoShortcutOwner(e.target as HTMLElement | null, document.activeElement as HTMLElement | null);
        if (owner !== "history") return;
        e.preventDefault();
        runHistoryRef.current(histKey);
        return;
      }

      if (e.key === "Escape") {
        if (isEditingInput(e)) return;
        // Phase 2 Esc layering, on the canvas: a first Esc closes the open
        // inspector (focus stays on the canvas), the next one deselects.
        if (inspectorOpenRef.current) {
          closeInspector();
          return;
        }
        if (selIdsRef.current.size) announceRef.current?.("Selección vacía");
        setSelectedIds(new Set());
        return;
      }

      // Iteration 0: every other shortcut edits/destroys the selection, so
      // it runs ONLY with focus really on the canvas (positive guard — see
      // canvasShortcutAllowed in editorGuards.ts). Focus on <body> (after a
      // panel/popover closed or a button unmounted itself) never counts.
      // This replaces Block 1's isEditorOpen() gate, which depended on what
      // was MOUNTED and would block everything once the inspector is
      // always mounted (Iteration 1).
      if (!canvasShortcutAllowed(e.target as GuardElement | null, document.activeElement as GuardElement | null)) return;

      // Phase D: rail tools — V Seleccionar, A Agregar (the "+" menu), L Capas
      // (Phase E). Plain letters, so only here, after the canvas-focus guard.
      if (!e.ctrlKey && !e.metaKey && !e.altKey && railKeyRef.current?.((e.key ?? "").toLowerCase())) { e.preventDefault(); return; }
      // Liquid glass L6: "/" or ⌘K / Ctrl+K searches the open inspector's
      // settings (DS dock search); nothing open = the browser keeps the key.
      if (inspectorOpenRef.current && isSearchShortcut(e)) { e.preventDefault(); openSettingsSearch(); return; }
      // Etapa 3b: nothing open → ⌘K / "/" searches «Mi card» (the parts).
      if (isSearchShortcut(e) && deskFilesSearchRef.current) { e.preventDefault(); deskFilesSearchRef.current.focus(); return; }
      // Phase C: a held arrow nudge moves elements live and persists on
      // keyup — its history "before" is the state at the FIRST arrow.
      if (e.key?.startsWith("Arrow") && !gestureBaselineRef.current) {
        historyRef.current?.close();
        gestureBaselineRef.current = { elements: elementsRef.current, room: { ...roomRef.current } };
      }
      // O1 + keyboard selection (arrows, Ctrl/⌘+arrows, [ ] and Enter) —
      // lives in render scope (needs the current elements/bounds/mode).
      if (canvasKeyRef.current?.(e)) return;

      // DELETE / BACKSPACE — same path as trash: enqueueOp handles storage + DB cleanup
      if (e.key === "Delete" || e.key === "Backspace") {
        const rawIds = selIdsRef.current;
        if (!rawIds.size) return;
        // The Presentation Card is never deleted (user decision 2026-10-21:
        // it is the core of the profile and always exists, even blank) —
        // alone or as a passenger in a multi-selection.
        const ids = resolveBulkDeleteIds(rawIds, elementsRef.current);
        if (!ids.size) return;
        // Every selectable kind is deleted (Iteration 0), through the
        // element controller. Phase C: ONE history entry (closed around it)
        // whose undo re-adds them all, selected, and whose redo deletes
        // them again.
        const doomed = elementsRef.current.filter(el => ids.has(el.id));
        const remove = () => {
          historyRef.current?.close();
          doomed.forEach(el => enqueueOpRef.current(elementOps.remove(el.elementType, el.id)));
          historyRef.current?.close();
          const undoKey = isMacPlatform() ? "⌘Z" : "Ctrl+Z";
          announceRef.current?.(doomed.length === 1 ? `Elemento eliminado. ${undoKey} para deshacer` : `${doomed.length} elementos eliminados. ${undoKey} para deshacer`);
          setSelectedIds(new Set());
        };
        if (doomed.some(el => el.elementType === "image")) askBeforeDelete("images", remove); else remove();
        return;
      }

      // Ctrl+C — deep-clone selection into internal clipboard (ProfileCards excluded)
      if ((e.ctrlKey || e.metaKey) && e.key === "c") {
        const ids = selIdsRef.current;
        if (!ids.size) return;
        internalClipboard.current = structuredClone(
          elementsRef.current.filter(el => ids.has(el.id) && el.elementType !== "profile")
        );
        return;
      }

      // Ctrl+V — paste clipboard elements centered at current mouse position
      if ((e.ctrlKey || e.metaKey) && e.key === "v") {
        const items = internalClipboard.current;
        if (!items.length) return;
        e.preventDefault();
        const m = lastMousePosRef.current;
        pasteItems(items, m.x || m.y ? toCanvasPos(m.x, m.y) : null);
        return;
      }

      // Ctrl+D — duplicate selection centered at current mouse position
      if ((e.ctrlKey || e.metaKey) && e.key === "d") {
        e.preventDefault();
        const ids = selIdsRef.current;
        if (!ids.size) return;
        const toDup = structuredClone(
          elementsRef.current.filter(el => ids.has(el.id) && el.elementType !== "profile")
        );
        if (!toDup.length) return;
        const m = lastMousePosRef.current;
        pasteItems(toDup, m.x || m.y ? toCanvasPos(m.x, m.y) : null);
        return;
      }


    }

    // O1: a held arrow updates local state on keydown (like mousemove);
    // releasing it persists (like mouseup). Also flushed on window blur
    // (alt-tab mid-press) — see flushNudgeRef.
    // Phase C: the nudge persists here, so its history entry ends here.
    function endNudgeGesture() {
      if (historyRef.current?.isPointerActive()) return;
      historyRef.current?.close();
      gestureBaselineRef.current = null;
    }
    function upHandler(e: KeyboardEvent) {
      if (e.key?.startsWith("Arrow")) { flushNudgeRef.current?.(); endNudgeGesture(); }
    }
    function blurHandler() { flushNudgeRef.current?.(); endNudgeGesture(); }

    window.addEventListener("keydown", handler);
    window.addEventListener("keyup", upHandler);
    window.addEventListener("blur", blurHandler);
    return () => {
      window.removeEventListener("keydown", handler);
      window.removeEventListener("keyup", upHandler);
      window.removeEventListener("blur", blurHandler);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── History gesture boundaries (Editor v3 Phase C) ─────────────────────────
  // One pointer gesture (slider / color drag, a click, a canvas drag /
  // resize / rotate) = one history entry: it opens at pointerdown — with a
  // baseline of the state at that moment — and closes once the pointerup
  // task (mouseup → persistDragResult, click handlers) has run. Keyboard /
  // typing gestures close after ~500ms without writes (editorHistory.ts) or
  // when focus moves. System writes (ProfileCard re-centering) are not
  // recorded (isSystemLayoutWrite).
  useEffect(() => {
    if (!canEdit) return;
    const h = historyRef.current!;
    // The color popover and uploads reach this history (holdHistoryStep /
    // ownHistoryStep in editorHistory.ts).
    bindEditorHistory(h);
    const arm = () => { historyArmedRef.current = true; };
    const down = () => {
      arm();
      h.pointerDown();
      gestureBaselineRef.current = { elements: elementsRef.current, room: { ...roomRef.current } };
    };
    const up = () => {
      setTimeout(() => { h.pointerUp(); gestureBaselineRef.current = null; }, 0);
    };
    const focus = () => h.focusChanged();
    // Review C-3: a blur-commit (Hex, NumberField, a link field) during the
    // pointerdown of the NEXT gesture is recorded as its own step: flagged
    // while the focusout is dispatched, closed right after. A task, not a
    // microtask (closure review N1): microtasks run between listeners, i.e.
    // BEFORE React's own focusout listener fires the onBlur commit.
    const focusOut = () => {
      if (!h.isPointerActive()) return;
      blurCommitRef.current = true;
      setTimeout(() => { blurCommitRef.current = false; h.close(); }, 0);
    };
    window.addEventListener("pointerdown", down, true);
    window.addEventListener("pointerup", up, true);
    window.addEventListener("pointercancel", up, true);
    document.addEventListener("focusin", focus);
    window.addEventListener("focusout", focusOut, true);
    window.addEventListener("keydown", arm, true);
    // N2: dropping a file can be the first interaction.
    window.addEventListener("drop", arm, true);
    return () => {
      window.removeEventListener("drop", arm, true);
      bindEditorHistory(null);
      window.removeEventListener("focusout", focusOut, true);
      window.removeEventListener("keydown", arm, true);
      window.removeEventListener("pointerdown", down, true);
      window.removeEventListener("pointerup", up, true);
      window.removeEventListener("pointercancel", up, true);
      document.removeEventListener("focusin", focus);
    };
  }, [canEdit]);

  // ── Paste image from clipboard (screenshots, Discord, etc.) ──────────────────
  useEffect(() => {
    function handler(e: ClipboardEvent) {
      if (!canInteractRef.current) return;
      if (isEditingInput(e)) return;
      const items = Array.from(e.clipboardData?.items ?? []);
      const imageFiles = items
        .filter(item => item.kind === "file" && item.type.startsWith("image/"))
        .map(item => item.getAsFile())
        .filter((f): f is File => f !== null);
      if (!imageFiles.length) return;
      e.preventDefault();
      const { x, y } = lastMousePosRef.current;
      const pos = canvasWrapperRef.current
        ? { x: x - canvasWrapperRef.current.getBoundingClientRect().left, y: y - canvasWrapperRef.current.getBoundingClientRect().top + (canvasWrapperRef.current.parentElement?.scrollTop ?? 0) }
        : { x: window.innerWidth / 2, y: window.innerHeight / 2 };
      processImageFiles(imageFiles, pos);
    }
    document.addEventListener("paste", handler);
    return () => document.removeEventListener("paste", handler);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function flushOps() {
    if (flushingRef.current) return;
    if (!opsQueueRef.current.length) return;
    flushingRef.current = true;
    // Phase C (plan §5 "Persistencia"; touches the protected queue — reason,
    // behavior and risk documented in the plan, Fase C): consecutive update
    // patches of the same object that queued while a flush was in flight
    // merge into one row. Order is kept; only ADJACENT updates of the same
    // op type / id / canvas merge, so nothing is lost or reordered.
    const batch = mergeQueuedPatches([...opsQueueRef.current]);
    opsQueueRef.current = [];
    try {
      const userId = currentUserIdRef.current;
      if (!userId) {
        // Re-enqueue: can't persist without auth
        opsQueueRef.current.unshift(...batch);
        return;
      }
      const supabase = createClient();
      const stamps = stampOps(batch.length);
      const rows = batch.map(({ op, canvas_type }, i) => ({
        user_id: userId,
        canvas_type,
        op,
        created_at: stamps[i],
      }));
      const { error, status } = await supabase.from("canvas_ops").insert(rows);
      if (error) {
        console.error("[OPS INSERT ERROR]", error);
        opsQueueRef.current.unshift(...batch);
        const renewed = await renewIfRefused(status, () => supabase.auth.refreshSession());
        flushAfterRef.current = Date.now() + saveWait(renewed ? 1 : ++flushFailsRef.current);
      } else {
        flushFailsRef.current = 0; flushAfterRef.current = 0;
        opsSinceCompactRef.current += rows.length;
        // Only count the stored ops when this visit alone may have reached the
        // compaction threshold (the count was a query after EVERY insert).
        if (opsSinceCompactRef.current >= 50) compactOps();
      }
    } catch (err) {
      console.error("[OPS FLUSH EXCEPTION]", err);
      opsQueueRef.current.unshift(...batch);
      flushAfterRef.current = Date.now() + saveWait(++flushFailsRef.current);
    } finally {
      flushingRef.current = false;
      // Something came in meanwhile: at once. It failed: later, each time a bit more.
      if (opsQueueRef.current.length) { if (flushAfterRef.current > Date.now() || !currentUserIdRef.current) scheduleFlush(); else flushOps(); }
    }
  }

  flushOpsRef.current = flushOps;

  // Mis salas (2026-12-01): save the room as it is now / put a saved one (draft + published), then reload.
  async function saveRoomPreset(name: string, id?: string | null): Promise<string | null> {
    if (canvasModeRef.current !== "space") return "error";
    const state = await buildSaveState(elements);
    const { error } = await createClient().rpc("room_preset_save", { p_id: id ?? null, p_name: name, p_data: state });
    return error ? error.message : null;
  }
  async function applyRoomPreset(id: string): Promise<string | null> {
    const userId = currentUserIdRef.current;
    if (!userId || canvasModeRef.current !== "space") return "error";
    await flushOpsRef.current().catch(() => undefined);
    const sb = createClient();
    const { data, error } = await sb.rpc("room_preset_take", { p_id: id });
    if (error || !data) return error?.message ?? "error";
    const state = data as CanvasState;
    sessionIdRef.current++;
    opsQueueRef.current = [];
    const { error: e2 } = await sb.from("canvases").upsert(
      { user_id: userId, type: "space", data: withPublished(state, state), updated_at: new Date().toISOString() },
      { onConflict: "user_id,type" });
    if (e2) return e2.message;
    await sb.from("canvas_ops").delete().eq("user_id", userId).eq("canvas_type", "space");
    window.location.reload();
    return null;
  }

  async function compactOps() {
    const mode    = canvasModeRef.current;
    const session = sessionIdRef.current;
    // Capture elements synchronously before any await so the snapshot is
    // consistent with the ops batch we're about to compact.
    const elementsAtCompact = elements;
    const userId = currentUserIdRef.current;
    if (!userId || session !== sessionIdRef.current) return;
    const supabase = createClient();
    const { count } = await supabase
      .from("canvas_ops")
      .select("*", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("canvas_type", mode);
    if (!count || count < 50) { opsSinceCompactRef.current = count ?? 0; return; }
    opsSinceCompactRef.current = 0;
    const state = await buildSaveState(elementsAtCompact);
    if (session !== sessionIdRef.current) return;

    // Queue any assets that disappeared since the last save (non-blocking)
    const prevState = lastSavedStateRef.current;
    if (prevState) {
      queueOrphanedAssets(userId, prevState, state).catch(e =>
        console.error("[storage-gc] queueOrphanedAssets failed:", e)
      );
    }
    lastSavedStateRef.current = state;

    // Never drop the published snapshot: read it from the row when this
    // session doesn't hold it.
    let published = publishedRef.current;
    if (mode === "space" && !published) {
      const { data: row } = await supabase.from("canvases").select("data").eq("user_id", userId).eq("type", "space").maybeSingle();
      published = ((row?.data ?? null) as (CanvasState & { published?: CanvasState }) | null)?.published ?? null;
      if (session !== sessionIdRef.current) return;
    }
    const { error } = await supabase.from("canvases").upsert(
      { user_id: userId, type: mode, data: mode === "space" ? withPublished(state, published) : state, updated_at: new Date().toISOString() },
      { onConflict: "user_id,type" }
    );
    if (error) { console.error("[COMPACT ERROR]", error); return; }
    await supabase.from("canvas_ops").delete()
      .eq("user_id", userId)
      .eq("canvas_type", mode);
  }

  // Explorar v2 (2026-11-27): after a save, once the owner stops for a few
  // seconds, the card's picture + ranking numbers are refreshed
  // (lib/export/exploreThumb.ts) — at most once a minute, only with the card
  // on screen as visitors see it (not flipped, not mid-arrange / sticker edit).
  const exploreThumbRef = useRef<{ timer: number | null; last: number; state: CanvasState | null; busy: boolean; sig: string }>({ timer: null, last: 0, state: null, busy: false, sig: "" });
  const thumbEnvRef = useRef({ bgColor, wallpaper, blur: 0, brightness: 100, vignette: 0, wallOpen: false, hidden: false });
  thumbEnvRef.current = { bgColor, wallpaper, blur: wallpaperBlur, brightness: wallpaperBrightness, vignette: wallpaperVignette, wallOpen, hidden: phoneExploreShown || (phoneEdit && phoneTab !== "editar" && phoneTab !== "inicio") };
  function scheduleExploreThumb(state: CanvasState) {
    const t = exploreThumbRef.current;
    t.state = state;
    if (t.timer !== null) clearTimeout(t.timer);
    // 2026-12-01 (load: ~14 uploads a day per person): at most every 10 min, and only when the card changed (runExploreThumb).
    const wait = Math.max(6000, 600_000 - (Date.now() - t.last));
    t.timer = window.setTimeout(runExploreThumb, wait);
  }
  async function runExploreThumb() {
    const t = exploreThumbRef.current;
    t.timer = null;
    const uid = currentUserIdRef.current, state = t.state;
    if (!uid || !state || t.busy || canvasModeRef.current !== "space") return;
    const env = thumbEnvRef.current;
    const html = document.documentElement;
    const busyUi = document.visibilityState !== "visible" || env.wallOpen || env.hidden || html.hasAttribute("data-arrange") || stickerEditing.get().cardId !== null;
    if (busyUi || publishingRef.current || dirtyRef.current) { t.timer = window.setTimeout(runExploreThumb, 15_000); return; }
    // myLand Premium: the photo is taken from the editor's card, so while it is trying Premium things it is not taken.
    if (premiumLockedForMe()) { const u = premiumUse(state); if (u.fx.length || u.stickers) return; }
    const card = publicCardOf(state);
    const el = card ? document.querySelector<HTMLElement>(`[data-profile-card][data-card-id="${card.id}"]`) : null;
    if (!card || !el || el.getBoundingClientRect().width < 10) return;
    if (!cardInSight(el)) { t.timer = window.setTimeout(runExploreThumb, 15_000); return; }
    const bg = { color: env.bgColor, imageUrl: env.wallpaper || undefined, blur: env.blur, brightness: env.brightness, vignette: env.vignette };
    let sig = "";
    try { sig = JSON.stringify([card, state.images, state.texts, bg]); } catch { /* ignore */ }
    if (sig && sig === t.sig) return;
    t.busy = true;
    try {
      if (await publishExploreThumb(uid, el, card, state, bg)) t.sig = sig;
      t.last = Date.now();
    } finally { t.busy = false; }
  }

  // Feed v3 (2026-11-28): after a publish, the card names its stickers / room
  // images; the ones the database did not know yet show in the favorites' Feed
  // ("@x agregó un sticker") and in Explorar › Stickers. Only when the list changed.
  const notedRef = useRef("");
  function noteNewResources(state: CanvasState) {
    try {
      const card = (state.profiles ?? [])[0] as { stickers?: import("@/types").CardSticker[] } | undefined;
      const list = resourcesOf(card?.stickers, state.images).map(r => ({ k: r.key, s: r.src }));
      const sig = list.map(r => r.k).join(",");
      if (!list.length || sig === notedRef.current) return;
      notedRef.current = sig;
      createClient().rpc("note_resources", { p_items: list.slice(0, 40) }).then(() => {}, () => {});
    } catch { /* non-blocking */ }
  }

  async function publishSpace() {
    if (!canvasIdRef.current || publishingRef.current || !dirtyRef.current) return;
    publishingRef.current = true; dirtyRef.current = false;
    setPublishState("publishing");

    try {
      const supabase = createClient();

      const elementsSnapshot = structuredClone(elements)
        .filter(e => e.isPublic === true)
        .filter(e => {
          if (e.elementType === "image") {
            return e.src && e.src.startsWith("http");
          }
          return true;
        });
      const state = await buildSaveState(elementsSnapshot);

      // Publicar: the working copy AND the snapshot visitors see.
      const { error, status } = await supabase
        .from("canvases")
        .update({ data: withPublished(state, state), updated_at: new Date().toISOString() })
        .eq("id", canvasIdRef.current);

      if (!error) {
        publishFailsRef.current = 0;
        publishedRef.current = state;
        scheduleExploreThumb(state);
        noteNewResources(state);
        if (!firstPublishTrackedRef.current) { firstPublishTrackedRef.current = true; track("publish", phoneEdit ? { phone: true, auto: true } : { auto: true }); }
        if (dirtyRef.current) setPublishState("pending");
        else {
          setPublishState("success");
          setTimeout(() => { setPublishState(s => (s === "success" ? "idle" : s)); }, 1500);
        }
      } else {
        if (!(await renewIfRefused(status, () => supabase.auth.refreshSession()))) publishFailsRef.current++;
        dirtyRef.current = true; setPublishState("pending");
      }
    } catch (e) {
      console.error("[PUBLISH ERROR]", e);
      publishFailsRef.current++;
      dirtyRef.current = true; setPublishState("pending");
    } finally {
      publishingRef.current = false;
    }
  }
  publishSpaceRef.current = publishSpace;

  // Carga (inicial y al cambiar de modo) con flush no-bloqueante y session guard
  const loadRetryRef = useRef(0);
  useEffect(() => {
    // 2026-12-14 (@wacho_fumado y 36 cuentas más): when the base was slow, the read of the room failed, the editor
    // took it for an EMPTY room and created a blank card on top of the real one ("my edited card behind, a vanilla
    // card in front"). A failed read is never "no room": the editor keeps loading and tries again.
    function retryLater(session: number) {
      const n = loadRetryRef.current++;
      const wait = [1500, 4000, 8000, 15000][Math.min(n, 3)];
      window.setTimeout(() => { if (session === sessionIdRef.current) void switchCanvas(); }, wait);
    }
    async function switchCanvas() {
      const prevMode = canvasModeRef.current;
      const wasLoaded = hasLoadedRef.current;

      sessionIdRef.current += 1;
      canvasModeRef.current = canvasMode;
      const sessionAtLoad = sessionIdRef.current;

      // Reset UI immediately
      setIsLoading(true);
      setElements([]);
      setBgColor("#0a0a0c");
      setWallpaper("");
      setWallpaperLoaded(false);
      setHiddenMap({});
      setPlacementsMap({});
      hasLoadedRef.current = false;
      fullyLoadedModeRef.current = null;
      savingRef.current = false;
      lastSavedStateRef.current = null;
      publishedRef.current = null;
      userInteractedRef.current = false;
      opsQueueRef.current   = [];
      historyRef.current?.clear();
      gestureBaselineRef.current = null;
      canvasIdRef.current   = null;

      // Read-only mode: load from initialState
      if (!canEdit) {
        if (initialState) {
          setElements([
            ...(initialState.cards        ?? []).map(c => ({ ...c, elementType: "card"      as const })),
            ...(initialState.images       ?? []).map(i => ({ ...i, elementType: "image"     as const })),
            ...(initialState.texts        ?? []).map(t => ({ ...t, elementType: "text"      as const })),
            ...(initialState.galleries    ?? []).map(g => ({ ...g, elementType: "gallery"   as const })),
            ...(initialState.profiles     ?? []).map(p => ({ ...p, elementType: "profile"   as const })),
            ...(initialState.medias       ?? []).map(m => ({ ...m, elementType: "media"     as const })),
            ...(initialState.guestbooks   ?? []).map(g => ({ ...g, elementType: "guestbook" as const })),
            ...(initialState.socialCards  ?? []).map(c => ({ ...c, elementType: "social"    as const })),
            ...(initialState.musicCards   ?? []).map(c => ({ ...c, elementType: "music"     as const })),
            ...(initialState.linksCards   ?? []).map(c => ({ ...c, elementType: "links"     as const })),
            ...(initialState.statsCards  ?? []).map(c => ({ ...c, elementType: "stats"     as const })),
          ]);
          if (initialState.bgColor)   setBgColor(initialState.bgColor);
          if (initialState.wallpaper) { setWallpaper(initialState.wallpaper); setWallpaperLoaded(true); }
          if (initialState.wallpaperBlur       != null) setWallpaperBlur(initialState.wallpaperBlur);
          if (initialState.wallpaperBrightness != null) setWallpaperBrightness(initialState.wallpaperBrightness);
          if (initialState.wallpaperVignette   != null) setWallpaperVignette(initialState.wallpaperVignette);
          setSpaceMusic(initialState.spaceMusic);
          setSpaceFont(initialState.spaceFont);
          setSpaceCursor(initialState.spaceCursor);
        }
        hasLoadedRef.current = true;
        setIsLoading(false);
        return;
      }

      // Load from canvas_ops — single source of truth
      const supabase = createClient();
      const user = await sessionUser(supabase);
      if (!user) { hasLoadedRef.current = true; setIsLoading(false); return; }

      if (sessionAtLoad !== sessionIdRef.current) return;

      // Fetch snapshot + resolve canvas id atomically
      const { data: canvasRow, error: canvasErr } = await supabase
        .from("canvases")
        .select("id, data, updated_at")
        .eq("user_id", user.id)
        .eq("type", canvasModeRef.current)
        .maybeSingle();

      if (sessionAtLoad !== sessionIdRef.current) return;
      if (canvasErr) { retryLater(sessionAtLoad); return; }

      // Ensure canvas record exists so canvasIdRef is always non-null after load. Only a truly missing row is
      // created; an existing one is never touched (ignoreDuplicates: before, a missed read could write data: {}).
      let canvasId = canvasRow?.id ?? null;
      if (!canvasId) {
        const { error: createErr } = await supabase
          .from("canvases")
          .upsert({ user_id: user.id, type: canvasModeRef.current, data: {} }, { onConflict: "user_id,type", ignoreDuplicates: true });
        if (sessionAtLoad !== sessionIdRef.current) return;
        const { data: row, error: idErr } = await supabase
          .from("canvases").select("id, data").eq("user_id", user.id).eq("type", canvasModeRef.current).maybeSingle();
        if (sessionAtLoad !== sessionIdRef.current) return;
        if (createErr || idErr || !row) { retryLater(sessionAtLoad); return; }
        // Someone (another tab) made it with content meanwhile: load that instead of an empty room.
        if (row.data && Object.keys(row.data as object).length) { void switchCanvas(); return; }
        canvasId = row.id;
      }
      canvasIdRef.current = canvasId;

      if (sessionAtLoad !== sessionIdRef.current) return;

      // Build initial elements from snapshot into a local variable (no setElements yet)
      let newElements: CanvasElement[] = [];
      let hiddenMap: HiddenMap = {};
      let placementsMap: PlacementMap = {};
      if (canvasRow?.data) {
        const s = canvasRow.data as CanvasState;
        lastSavedStateRef.current = s; // baseline for GC diffing
        if (canvasModeRef.current === "space") {
          publishedRef.current = (s as CanvasState & { published?: CanvasState }).published ?? null;
        }
        hiddenMap     = s.hidden     ?? {};
        placementsMap = s.placements ?? {};
        newElements = [
          ...(s.cards        ?? []).map(c => ({ ...c, elementType: "card"      as const })),
          ...(s.images       ?? []).map(i => ({ ...i, elementType: "image"     as const })),
          ...(s.texts        ?? []).map(t => ({ ...t, elementType: "text"      as const })),
          ...(s.galleries    ?? []).map(g => ({ ...g, elementType: "gallery"   as const })),
          ...(s.profiles     ?? []).map(p => ({ ...p, elementType: "profile"   as const })),
          ...(s.medias       ?? []).map(m => ({ ...m, elementType: "media"     as const })),
          ...(s.guestbooks   ?? []).map(g => ({ ...g, elementType: "guestbook" as const })),
          ...(s.socialCards  ?? []).map(c => ({ ...c, elementType: "social"    as const })),
          ...(s.musicCards   ?? []).map(c => ({ ...c, elementType: "music"     as const })),
          ...(s.linksCards   ?? []).map(c => ({ ...c, elementType: "links"     as const })),
          ...(s.statsCards   ?? []).map(c => ({ ...c, elementType: "stats"     as const })),
        ].filter(el => el.elementType !== "image" || ((el as { src?: string }).src && (el as { src?: string }).src !== ""));
        newElements = newElements.map(e => {
          if (e.elementType === "image" && e.src?.includes("/canvas-assets/") && !e.storage_path) {
            return { ...e, storage_path: e.src.split("/canvas-assets/")[1]?.split("?")[0] };
          }
          return e;
        });
        if (s.bgColor)   setBgColor(s.bgColor);
        if (s.wallpaper) { setWallpaper(s.wallpaper); setWallpaperLoaded(true); }
        if (s.wallpaperBlur       != null) setWallpaperBlur(s.wallpaperBlur);
        if (s.wallpaperBrightness != null) setWallpaperBrightness(s.wallpaperBrightness);
        if (s.wallpaperVignette   != null) setWallpaperVignette(s.wallpaperVignette);
        setSpaceMusic(s.spaceMusic);
        setSpaceFont(s.spaceFont);
        setSpaceCursor(s.spaceCursor);
      }

      // Load only ops AFTER the snapshot (fast path when compaction ran)
      const { data: opsRows, error: opsErr } = canvasRow?.updated_at
        ? await supabase
            .from("canvas_ops")
            .select("op")
            .eq("user_id", user.id)
            .eq("canvas_type", canvasModeRef.current)
            .gt("created_at", canvasRow.updated_at)
            .order("created_at", { ascending: true })
            .order("id", { ascending: true })
        : await supabase
            .from("canvas_ops")
            .select("op")
            .eq("user_id", user.id)
            .eq("canvas_type", canvasModeRef.current)
            .order("created_at", { ascending: true })
            .order("id", { ascending: true });

      if (sessionAtLoad !== sessionIdRef.current) {
        return;
      }
      if (opsErr) { retryLater(sessionAtLoad); return; }
      loadRetryRef.current = 0;

      if (userInteractedRef.current) {
        hasLoadedRef.current = true;
        setIsLoading(false);
        return;
      }

      // Fold ops into newElements — single full replacement at the end
      for (const row of opsRows ?? []) {
        const op = row.op as CanvasOp;
        if      (op.type === "set_bg")                  { setBgColor(op.value); }
        else if (op.type === "set_wallpaper")            { setWallpaper(op.value); setWallpaperLoaded(true); }
        else if (op.type === "set_wallpaper_blur")       { setWallpaperBlur(op.value); }
        else if (op.type === "set_wallpaper_brightness") { setWallpaperBrightness(op.value); }
        else if (op.type === "set_wallpaper_vignette")   { setWallpaperVignette(op.value); }
        else if (op.type === "set_space_music")          { setSpaceMusic(op.value); }
        else if (op.type === "set_space_font")           { setSpaceFont(op.value); }
        else if (op.type === "set_space_cursor")         { setSpaceCursor(op.value); }
        else if (op.type === "hide_widget" || op.type === "show_widget") { hiddenMap     = reduceHidden(hiddenMap, op); }
        else if (op.type === "update_placement")                          { placementsMap = reducePlacements(placementsMap, op); }
        else                                             { newElements = reduceOp(newElements, op); }
      }

      // Replay the shared-widget overlay onto the loaded elements: drop hidden
      // widgets and apply per-widget placement overrides.
      newElements = applyHiddenAndPlacements(newElements, hiddenMap, placementsMap);
      setHiddenMap(hiddenMap);

      // space_mobile: shared-widget content (profile, guestbook, social, music,
      // links, stats, gallery) is sourced from "space" — load it here and merge
      // it with this view's hidden/placements overlay via mergeMobileState.
      // Any shared-widget elements loaded above from space_mobile's own data are
      // discarded by the merge (content is no longer duplicated per view).
      if (canvasModeRef.current === "space_mobile") {
        const { data: spaceCanvasRow } = await supabase
          .from("canvases")
          .select("data, updated_at")
          .eq("user_id", user.id)
          .eq("type", "space")
          .maybeSingle();

        if (sessionAtLoad !== sessionIdRef.current) return;

        let spaceElements: CanvasElement[] = [];
        let spaceHidden: HiddenMap = {};
        if (spaceCanvasRow?.data) {
          const ss = spaceCanvasRow.data as CanvasState;
          spaceHidden = ss.hidden ?? {};
          spaceElements = [
            ...(ss.profiles    ?? []).map(p => ({ ...p, elementType: "profile"   as const })),
            ...(ss.guestbooks  ?? []).map(g => ({ ...g, elementType: "guestbook" as const })),
            ...(ss.socialCards ?? []).map(c => ({ ...c, elementType: "social"    as const })),
            ...(ss.musicCards  ?? []).map(c => ({ ...c, elementType: "music"     as const })),
            ...(ss.linksCards  ?? []).map(c => ({ ...c, elementType: "links"     as const })),
            ...(ss.statsCards  ?? []).map(c => ({ ...c, elementType: "stats"     as const })),
            ...(ss.galleries   ?? []).map(g => ({ ...g, elementType: "gallery"   as const })),
          ];
        }

        const { data: spaceOpsRows } = spaceCanvasRow?.updated_at
          ? await supabase
              .from("canvas_ops")
              .select("op")
              .eq("user_id", user.id)
              .eq("canvas_type", "space")
              .gt("created_at", spaceCanvasRow.updated_at)
              .order("created_at", { ascending: true })
              .order("id", { ascending: true })
          : await supabase
              .from("canvas_ops")
              .select("op")
              .eq("user_id", user.id)
              .eq("canvas_type", "space")
              .order("created_at", { ascending: true })
              .order("id", { ascending: true });

        if (sessionAtLoad !== sessionIdRef.current) return;

        for (const row of spaceOpsRows ?? []) {
          const op = row.op as CanvasOp;
          if (op.type === "hide_widget" || op.type === "show_widget") {
            spaceHidden = reduceHidden(spaceHidden, op);
          } else {
            spaceElements = reduceOp(spaceElements, op);
          }
        }
        spaceElements = spaceElements.filter(e => SHARED_ELEMENT_TYPES.has(e.elementType));

        // Lazy one-time legacy migration: before this refactor, space_mobile stored
        // its own copies of the 7 shared widgets. If this view has no placement
        // overrides yet, map each legacy item's placement fields onto the
        // corresponding "space" item by (kind, array index), so the merge below
        // positions it where it already was on Mobile, and persist those as
        // update_placement ops so this only runs once. Legacy content is discarded —
        // mergeMobileState always sources content from "space".
        if (Object.keys(placementsMap).length === 0) {
          const migrationOps: QueuedOp[] = [];
          for (const kind of SHARED_WIDGET_KINDS) {
            const legacyItems = newElements.filter(e => e.elementType === kind);
            const spaceItems  = spaceElements.filter(e => e.elementType === kind);
            legacyItems.forEach((legacyItem, i) => {
              const spaceItem = spaceItems[i];
              if (!spaceItem) return;
              const { placement } = splitPlacementPatch<Record<string, unknown>>(
                legacyItem as unknown as Record<string, unknown>
              );
              const op: CanvasOp = { type: "update_placement", widgetType: kind, id: spaceItem.id, patch: placement };
              placementsMap = reducePlacements(placementsMap, op);
              migrationOps.push({ op, canvas_type: "space_mobile" });
            });
          }
          // Persisted on the next flush (user edit or beforeunload); harmless to
          // recompute next load if that never happens, since placementsMap stays empty.
          opsQueueRef.current.push(...migrationOps);
        }

        const spaceState: CanvasState = {
          ...elementsToStateArrays(spaceElements),
          bgColor: "", wallpaper: "",
          hidden: spaceHidden,
        };
        const mobileState: CanvasState = {
          ...elementsToStateArrays(newElements),
          bgColor: "", wallpaper: "",
          hidden: hiddenMap,
          placements: placementsMap,
        };

        const merged = mergeMobileState(filterHiddenDesktop(spaceState), mobileState);
        newElements = stateArraysToElements(merged);
      }

      // space_mobile keeps its own fixed logical canvas untouched.
      if (canvasModeRef.current !== "space_mobile") {
        // No scroll (2026-10-27): what lies entirely outside the room around
        // the card (roomBounds.ts) is the old scroll's leftovers — dropped
        // (saved without it from the next save on; the public page never
        // draws it either).
        newElements = dropOutsideRoomElements(newElements);
        // Music players are out of the app (2026-10-27): the room's own
        // music (Tu sala › Ambiente) is the only music. Saved without them.
        newElements = newElements.filter(e => e.elementType !== "music");
        // Never clamp each element into THIS screen (2026-12-23): opening the
        // editor on a phone piled the whole room into 390 px and the next save
        // published it. ProfileCard re-centers the card and shiftRoom moves
        // everything else with it, so the arrangement is always kept.
      }

      setPlacementsMap(placementsMap);

      // Sync zCounter to the highest zIndex among loaded elements.
      // Without this, zCounter starts at 10 but loaded elements may have zIndex 500+,
      // so newly added elements or "bring to front" would land below existing ones.
      const maxLoadedZ = newElements.reduce(
        (m, e) => Math.max(m, (e as { zIndex?: number }).zIndex ?? 0), 0
      );
      if (maxLoadedZ > zCounter.current) zCounter.current = maxLoadedZ;

      setElements(newElements);

      // Final deduplication — guarantees no duplicate IDs regardless of snapshot/op overlap
      setElements(prev => {
        const seen = new Set<string>();
        return prev.filter(e => {
          if (seen.has(e.id)) return false;
          seen.add(e.id);
          return true;
        });
      });

      hasLoadedRef.current = true;
      fullyLoadedModeRef.current = canvasModeRef.current;
      // Changes visitors don't see yet (from an earlier session) light Publicar.
      { const unpublished = canvasModeRef.current === "space" && hasUnpublishedChanges(canvasRow?.data, opsRows?.length ?? 0);
        dirtyRef.current = unpublished; setPublishState(unpublished ? "pending" : "idle"); }
      setIsLoading(false);
    }

    switchCanvas();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canvasMode]);

  // beforeunload: flush remaining ops via sendBeacon
  useEffect(() => {
    function handler() {
      if (!canEdit) return;
      if (!opsQueueRef.current.length) return;
      const sent = navigator.sendBeacon(
        "/api/flush-ops",
        new Blob(
          [JSON.stringify((() => { const st = stampOps(opsQueueRef.current.length); return opsQueueRef.current.map(({ op, canvas_type }, i) => ({ canvas_type, op, created_at: st[i] })); })())],
          { type: "application/json" }
        )
      );
      // beforeunload and pagehide can both fire: never send the same ops twice.
      if (sent) opsQueueRef.current = [];
    }
    // iOS Safari often skips beforeunload: pagehide too, and a hidden tab
    // sends the pending batch right away (the timer may never fire after it).
    const hidden = () => { if (document.visibilityState === "hidden" && opsQueueRef.current.length) void flushOpsRef.current(); };
    window.addEventListener("beforeunload", handler);
    window.addEventListener("pagehide", handler);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      window.removeEventListener("beforeunload", handler);
      window.removeEventListener("pagehide", handler);
      document.removeEventListener("visibilitychange", hidden);
    };
  }, []);

  // ── Cambio de modo — el useEffect([canvasMode]) maneja flush + reset + carga ──
  async function switchMode(newMode: CanvasMode) {
    // Mobile View editing is retired — "space" is the only editable composition now.
    // space_mobile rows keep rendering read-only via mergeMobileState for legacy compat.
    if (newMode === "space_mobile") return;
    if (newMode === canvasModeRef.current) return;

    const activeEl = document.activeElement as HTMLElement;
    if (activeEl && activeEl.contentEditable === "true") {
      activeEl.blur();
    }

    // Limpiar selección y menús
    setSelectedIds(new Set());
    setCardMenuId(null); setCardMenuRect(null);
    setGbMenuId(null);   setGbMenuRect(null);
    setEditingId(null);  setEditingTextId(null);
    setCreatingCard(false); setAddingText(false);

    // El useEffect([canvasMode]) se encarga del flush + reset + load
    setCanvasMode(newMode);
  }

  async function handleModeChange(newMode: CanvasMode) {
    await switchMode(newMode);
  }

  async function handleLogout() {
    const supabase = createClient();
    // Only this device (the default scope closed the session everywhere: leaving on the phone logged out the computer).
    await supabase.auth.signOut({ scope: "local" });
    router.push("/login");
  }

  // ── Decorative vs functional (3B.2-A, revised 3B.4-B) ───────────────────────
  // Cheap broad-phase filter: does this image's bounding rect overlap any
  // functional element (ProfileCard/Social/Music/Links/Stats/Guestbook) at
  // all? As of 3B.4-B this no longer drives pointer-events (see
  // shouldImageIgnorePointerEvents in hitStack.ts — editor-mode images are
  // always DOM-interactive now, resolved instead by layered hit-testing/
  // cycling). It's kept as a gate deciding whether it's even worth doing the
  // more expensive elementFromPoint peek below on a given mousedown.
  function rectOverlapsAnyFunctional(r: { x: number; y: number; w: number; h: number }): boolean {
    const overlaps = (a: { x: number; y: number; w: number; h: number }) =>
      r.x < a.x + a.w && r.x + r.w > a.x && r.y < a.y + a.h && r.y + r.h > a.y;
    return (
      profiles.some(overlaps) ||
      socialCards.some(overlaps) ||
      musicCards.some(overlaps) ||
      linksCards.some(overlaps) ||
      statsCards.some(overlaps) ||
      guestbooks.some(overlaps)
    );
  }

  // ── Mechanism B: peek past a decorative image for a real hot control ───────
  // Only ever called when rectOverlapsAnyFunctional has already said the
  // clicked image overlaps something functional — never on a plain, isolated
  // image. Temporarily hides every unlinked decorative image's pointer
  // events (there are usually only a handful on screen), asks the browser
  // what's REALLY at this pixel via elementFromPoint, then restores them
  // immediately — same "ask the real DOM when stored geometry isn't enough"
  // approach getElementsAtPoint already uses for text elements via
  // textElRefs, just one step further. Handles any depth of image stacking
  // (image over image over ProfileCard) in one query, no recursion needed.
  function peekHotControlAt(clientX: number, clientY: number): Element | null {
    const hidden: HTMLElement[] = [];
    imgElRefs.current.forEach((node, id) => {
      const img = images.find(i => i.id === id);
      if (img && !img.linkUrl) { hidden.push(node); node.style.pointerEvents = "none"; }
    });
    const under = hidden.length > 0 ? document.elementFromPoint(clientX, clientY) : null;
    hidden.forEach(node => { node.style.pointerEvents = ""; });
    return under?.closest("[data-canvas-hot]") ?? null;
  }

  // Re-delivers a same-spot click gesture (mousedown, mouseup, click, all
  // synchronous, zero movement) to the real DOM node found by
  // peekHotControlAt, so React's own listeners on that node (and its
  // ancestors, via normal bubbling) fire exactly as if the covering image
  // weren't there at all — e.g. a gear icon's onClick, a Social/Music link's
  // native navigation, a Guestbook submit button, or ProfileCard's own
  // selection (its onClick). No manual re-implementation of any module's own
  // interaction logic — every control keeps behaving exactly as it already
  // does when nothing covers it.
  //
  // Deliberate scope limit: this forwards ONE discrete click, not a live,
  // continuing drag — e.g. clicking the PFP through a covering image starts
  // and instantly ends its own drag cycle (a harmless no-op position write,
  // or just a ProfileCard selection if the pfp wasn't already drag-armed).
  // Actually dragging the PFP itself still requires clicking where nothing
  // covers it. Bridging a full live drag through a decorative layer would
  // need holding the image non-interactive for the whole gesture — real
  // added complexity for a case product only asked to not be blocked, not to
  // be fully drag-through-able.
  function forwardMouseDownTo(target: Element, e: React.MouseEvent) {
    const opts = { bubbles: true, cancelable: true, view: window, clientX: e.clientX, clientY: e.clientY, button: e.button };
    target.dispatchEvent(new MouseEvent("mousedown", opts));
    target.dispatchEvent(new MouseEvent("mouseup", opts));
    target.dispatchEvent(new MouseEvent("click", opts));
  }

  // ─────────────────────────────────────────────────────────────────────────────

  // Devuelve todos los elementos que contienen el punto (clientX,clientY), ordenados por zIndex desc.
  // Element x/y/w/h are canvas-local coordinates, so clientX/clientY are converted via
  // canvasWrapperRef's bounding rect (+scroll) before hit-testing — same conversion used
  // elsewhere (toCanvasPos). Without this, the mobile canvas (centered, not at clientX=0)
  // never matches any element.
  function getElementsAtPoint(clientX: number, clientY: number): { id: string; z: number }[] {
    const hits: { id: string; z: number }[] = [];
    const rect   = canvasWrapperRef.current?.getBoundingClientRect();
    const scroll = canvasWrapperRef.current?.parentElement?.scrollTop ?? 0;
    const x = rect ? clientX - rect.left : clientX;
    const y = rect ? clientY - rect.top + scroll : clientY;
    const check = (el: { id: string; x: number; y: number; w: number; h: number; zIndex: number; layer: 0|1|2 }) => {
      if (x >= el.x && x <= el.x + el.w && y >= el.y && y <= el.y + el.h)
        hits.push({ id: el.id, z: el.zIndex + el.layer * 100 });
    };
    cards.forEach(check);
    images.forEach(check);
    galleries.forEach(check);
    profiles.forEach(check);
    texts.forEach(t => {
      const dom = textElRefs.current[t.id];
      if (!dom) return;
      const r = dom.getBoundingClientRect();
      if (clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom)
        hits.push({ id: t.id, z: t.zIndex + t.layer * 100 });
    });
    medias.forEach(check);
    guestbooks.forEach(check);
    socialCards.forEach(check);
    musicCards.forEach(check);
    linksCards.forEach(check);
    statsCards.forEach(check);
    hits.sort((a, b) => b.z - a.z);
    return hits;
  }

  function findElementById(id: string): { id: string; type: "image"|"card"|"text"|"gallery"|"profile"|"media"|"guestbook"; x: number; y: number } | null {
    const img = images.find(i => i.id === id); if (img) return { id: img.id, type: "image", x: img.x, y: img.y };
    const card = cards.find(c => c.id === id); if (card) return { id: card.id, type: "card", x: card.x, y: card.y };
    const txt = texts.find(t => t.id === id); if (txt) return { id: txt.id, type: "text", x: txt.x, y: txt.y };
    const gal = galleries.find(g => g.id === id); if (gal) return { id: gal.id, type: "gallery", x: gal.x, y: gal.y };
    const prof = profiles.find(p => p.id === id); if (prof) return { id: prof.id, type: "profile", x: prof.x, y: prof.y };
    return null;
  }

  // Si el elemento ya está seleccionado, cicla al siguiente en zIndex
  function clickThrough(id: string, e: React.MouseEvent): boolean {
    if (selectedIds.size !== 1 || !selectedIds.has(id)) return false;
    const nextId = nextIdInHitCycle(getElementsAtPoint(e.clientX, e.clientY), id);
    if (nextId === undefined) return false;
    setSelectedIds(new Set([nextId]));
    return true;
  }

  function updateCard(id: string, patch: Partial<CanvasCard>) { enqueueOp({ type: "update_card", id, patch }); }
  function updateText(id: string, patch: Partial<CanvasText>) { enqueueOp({ type: "update_text", id, patch }); }
  function updateGallery(id: string, patch: Partial<CanvasGallery>) { enqueueOp({ type: "update_gallery", id, patch }); }
  function updateProfile(id: string, patch: Partial<ProfileCardData>) { enqueueOp({ type: "update_profile", id, patch }); }
  /** The card was re-centered for this screen (ProfileCard): every other
   * element moves by the same amount, as one system write (never an undo
   * step), so the room keeps its arrangement around the card. */
  function shiftRoom(dx: number, dy: number) {
    const moves = elementsRef.current
      .filter(e => e.elementType !== "profile" && Number.isFinite((e as { x?: number }).x) && Number.isFinite((e as { y?: number }).y))
      .map(e => ({ id: e.id, elementType: e.elementType, x: Math.round((e as { x: number }).x + dx), y: Math.round((e as { y: number }).y + dy) }));
    if (moves.length) enqueueOp({ type: "move_elements", moves }, { record: false });
    // The widgets live inside the card (roomApps / proPlayer) with places of the room: they go along (2026-12-24).
    const card = elementsRef.current.find(e => e.elementType === "profile") as unknown as ProfileCardData | undefined;
    const widgets = card && shiftWidgets(card, dx, dy);
    if (card && widgets) enqueueOp({ type: "update_profile", id: card.id, patch: widgets }, { record: false, system: true });
  }
  // Phone: the gallery that a tap on an empty photo opens (handleProfileClick).
  const phonePhotoInputRef = useRef<HTMLInputElement>(null);
  const phonePhotoCardRef = useRef<string | null>(null);
  async function onPhonePhotoPicked(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]; const id = phonePhotoCardRef.current; e.target.value = "";
    crumb(f ? `photo:${Math.round(f.size / 1e5) / 10}MB` : "photo:none");
    if (!f || !id) return;
    try { const { publicUrl } = await uploadToStorage(f); updateProfile(id, { photo: publicUrl }); }
    catch (err) { console.error("[phone photo]", err); }
  }
  function updateMedia(id: string, patch: Partial<CanvasMedia>) { enqueueOp({ type: "update_media", id, patch }); }
  function updateGuestbook(id: string, patch: Partial<GuestbookCardData>) { enqueueOp({ type: "update_guestbook", id, patch }); }
  function updateSocialCard(id: string, patch: Partial<SocialCardData>) { enqueueOp({ type: "update_social", id, patch }); }
  function updateMusicCard(id: string, patch: Partial<MusicCardData>) { enqueueOp({ type: "update_music", id, patch }); }
  function updateLinksCard(id: string, patch: Partial<LinksCardData>) { enqueueOp({ type: "update_links", id, patch }); }
  function updateStatsCard(id: string, patch: Partial<StatsCardData>) { enqueueOp({ type: "update_stats", id, patch }); }
  function resolveModuleStyle<T extends { stackId?: string; bgColor?: string; bgImage?: string; bgMode?: "cover" | "repeat"; borderRadius?: number; variant?: ProfileCardVariant; opacity?: number; effects?: import("@/types").CardEffects }>(card: T): T {
    if (!card.stackId) return card;
    const anchor = profiles.find(p => p.stackId === card.stackId && p.isStackAnchor);
    if (!anchor) return card;

    // If module has own effects, keep them. Otherwise inherit from anchor (minus interactions/animations).
    const inheritedEffects: import("@/types").CardEffects | undefined = card.effects
      ? card.effects
      : anchor.effects
        ? {
            bg:       anchor.effects.bg,
            border:   anchor.effects.border,
            gradient: anchor.effects.gradient,
            glow:     anchor.effects.glow
              ? { ...anchor.effects.glow, intensity: (anchor.effects.glow.intensity ?? 0) * 0.6 }
              : undefined,
            shadow:   anchor.effects.shadow,
          }
        : undefined;

    return {
      ...card,
      effects:      inheritedEffects,
      bgColor:      card.bgColor      !== undefined ? card.bgColor      : anchor.bgColor,
      bgImage:      card.bgImage      !== undefined ? card.bgImage      : anchor.bgImage,
      bgMode:       card.bgMode       !== undefined ? card.bgMode       : anchor.bgMode,
      borderRadius: card.borderRadius !== undefined ? card.borderRadius : anchor.borderRadius,
      variant:      card.variant      !== undefined ? card.variant      : anchor.variant,
      opacity:      card.opacity      !== undefined ? card.opacity      : anchor.opacity,
    };
  }

  function addLinksCard() {
    if (!canInteract) return;
    zCounter.current += 1;
    const vc = viewCenter();
    const { x: lx, y: ly } = clampToViewport(vc.x + (Math.random() - 0.5) * 300, vc.y + (Math.random() - 0.5) * 200, 200, 120);
    const l: LinksCardData = {
      id: crypto.randomUUID(), x: lx, y: ly,
      w: 200, h: 120, zIndex: zCounter.current, layer: 1, depth: 0.5, rotation: 0,
      links: [],
      isPublic: inSpace ? true : undefined,
    };
    enqueueOp({ type: "add_links", links: l });
    setSelectedIds(new Set([l.id]));
  }

  function addMedia() {
    if (!canInteract) return;
    zCounter.current += 1;
    const vc = viewCenter();
    const { x: mx, y: my } = clampToViewport(vc.x + (Math.random() - 0.5) * 300, vc.y + (Math.random() - 0.5) * 200, 280, 120);
    const m: CanvasMedia = {
      id: crypto.randomUUID(),
      x: mx, y: my,
      w: 280, h: 120, zIndex: zCounter.current,
      layer: 1, depth: 0.5, rotation: 0,
      url: "", mediaType: "spotify",
      isPublic: inSpace ? true : undefined,
    };
    enqueueOp({ type: "add_media", media: m });
    setSelectedIds(new Set([m.id]));
    setMenuOpen(false);
  }

  function addGalleryImageToCanvas(src: string, x: number, y: number) {
    if (!imageSlots(imageCount(), 1, myLimits().images)) { sayImageLimit(); return; }
    const el=new Image();
    el.onload=()=>{
      const maxW=Math.min(el.naturalWidth,420), ratio=el.naturalHeight/el.naturalWidth;
      const h=Math.round(maxW*ratio);
      const { x: cx, y: cy } = clampToViewport(x - maxW/2, y - h/2, maxW, h);
      zCounter.current+=1;
      enqueueOp({ type: "add_image", image: {id:crypto.randomUUID(),src,x:cx,y:cy,w:maxW,h,naturalW:el.naturalWidth,naturalH:el.naturalHeight,isTransparent:true,zIndex:zCounter.current,layer:1,depth:0.5,rotation:0} });
    };
    el.src=src;
  }

  /** Creates the blank Presentation Card. Not an undo step and not selected:
   * the card always exists (user decision 2026-10-21), so it is created as
   * soon as an editable MyLand finishes loading without one. */
  function addProfile() {
    if (!canInteract && !phoneEdit) return;
    if (profiles.length > 0) return;
    zCounter.current += 1;
    // The Presentation Card is the singleton anchor of the profile — it always
    // spawns centered on the canvas (both axes, since 3B.4-C's viewport-bound
    // editor has room for that), never view-dependent jitter like every other
    // addX(). It can't be dragged, so this is the only place its position is
    // ever set. space_mobile keeps its old fixed vertical anchor untouched.
    const format: CardFormat = "vertical";
    // 0.3 is only a starting-size helper (30% of the format's width range) —
    // w/h below is the actual, sole source of truth for size from this point
    // on; sizeScale is intentionally never stored (see Stage 3B-fix notes on
    // GeometryControls in ProfileConfigMenu.tsx).
    const { w, h } = resolveCardSize(format, 0.3);
    // Stage 4.2-C.2.4: same centerCardPosition() formula the resize-drag
    // (useDragDrop.ts) and content-driven growth (ProfileCard.tsx) use —
    // one shared source of truth for "where is the card", from creation
    // onward. space_mobile keeps its own fixed py=160, untouched.
    const { x: px, y: py } = canvasMode === "space_mobile"
      ? { x: effectiveW / 2 - w / 2, y: 160 }
      // Editor de celular: centered for a typical computer screen (the phone's
      // own size would leave it in a corner of the room on a computer).
      : phoneEdit ? centerCardPosition(1440, 900, w, h, 44)
      : centerCardPosition(effectiveW, effectiveH, w, h, 44);
    const p: ProfileCardData = {
      id: crypto.randomUUID(), x: px, y: py,
      w, h, zIndex: zCounter.current, layer: 2, depth: 0.5, rotation: 0,
      format,
      pfpAnchorX: 0.5, pfpAnchorY: 0.5,
      // The claimed name comes already written (2026-11-26): a card is never nameless by default.
      photo: "", name: (userHandle || "").replace(/^@/, ""), status: "", handle: userHandle,
      userId: currentUserId,
      photoX: 50, photoY: 34, textX: 50, textY: 72,
      photoSize: "md",
      bgColor: "", bgImage: "", borderRadius: 20, opacity: 1,
      isPublic: inSpace ? true : undefined,
    };
    enqueueOp({ type: "add_profile", profile: p }, { record: false });
  }

  // The card always exists: an editable MyLand that finished loading without
  // one gets a blank card, once per load.
  // Only after a COMPLETE load of this canvas (snapshot + ops), so a card
  // that exists but has not arrived yet is never duplicated.
  const ensuredCardRef = useRef<string | null>(null);
  useEffect(() => {
    if (isLoading || fullyLoadedModeRef.current !== canvasMode || !canEdit || (!canInteract && !phoneEdit) || !inSpace) return;
    if (profiles.length > 0 || ensuredCardRef.current === canvasMode) return;
    ensuredCardRef.current = canvasMode;
    addProfile();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoading, canEdit, canInteract, phoneEdit, inSpace, canvasMode, profiles.length]);

  // Editor de celular — zoom on the part being edited: tapping (or dragging) a
  // part brings it close; the card-wide objects (Fondo, Efectos, Textos,
  // Stickers) and a folded sheet show the whole card. Measured from the DOM
  // (the part's real box), turned into room coordinates.
  const [phoneFocusTick, setPhoneFocusTick] = useState(0);
  const phoneObject = phoneEdit && editorSel.target?.kind === "profile" ? editorSel.target.objectId : null;
  // The part the editor opens by itself on load is not a choice: no zoom until
  // the user picks something (a tap, a drag, a chip).
  const phoneZoomArmedRef = useRef<string | null | false>(false);
  useEffect(() => {
    if (!phoneEdit) return;
    if (phoneZoomArmedRef.current === false) { if (phoneObject) phoneZoomArmedRef.current = phoneObject; if (!phoneFocusTick) return; }
    else if (phoneZoomArmedRef.current === phoneObject && !phoneFocusTick) return;
    phoneZoomArmedRef.current = null;
    if (!phoneSheetOpen || !phoneObject || !(PART_ROLES as readonly string[]).includes(phoneObject)) { setPhoneZoom(null); return; }
    let raf = 0;
    raf = requestAnimationFrame(() => { raf = requestAnimationFrame(() => {
      const card = visProfiles[0];
      const cardEl = canvasWrapperRef.current?.querySelector<HTMLElement>("[data-profile-card]");
      const partEl = cardEl?.querySelector<HTMLElement>(`[data-role="${phoneObject}"]`);
      const fit = phoneFitRef.current;
      if (!card || !cardEl || !partEl || !fit) { setPhoneZoom(null); return; }
      const cr = cardEl.getBoundingClientRect(), pr = partEl.getBoundingClientRect();
      const sc = cr.width / Math.max(1, card.w);
      if (!(sc > 0) || pr.width === 0) { setPhoneZoom(null); return; }
      const pad = 18;
      const x = card.x + (pr.left - cr.left) / sc - pad, y = card.y + (pr.top - cr.top) / sc - pad;
      const w = pr.width / sc + pad * 2, h = pr.height / sc + pad * 2;
      // Big enough to fill the space above the sheet, never more than 1.6×
      // (2026-11-27: at 2.4× the card's light / border layers were ~3× the
      // memory of the unzoomed card, on top of the open sheet — iPhone Safari
      // kills the page when it runs out).
      const kFit = Math.min((fit.vw - 32) / w, (fit.areaH - 24) / h) / fit.s;
      const k = Math.min(1.6, Math.max(1, kFit * 0.9));
      setPhoneZoom(k < 1.15 ? null : { cx: x + w / 2, cy: y + h / 2, k });
    }); });
    return () => cancelAnimationFrame(raf);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phoneEdit, phoneObject, phoneSheetOpen, phoneFocusTick]);

  // Estudio: the tapped part's box on screen (label + pastilla), measured from the DOM; again after a zoom / drag.
  const studioPillShown = phoneEdit && phoneTab === "editar" && !!studioSel && !studioWin && !phoneSheetOpen && !wallOpen && !isLoading;
  useEffect(() => {
    if (!studioPillShown) { setStudioSelRect(null); return; }
    const measure = () => {
      const el = canvasWrapperRef.current?.querySelector<HTMLElement>(`[data-profile-card] [data-role="${studioSel}"]`);
      const r = el?.getBoundingClientRect();
      setStudioSelRect(r && r.width > 0 ? { left: r.left, top: r.top, width: r.width, height: r.height } : null);
    };
    const raf = requestAnimationFrame(measure);
    const t = window.setTimeout(measure, 320);
    window.addEventListener("resize", measure);
    return () => { cancelAnimationFrame(raf); window.clearTimeout(t); window.removeEventListener("resize", measure); };
  }, [studioPillShown, studioSel, phoneZoom, phoneFocusTick, viewportW, viewportH]);
  // The pastilla follows the open part: another part chosen elsewhere (guide, sheet) drops it.
  useEffect(() => { if (studioSel && phoneObject && phoneObject !== studioSel) setStudioSel(null); }, [phoneObject, studioSel]);
  // Estudio: no browser pinch-zoom while editing (2026-12-09, reported: zooming reloaded the page — iOS Safari
  // re-renders every layer of the card at the bigger scale and kills the page when it runs out of memory). The
  // editor has its own zoom (tap a part); the profile and the other tabs keep the normal zoom.
  useEffect(() => {
    if (!phoneEdit || phoneTab !== "editar") return;
    const stop = (e: Event) => e.preventDefault();
    const multi = (e: TouchEvent) => { if (e.touches.length > 1) e.preventDefault(); };
    document.addEventListener("gesturestart", stop, { passive: false } as AddEventListenerOptions);
    document.addEventListener("gesturechange", stop, { passive: false } as AddEventListenerOptions);
    document.addEventListener("touchmove", multi, { passive: false });
    // iOS also zooms by itself into a field whose text is under 16 px: maximum-scale=1 stops that (Safari still
    // lets people pinch-zoom for accessibility where it wants to; the listeners above cover the editor).
    const meta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
    const before = meta?.getAttribute("content") ?? null;
    if (meta && before && !/maximum-scale/.test(before)) meta.setAttribute("content", `${before}, maximum-scale=1`);
    return () => {
      if (meta && before !== null) meta.setAttribute("content", before);
      document.removeEventListener("gesturestart", stop);
      document.removeEventListener("gesturechange", stop);
      document.removeEventListener("touchmove", multi);
    };
  }, [phoneEdit, phoneTab]);
  // Mantener apretado sobre la card: «¿Cuál de estos?» with every part and sticker under the finger.
  useEffect(() => {
    if (!phoneEdit || phoneTab !== "editar") return;
    let timer = 0;
    let start: { x: number; y: number } | null = null;
    const cancel = () => { window.clearTimeout(timer); start = null; };
    const fire = (x: number, y: number) => {
      const card = visProfiles[0] as ProfileCardData | undefined;
      const cardEl = canvasWrapperRef.current?.querySelector<HTMLElement>("[data-profile-card]");
      if (!card || !cardEl) return;
      const parts: PartRole[] = [];
      for (const el of document.elementsFromPoint(x, y)) {
        if (!cardEl.contains(el)) continue;
        const r = (el as HTMLElement).closest?.("[data-role]")?.getAttribute("data-role");
        if (r && (PART_ROLES as readonly string[]).includes(r) && !parts.includes(r as PartRole)) parts.push(r as PartRole);
      }
      const cr = cardEl.getBoundingClientRect();
      const sc = cr.width / Math.max(1, card.w);
      const px = (x - cr.left) / sc, py = (y - cr.top) / sc;
      const list = card.stickers ?? [];
      const under = [...list].map((st, i) => ({ st, n: i + 1 })).reverse().filter(({ st }) => {
        const r = stickerRect(st, card.w, card.h);
        return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
      });
      const stickerItem = ({ st, n }: { st: CardSticker; n: number }): WhichItem => ({
        key: `sticker:${st.id}`, label: `Sticker ${n}`, thumb: st.src,
        sub: (st.hidden ? "Oculto · " : "") + (st.front ? (st.over ? "Encima de todo" : "Delante") : "Detrás"),
      });
      const items: WhichItem[] = [
        ...under.filter(u => u.st.front).map(stickerItem),
        ...parts.map(r => ({ key: `part:${r}`, label: chipLabel(inspectorObject(r)), sub: "Parte de la card", icon: partIcon(r) })),
        ...under.filter(u => !u.st.front).map(stickerItem),
      ];
      if (!items.length) return;
      studioHoldFiredRef.current = true;
      try { navigator.vibrate?.(12); } catch { /* no haptics */ }
      setWhichItems(items);
    };
    const down = (e: PointerEvent) => {
      studioHoldFiredRef.current = false;
      const cardEl = canvasWrapperRef.current?.querySelector<HTMLElement>("[data-profile-card]");
      if (!cardEl || !(e.target instanceof Node) || !cardEl.contains(e.target)) return;
      if (document.documentElement.hasAttribute("data-arrange") || stickerEditing.get().cardId) return;
      start = { x: e.clientX, y: e.clientY };
      const { clientX, clientY } = e;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => { if (start) fire(clientX, clientY); start = null; }, STUDIO_HOLD_MS);
    };
    const move = (e: PointerEvent) => { if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > STUDIO_HOLD_SLOP) cancel(); };
    window.addEventListener("pointerdown", down, true);
    window.addEventListener("pointermove", move, true);
    window.addEventListener("pointerup", cancel, true);
    window.addEventListener("pointercancel", cancel, true);
    return () => {
      cancel();
      window.removeEventListener("pointerdown", down, true);
      window.removeEventListener("pointermove", move, true);
      window.removeEventListener("pointerup", cancel, true);
      window.removeEventListener("pointercancel", cancel, true);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phoneEdit, phoneTab, visProfiles[0]]);

  // Editor de celular: the card's inspector is always there (the sheet), from
  // the moment the card exists; it only folds to its bar.
  const phoneCardId = phoneEdit ? (visProfiles[0]?.id ?? null) : null;
  useEffect(() => {
    if (!phoneEdit || isLoading || !phoneCardId || shareOpen) return;
    if (!editorSel.target) {
      // First open in this visit (2026-11-26): the sheet starts on the profile
      // (the photo), not on the effects — people played with effects and left
      // without a name or links.
      if (!phoneFirstOpenRef.current) { phoneFirstOpenRef.current = true; editorSel.memory.setActiveObject(phoneCardId, "photo"); }
      setSelectedIds(new Set([phoneCardId])); openProfile(phoneCardId);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phoneEdit, isLoading, phoneCardId, shareOpen, editorSel.target]);
  const phoneFirstOpenRef = useRef(false);

  function addGuestbook() {
    if (!canInteract) return;
    if (guestbooks.length > 0) return;
    zCounter.current += 1;
    const vc = viewCenter();
    const { x: gx, y: gy } = clampToViewport(vc.x + (Math.random() - 0.5) * 300, vc.y + (Math.random() - 0.5) * 200, 300, 420);
    const g: GuestbookCardData = {
      id: crypto.randomUUID(), x: gx, y: gy,
      w: 300, h: 420, zIndex: zCounter.current, layer: 1, depth: 0.5, rotation: 0,
      borderRadius: 16, opacity: 1,
      isPublic: inSpace ? true : undefined,
    };
    enqueueOp({ type: "add_guestbook", guestbook: g });
    setSelectedIds(new Set([g.id]));
    setMenuOpen(false);
  }

  async function handleFontUpload(file: File) {
    const FONT_EXTS = ["woff2", "woff", "ttf", "otf"] as const;
    const ext = file.name.split(".").pop()?.toLowerCase() ?? "woff2";
    const validExt = FONT_EXTS.includes(ext as typeof FONT_EXTS[number]) ? (ext as SpaceFont["format"]) : "woff2";
    const name = file.name.replace(/\.[^.]+$/, "");
    const { publicUrl } = await uploadToStorage(file);
    ownHistoryStep(() => enqueueOp({ type: "set_space_font", value: { name, url: publicUrl, format: validExt } }));
  }

  async function saveGlobalSettingsToSpace(patch: Partial<Pick<import("@/types").CanvasState, "spaceMusic" | "spaceFont" | "spaceCursor">>) {
    try {
      const supabase = createClient();
      const user = await sessionUser(supabase);
      if (!user) return;
      const { data: canvas } = await supabase
        .from("canvases")
        .select("id, data")
        .eq("user_id", user.id)
        .eq("type", "space")
        .maybeSingle();
      if (!canvas) return;
      const merged = { ...((canvas.data ?? {}) as import("@/types").CanvasState), ...patch };
      // No updated_at: see the auto-save above (ops newer than it would be skipped on load).
      await supabase.from("canvases").update({ data: merged }).eq("id", canvas.id);
    } catch { /* non-blocking */ }
  }

  async function handleMusicUpload(file: File) {
    const { publicUrl } = await uploadToStorage(file);
    const name = file.name.replace(/\.[^.]+$/, "");
    ownHistoryStep(() => enqueueOp({ type: "set_space_music", value: { url: publicUrl, name } }));
    saveGlobalSettingsToSpace({ spaceMusic: { url: publicUrl, name } }).catch(() => {});
  }

  async function handleCursorUpload(file: File) {
    const SIZE = 32;
    const resized = await new Promise<File>((resolve) => {
      const img = new Image();
      const objUrl = URL.createObjectURL(file);
      img.onload = () => {
        URL.revokeObjectURL(objUrl);
        const canvas = document.createElement("canvas");
        canvas.width  = SIZE;
        canvas.height = SIZE;
        const ctx = canvas.getContext("2d");
        if (!ctx) { resolve(file); return; }
        ctx.clearRect(0, 0, SIZE, SIZE);
        ctx.drawImage(img, 0, 0, SIZE, SIZE);
        canvas.toBlob(blob => {
          if (!blob) { resolve(file); return; }
          resolve(new File([blob], file.name, { type: "image/png" }));
        }, "image/png");
      };
      img.onerror = () => { URL.revokeObjectURL(objUrl); resolve(file); };
      img.src = objUrl;
    });
    const { publicUrl } = await uploadToStorage(resized);
    ownHistoryStep(() => enqueueOp({ type: "set_space_cursor", value: { url: publicUrl } }));
    saveGlobalSettingsToSpace({ spaceCursor: { url: publicUrl } }).catch(() => {});
  }

  function addGallery() {
    if (!canInteract) return;
    zCounter.current += 1;
    const vc = viewCenter();
    const { x: gx, y: gy } = clampToViewport(vc.x + (Math.random() - 0.5) * 300, vc.y + (Math.random() - 0.5) * 200, 260, 200);
    const g: CanvasGallery = {
      id: crypto.randomUUID(), x: gx, y: gy,
      w: 260, h: 200, zIndex: zCounter.current, layer: 1, depth: 0.5, rotation: 0,
      images: [], expanded: false, borderRadius: 16, opacity: 1,
      isPublic: inSpace ? true : undefined,
    };
    enqueueOp({ type: "add_gallery", gallery: g });
    setSelectedIds(new Set([g.id]));
    setMenuOpen(false);
  }

  function getGroupBounds(ids: Set<string>) {
    const all=[
      ...images.filter(i=>ids.has(i.id)).map(i=>({id:i.id,x:i.x,y:i.y,w:i.w,h:i.h})),
      ...cards.filter(c=>ids.has(c.id)).map(c=>({id:c.id,x:c.x,y:c.y,w:c.w,h:c.h})),
    ];
    if (!all.length) return null;
    const minX=Math.min(...all.map(i=>i.x)), minY=Math.min(...all.map(i=>i.y));
    const maxX=Math.max(...all.map(i=>i.x+i.w)), maxY=Math.max(...all.map(i=>i.y+i.h));
    return {x:minX,y:minY,w:maxX-minX,h:maxY-minY,items:all};
  }

  function onElementMouseDown(id: string, type: "image"|"card"|"text"|"gallery"|"profile"|"media"|"guestbook"|"social"|"music"|"links"|"stats", x: number, y: number, e: React.MouseEvent) {
    if (!canInteract) return;
    userInteractedRef.current = true;
    if (creatingCard||addingText) return;
    e.preventDefault(); e.stopPropagation();
    setSelRect(null); setCardMenuId(null); setCardMenuRect(null); setGbMenuId(null); setGbMenuRect(null); setEditingId(null);
    selChangedRef.current = false;

    // Helper: gather follower IDs for a stack anchor
    function getFollowerIds(dragId: string, dragType: string): string[] | undefined {
      if (dragType !== "profile") return undefined;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const profEl = elements.find(e => e.elementType === "profile" && e.id === dragId) as any;
      if (profEl?.isStackAnchor && profEl.stackId) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return elements.filter(e => (e as any).stackId === profEl.stackId && e.id !== dragId).map(e => e.id);
      }
      return undefined;
    }

    if (e.shiftKey) {
      const cur=new Set(selectedIds);
      if(cur.has(id))cur.delete(id);else cur.add(id);
      setSelectedIds(cur);
      startDrag(id,type,x,y,e,cur,getFollowerIds(id,type));
      return;
    }

    // If a selected element exists at the click point, drag it — don't change selection
    if (selectedIds.size > 0) {
      const hits = getElementsAtPoint(e.clientX, e.clientY);
      const selHit = hits.find(h => selectedIds.has(h.id));
      if (selHit) {
        const sel = findElementById(selHit.id);
        if (sel) { startDrag(sel.id, sel.type, sel.x, sel.y, e, selectedIds, getFollowerIds(sel.id, sel.type)); return; }
      }
    }

    // No selected element at point → select topmost (id) and drag it
    const newSel = new Set([id]);
    setSelectedIds(newSel);
    selChangedRef.current = true;
    startDrag(id, type, x, y, e, newSel, getFollowerIds(id, type));
  }

  function onRotateText(id: string, e: React.MouseEvent) {
    e.preventDefault(); e.stopPropagation();
    const el=textElRefs.current[id];
    if(el){const rect=el.getBoundingClientRect();startRotate(id,"text",e,rect.left+rect.width/2,rect.top+rect.height/2);}
    else startRotate(id,"text",e);
  }

  function handleElementClick(id: string, e: React.MouseEvent, canSelect = true) {
    e.stopPropagation();
    if (!canSelect) return;
    // Consume-and-clear (Stage 4.2-C.2.1, see dragClickGuard.ts): reading
    // didDrag must always reset it, or a swallowed drag-click leaks into and
    // permanently suppresses the next unrelated click on ANY element —
    // ProfileCard has no mousedown handler of its own to reset this flag
    // (see its wiring below), so it was the one that got stuck forever.
    const { suppress, nextDidDrag } = resolveClickAfterDrag(didDrag.current);
    didDrag.current = nextDidDrag;
    if (suppress) return;
    if (!canInteract) {
      const imgEl = elements.find(el => el.id === id && el.elementType === "image");
      if (imgEl?.elementType === "image") {
        const link = imgEl.linkUrl;
        if (link && (link.startsWith("https://") || link.startsWith("http://"))) {
          window.open(link, "_blank", "noopener,noreferrer");
        }
      }
      return;
    }
    if (e.shiftKey) {
      selChangedRef.current = true;
      setSelectedIds(prev => { const ns = new Set(prev); if (ns.has(id)) ns.delete(id); else ns.add(id); return ns; });
      return;
    }
    if (selChangedRef.current) { selChangedRef.current = false; return; }
    if (!clickThrough(id, e)) setSelectedIds(new Set([id]));
  }

  // ── Editor v3 Phase H (D4): navigating the ProfileCard by its parts ──────
  /** The part opened by a click on the canvas (review H-V M2: the pill is
   * the answer to click 2, not a permanent layer while the card is edited). */
  const [partNav, setPartNav] = useState<{ cardId: string; role: PartRole } | null>(null);
  const partNavShown = !!partNav && editorSel.target?.kind === "profile"
    && editorSel.target.id === partNav.cardId && editorSel.target.objectId === partNav.role;
  useEffect(() => { if (partNav && !partNavShown) setPartNav(null); }, [partNav, partNavShown]);
  /** Opens the card's inspector on `role` (or switches the open one). Opening
   * moves focus to the inspector's h2 (it announces the part); switching
   * keeps focus on the canvas, so the change is said by role=status.
   * Either way the "Editando …" pill shows (partNav) until the part changes
   * or the inspector closes. */
  function openProfilePart(cardId: string, role: PartRole) {
    setInspectorCollapseReq(false);
    setPartNav({ cardId, role });
    if (inspectorCardIdRef.current === cardId) {
      setInspectorObject(role);
      announceRef.current?.(`Editando ${chipLabel(inspectorObject(role))} de la tarjeta. Escape para volver.`);
    } else { editorSel.memory.setActiveObject(cardId, role); openProfile(cardId); }
  }
  // ── MyLand OS (Etapa 3a): el Estudio del celular ──────────────────────────
  /** Makes `id` the card's open part (the inspector's object), like a tap on it. */
  function selectStudioObject(id: ObjectId) {
    const c = visProfiles[0];
    if (!c) return;
    if (!selIdsRef.current.has(c.id)) setSelectedIds(new Set([c.id]));
    if (inspectorCardIdRef.current === c.id && editorSel.target?.kind === "profile") { if (editorSel.target.objectId !== id) setInspectorObject(id); }
    else { editorSel.memory.setActiveObject(c.id, id); openProfile(c.id); }
  }
  /** Opens / changes / closes (null) the Estudio window; its tab's part becomes the open part. */
  function openStudioWin(w: StudioWin | null) {
    setStudioWin(w);
    setStudioSel(null);
    if (!w) return;
    setPhoneSheetOpen(false);
    const obj = w.object ?? studioTab(w, o => chipLabel(inspectorObject(o)))?.object;
    if (obj) selectStudioObject(obj);
  }
  /** A part's own window (Mi card, tap 2, the pastilla's ⋯, the guide). */
  function openStudioPart(id: ObjectId) {
    const place = studioPlaceOf(id);
    if (place.scope !== studioScope) setStudioScope(place.scope);
    openStudioWin(place.win);
  }
  /** One sticker (Mi card, ¿Cuál de estos?): the Stickers window with it selected on the card. */
  function openStudioSticker(stickerId: string) {
    const c = visProfiles[0];
    if (!c) return;
    stickerEditing.start(c.id, [stickerId]);
    if (studioScope !== "card") setStudioScope("card");
    openStudioWin({ app: "stickers", tab: "stickers" });
  }
  function onStudioApp(a: StudioApp) {
    if (a.id === "badges") { openBadgesRef.current("badges"); return; }
    if (studioWin?.app === a.id) { setStudioWin(null); return; }
    if (a.sala === "room") { setStudioWin(null); setStudioSel(null); setPhoneSheetOpen(true); openRoom(); return; }
    // Celular: «Widgets» = el dorso en Editar › Widgets (no hay widgets de sala en el celular).
    if (a.sala === "pets" && uiFlags?.widgets) { askPocketWidgets(); openPocketSettings(); return; }
    if (a.sala === "pets" || a.sala === "versions") { setProTab(a.sala === "pets" ? "mascota" : "salas"); openPro(); return; }
    if (a.pocket) { openPocketSettings(); return; }
    openStudioWin({ app: a.id, tab: a.tabs[0]?.id ?? a.id });
  }
  // ── Etapa 3b: the computer's editor ──
  /** A part of the card (Mi card, the context menu, the Dock): its app's tab in the inspector. */
  function deskOpenPart(id: ObjectId) {
    const place = studioPlaceOf(id);
    if (place.scope !== studioScope) setStudioScope(place.scope);
    setMenuOpen(false);
    selectStudioObject(id);
  }
  /** Muro (2026-12-14): the card turns around and the phone opens Personalizar (the old Muro menu lives there). */
  function openPocketSettings() {
    setStudioWin(null); setStudioSel(null); setPhoneSheetOpen(false); setMenuOpen(false); closeInspector();
    openWall("settings");
  }
  function deskStudioScope(next: StudioScope) {
    setStudioScope(next); setMenuOpen(false); setDeskCtx(null);
    if (next === "sala") { setSelectedIds(new Set()); openRoom(); return; }
    if (next === "muro") { openPocketSettings(); return; }
    const t = editorSel.target;
    selectStudioObject(t?.kind === "profile" ? t.objectId : "photo");
  }
  function deskStudioApp(a: StudioApp) {
    setMenuOpen(false);
    if (a.id === "badges") { openBadgesRef.current(badgesOpen ? null : "badges"); return; }
    setBadgesOpen(null);
    if (a.id === "files") {
      if (deskFilesPinned) { setDeskFilesHidden(true); return; }
      if (deskFilesHidden && deskFilesSpace(viewportW) > 0) { setDeskFilesHidden(false); return; }
      setDeskFilesOpen(o => !o); return;
    }
    if (a.sala === "room") { if (roomOpen) closeInspector(); else { setSelectedIds(new Set()); openRoom(); } return; }
    if (a.sala === "pets" && uiFlags?.widgets) { toggleDeskPanel("widgets", true); return; }
    if (a.sala) { setProTab(a.sala === "pets" ? "mascota" : "salas"); openPro(); return; }
    if (a.pocket) { openPocketSettings(); return; }
    const o = deskAppObject(a);
    if (o) deskOpenPart(o);
  }
  /** Menú › Editar: the canvas' own keys (one code path: the key handler and its focus guard). */
  function runCanvasKey(key: string, mod = false) {
    const w = canvasWrapperRef.current;
    if (!w) return;
    w.focus({ preventScroll: true });
    w.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, metaKey: mod && isMacUi, ctrlKey: mod && !isMacUi }));
    w.dispatchEvent(new KeyboardEvent("keyup", { key, bubbles: true }));
  }
  /** The add menu opens over the Dock's Agregar. */
  function addMenuLeft(): number {
    const r = document.getElementById(RAIL_ADD_BUTTON_ID)?.getBoundingClientRect();
    return r ? Math.max(12, r.left - 8) : 12;
  }
  function pickRoomMusic() { if (musicLockedForMe()) { openPaywall("music"); return; } spaceMusicRef.current?.click(); }
  function buildEditorMenus(): MenuDef[] {
    const k = (mac: string, pc: string) => (isMacUi ? mac : pc);
    const sel = selectedIds.size > 0 && Array.from(selectedIds).some(id => elements.find(e => e.id === id)?.elementType !== "profile");
    return [
      { label: "myLand", logo: true, items: [
        { label: "Acerca de myLand", run: () => shellToast("myLand · tu rincón de internet") },
        { label: "Novedades", run: () => { closeDeskPanels(); setVosOpen("news"); } },
        { label: "Store…", run: openStore },
      ...(myPro ? [{ label: "Estudio Pro…", run: openPro }] : []),
        "sep",
        { label: "Volver a Inicio", keys: k("⌘E", "Ctrl+E"), run: goDeskHome },
        { label: "Salir", run: () => { void handleLogout(); } },
      ] },
      { label: "Archivo", items: [
        { label: "Publicar", run: () => { void publishSpace(); }, disabled: !(isSpaceCanvas(canvasMode) && publishState === "pending") },
        "sep",
        { label: "Copiar mi link", keys: k("⇧⌘C", "Ctrl+Shift+C"), run: () => { void copyMyLink(myHandle); } },
        { label: "Compartir como historia", run: openShare, disabled: !visProfiles.length },
        { label: "Ver mi perfil público", run: () => { window.open(`/${myHandle}`, "_blank", "noopener"); } },
      ] },
      { label: "Editar", items: [
        { label: "Deshacer", keys: k("⌘Z", "Ctrl+Z"), run: () => runHistoryRef.current("undo"), disabled: !histFlags.canUndo },
        { label: "Rehacer", keys: k("⇧⌘Z", "Ctrl+Y"), run: () => runHistoryRef.current("redo"), disabled: !histFlags.canRedo },
        "sep",
        { label: "Seleccionar", keys: "V", run: () => runCanvasKey("v") },
        { label: "Duplicar", keys: k("⌘D", "Ctrl+D"), run: () => runCanvasKey("d", true), disabled: !sel },
        { label: "Borrar", keys: "⌫", run: () => runCanvasKey("Delete"), disabled: !sel },
        "sep",
        { label: "Escribir en mi muro", keys: k("⌥N", "Alt+N"), run: () => setComposeOpen(true) },
      ] },
      { label: "Ver", items: [
        { label: "Card", checked: studioScope === "card", run: () => deskStudioScope("card") },
        { label: "Muro", checked: studioScope === "muro", run: () => deskStudioScope("muro") },
        { label: "Sala", checked: studioScope === "sala", run: () => deskStudioScope("sala") },
        "sep",
        { label: "Ajustes de la sala", run: () => deskStudioScope("sala") },
        { label: "Capas", keys: "L", run: () => { setMenuOpen(false); openLayers(); } },
        { label: "Buscar en los ajustes", keys: k("⌘K", "Ctrl+K"), run: () => { if (inspectorOpenRef.current) openSettingsSearch(); else deskFilesSearchRef.current?.focus(); } },
        { label: "Buscar cards", run: () => { setMenuOpen(false); openSearch(); } },
        "sep",
        { label: "Mostrar cuadrícula", checked: gridOn, run: () => setGridOn(!gridOn) },
        { label: "Ajustar a la cuadrícula", checked: gridSnapOn, run: () => setGridSnapOn(!gridSnapOn) },
        "sep",
        { label: "Modo oscuro", checked: gfFromEditor(shellTheme) === "dark", run: () => setShellTheme("limeDark") },
        { label: "Modo claro", checked: gfFromEditor(shellTheme) === "light", run: () => setShellTheme("limeLight") },
        { label: "Español", checked: shellLang === "es", run: () => setShellLang("es") },
        { label: "English", checked: shellLang === "en", run: () => setShellLang("en") },
      ] },
      { label: "Agregar", items: [
        { label: "Texto", run: () => { setMenuOpen(false); setAddingText(true); } },
        { label: "Imagen", run: () => { setMenuOpen(false); imageRef.current?.click(); } },
        { label: "Imagen desde MyBoard", run: () => { setMenuOpen(false); setBoardImagePick(true); } },
        { label: "Sticker", run: () => deskOpenPart("stickers") },
        "sep",
        { label: "Fondo de la sala", run: () => wallpaperRef.current?.click() },
        { label: "Música de la sala", run: pickRoomMusic },
      ] },
      { label: "Ventana", items: [
        { label: "Mi card", checked: deskFilesPinned || deskFilesOpen, run: () => {
          if (deskFilesSpace(viewportW) > 0) setDeskFilesHidden(h => !h); else setDeskFilesOpen(o => !o);
        } },
        { label: "Feed", run: () => runDeskDock("feed") },
        { label: "Explorar", run: () => runDeskDock("explorar") },
        { label: "Favoritos", run: () => runDeskDock("favoritos") },
        { label: "Mi muro", run: () => runDeskDock("muro") },
        { label: "Avisos", keys: k("⌥2", "Alt+2"), run: openNotices },
        { label: "Vos", run: () => toggleDeskPanel("vos", true) },
        ...(uiFlags?.widgets ? [{ label: "Widgets", run: () => runDeskDock("widgets") }] : []),
        "sep",
        { label: "Cerrar todas", keys: k("⌥W", "Alt+W"), run: () => runShortcut("closeAll") },
      ] },
      { label: "Ayuda", items: [
        { label: "Guía", run: openGuide },
        { label: "Novedades", run: () => { closeDeskPanels(); setVosOpen("news"); } },
        { label: "Reportar un error", run: () => setBugOpen(true) },
        { label: "Términos y privacidad", run: () => { window.open("/terminos", "_blank", "noopener"); } },
      ] },
    ];
  }
  /** Clic derecho (compu): a part of the card, a sticker, or the room object that the press selected. */
  function openDeskContext(e: MouseEvent): boolean {
    const t = e.target as HTMLElement | null;
    if (!t || t.closest("[data-mnemo-ui]") || t.closest("input, textarea, select, [contenteditable='true']")) return false;
    const card = visProfiles[0] as ProfileCardData | undefined;
    const cardEl = canvasWrapperRef.current?.querySelector<HTMLElement>("[data-profile-card]");
    const at = { x: e.clientX, y: e.clientY };
    if (card && cardEl && cardEl.contains(t)) {
      const cr = cardEl.getBoundingClientRect();
      const sc = cr.width / Math.max(1, card.w);
      const px = (e.clientX - cr.left) / sc, py = (e.clientY - cr.top) / sc;
      const list = card.stickers ?? [];
      const under = [...list].reverse().filter(st => { const r = stickerRect(st, card.w, card.h); return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h; });
      const role = t.closest("[data-role]")?.getAttribute("data-role");
      const part = role && (PART_ROLES as readonly string[]).includes(role) ? role as PartRole : null;
      const st = under.find(u => u.front) ?? (part ? undefined : under[0]);
      if (st) {
        const n = list.findIndex(x => x.id === st.id) + 1;
        const setList = (next: CardSticker[]) => updateProfile(card.id, { stickers: next });
        const move = (d: 1 | -1) => {
          const cur = [...list]; const i = cur.findIndex(x => x.id === st.id); const j = i + d;
          if (i < 0 || j < 0 || j >= cur.length) return;
          [cur[i], cur[j]] = [cur[j], cur[i]]; setList(cur);
        };
        setDeskCtx({ ...at, title: `Sticker ${n}`, items: deskStickerMenu(!!st.hidden), run: a => {
          if (a === "edit") { stickerEditing.start(card.id, [st.id]); deskOpenPart("stickers"); }
          else if (a === "stickerFront") move(1);
          else if (a === "stickerBack") move(-1);
          else if (a === "stickerHide" || a === "stickerShow") setList(list.map(x => (x.id === st.id ? { ...x, hidden: a === "stickerHide" } : x)));
          else if (a === "stickerDelete") askBeforeDelete("stickers", () => {
            setList(list.filter(x => x.id !== st.id));
            shellToast("Sticker borrado", { label: "Deshacer", run: () => runHistoryRef.current("undo") });
          });
        } });
        return true;
      }
      const id: ObjectId = part ?? "cardBg";
      const hide = hidePartPatch(id, card);
      setDeskCtx({ ...at, title: chipLabel(inspectorObject(id)), items: deskPartMenu(id, hide?.hidden), run: a => {
        if (a === "edit" || a === "font") deskOpenPart(id);
        else if (a === "write") {
          deskOpenPart(id);
          window.setTimeout(() => document.querySelector<HTMLElement>(`#${CSS.escape(profileInspectorId(card.id))} input:not([type]), #${CSS.escape(profileInspectorId(card.id))} input[type=text], #${CSS.escape(profileInspectorId(card.id))} textarea`)?.focus(), 260);
        }
        else if ((a === "hide" || a === "show") && hide) updateProfile(card.id, hide.patch);
        else if (a === "cardBg") deskOpenPart("cardBg");
        else if (a === "cardFx") deskOpenPart("cardFx");
      } });
      return true;
    }
    if (!canvasWrapperRef.current?.contains(t)) return false;
    const ids = Array.from(selIdsRef.current);
    const el = ids.length === 1 ? elementsRef.current.find(x => x.id === ids[0]) : undefined;
    if (!el || el.elementType === "profile") return false;
    const kind = el.elementType;
    const locked = !!(el as { locked?: boolean }).locked;
    const title = kind === "image" ? "Imagen" : kind === "text" ? "Texto" : kind === "music" ? "Música" : "Objeto";
    setDeskCtx({ ...at, title, items: deskElementMenu(locked), run: a => {
      if (a === "edit") { if (kind === "image" || kind === "text" || kind === "music") handleElementEdit(kind, el.id); }
      else if (a === "elFront" || a === "elForward" || a === "elBackward" || a === "elBack") {
        const action = a === "elFront" ? "front" : a === "elForward" ? "forward" : a === "elBackward" ? "backward" : "back";
        applyLayerChange(el.id, reorderLayers(layerItemsNow(), el.id, action));
      }
      else if (a === "elLock" || a === "elUnlock") toggleLockFromInspector(el.id);
      else if (a === "elDelete") deleteFromInspector(el.id);
    } });
    return true;
  }
  const openDeskContextRef = useRef(openDeskContext);
  openDeskContextRef.current = openDeskContext;
  useEffect(() => {
    if (!deskStudio) { setDeskCtx(null); return; }
    const root = document.documentElement;
    root.setAttribute("data-desk-studio", "");
    const on = (e: MouseEvent) => { if (openDeskContextRef.current(e)) e.preventDefault(); };
    window.addEventListener("contextmenu", on);
    return () => { root.removeAttribute("data-desk-studio"); window.removeEventListener("contextmenu", on); };
  }, [deskStudio]);
  // The bar's Card / Muro / Sala follows what is open (a click on the card, a room object, Tu sala…).
  useEffect(() => {
    if (!deskStudio) return;
    const t = editorSel.target;
    if (!t) return;
    const next: StudioScope | null = t.kind === "profile" ? "card"
      : t.kind === "room" || t.kind === "layers" || t.kind === "text" || t.kind === "image" || t.kind === "music" ? "sala" : null;
    if (next) setStudioScope(next);
  }, [deskStudio, editorSel.target]);
  useEffect(() => { if (deskFilesPinned) setDeskFilesOpen(false); }, [deskFilesPinned]);
  // El Dock del editor va siempre al medio de la pantalla (pedido 2026-12-09). Si en una pantalla angosta choca con
  // «Mi card» o el inspector, esos paneles terminan arriba del Dock en vez de taparlo.
  const deskDockHalf = deskStudio ? ((deskDockApps(studioScope, !!uiFlags?.widgets).length + 2) * 70 + 40) / 2 : 0;
  const deskClashL = deskStudio && deskFilesPinned && railW > viewportW / 2 - deskDockHalf - 8;
  const deskClashR = deskStudio && inspectorShown && !inspectorCollapsed && inspLayout.width + UIT.ui.size.dockMargin * 2 > viewportW / 2 - deskDockHalf - 8;
  useEffect(() => {
    const root = document.documentElement;
    root.toggleAttribute("data-dock-clash-l", deskClashL);
    root.toggleAttribute("data-dock-clash-r", deskClashR);
    return () => { root.removeAttribute("data-dock-clash-l"); root.removeAttribute("data-dock-clash-r"); };
  }, [deskClashL, deskClashR]);

  function changeStudioScope(next: StudioScope) {
    setStudioScope(next); setStudioWin(null); setStudioSel(null); setPhoneSheetOpen(false); setPhoneZoom(null);
    // Muro: the card turns around on Pocket OS › Personalizar; Card / Sala: the front again.
    if (next === "muro") openPocketSettings();
    else { if (wallOpen) setWallClosing(true); if (editorSel.target?.kind !== "profile") selectStudioObject("photo"); }
  }

  /** The card's click: click 2 on a part (card already the whole selection,
   * no drag, no Shift) opens that part; the trailing click of a block drag
   * does nothing; everything else keeps handleElementClick (select /
   * click-through — the hit-stack is unchanged). */
  function handleProfileClick(id: string, e: React.MouseEvent, part?: PartClick) {
    // Review H-R MENOR-1: the CURRENT selection (ProfileCard's memo can hold
    // an older closure of this handler).
    const sel = selIdsRef.current;
    // Editor de celular: a tap on a part of the card opens that part (no
    // selection / drag on a phone); a tap elsewhere on it opens the card.
    if (phoneEdit && phonePreview) return; // vista previa: the card is just the card
    if (phoneEdit) {
      e.stopPropagation();
      // The click that ends a long press (¿Cuál de estos?) does nothing else.
      if (studioHoldFiredRef.current) { studioHoldFiredRef.current = false; return; }
      closePhoneTip("done");
      try { navigator.vibrate?.(8); } catch { /* no haptics */ }
      setPhoneFocusTick(n => n + 1);
      if (!selIdsRef.current.has(id)) setSelectedIds(new Set([id]));
      const role = part?.role ?? null;
      const prof = elements.find(el => el.id === id && el.elementType === "profile") as ProfileCardData | undefined;
      // Empty parts act right away (2026-11-25): no photo → the phone's gallery
      // opens (same tap = a user gesture); no name → the keyboard comes up in
      // the Nombre field. With content, a tap only selects the part.
      if (role === "photo" && prof && !prof.photo) {
        phonePhotoCardRef.current = id; crumb("photo:pick"); phonePhotoInputRef.current?.click();
        openStudioPart("photo");
        return;
      }
      if (role === "name" && prof && !prof.name) {
        openStudioWin({ app: "texts", tab: "name", focus: true });
        return;
      }
      if (!role) { setStudioSel(null); if (inspectorCardIdRef.current !== id) openProfile(id); return; }
      // MyLand OS (Etapa 3a): tap 1 selects the part (label + pastilla); tap 2 — or any tap while a window is
      // open — opens its window. Acomodar keeps a tap as a plain selection.
      if (document.documentElement.hasAttribute("data-arrange")) { openProfilePart(id, role); return; }
      if (studioWinRef.current || studioSelRef.current === role) openStudioPart(role);
      else { setStudioSel(role); openProfilePart(id, role); }
      return;
    }
    const role = resolvePartClick({ click: part, canInteract: !!canInteract, shiftKey: e.shiftKey, soleSelected: sel.size === 1 && sel.has(id) });
    if (role || (canInteract && part?.moved && part.wasSelected)) {
      e.stopPropagation();
      // Consume-and-clear, like every element click (dragClickGuard.ts).
      didDrag.current = resolveClickAfterDrag(didDrag.current).nextDidDrag;
      selChangedRef.current = false;
      if (role) openProfilePart(id, role);
      return;
    }
    handleElementClick(id, e);
  }

  function onGlobalMouseMove(e: React.MouseEvent) {
    lastMousePosRef.current = { x: e.clientX, y: e.clientY };
    // Touch screens (2026-11-23): a tap fires a mousemove, and the parallax
    // easing then re-rendered the whole canvas for ~2 s (7 fps on a low-end
    // phone) — no parallax from a finger.
    // Only over the room itself: moving over the Feed or another window has nothing to move (2026-12-31).
    if (!isMobile && !phoneEdit && !parallaxNeutral && canvasWrapperRef.current?.contains(e.target as Node)) handleMouseMoveParallax(e, canvasWrapperRef.current);
    if(creatingCard&&drawingRect){const cc=toCanvasCoords(e.clientX,e.clientY);setDrawingRect(p=>p?{...p,currentX:cc.x,currentY:cc.y}:null);return;}
    if(selRect&&!dragging&&!resizing&&!rotating){const sc=toCanvasCoords(e.clientX,e.clientY);setSelRect(p=>p?{...p,currentX:sc.x,currentY:sc.y}:null);return;}
    handleDragMove(e);
  }

  function onCanvasClick(e: React.MouseEvent) {
    // Editor de celular: a tap on the room (not on the card) shows the whole card again.
    if (phoneEdit) {
      const t = e.target as HTMLElement | null;
      if (t && canvasWrapperRef.current?.contains(t) && !t.closest("[data-profile-card]")) { setPhoneZoom(null); setStudioSel(null); }
      return;
    }
    if (!canInteract) return;
    if(addingText){
      zCounter.current+=1;
      const cc = toCanvasCoords(e.clientX, e.clientY);
      const { x: tx, y: ty } = clampToViewport(cc.x, cc.y, 0, 0);
      const newText: CanvasText = {
        id:crypto.randomUUID(),x:tx,y:ty,zIndex:zCounter.current,
        layer:1,depth:0.5,rotation:0,
        // Phase G: one source for a new text's values (the inspector's resets).
        ...CANVAS_TEXT_DEFAULTS,
        isPublic:inSpace?true:undefined,
      };
      enqueueOp({ type: "add_text", text: newText });
      setSelectedIds(new Set([newText.id]));
      setEditingTextId(newText.id);
      setAddingText(false);return;
    }
  }

  function onGlobalMouseUp() {
    if (!canInteract) return;
    userInteractedRef.current = true;

    if (creatingCard && drawingRect) {
      const x=Math.min(drawingRect.startX,drawingRect.currentX), y=Math.min(drawingRect.startY,drawingRect.currentY);
      const w=Math.abs(drawingRect.currentX-drawingRect.startX), h=Math.abs(drawingRect.currentY-drawingRect.startY);
      if (w>40 && h>40) {
        zCounter.current += 1;
        const newCard: CanvasCard = {
          id: crypto.randomUUID(), x, y, w, h, zIndex: zCounter.current,
          type: "empty", bgColor: "", bgImage: "", borderRadius: 14, opacity: 1,
          layer: 2, depth: 0.5, rotation: (Math.random()-0.5)*6,
          isPublic: inSpace ? true : undefined,
        };
        enqueueOp({ type: "add_card", card: newCard });
      }
      setDrawingRect(null); setCreatingCard(false);
      return;
    }

    if (selRect) {
      const sx=Math.min(selRect.startX,selRect.currentX), sy=Math.min(selRect.startY,selRect.currentY);
      const sw=Math.abs(selRect.currentX-selRect.startX), sh=Math.abs(selRect.currentY-selRect.startY);
      if (sw>8 && sh>8) {
        const ns = new Set<string>();
        const hit = (ex:number,ey:number,ew:number,eh:number) => ex<sx+sw&&ex+ew>sx&&ey<sy+sh&&ey+eh>sy;
        visImages.forEach(img => { if(hit(img.x,img.y,img.w,img.h)) ns.add(img.id); });
        visCards.forEach(c => { if(hit(c.x,c.y,c.w,c.h)) ns.add(c.id); });
        visTexts.forEach(t => { const tw=(t.content?.length??4)*t.size*0.55; const th=t.size*1.6; if(hit(t.x,t.y,tw,th)) ns.add(t.id); });
        visGalleries.forEach(g => { if(hit(g.x,g.y,g.w,g.h)) ns.add(g.id); });
        // Deliberately excluded via isMarqueeSelectable: the Presentation
        // Card is a fixed-position singleton and must never be pulled into a
        // marquee/rectangle selection (Stage 3B.4-A) — it stays selectable
        // via its own direct click, just not via drag-select.
        if (isMarqueeSelectable("profile")) visProfiles.forEach(p => { if(hit(p.x,p.y,p.w,p.h)) ns.add(p.id); });
        visMedias.forEach(m      => { if(hit(m.x,m.y,m.w,m.h)) ns.add(m.id); });
        visGuestbooks.forEach(g  => { if(hit(g.x,g.y,g.w,g.h)) ns.add(g.id); });
        setSelectedIds(ns);
      } else setSelectedIds(new Set());
      setSelRect(null);
      return;
    }

    // Capture what's about to be deleted before handleDragUp removes them
    const toDelete: Array<{ id: string; type: "image"|"card"|"text"|"gallery"|"profile"|"media"|"guestbook"|"social"|"music"|"links"|"stats" }> = [];
    if (dragging && overTrash) {
      images.forEach(i      => { if (selectedIds.has(i.id))  toDelete.push({ id: i.id,  type: "image"     }); });
      cards.forEach(c       => { if (selectedIds.has(c.id))  toDelete.push({ id: c.id,  type: "card"      }); });
      texts.forEach(t       => { if (selectedIds.has(t.id))  toDelete.push({ id: t.id,  type: "text"      }); });
      galleries.forEach(g   => { if (selectedIds.has(g.id)) toDelete.push({ id: g.id,  type: "gallery"   }); });
      // Deliberately excluded: the Presentation Card can only ever be a
      // passenger in this selection (see useDragDrop's handleDragUp, which
      // already refuses to remove it from local state), so it must never be
      // queued for a "delete_profile" persistence op here either.
      medias.forEach(m      => { if (selectedIds.has(m.id))  toDelete.push({ id: m.id,  type: "media"     }); });
      guestbooks.forEach(g  => { if (selectedIds.has(g.id)) toDelete.push({ id: g.id,  type: "guestbook" }); });
      socialCards.forEach(s => { if (selectedIds.has(s.id)) toDelete.push({ id: s.id,  type: "social"    }); });
      musicCards.forEach(m  => { if (selectedIds.has(m.id)) toDelete.push({ id: m.id,  type: "music"     }); });
      linksCards.forEach(l  => { if (selectedIds.has(l.id)) toDelete.push({ id: l.id,  type: "links"     }); });
      statsCards.forEach(s  => { if (selectedIds.has(s.id)) toDelete.push({ id: s.id,  type: "stats"     }); });
    }

    if (dragging && overTrash) setSelectedIds(new Set());
    const result = handleDragUp(selectedIds);
    persistDragResult(result, toDelete);
  }

  // Iteration 0: extracted VERBATIM from onGlobalMouseUp (same ops, same
  // order, same snap-to-stack magnetism) so the keyboard nudge/resize (O1)
  // persists through exactly the path the mouse drag uses on mouseup.
  type PendingDelete = { id: string; type: "image"|"card"|"text"|"gallery"|"profile"|"media"|"guestbook"|"social"|"music"|"links"|"stats" };
  function persistDragResult(result: DragUpResult, toDelete: PendingDelete[]) {

    if (canEdit) {
      if (result.wasDeleted) {
        toDelete.forEach(({ id, type }) => {
          if (type === "image") {
            console.log("[ENQUEUE DELETE_IMAGE]", id);
            enqueueOp({ type: "delete_image", id });
          }
          else if (type === "card")    enqueueOp({ type: "delete_card",    id });
          else if (type === "text")    enqueueOp({ type: "delete_text",    id });
          else if (type === "gallery") enqueueOp({ type: "delete_gallery", id });
          else if (type === "profile") enqueueOp({ type: "delete_profile", id });
          else if (type === "media")      enqueueOp({ type: "delete_media",     id });
          else if (type === "guestbook") enqueueOp({ type: "delete_guestbook", id });
          else if (type === "social")    enqueueOp({ type: "delete_social",    id });
          else if (type === "music")     enqueueOp({ type: "delete_music",     id });
          else if (type === "links")     enqueueOp({ type: "delete_links",     id });
          else if (type === "stats")     enqueueOp({ type: "delete_stats",     id });
        });
      } else if (result.moved.length === 1) {
        const { id, type, x, y, startX, startY } = result.moved[0];
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        enqueueOp({ type: `update_${type}` as any, id, patch: { x, y } });
      } else if (result.moved.length > 1) {
        enqueueOp({
          type: "move_elements",
          moves: result.moved.map(({ id, type, x, y }) => ({ id, elementType: type, x, y })),
        });
      } else if (result.rotated) {
        const { id, type, rotation } = result.rotated;
        const patch = { rotation };
        if (type === "image")        enqueueOp({ type: "update_image",      id, patch });
        else if (type === "card")    enqueueOp({ type: "update_card",       id, patch });
        else if (type === "text")    enqueueOp({ type: "update_text",       id, patch });
        else if (type === "gallery") enqueueOp({ type: "update_gallery",    id, patch });
        else if (type === "profile") enqueueOp({ type: "update_profile",    id, patch });
        else if (type === "media")      enqueueOp({ type: "update_media",     id, patch });
        else if (type === "guestbook") enqueueOp({ type: "update_guestbook", id, patch });
        else if (type === "social")    enqueueOp({ type: "update_social",    id, patch });
        else if (type === "music")     enqueueOp({ type: "update_music",     id, patch });
        else if (type === "links")     enqueueOp({ type: "update_links",     id, patch });
        else if (type === "stats")     enqueueOp({ type: "update_stats",     id, patch });
      } else if (result.resized) {
        const { id, type, ...dims } = result.resized;
        // Guard: never persist NaN/Infinity/zero — these make elements invisible on reload
        const safeNum = (n: number | undefined, min: number) =>
          typeof n === "number" && isFinite(n) && n >= min ? n : undefined;
        if (type === "text") {
          const size = safeNum(dims.size, 6);
          if (size !== undefined) enqueueOp({ type: "update_text", id, patch: { size } });
        } else {
          const w = safeNum(dims.w, 1);
          const h = safeNum(dims.h, 1);
          if (w !== undefined && h !== undefined) {
            const xPatch = safeNum(dims.x, -100_000);
            const yPatch = safeNum(dims.y, -100_000);
            const posPatch = (xPatch !== undefined && yPatch !== undefined) ? { x: xPatch, y: yPatch } : {};
            if (type === "image")        enqueueOp({ type: "update_image",      id, patch: { w, h, ...posPatch } });
            else if (type === "card")    enqueueOp({ type: "update_card",       id, patch: { w, h, ...posPatch } });
            else if (type === "gallery") enqueueOp({ type: "update_gallery",    id, patch: { w, h, ...posPatch } });
            else if (type === "profile") enqueueOp({ type: "update_profile",    id, patch: { w, h, ...posPatch } });
            else if (type === "media")   enqueueOp({ type: "update_media",      id, patch: { w, h, ...posPatch } });
            else if (type === "guestbook") enqueueOp({ type: "update_guestbook", id, patch: { w, h, ...posPatch } });
            else if (type === "social")    enqueueOp({ type: "update_social",    id, patch: { w, h, ...posPatch } });
            else if (type === "music")     enqueueOp({ type: "update_music",     id, patch: { w, h, ...posPatch } });
            else if (type === "links")     enqueueOp({ type: "update_links",     id, patch: { w, h, ...posPatch } });
            else if (type === "stats")     enqueueOp({ type: "update_stats",     id, patch: { w, h, ...posPatch } });
          }
        }
      }

      // Snap-to-stack magnetism: after any drag, align consecutive stack members with gap < 60px to 14px.
      // Skipped on space_mobile — manual mobile placements must take priority over
      // this desktop auto-relayout, which also doesn't persist via update_placement.
      if (!result.wasDeleted && result.moved.length > 0 && canvasMode !== "space_mobile") {
        // Find all affected stackIds
        const affectedStackIds = new Set<string>();
        result.moved.forEach(m => {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const el = elements.find(e => e.id === m.id) as any;
          if (el?.stackId) affectedStackIds.add(el.stackId);
        });

        affectedStackIds.forEach(stackId => {
          // Gather all elements in this stack, sorted by Y
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const stackEls = elements.filter(e => (e as any).stackId === stackId)
            .sort((a, b) => a.y - b.y)
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            .map(e => ({ id: e.id, elementType: e.elementType, x: e.x, y: e.y, h: (e as any).h ?? 0 }));

          const snaps: Array<{ id: string; elementType: string; x: number; y: number }> = [];
          for (let i = 0; i < stackEls.length - 1; i++) {
            const curr = stackEls[i];
            const next = stackEls[i + 1];
            const gap = next.y - (curr.y + curr.h);
            if (gap >= 0 && gap < 60) {
              const targetY = curr.y + curr.h + 14;
              const shift = targetY - next.y;
              // Cascade: shift all subsequent elements
              for (let j = i + 1; j < stackEls.length; j++) {
                stackEls[j] = { ...stackEls[j], y: stackEls[j].y + shift };
                const existing = snaps.find(s => s.id === stackEls[j].id);
                if (existing) existing.y = stackEls[j].y;
                else snaps.push({ id: stackEls[j].id, elementType: stackEls[j].elementType, y: stackEls[j].y, x: stackEls[j].x });
              }
            }
          }

          if (snaps.length > 0) {
            setElements(p => p.map(el => {
              const s = snaps.find(snap => snap.id === el.id);
              return s ? { ...el, y: s.y } as CanvasElement : el;
            }));
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            enqueueOp({ type: "move_elements", moves: snaps.map(s => ({ id: s.id, elementType: s.elementType as any, x: s.x, y: s.y })) });
          }
        });
      }
    }
  }

  function processImageFiles(all: File[], dropPos?: { x: number; y: number }) {
    const slots = imageSlots(imageCount(), all.length, myLimits().images);
    if (slots < all.length) sayImageLimit();
    const files = all.slice(0, slots);
    for (const f of files) {
      if (f.size > MAX_FILE_BYTES) continue;
      const localUrl = URL.createObjectURL(f);
      const id = crypto.randomUUID();
      const isGif = f.type === "image/gif";
      const el = new Image();
      loadingImagesRef.current++;
      el.onerror = () => { loadingImagesRef.current--; URL.revokeObjectURL(localUrl); };
      el.onload = () => {
        loadingImagesRef.current--;
        const maxW = Math.min(el.naturalWidth, 420), ratio = el.naturalHeight / el.naturalWidth;
        const cx = dropPos?.x ?? (window.innerWidth / 2 + (Math.random() - 0.5) * 400);
        const cy = dropPos?.y ?? (window.innerHeight / 2 + (Math.random() - 0.5) * 200);
        zCounter.current += 1;
        const newImg: CanvasImageType = {
          id, src: localUrl, isLocal: true,
          ...clampToViewport(cx - maxW / 2, cy - Math.round(maxW * ratio) / 2, maxW, Math.round(maxW * ratio)),
          w: maxW, h: Math.round(maxW * ratio),
          naturalW: el.naturalWidth, naturalH: el.naturalHeight,
          isTransparent: f.type !== "image/jpeg",
          zIndex: zCounter.current, layer: isGif ? 1 : 0,
          depth: 0.5, rotation: 0,
          isPublic: isSpaceCanvas(canvasModeRef.current) ? true : undefined,
        };
        enqueueOpRef.current({ type: "add_image", image: newImg });
        const uploadSession = sessionIdRef.current;
        uploadToStorage(f)
          .then(({ publicUrl, storagePath }) => {
            // Phase C (review C-2 / R-1): finishing an upload is not a user
            // step — the drop already was. Its write is not recorded, and the
            // history's copies of this image swap the temporary blob: URL for
            // the stored one, so undo / redo never write a revoked blob back.
            // A failed upload removes the image AND its history.
            if (!publicUrl) { enqueueOpRef.current({ type: "delete_image", id }, { record: false }); historyRef.current?.forget(`el:${id}`); return; }
            if (uploadSession !== sessionIdRef.current) { URL.revokeObjectURL(localUrl); return; }
            const done = { src: publicUrl, isLocal: false, storage_path: storagePath };
            enqueueOpRef.current({ type: "update_image", id, patch: done }, { record: false });
            historyRef.current?.rebase(`el:${id}`, done);
            URL.revokeObjectURL(localUrl);
          })
          .catch(() => { enqueueOpRef.current({ type: "delete_image", id }, { record: false }); historyRef.current?.forget(`el:${id}`); URL.revokeObjectURL(localUrl); });
      };
      el.src = localUrl;
    }
  }

  // Imagen desde MyBoard (2026-12-21): mine = as is (same URL, no new file); someone else's (Reposts, a board I follow)
  // = a copy uploaded to my folder through the usual path, so it never breaks if its owner deletes it (boardPick.ts).
  async function addImageFromBoard(src: string) {
    setBoardImagePick(false);
    if (!canInteract || !canvasIdRef.current) return;
    if (imageSlots(imageCount(), 1, myLimits().images) < 1) { sayImageLimit(); return; }
    const { myUserId, usableAsIs, fileFromSrc, sizeOfSrc } = await import("@/lib/boardPick");
    const me = await myUserId();
    if (!me) return;
    const url = src.split("?")[0];
    if (!usableAsIs(url, me)) {
      try { processImageFiles([await fileFromSrc(url)]); } catch { shellToast("No se pudo traer esa imagen"); }
      return;
    }
    loadingImagesRef.current++;
    const nat = await sizeOfSrc(url);
    loadingImagesRef.current--;
    const maxW = Math.min(nat.w, 420), h = Math.round(maxW * (nat.h / nat.w));
    const cx = window.innerWidth / 2 + (Math.random() - 0.5) * 400, cy = window.innerHeight / 2 + (Math.random() - 0.5) * 200;
    zCounter.current += 1;
    const path = url.split("/canvas-assets/")[1];
    enqueueOpRef.current({ type: "add_image", image: {
      id: crypto.randomUUID(), src: url, isLocal: false, ...(path ? { storage_path: path } : {}),
      ...clampToViewport(cx - maxW / 2, cy - h / 2, maxW, h), w: maxW, h,
      naturalW: nat.w, naturalH: nat.h, isTransparent: !/\.jpe?g$/i.test(url),
      zIndex: zCounter.current, layer: /\.gif$/i.test(url) ? 1 : 0, depth: 0.5, rotation: 0,
      isPublic: isSpaceCanvas(canvasModeRef.current) ? true : undefined,
    } });
  }

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    if (!canInteract) return;
    if (!canvasIdRef.current) return;
    processImageFiles(Array.from(e.target.files || []));
    setMenuOpen(false);
    if (imageRef.current) imageRef.current.value = "";
  }

  async function handleBgImage(e: React.ChangeEvent<HTMLInputElement>) {
    const f=e.target.files?.[0];
    if(!f||!bgCardId.current)return;
    const [{ publicUrl: src }, bgMode] = await Promise.all([uploadToStorage(f), detectBgModeFromFile(f)]);
    ownHistoryStep(() => updateCard(bgCardId.current!,{bgImage:src,bgMode}));
    bgCardId.current=null;
    if(bgImageRef.current)bgImageRef.current.value="";
  }

  const isActive    = !!(dragging||resizing||rotating);
  const multiSel    = selectedIds.size>1;
  const groupBounds = multiSel?getGroupBounds(selectedIds):null;

  const drawRectVis = drawingRect?{x:Math.min(drawingRect.startX,drawingRect.currentX),y:Math.min(drawingRect.startY,drawingRect.currentY),w:Math.abs(drawingRect.currentX-drawingRect.startX),h:Math.abs(drawingRect.currentY-drawingRect.startY)}:null;
  const selRectVis  = selRect?{x:Math.min(selRect.startX,selRect.currentX),y:Math.min(selRect.startY,selRect.currentY),w:Math.abs(selRect.currentX-selRect.startX),h:Math.abs(selRect.currentY-selRect.startY)}:null;
  const wallpaperFilter = [
    wallpaperBlur > 0        ? `blur(${wallpaperBlur}px)`             : "",
    wallpaperBrightness !== 100 ? `brightness(${wallpaperBrightness}%)` : "",
  ].filter(Boolean).join(" ");

  return (
    <div className="grain" style={{
      position: "relative",
      minHeight: "100vh",
      width: "100%",
      overflowX: "hidden",
      // Public view: one screen, never a scroll (2026-10-27). minHeight too:
      // on phones 100vh counts the browser bar (taller than 100dvh), which
      // left a few px of scroll — the little jump.
      ...(!canEdit ? { height: "100dvh", minHeight: "100dvh", overflow: "hidden", overscrollBehavior: "none" } : {}),
      // MyLand OS: your room on a computer (Inicio and the editor) is one screen too — never a scroll.
      ...(canEdit && !phoneEdit && !mobileFit ? { height: "100dvh", minHeight: "100dvh", overflow: "hidden", overscrollBehavior: "none" } : {}),
      // 2026-12-09 (scrolleaba en el celular): tu sala en el celular también es una pantalla. 100vh en iOS cuenta la barra
      // del navegador y dejaba bajar unos píxeles.
      ...(canEdit && phoneEdit ? { height: "100dvh", minHeight: "100dvh", overflow: "hidden", overscrollBehavior: "none" } : {}),
      display: "flex", alignItems: "flex-start",
      cursor: addingText?"text":rotating?"crosshair":creatingCard?"crosshair":dragging?"grabbing":(spaceCursor?.url?`url(${spaceCursor.url}) 0 0, auto`:"default"),
      fontFamily: spaceFont ? `"${spaceFont.name}", ${SANS}` : SANS,
    }}
      onMouseMove={onGlobalMouseMove} onMouseUp={onGlobalMouseUp} onClick={onCanvasClick}>
      {/* ── Fixed background layers ── */}
      <div data-room-view="" style={{ position: "fixed", inset: 0, zIndex: 0, backgroundColor: bgColor }}>
        {wallpaper && wallpaperLoaded && (
          <div style={{
            position: "absolute",
            inset: wallpaperBlur > 0 ? `-${wallpaperBlur * 2}px` : 0,
            backgroundImage: `url(${wallpaper})`,
            backgroundSize: "auto",
            backgroundRepeat: "repeat",
            // Public view: tied to the room (see wallpaperSize). The layer
            // starts blur*2 px off screen, hence the + offset.
            ...(viewFit && wallpaperSize ? {
              backgroundSize: `${wallpaperSize.w * viewFit.s}px ${wallpaperSize.h * viewFit.s}px`,
              backgroundPosition: `${viewFit.tx + (wallpaperBlur > 0 ? wallpaperBlur * 2 : 0)}px ${viewFit.ty + (wallpaperBlur > 0 ? wallpaperBlur * 2 : 0)}px`,
            } : {}),
            filter: wallpaperFilter || undefined,
            transition: phoneEdit ? "background-image 0.2s ease, background-position 260ms cubic-bezier(.2,.8,.2,1), background-size 260ms cubic-bezier(.2,.8,.2,1)" : "background-image 0.2s ease",
          }} />
        )}
        {wallpaperVignette > 0 && (
          <div style={{
            position: "absolute", inset: 0, pointerEvents: "none",
            background: `radial-gradient(ellipse at center, transparent ${Math.max(0, 85 - wallpaperVignette * 0.7)}%, rgba(0,0,0,${(wallpaperVignette / 100) * 0.92}) 100%)`,
          }} />
        )}
      </div>
      {/* Perfil público en compu: la pastilla (volver, logo, myLand, @usuario), sin la barra vieja. */}
      {/* MyLand OS (Etapa 5): someone else's profile — a floating bar on top (volver · @ · ♥ · Compartir · ⋯ · Siguiente
          card); replaces the brand pill (computer), the presence pill (phone) and the ♥ / Compartir of the bottom right. */}
      {!canEdit && !shareOpen && !(mobileFit && (exploreOpen || feedOpen)) && (
        <VisitorBar handle={userHandle || ""} ownerId={ownerUserId} viewerId={authResolved ? (currentUserId ?? null) : undefined} phone={!!mobileFit} badges={visProfiles[0]?.badges}
          onShare={visProfiles.length ? openShare : undefined} onWall={t => openWall(t)} />
      )}
      {/* myLand Pro (2026-11-30): the pet walking along the bottom, and the player's compact bar on phones. */}
      {(() => {
        const phoneHome = phoneEdit && phoneTab === "inicio";
        const phonePublic = !canEdit && !!mobileFit && !exploreOpen && !feedOpen;
        const desktop = !phoneEdit && !mobileFit && !exploreOpen && !feedOpen && !proOpen && !widgetsOpen;
        const busy = shareOpen || wallOpen || isLoading || tourOn;
        const bottomBar = phoneHome ? PHONE_DOCK_H + 70 : phonePublic ? (currentUserId ? PHONE_DOCK_H + 10 : 84) : deskHome || (!canEdit && currentUserId) ? DESK_DOCK_H + 24 : 78;
        return (<>
          {/* Note it (2026-12-17): ya no flota sobre la sala; vive en el dorso de la card (Pocket OS 2, PocketNotes.tsx). */}
          {/* Celular (2026-12-21, pedido del usuario): sin widgets de sala (ni mascotas, ni reproductor flotante, ni Note it):
              en el celular los widgets son las apps del dorso de la card. */}
          {roomPet && !busy && desktop && roomPets.map((k, i) => <Pet key={k + i} kind={k} scale={1} bottom={bottomBar} />)}
        </>);
      })()}
      {/* MyLand OS (Etapa 2): Inicio's three glass actions (Copiar link · Compartir · Nota). The notices bell moved to
          Social's bar, the Dock's number and Vos › Avisos. */}
      {phoneEdit && phoneTab === "inicio" && !shareOpen && !wallOpen && !isLoading && !badgesOpen && (
        <HomeActions onBadges={badgesOn ? () => openBadges("badges") : undefined} onInvite={badgesOn ? () => openBadges("invite") : undefined} handle={userHandle} bottom={PHONE_DOCK_H} onShareStory={visProfiles.length ? openShare : undefined} onNote={() => setComposeOpen(true)}
          live={publishState ? publishState !== "pending" : undefined} />
      )}
      {phoneEdit && phoneTab === "inicio" && !shareOpen && !wallOpen && !isLoading && (
        <VerifyPill compact style={{ top: "calc(env(safe-area-inset-top, 0px) + 56px)", left: 14, zIndex: 2147481100 }} />
      )}
      {phoneEdit && phoneTab === "social" && (
        <PhoneSocial view={socialView} onView={v => { setNoticesOn(false); setSocialView(v); }} exploreTab={socialTab} unread={unreadActivity} onNotices={openNotices} bottom={PHONE_DOCK_H}
          notices={noticesOn} onNoticeResources={noticeResources} landing={feedLanding} me={socialMe} />
      )}
      {(phoneEdit || (!canEdit && mobileFit)) && <PhoneWall visiting={canEdit ? undefined : wallOwnerId || undefined} />}
      {phoneEdit && phoneTab === "vos" && (
        <VosPanel mode="screen" bottom={PHONE_DOCK_H} {...vosProps} />
      )}
      {phoneEdit && phoneTab === "pro" && (
        <ProPanel mode="screen" badgesOn={badgesOn} bottom={PHONE_DOCK_H} initialTab={proTab} player={visProfiles[0]?.proPlayer} widgetsOn={!!uiFlags?.widgets} presets={{ save: saveRoomPreset, apply: applyRoomPreset }}
          onPlayer={next => { if (visProfiles[0]) updateProfile(visProfiles[0].id, { proPlayer: next }); }} onUploadSong={uploadSong} />
      )}
      {phoneEdit && phoneTab !== "editar" && !shareOpen && !isLoading && !wallOpen && badgesOpen !== "badges" && (
        <PhoneDock active={phoneTab === "pro" ? "vos" : phoneTab} unread={unreadActivity} avatarUrl={visProfiles[0]?.photo || null}
          onGo={t => { setPhoneZoom(null); setProTab(undefined); if (t !== "editar") setWallOpen(false); if (t !== "social") setNoticesOn(false); goPhoneTab(t); }}
          quick={{
            social: [
              { label: "Feed", run: () => { setNoticesOn(false); setSocialView("feed"); goPhoneTab("social"); } },
              { label: "Explorar", run: () => { setNoticesOn(false); setSocialView("explorar"); goPhoneTab("social"); } },
              { label: "Avisos", badge: unreadActivity, run: () => { setNoticesOn(true); if (wallOpen) setWallOpen(false); goPhoneTab("social"); } },
            ],
            vos: [
              { label: "Escribir en mi muro", run: () => setComposeOpen(true) },
              { label: "Copiar mi link", run: () => { void copyMyLink(userHandle); } },
              { label: "Ver mi perfil público", run: () => { window.location.href = `/${myHandle}`; } },
            ],
          }} />
      )}
      {phoneEdit && <input ref={phonePhotoInputRef} type="file" accept="image/*" hidden onChange={onPhonePhotoPicked} />}
      {phoneEdit && phoneTab === "editar" && !phoneSheetOpen && !studioWin && !studioSel && !isLoading && !shareOpen && !wallOpen && !readyOpen && visProfiles[0] && (
        feedPillDue({ arm: feedArm, feedSeen, steps })
          ? <FeedPill top={phoneBarH + 8} onGo={goFeedFirst} />
          : <PhoneGuidePill steps={steps} top={phoneBarH + 8} onGo={st => { openStudioPart(st.part); setPhoneFocusTick(t => t + 1); }} />
      )}
      {phoneEdit && readyOpen && (
        <CardReadySheet handle={(userHandle || "").replace(/^@/, "")} onShare={visProfiles.length ? openShare : undefined}
          onClose={() => { setReadyOpen(false); void askFirstPost().then(asked => { if (!asked && !guideSeen("desk")) window.setTimeout(() => setDeskTipOpen(true), 400); }); }} />
      )}
      <PaywallHost />
      <KeepDecoHost />
      {/* MyLand OS (Etapa 4b): bridges — in your own room, an avatar / card / @ inside Social opens a preview. */}
      {canEdit && (phoneEdit || deskShell) && <ProfilePeekHost phone={!!phoneEdit} newTab={!phoneEdit} />}
      {canEdit && lockedRow && !myPro && (myPremiumNow() || exPro
        ? <ProEndedNotice row={lockedRow} premium={myPremiumNow()} onClose={() => setLockedRow(null)} />
        : <LockedNotice row={lockedRow} onClose={() => setLockedRow(null)} />)}
      {premBarOn && (!phoneEdit || (phoneTab === "editar" && !phoneSheetOpen && !studioWin)) && !wallOpen && !exploreOpen && (
        <PremiumUseBar use={premUse} onStrip={stripPremium} onUnlock={() => openPaywall("publish")} onClose={() => setPremClosed(premKey)} />
      )}
      {firstPostOpen && <FirstPostSheet onPost={postFirst} toFeed={feedArm === "feed"}
        onClose={() => { setFirstPostOpen(false); if (feedArm === "feed") goFeedFirst(); }} />}
      {phoneEdit && deskTipOpen && !readyOpen && !firstPostOpen && <DesktopTipSheet onClose={() => { guideMarkSeen("desk"); setDeskTipOpen(false); }} />}
      {phoneEdit && !phonePreview && (
        <StudioTopBar scope={studioScope} onScope={changeStudioScope}
          onPreview={() => { setPhoneZoom(null); setStudioSel(null); setPhonePreview(true); }}
          onBack={() => { setPhoneZoom(null); setPhoneSheetOpen(false); setStudioWin(null); setStudioSel(null); goPhoneTab("inicio"); }}
          canUndo={histFlags.canUndo} canRedo={histFlags.canRedo}
          onUndo={() => runHistoryRef.current("undo")} onRedo={() => runHistoryRef.current("redo")}
          publishState={publishState} onPublish={publishSpace} />
      )}
      {/* MyLand OS (Etapa 3a): el Dock del Estudio (se guarda con una ventana o la hoja completa abierta). */}
      {phoneEdit && !phonePreview && !phoneSheetOpen && !studioWin && !badgesOpen && !isLoading && !shareOpen && !readyOpen && visProfiles[0] && (
        <StudioDock apps={studioApps(studioScope, !!uiFlags?.widgets, badgesOn)} open={null} onApp={onStudioApp} />
      )}
      {studioPillShown && studioSel && studioSelRect && (
        <StudioPill rect={studioSelRect} label={chipLabel(inspectorObject(studioSel))} actions={studioPill(studioSel)}
          top={phoneBarH} bottom={viewportH - phoneSheetH}
          onAction={a => openStudioWin(a.win)} onMore={() => openStudioPart(studioSel)} />
      )}
      {phoneEdit && whichItems && (
        <StudioWhich items={whichItems} onClose={() => setWhichItems(null)} onPick={it => {
          setWhichItems(null);
          const [kind, key] = it.key.split(/:(.*)/);
          if (kind === "sticker") { openStudioSticker(key); return; }
          const c = visProfiles[0];
          if (!c) return;
          if (studioWinRef.current) openStudioPart(key as ObjectId);
          else { setStudioSel(key as ObjectId); openProfilePart(c.id, key as PartRole); setPhoneFocusTick(n => n + 1); }
        }} />
      )}
      {/* Estudio (2026-11-27): no − / + over the card — tapping a part zooms to it
          and tapping outside the card goes back to the whole card. */}
      {phoneEdit && phoneTip && !phonePreview && !isLoading && steps.every(st => st.done) && (
        <div data-mnemo-ui="" role="status" className="mn-phonetip" style={{ bottom: phoneSheetH + 10 }}>
          <span>Toca una parte de tu card para editarla, o arrastrala para moverla. Todo se guarda solo.</span>
          <button type="button" className="mn-phonetip__ok" onClick={() => closePhoneTip("skip")}>Entendido</button>
        </div>
      )}
      {canEdit && !mobileFit && !phoneEdit && !deskHome && !deskStudio && <Topbar
        wallpaper={wallpaper}
        handle={userHandle}
        onBack={!canEdit && viewerLoggedIn ? () => router.push("/dashboard") : undefined}
        canvasMode={canEdit ? canvasMode : (viewerLoggedIn ? "space" : undefined)}
        onModeChange={canEdit
          ? async (mode: CanvasMode) => { await handleModeChange(mode); }
          : (viewerLoggedIn ? async (mode: CanvasMode) => { router.push(isSpaceCanvas(mode) ? `/dashboard?view=${mode}` : "/dashboard"); } : undefined)}
        publishState={canEdit && isSpaceCanvas(canvasMode) ? publishState : undefined}
        onPublish={canEdit && isSpaceCanvas(canvasMode) ? publishSpace : undefined}
        editor={editorShell ? {
          path: `@${userHandle} / ${canvasMode === "home" ? "inicio" : canvasMode === "space_mobile" ? "my land · móvil" : "my land"}`,
          left: railW,
          canUndo: histFlags.canUndo, canRedo: histFlags.canRedo,
          onUndo: () => runHistoryRef.current("undo"), onRedo: () => runHistoryRef.current("redo"),
          previewHref: userHandle ? `/${userHandle}` : undefined,
          onShare: visProfiles.length ? openShare : undefined,
          undoKeys: isMacUi ? "⌘Z" : "Ctrl+Z", redoKeys: isMacUi ? "⇧⌘Z" : "Ctrl+Y",
          compact: inspLayout.mode === "sheet",
          right: UIT.ui.size.dockMargin + fabShift,
          onHome: goDeskHome,
        } : undefined}
      />}

      {/* ── MyLand OS (Etapa 3b): the computer's editor — menu bar, Mi card, Dock, right-click menu.
          They replace the tool rail and the topbar capsules (deskStudio.ts › DESK_RELOCATION). ── */}
      {deskStudio && (() => {
        const card = visProfiles[0] as ProfileCardData | undefined;
        const object = editorSel.target?.kind === "profile" ? editorSel.target.objectId : null;
        const dockLeft = viewportW / 2;
        const apps = deskDockApps(studioScope, !!uiFlags?.widgets, badgesOn);
        const openApps: Partial<Record<StudioAppId, boolean>> = {};
        for (const a of apps) {
          if (a.id === "files") openApps.files = deskFilesPinned || deskFilesOpen;
          else if (a.id === "badges") openApps.badges = badgesOpen === "badges";
          else if (a.sala === "room") openApps[a.id] = roomOpen && a.id === "roomBg";
          else if (object && a.tabs.some(t => t.object === object)) openApps[a.id] = true;
        }
        const showFiles = deskFilesPinned || deskFilesOpen;
        const roomRows: DeskRoomRow[] = showFiles && studioScope === "sala" ? (() => {
          const vis = elements.filter(e => visibleIds.has(e.id) && e.elementType !== "profile");
          const items = toLayerItems(vis);
          const byId = new Map(vis.map(e => [e.id, e] as const));
          const labels = layerLabels(vis);
          return visualOrder(items).reverse().map(it => {
            const el = byId.get(it.id)!;
            const { name, detail } = labels.get(it.id)!;
            return { id: it.id, layer: it.layer, name, detail, thumb: el.elementType === "image" ? el.src : undefined, locked: !!(el as { locked?: boolean }).locked };
          });
        })() : [];
        return (
          <>
            {!tourOn && (
              <MenuBar menus={buildEditorMenus()} label="Barra de menú del editor"
                right={<DeskEditorTools scope={studioScope} onScope={deskStudioScope}
                  canUndo={histFlags.canUndo} canRedo={histFlags.canRedo}
                  onUndo={() => runHistoryRef.current("undo")} onRedo={() => runHistoryRef.current("redo")}
                  undoKeys={isMacUi ? "⌘Z" : "Ctrl+Z"} redoKeys={isMacUi ? "⇧⌘Z" : "Ctrl+Y"}
                  publishState={isSpaceCanvas(canvasMode) ? publishState : undefined} onPublish={isSpaceCanvas(canvasMode) ? publishSpace : undefined}
                  previewHref={userHandle ? `/${userHandle}` : undefined} onShare={visProfiles.length ? openShare : undefined} hideScope />} />
            )}
            {!tourOn && <DeskScopeSwitch scope={studioScope} onScope={deskStudioScope} left={dockLeft} top={MENU_BAR_H + 12} />}
            {tourOn && (
              // The guide points at Publicar: the bar stays, without menus to wander off to.
              <MenuBar menus={[]} label="Barra de menú del editor"
                right={<DeskEditorTools scope={studioScope} onScope={() => {}} canUndo={false} canRedo={false} onUndo={() => {}} onRedo={() => {}}
                  undoKeys="" redoKeys="" publishState={isSpaceCanvas(canvasMode) ? publishState : undefined} onPublish={isSpaceCanvas(canvasMode) ? publishSpace : undefined} />} />
            )}
            {showFiles && (
              <DeskFiles scope={studioScope} card={card}
                ctx={card ? { card, effective: getProfileCardEffects(card), baseColor: cardBaseColor(card, getProfileCardEffects(card)), viewCount: profileFacts?.id === card.id ? profileFacts.facts.viewCount : undefined } : undefined}
                active={object} onOpen={deskOpenPart}
                onSticker={sid => { if (card) { stickerEditing.start(card.id, [sid]); deskOpenPart("stickers"); } }}
                onChange={patch => { if (card) updateProfile(card.id, patch); }}
                room={{
                  rows: roomRows, selected: selectedIds,
                  onSelect: (id, additive) => setSelectedIds(prev => {
                    if (!additive) return new Set([id]);
                    const next = new Set(prev);
                    if (next.has(id)) next.delete(id); else next.add(id);
                    return next;
                  }),
                  onToggleLock: id => toggleLockFromInspector(id),
                  onLayers: () => { if (layersOpen) closeInspector(); else { setMenuOpen(false); openLayers(); } },
                  onSettings: () => { setSelectedIds(new Set()); openRoom(); },
                }}
                top={MENU_BAR_H + 10} bottom={deskFilesPinned && !deskClashL ? 12 : DESK_STUDIO_DOCK_H + 16}
                floating={!deskFilesPinned} onClose={() => { if (deskFilesPinned) setDeskFilesHidden(true); else setDeskFilesOpen(false); }} searchRef={deskFilesSearchRef} />
            )}
            <DeskStudioDock apps={apps} open={openApps} onApp={deskStudioApp} keyOf={id => deskDockKey(studioScope, !!uiFlags?.widgets, id, badgesOn)}
              addOpen={menuOpen} onAdd={() => setMenuOpen(m => !m)} left={dockLeft}
              onHome={tourOn ? undefined : goDeskHome} homeKeys={isMacUi ? "⌘E" : "Ctrl+E"} />
            {deskCtx && <DeskContextMenu x={deskCtx.x} y={deskCtx.y} title={deskCtx.title} items={deskCtx.items} onPick={deskCtx.run} onClose={() => setDeskCtx(null)} />}
          </>
        );
      })()}

      {/* Liquid glass (L5, DS .lg-hint): with nothing selected, a pill at
          the bottom says how to start. Visual only (the canvas already has
          its keyboard help in aria-describedby); never in a public render. */}
      {/* Verificación opcional (2026-11-27): the old "Toca algo para editarlo"
          hint pill was removed (user decision); in its place, for accounts
          that are not verified, the invitation to verify. */}
      {railShown && !tourOn && !isActive && (
        <VerifyPill style={{ left: railW + (viewportW - railW) / 2, bottom: 24 + DESK_STUDIO_DOCK_H, transform: "translateX(-50%)" }} />
      )}

      {(creatingCard||rotating||addingText)&&(
        <div style={{position:"fixed",top:editorShell?UIT.ui.size.editorTopbarH+12:58,left:"50%",transform:"translateX(-50%)",background:"rgba(10,10,12,0.92)",color:"rgba(255,255,255,0.4)",padding:"5px 14px",borderRadius:6,zIndex:700,fontFamily:MONO,fontSize:9,letterSpacing:2,textTransform:"uppercase",border:"1px solid rgba(255,255,255,0.06)",pointerEvents:"none"}}>
          {addingText?"click to place text":rotating?"rotating":"draw the area"}
        </div>
      )}

      <input ref={wallpaperRef} type="file" accept="image/*" style={{display:"none"}} onChange={async e=>{const f=e.target.files?.[0];if(f){const {publicUrl}=await uploadToStorage(f);ownHistoryStep(()=>enqueueOp({type:"set_wallpaper",value:publicUrl}));}}} />
      <input ref={imageRef} type="file" accept="image/*,image/gif" multiple style={{display:"none"}} onChange={handleImageUpload} />
      {boardImagePick && <BoardPickSheet title="Imagen desde MyBoard" onClose={() => setBoardImagePick(false)} onPick={src => { void addImageFromBoard(src); }} />}
      <input ref={bgImageRef} type="file" accept="image/*" style={{display:"none"}} onChange={handleBgImage} />

      {/* ── Canvas content wrapper ── */}
      {!canEdit && (
        <style>{`
          html, body { overflow: hidden; overscroll-behavior: none; }
          @keyframes el-reveal {
            from { opacity: 0; translate: var(--from-x, 0px) var(--from-y, 0px); scale: 0.78; }
            to   { opacity: 1; translate: 0px 0px; scale: 1; }
          }
          @keyframes land-reveal {
            from { opacity: 0; }
            to   { opacity: 1; }
          }
          @media (prefers-reduced-motion: reduce) {
            @keyframes el-reveal   { from { opacity: 0; } to { opacity: 1; } }
            @keyframes land-reveal { from { opacity: 0; } to { opacity: 1; } }
          }
        `}</style>
      )}
      {(
      <div suppressHydrationWarning style={{
        position: "relative", zIndex: 1, flexShrink: 0,
      }}>
      {/* ── Viewer scale wrapper: reserves correct document-flow dimensions while canvas is CSS-scaled ── */}
      <div suppressHydrationWarning style={viewFit ? {
        // One screen, never a scroll: exactly the viewport, nothing past it.
        width: viewFit.vw, height: viewFit.vh, position: "relative", flexShrink: 0, overflow: "hidden",
        visibility: viewFit.ready ? undefined : "hidden",
      } : { display: "contents" }}>
      {canEdit && (
        <>
          {/* Iteration 0: canvas keyboard help (aria-describedby of the
              canvas) and the polite status region for keyboard actions. */}
          <div id="mnemo-canvas-help" className="mn-sr-only">
            {/* Phase I (review I-V M1): the arrows' meaning follows the snapping mode. */}
            {`Corchetes para recorrer los elementos, Enter selecciona la card de presentación, ${snapStep > 0
              ? "con ajuste a la cuadrícula las flechas saltan a la próxima línea (Mayús más flechas mueve 10 px libre)"
              : "flechas mueven (Mayús ×10)"}, ${isMacUi ? "⌘" : "Ctrl"} más flechas cambian el tamaño, Suprimir elimina, Escape deselecciona.`}
          </div>
          <div role="status" aria-live="polite" aria-atomic="true" className="mn-sr-only">{canvasStatus}</div>
        </>
      )}
      <div ref={canvasWrapperRef} suppressHydrationWarning data-room-view=""
        {...(canEdit ? {
          [CANVAS_ATTR]: "",
          tabIndex: 0,
          role: "group",
          "aria-roledescription": "lienzo",
          "aria-label": "Lienzo",
          "aria-describedby": "mnemo-canvas-help",
          "aria-keyshortcuts": isMacUi
            ? "ArrowUp ArrowDown ArrowLeft ArrowRight Shift+ArrowUp Shift+ArrowDown Shift+ArrowLeft Shift+ArrowRight Meta+ArrowUp Meta+ArrowDown Meta+ArrowLeft Meta+ArrowRight Meta+Shift+ArrowUp Meta+Shift+ArrowDown Meta+Shift+ArrowLeft Meta+Shift+ArrowRight [ ] Enter Delete Backspace Escape F6"
            : "ArrowUp ArrowDown ArrowLeft ArrowRight Shift+ArrowUp Shift+ArrowDown Shift+ArrowLeft Shift+ArrowRight Control+ArrowUp Control+ArrowDown Control+ArrowLeft Control+ArrowRight Control+Shift+ArrowUp Control+Shift+ArrowDown Control+Shift+ArrowLeft Control+Shift+ArrowRight [ ] Enter Delete Backspace Escape F6",
          className: "mn-canvas",
          onMouseDownCapture: onCanvasMouseDownCapture,
        } : {})}
        style={{
        position: !canEdit ? "absolute" : "relative",
        top: 0, left: 0,
        width: viewFit ? viewFit.roomW : effectiveW,
        // Desktop editor (Stage 3B.4-C): the canvas is bound to the live viewport
        // height, not the old fixed CANVAS_H — no vertical scroll. Public view and
        // space_mobile editing keep the original CANVAS_H-based sizing untouched.
        ...(viewFit
          ? { height: viewFit.roomH }
          : canEdit && canvasMode !== "space_mobile"
          ? { height: effectiveH, minHeight: effectiveH }
          : { minHeight: CANVAS_H }),
        zIndex: 1,
        // Public view: the room moves under the screen (the screen clips it).
        overflow: viewFit ? "visible" : "hidden",
        flexShrink: 0,
        // Phase 2 / Phase B: the inspector's VIEW offset (inspectorViewOffset.ts)
        // — a pure translate of the canvas (left beside the dock, up above
        // the bottom sheet); card.x/y are never written and every
        // pointer→canvas conversion reads this element's rect.
        transform: viewFit ? `translate(${viewFit.tx}px,${viewFit.ty}px) scale(${viewFit.s})` : (viewDx || viewDy) ? `translate3d(${-viewDx}px,${-viewDy}px,0)` : undefined,
        transformOrigin: "top left",
        // Editor de celular: the card glides when the sheet opens / folds.
        ...(phoneEdit ? { transition: "transform 260ms cubic-bezier(.2,.8,.2,1)" } : {}),
        ...(!canEdit ? { animation: "land-reveal 0.18s ease backwards" } : {}),
      }}
        onDragEnter={e => {
          if (!canInteract) return;
          // Stage 4.2-C.2.1 (round 2): only react to an actual OS file drag.
          // Without this check, ANY native HTML5 drag entering the canvas —
          // e.g. dragging a real <a> like a Contact Link, which is
          // draggable by default in every browser unless explicitly opted
          // out — showed the "DROP IMAGES" overlay even though onDrop below
          // already only ever accepted image files anyway.
          if (!Array.from(e.dataTransfer.types).includes("Files")) return;
          e.preventDefault();
          dragCounterRef.current += 1;
          setIsDragOver(true);
        }}
        onDragOver={e => {
          if (!canInteract) return;
          if (!Array.from(e.dataTransfer.types).includes("Files")) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = "copy";
        }}
        onDragLeave={() => {
          if (!canInteract) return;
          dragCounterRef.current -= 1;
          if (dragCounterRef.current <= 0) { dragCounterRef.current = 0; setIsDragOver(false); }
        }}
        onDrop={e => {
          if (!canInteract) return;
          e.preventDefault();
          dragCounterRef.current = 0;
          setIsDragOver(false);
          const files = Array.from(e.dataTransfer.files).filter(f => f.type.startsWith("image/"));
          if (!files.length) return;
          const rect = canvasWrapperRef.current?.getBoundingClientRect();
          const pos = rect
            ? { x: e.clientX - rect.left, y: e.clientY - rect.top + (canvasWrapperRef.current?.parentElement?.scrollTop ?? 0) }
            : { x: window.innerWidth / 2, y: window.innerHeight / 2 };
          processImageFiles(files, pos);
        }}
      >

      {/* Grid overlay */}

      {/* Grid overlay */}
      <div style={{position:"absolute",inset:0,backgroundImage:"linear-gradient(rgba(255,255,255,0.016) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,0.016) 1px,transparent 1px)",backgroundSize:"48px 48px",pointerEvents:"none",zIndex:1}} />
      {/* Editor v3 Phase D: "Mostrar cuadrícula" (Tu sala › Lienzo) — editor
          only (never the public render), no pointer events. */}
      {canEdit && <CanvasGrid visible={gridOn} />}

      <div style={{position:"absolute",inset:0,zIndex:0}}
        onMouseDown={e=>{
          if(!canInteract)return;
          if(addingText)return;
          if(creatingCard){e.preventDefault();const cc=toCanvasCoords(e.clientX,e.clientY);setDrawingRect({startX:cc.x,startY:cc.y,currentX:cc.x,currentY:cc.y});return;}
          e.preventDefault();
          selChangedRef.current = false;
          setSelectedIds(new Set());setMenuOpen(false);setCardMenuId(null);setCardMenuRect(null);setGbMenuId(null);setGbMenuRect(null);setEditingId(null);setEditingTextId(null);
          // Phase 2: canvas coordinates (toCanvasCoords reads the wrapper's
          // rect) — identical to client coords without a view offset, and
          // still correct while the inspector's offset is frozen mid-gesture.
          {const sc=toCanvasCoords(e.clientX,e.clientY);setSelRect({startX:sc.x,startY:sc.y,currentX:sc.x,currentY:sc.y});}
        }} />


      {drawRectVis&&drawRectVis.w>0&&(<div style={{position:"absolute",left:drawRectVis.x,top:drawRectVis.y,width:drawRectVis.w,height:drawRectVis.h,border:"1px solid rgba(255,255,255,0.2)",background:"rgba(255,255,255,0.02)",borderRadius:4,pointerEvents:"none",zIndex:600}} />)}
      {selRectVis&&selRectVis.w>5&&selRectVis.h>5&&(<div style={{position:"absolute",left:selRectVis.x,top:selRectVis.y,width:selRectVis.w,height:selRectVis.h,border:"1px solid rgba(255,255,255,0.12)",background:"rgba(255,255,255,0.02)",borderRadius:3,pointerEvents:"none",zIndex:600}} />)}

      {/* ── IMAGES ── */}
      {visImages.map((img,i)=>{
        const isSel=selectedIds.has(img.id);
        const ps=getParallaxStyle(img.layer,img.depth);
        const _cx=viewerW/2,_cy=500;
        const _fx=!canEdit?Math.round((_cx-(img.x+img.w/2))*0.40):0;
        const _fy=!canEdit?Math.round((_cy-(img.y+img.h/2))*0.40):0;
        const _fd=!canEdit?Math.min(i*22,200):0;
        return (
          <div key={img.id} data-room-el="" ref={el=>{if(el)imgElRefs.current.set(img.id,el);else imgElRefs.current.delete(img.id);}} style={{position:"absolute",left:img.x,top:img.y,width:img.w,height:img.h,zIndex:img.zIndex+img.layer*100+(isSel?SELECTION_Z_BOOST:0),cursor:img.locked?"default":!canInteract&&img.linkUrl?"pointer":dragging?.id===img.id?"grabbing":"grab",userSelect:"none",pointerEvents:(widgetUsing&&!isSel)||shouldImageIgnorePointerEvents(!!canInteract,!!img.linkUrl)?"none":undefined,transform:`${ps.transform} rotate(${img.rotation??0}deg)`,willChange:"transform",...(!canEdit?{'--from-x':`${_fx}px`,'--from-y':`${_fy}px`,animation:`el-reveal 0.45s cubic-bezier(0.16,1,0.3,1) ${_fd}ms backwards`}as object:{})}}
            onMouseDown={e=>{
              if(img.locked){e.stopPropagation();return;}
              // Mechanism B (Stage 3B.4-B): only worth peeking past this image
              // at all when it's a fresh, unlinked, unselected click AND its
              // bounding rect overlaps something functional in the first
              // place — the common case (a standalone or non-overlapping
              // image) never pays for an elementFromPoint call.
              const worthPeeking = canInteract && !e.shiftKey && !img.linkUrl && !isSel && rectOverlapsAnyFunctional(img);
              const hot = worthPeeking ? peekHotControlAt(e.clientX, e.clientY) : null;
              if (resolveImageMouseDownTarget(!!img.linkUrl, isSel, !!hot) === "hot-control") {
                e.preventDefault();
                e.stopPropagation();
                // The real mouseup/click for THIS gesture will still land on
                // the image itself (nothing changed which DOM node is really
                // topmost) — selChangedRef swallows that follow-up click in
                // handleElementClick so it can't select/click-through the
                // image right after we've just redirected this gesture to
                // the hot control underneath.
                selChangedRef.current = true;
                forwardMouseDownTo(hot!, e);
                return;
              }
              onElementMouseDown(img.id,"image",img.x,img.y,e);
            }}
            onClick={e=>handleElementClick(img.id,e)}

            onDoubleClick={e=>{e.stopPropagation();/* Phase E: persisted, undoable — same reorder as Capas › Al frente. */applyLayerPatches(bringToFront(layerItemsNow(),img.id));}}>
            <img src={img.src} draggable={false} onError={e => { (e.currentTarget as HTMLImageElement).style.opacity = "0"; }} style={{width:"100%",height:"100%",objectFit:"contain",borderRadius:img.borderRadius??( img.isTransparent?0:8),outline:isSel?"1px solid rgba(255,255,255,0.3)":"none",filter:isSel?"drop-shadow(0 0 8px rgba(255,255,255,0.12))":"none"}} />
            {/* Phase G: "Editar imagen" opens the image inspector (corners, link,
                replace / remove — they used to be this toolbar and the "Link"
                chip); the layer and its order live in Capas. */}
            {isSel&&canInteract&&!multiSel&&(<CanvasChromeButton id={elementEditButtonId(img.id)} icon="pencil" label="Editar imagen"
              expanded={inspectorTargetElId===img.id} controls={elementInspectorId(img.id)}
              style={resolveOpenerSpot(img,chromeCanvas)} onActivate={()=>handleElementEdit("image",img.id)} />)}
            {isSel&&canInteract&&!multiSel&&(<LockBtn name="imagen" box={img} canvas={chromeCanvas} locked={!!img.locked} onClick={e=>{e.stopPropagation();enqueueOp({type:"update_image",id:img.id,patch:{locked:!img.locked}});}} />)}
            {isSel&&canInteract&&!multiSel&&!img.locked&&(<ResizeHandles onResizeMD={(h,e)=>startSingleResize(img.id,"image",h,e)} />)}
            {isSel&&canInteract&&!multiSel&&!img.locked&&(<RotateHandle name="imagen" box={img} canvas={chromeCanvas} onMouseDown={e=>{e.stopPropagation();const r=imgElRefs.current.get(img.id)?.getBoundingClientRect();if(r)startRotate(img.id,"image",e,r.left+r.width/2,r.top+r.height/2);else startRotate(img.id,"image",e);}} onKeyRotate={()=>enqueueOp({type:"update_image",id:img.id,patch:{rotation:Math.round(((img.rotation??0)+15)%360)}})} />)}
          </div>
        );
      })}

      {/* ── TEXTS ── */}
      {visTexts.map((txt,i)=>{
        const isSel=selectedIds.has(txt.id);
        const isEdit=editingTextId===txt.id;
        const ps=getParallaxStyle(txt.layer,txt.depth);
        const _cx=viewerW/2,_cy=500;
        const _fx=!canEdit?Math.round((_cx-(txt.x+50))*0.40):0;
        const _fy=!canEdit?Math.round((_cy-(txt.y+20))*0.40):0;
        const _fd=!canEdit?Math.min(i*22,200):0;
        return (
          <div key={txt.id} ref={el=>{textElRefs.current[txt.id]=el;}} data-room-el=""
            data-mnemo-text-editing={isEdit ? "" : undefined}
            style={{position:"absolute",left:txt.x,top:txt.y,zIndex:txt.zIndex+txt.layer*100+(isSel?SELECTION_Z_BOOST:0),transform:`${ps.transform} rotate(${txt.rotation}deg)`,willChange:"transform",userSelect:isEdit?"text":"none",pointerEvents:!canInteract?"none":undefined,cursor:txt.locked?"default":dragging?.id===txt.id?"grabbing":isEdit?"text":"grab",display:"inline-block",maxWidth:Math.max(80,viewerW-txt.x-8),...(!canEdit?{'--from-x':`${_fx}px`,'--from-y':`${_fy}px`,animation:`el-reveal 0.45s cubic-bezier(0.16,1,0.3,1) ${_fd}ms backwards`}as object:{})}}
            onMouseDown={e=>{if(txt.locked){e.stopPropagation();return;}if(!isEdit)onElementMouseDown(txt.id,"text",txt.x,txt.y,e);}}
            onClick={e=>handleElementClick(txt.id,e)}
            onDoubleClick={e=>{e.stopPropagation();setEditingTextId(txt.id);}}>
            {isSel&&!isEdit&&(<div style={{position:"absolute",inset:-8,borderRadius:4,outline:"1.5px solid rgba(255,255,255,0.28)",outlineOffset:0,pointerEvents:"none",zIndex:-1}} />)}
            <div contentEditable={isEdit && canInteract} suppressContentEditableWarning
              onFocus={e=>{const r=document.createRange();r.selectNodeContents(e.currentTarget);r.collapse(false);window.getSelection()?.removeAllRanges();window.getSelection()?.addRange(r);}}
              onBlur={canInteract ? (e=>{updateText(txt.id,{content:e.currentTarget.innerText});setEditingTextId(null);}) : undefined}
              onKeyDown={canInteract ? (e=>{if(e.key==="Escape"){updateText(txt.id,{content:e.currentTarget.innerText});setEditingTextId(null);}e.stopPropagation();}) : undefined}
              onInput={canInteract ? (e=>{updateText(txt.id,{content:(e.currentTarget as HTMLDivElement).innerText});}) : undefined}
              onClick={e=>{if(isEdit)e.stopPropagation();}}
              onMouseDown={e=>{if(isEdit)e.stopPropagation();}}
              style={{fontFamily:getFontStyle(txt.font),fontSize:txt.size,color:txt.color,opacity:txt.opacity,letterSpacing:txt.letterSpacing,textTransform:txt.uppercase?"uppercase":"none",lineHeight:1.15,whiteSpace:"pre-wrap",wordBreak:"break-word",overflowWrap:"break-word",outline:isEdit?"1px dashed rgba(255,255,255,0.2)":"none",outlineOffset:6,padding:"2px 0",cursor:isEdit?"text":"grab",minWidth:4} as React.CSSProperties}
              dangerouslySetInnerHTML={isEdit ? undefined : { __html: safeTextHtml(txt.content) }}
              ref={el=>{if(el&&isEdit){const plain=storedTextToPlain(txt.content);if(el.innerText!==plain)el.innerText=plain;}}}
            />
            {/* Phase G: "Editar texto" opens the text inspector (content, font,
                size, letter spacing, uppercase, color, opacity — the old
                floating format toolbar); the layer lives in Capas. Double
                click still edits the text in place. */}
            {isSel&&canInteract&&!isEdit&&!multiSel&&(<CanvasChromeButton id={elementEditButtonId(txt.id)} icon="pencil" label="Editar texto"
              expanded={inspectorTargetElId===txt.id} controls={elementInspectorId(txt.id)}
              style={resolveOpenerSpot(textChromeBox(txt),chromeCanvas)} onActivate={()=>handleElementEdit("text",txt.id)} />)}
            {isSel&&canInteract&&!isEdit&&(<LockBtn name="texto" box={textChromeBox(txt)} canvas={chromeCanvas} locked={!!txt.locked} onClick={e=>{e.stopPropagation();updateText(txt.id,{locked:!txt.locked});}} />)}
            {isSel&&canInteract&&!isEdit&&!txt.locked&&(<RotateHandle name="texto" box={textChromeBox(txt)} canvas={chromeCanvas} onMouseDown={e=>onRotateText(txt.id,e)} onKeyRotate={()=>updateText(txt.id,{rotation:Math.round(((txt.rotation??0)+15)%360)})} />)}
            {isSel&&canInteract&&!isEdit&&!txt.locked&&(<div onMouseDown={e=>{e.stopPropagation();startSingleResize(txt.id,"text","se",e);}} style={{position:"absolute",bottom:-5,right:-5,width:10,height:10,borderRadius:"50%",background:"rgba(255,255,255,0.65)",cursor:"nwse-resize",border:"1.5px solid rgba(0,0,0,0.2)",zIndex:10}} />)}
          </div>
        );
      })}

      {/* ── Widgets en la sala (computer): the Pro retro player and the Pocket OS apps, with handles for the owner ── */}
      {(roomAppsShown.length > 0 || (roomPlayer && !mobileFit && !phoneEdit)) && visProfiles[0] && (
        <RoomAppsLayer apps={roomAppsShown} card={visProfiles[0]} ownerUserId={wallOwnerId || ""} ownerHandle={(userHandle || "").replace(/^@/, "")}
          own={canEdit} room={roomBox(visProfiles[0])} scale={roomScale} onChange={canEdit ? saveRoomApps : undefined} onOpen={id => openWall("wall", id)}
          onFront={canEdit ? key => applyLayerChange(widgetLayerId(key), reorderLayers(layerItemsNow(), widgetLayerId(key), "front")) : undefined}
          onUsing={setWidgetUsing}
          player={roomPlayer && !mobileFit && !phoneEdit ? roomPlayer : null}
          onPlayer={canEdit ? next => updateProfile(visProfiles[0].id, { proPlayer: next }) : undefined} />
      )}

      {/* ── GALLERIES ── */}
      {visGalleries.map((gallery,i)=>{
        const ps=getParallaxStyle(gallery.layer,gallery.depth);
        const _cx=viewerW/2,_cy=500;
        const _fx=!canEdit?Math.round((_cx-(gallery.x+(gallery.w??300)/2))*0.40):0;
        const _fy=!canEdit?Math.round((_cy-(gallery.y+125))*0.40):0;
        const _fd=!canEdit?Math.min(80+i*22,240):0;
        const _entry=!canEdit?{'--from-x':`${_fx}px`,'--from-y':`${_fy}px`,animation:`el-reveal 0.45s cubic-bezier(0.16,1,0.3,1) ${_fd}ms backwards`} as any:undefined;
        return (
          <WidgetBoundary key={gallery.id} label="gallery">
            <GalleryWidget gallery={gallery} isSel={selectedIds.has(gallery.id)} multiSel={multiSel} draggingId={dragging?.id??null} locked={!!gallery.locked} onMouseDown={gallery.locked?(id,t,x,y,e)=>e.stopPropagation():onElementMouseDown} onClick={e=>handleElementClick(gallery.id,e)}
 onResizeMD={gallery.locked?(h,e)=>e.stopPropagation():(h,e)=>startSingleResize(gallery.id,"gallery",h,e)} onRotateMD={gallery.locked?(id,t,e)=>e.stopPropagation():startRotate} updateGallery={updateGallery} onDropToCanvas={addGalleryImageToCanvas} parallaxTransform={ps.transform as string} onToggleLock={()=>updateGallery(gallery.id,{locked:!gallery.locked} as any)} canInteract={canInteract} entryAnimStyle={_entry} />
          </WidgetBoundary>
        );
      })}

      {/* ── PROFILES ── */}
      {visProfiles.map((prof,i)=>{
        const ps=getParallaxStyle(prof.layer,prof.depth);
        const _cx=viewerW/2,_cy=500;
        const _fx=!canEdit?Math.round((_cx-(prof.x+prof.w/2))*0.40):0;
        const _fy=!canEdit?Math.round((_cy-(prof.y+prof.h/2))*0.40):0;
        const _fd=!canEdit?Math.min(80+i*22,240):0;
        const _entry=!canEdit?{'--from-x':`${_fx}px`,'--from-y':`${_fy}px`,animation:`el-reveal 0.45s cubic-bezier(0.16,1,0.3,1) ${_fd}ms backwards`} as any:undefined;
        return (<ProfileCard key={prof.id} card={prof} isSel={selectedIds.has(prof.id)} draggingId={dragging?.id??null} parallaxTransform={ps.transform as string} entryAnimStyle={_entry}
          onMouseDown={e=>e.stopPropagation()}
          onClick={(e,part)=>handleProfileClick(prof.id,e,part)}
          onResizeMD={(h,e)=>startSingleResize(prof.id,"profile",h,e)}
          updateProfile={updateProfile}
          onRoomShift={shiftRoom}
          canInteract={canInteract}
          currentUserId={currentUserId}
          ownerUserId={ownerUserId}
          // Stage 4.2-C.2.2 Part 3 (extended to width in 4.2-C.2.4):
          // structural centering — see ProfileCard.tsx's growth/recentering
          // effect. Explicitly withheld for space_mobile (undefined -> that
          // effect no-ops), which keeps its own fixed py=160 from
          // addProfile() untouched — legacy mobile architecture stays out
          // of scope here.
          viewportW={canvasMode==="space_mobile"?undefined:viewportW}
          viewportH={canvasMode==="space_mobile"?undefined:viewportH}
          // Stage 4.2-C.2.5: derived from useDragDrop's own `resizing` state
          // (already destructured above, no second resize-state system) —
          // true exactly while THIS profile is being manually resized, so
          // ProfileCard.tsx's growth effect can stay out of the way for the
          // whole gesture instead of fighting the drag tick by tick.
          isResizing={resizing?.type==="profile" && resizing.id===prof.id}
          // Menu redesign Phase 2: the docked inspector (state lives here —
          // the view offset and the FAB shift depend on it).
          inspectorOpen={inspectorEnabled && inspectorCardId===prof.id}
          onEditActivate={handleEditActivate}
          onEditorFacts={handleEditorFacts}
          // Phase H (D5): the open object's part gets the editor-only outline.
          activePart={inspectorEnabled && inspectorCardId===prof.id && editorSel.target?.kind==="profile" ? editorSel.target.objectId : undefined}
          phoneEditor={phoneEdit && !phonePreview}
          wallButton={i === 0 ? wallButtonProp : undefined}
          badgesPart={i === 0 ? badgesPart : undefined}
          onPartMoved={phoneEdit ? (key => {
            closePhoneTip("done");
            if (key === "badges") return;
            const role = BLOCK_PART[key] as PartRole;
            // Estudio: dragging a part selects it (pastilla); with a window open, the window follows it.
            if (studioWinRef.current && !document.documentElement.hasAttribute("data-arrange")) openStudioPart(role);
            else { setStudioSel(role); openProfilePart(prof.id, role); }
            setPhoneFocusTick(n => n + 1);
          }) : undefined} />);
      })}



      {/* ── GUESTBOOK ── */}
      {visGuestbooks.map((gb, i) => {
        const ps = getParallaxStyle(gb.layer, gb.depth);
        const _cx=viewerW/2,_cy=500;
        const _fx=!canEdit?Math.round((_cx-(gb.x+gb.w/2))*0.40):0;
        const _fy=!canEdit?Math.round((_cy-(gb.y+gb.h/2))*0.40):0;
        const _fd=!canEdit?Math.min(160+i*22,280):0;
        const _entry=!canEdit?{'--from-x':`${_fx}px`,'--from-y':`${_fy}px`,animation:`el-reveal 0.45s cubic-bezier(0.16,1,0.3,1) ${_fd}ms backwards`} as any:undefined;
        return (
          <WidgetBoundary key={gb.id} label="guestbook">
            <GuestbookWidget
              guestbook={gb}
              isSel={selectedIds.has(gb.id)}
              draggingId={dragging?.id ?? null}
              parallaxTransform={ps.transform as string}
              entryAnimStyle={_entry}
              locked={!!gb.locked}
              onMouseDown={gb.locked ? e => e.stopPropagation() : e => onElementMouseDown(gb.id, "guestbook", gb.x, gb.y, e)}
              onClick={e => handleElementClick(gb.id, e)}
              onResizeMD={gb.locked ? (_h:ResizeHandle,e:React.MouseEvent)=>e.stopPropagation() : (h,e)=>startSingleResize(gb.id,"guestbook",h,e)}
              onRotateMD={gb.locked ? e => e.stopPropagation() : e => startRotate(gb.id, "guestbook", e, gb.x + gb.w / 2, gb.y + gb.h / 2)}
              updateGuestbook={updateGuestbook}
              onToggleLock={() => updateGuestbook(gb.id, { locked: !gb.locked })}
              canInteract={canInteract}
              ownerUserId={ownerUserId ?? currentUserId}
              currentUserId={currentUserId}
              onOpenMenu={rect => { setGbMenuId(gb.id); setGbMenuRect(rect); }}
            />
          </WidgetBoundary>
        );
      })}

      {/* ── SOCIAL CARDS ── */}
      {visSocialCards.map((sc, i) => {
        const ps = getParallaxStyle(sc.layer, sc.depth);
        const _entry = !canEdit ? { animation: `el-reveal 0.45s cubic-bezier(0.16,1,0.3,1) ${Math.min(180+i*22,300)}ms backwards` } as React.CSSProperties : undefined;
        const scEff = resolveModuleStyle(sc);
        return (
          <WidgetBoundary key={sc.id} label="social-card">
            <SocialCardWidget
              card={scEff}
              isSel={selectedIds.has(sc.id)}
              draggingId={dragging?.id ?? null}
              parallaxTransform={ps.transform as string}
              entryAnimStyle={_entry}
              locked={!!sc.locked}
              onMouseDown={sc.locked ? e => e.stopPropagation() : e => onElementMouseDown(sc.id, "social", sc.x, sc.y, e)}
              onClick={e => handleElementClick(sc.id, e)}
              onResizeMD={sc.locked ? (_h: ResizeHandle, e: React.MouseEvent) => e.stopPropagation() : (h, e) => startSingleResize(sc.id, "social", h, e)}
              onRotateMD={sc.locked ? e => e.stopPropagation() : e => startRotate(sc.id, "social", e, sc.x + sc.w / 2, sc.y + sc.h / 2)}
              updateCard={updateSocialCard}
              onToggleLock={() => updateSocialCard(sc.id, { locked: !sc.locked })}
              canInteract={canInteract}
              onDelete={id => enqueueOp({ type: "delete_social", id })}
            />
          </WidgetBoundary>
        );
      })}

      {/* ── MUSIC CARDS ── */}
      {visMusicCards.map((mc, i) => {
        const ps = getParallaxStyle(mc.layer, mc.depth);
        const _entry = !canEdit ? { animation: `el-reveal 0.45s cubic-bezier(0.16,1,0.3,1) ${Math.min(200+i*22,320)}ms backwards` } as React.CSSProperties : undefined;
        const mcEff = resolveModuleStyle(mc);
        return (
          <WidgetBoundary key={mc.id} label="music-card">
            <MusicCardWidget
              card={mcEff}
              isSel={selectedIds.has(mc.id)}
              draggingId={dragging?.id ?? null}
              parallaxTransform={ps.transform as string}
              entryAnimStyle={_entry}
              locked={!!mc.locked}
              onMouseDown={mc.locked ? e => e.stopPropagation() : e => onElementMouseDown(mc.id, "music", mc.x, mc.y, e)}
              onClick={e => handleElementClick(mc.id, e)}
              onResizeMD={mc.locked ? (_h: ResizeHandle, e: React.MouseEvent) => e.stopPropagation() : (h, e) => startSingleResize(mc.id, "music", h, e)}
              // Phase G (pending from Phase B): the DOM center — with the dock open
              // the canvas is offset and canvas coordinates ≠ clientX/Y.
              onRotateMD={mc.locked ? e => e.stopPropagation() : (e, c) => startRotate(mc.id, "music", e, c?.x ?? mc.x + mc.w / 2, c?.y ?? mc.y + mc.h / 2)}
              updateCard={updateMusicCard}
              onEdit={() => handleElementEdit("music", mc.id)}
              editing={inspectorTargetElId === mc.id}
              canvasBounds={chromeCanvas}
              onToggleLock={() => /* Phase E: persisted (Capas shows the same flag). */ updateMusicCard(mc.id, { locked: !mc.locked })}
              canInteract={canInteract}
            />
          </WidgetBoundary>
        );
      })}

      {/* ── LINKS CARDS ── */}
      {visLinksCards.map((lc, i) => {
        const ps = getParallaxStyle(lc.layer, lc.depth);
        const _entry = !canEdit ? { animation: `el-reveal 0.45s cubic-bezier(0.16,1,0.3,1) ${Math.min(220+i*22,340)}ms backwards` } as React.CSSProperties : undefined;
        const lcEff = resolveModuleStyle(lc);
        return (
          <WidgetBoundary key={lc.id} label="links-card">
            <LinksCardWidget
              card={lcEff}
              isSel={selectedIds.has(lc.id)}
              draggingId={dragging?.id ?? null}
              parallaxTransform={ps.transform as string}
              entryAnimStyle={_entry}
              locked={!!lc.locked}
              onMouseDown={lc.locked ? e => e.stopPropagation() : e => onElementMouseDown(lc.id, "links", lc.x, lc.y, e)}
              onClick={e => handleElementClick(lc.id, e)}
              onResizeMD={lc.locked ? (_h: ResizeHandle, e: React.MouseEvent) => e.stopPropagation() : (h, e) => startSingleResize(lc.id, "links", h, e)}
              onRotateMD={lc.locked ? e => e.stopPropagation() : e => startRotate(lc.id, "links", e, lc.x + lc.w / 2, lc.y + lc.h / 2)}
              updateCard={updateLinksCard}
              onToggleLock={() => updateLinksCard(lc.id, { locked: !lc.locked })}
              canInteract={canInteract}
              ownerUserId={ownerUserId ?? currentUserId}
              onDelete={id => enqueueOp({ type: "delete_links", id })}
            />
          </WidgetBoundary>
        );
      })}

      {/* ── STATS CARDS ── */}
      {visStatsCards.map((tc, i) => {
        const ps = getParallaxStyle(tc.layer, tc.depth);
        const _entry = !canEdit ? { animation: `el-reveal 0.45s cubic-bezier(0.16,1,0.3,1) ${Math.min(240+i*22,360)}ms backwards` } as React.CSSProperties : undefined;
        const tcEff = resolveModuleStyle(tc);
        return (
          <WidgetBoundary key={tc.id} label="stats-card">
            <StatsCardWidget
              card={tcEff}
              isSel={selectedIds.has(tc.id)}
              draggingId={dragging?.id ?? null}
              parallaxTransform={ps.transform as string}
              entryAnimStyle={_entry}
              locked={!!tc.locked}
              onMouseDown={tc.locked ? e => e.stopPropagation() : e => onElementMouseDown(tc.id, "stats", tc.x, tc.y, e)}
              onClick={e => handleElementClick(tc.id, e)}
              onResizeMD={tc.locked ? (_h: ResizeHandle, e: React.MouseEvent) => e.stopPropagation() : (h, e) => startSingleResize(tc.id, "stats", h, e)}
              onRotateMD={tc.locked ? e => e.stopPropagation() : e => startRotate(tc.id, "stats", e, tc.x + tc.w / 2, tc.y + tc.h / 2)}
              updateCard={updateStatsCard}
              onToggleLock={() => updateStatsCard(tc.id, { locked: !tc.locked })}
              canInteract={canInteract}
              ownerUserId={ownerUserId ?? currentUserId}
              onDelete={id => enqueueOp({ type: "delete_stats", id })}
            />
          </WidgetBoundary>
        );
      })}


      {/* ── CARDS ── */}
      {visCards.map((card,i)=>{
        const isSel=selectedIds.has(card.id);
        const showMenu=cardMenuId===card.id;
        const isEdit=editingId===card.id;
        const isNote=card.type==="text"||card.type==="list";
        const tc=card.textColor||textColor(card.bgColor);
        const light=isLight(card.bgColor);
        const pad=adaptivePad(card.borderRadius);
        const ps=getParallaxStyle(card.layer,card.depth);
        const _cx=viewerW/2,_cy=500;
        const _fx=!canEdit?Math.round((_cx-(card.x+card.w/2))*0.40):0;
        const _fy=!canEdit?Math.round((_cy-(card.y+card.h/2))*0.40):0;
        const _fd=!canEdit?Math.min(25+i*22,220):0;
        return (
          <div key={card.id}
            ref={el=>{cardDivRefs.current[card.id]=el;}}
            onMouseDown={e=>{if(!card.locked)onElementMouseDown(card.id,"card",card.x,card.y,e);else e.stopPropagation();}}
            onClick={e=>handleElementClick(card.id,e)}

            onDoubleClick={e=>{e.stopPropagation();/* Phase E: persisted, undoable — same reorder as Capas › Al frente. */applyLayerPatches(bringToFront(layerItemsNow(),card.id));}}
            style={{position:"absolute",left:card.x,top:card.y,width:card.w,height:card.h,zIndex:card.zIndex+card.layer*100+(isSel?SELECTION_Z_BOOST:0),cursor:card.locked?"default":dragging?.id===card.id?"grabbing":"grab",userSelect:"none",transform:`${ps.transform} rotate(${card.rotation}deg)`,willChange:"transform",...(!canEdit?{'--from-x':`${_fx}px`,'--from-y':`${_fy}px`,animation:`el-reveal 0.45s cubic-bezier(0.16,1,0.3,1) ${_fd}ms backwards`}as object:{})}}>
            <div style={{position:"absolute",inset:0,borderRadius:card.borderRadius,border:isSel?`1px solid ${light?"rgba(0,0,0,0.2)":"rgba(255,255,255,0.22)"}`:`1px solid ${light?"rgba(0,0,0,0.07)":"rgba(255,255,255,0.06)"}`,...(card.bgImage?bgImageStyle(card.bgImage,card.bgMode):{background:card.bgColor||"rgba(255,255,255,0.045)"}),backdropFilter:card.bgColor?"none":"blur(18px)",WebkitBackdropFilter:card.bgColor?"none":"blur(18px)",boxShadow:isNote?"0 8px 28px rgba(0,0,0,0.22), 0 2px 6px rgba(0,0,0,0.12)":"0 2px 14px rgba(0,0,0,0.18)",opacity:card.opacity}} />
            {isNote&&card.bgColor&&(<div style={{position:"absolute",top:-6,left:"50%",transform:"translateX(-50%)",width:32,height:10,borderRadius:3,background:"rgba(0,0,0,0.08)",backdropFilter:"blur(2px)",zIndex:2}} />)}
            {card.type!=="empty"&&(<div style={{position:"absolute",top:isNote&&card.bgColor?pad+6:pad,bottom:pad,left:pad,right:pad,overflow:"hidden",pointerEvents:isEdit?"auto":"none"}}>{renderContent(card,tc,isEdit,updateCard)}</div>)}
            {card.type==="empty"&&!isSel&&(<div style={{position:"absolute",inset:0,display:"flex",alignItems:"center",justifyContent:"center",opacity:0.15}}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={light?"#000":"#fff"} strokeWidth="1.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg></div>)}
            <div onMouseDown={e=>{if(!card.locked)onElementMouseDown(card.id,"card",card.x,card.y,e);else e.stopPropagation();}} style={{position:"absolute",top:0,left:0,right:0,height:22,borderRadius:`${card.borderRadius}px ${card.borderRadius}px 0 0`,cursor:card.locked?"default":dragging?.id===card.id?"grabbing":"grab",zIndex:4}} />
            {isSel&&canInteract&&!multiSel&&(<div style={{position:"absolute",top:-22,left:0,display:"flex",gap:4,padding:4,background:"rgba(0,0,0,0.5)",border:"1px solid rgba(255,255,255,0.1)",borderRadius:6,backdropFilter:"blur(6px)"}} onMouseDown={e=>e.stopPropagation()}>
              {([0,1,2] as const).map(l=>{const hk=`card_${card.id}_${l}`;return(<div key={l} onClick={e=>{e.stopPropagation();updateCard(card.id,{layer:l});}} onMouseEnter={()=>setHovLayerKey(hk)} onMouseLeave={()=>setHovLayerKey(null)} style={{padding:"4px 8px",borderRadius:4,fontFamily:MONO,fontSize:11,letterSpacing:"1px",cursor:"pointer",transition:"all 0.12s ease",background:card.layer===l?"white":"transparent",color:card.layer===l?"black":"rgba(255,255,255,0.4)",opacity:hovLayerKey===hk?1:undefined,transform:hovLayerKey===hk?"scale(1.05)":undefined}}>{LAYER_NAMES[l].slice(0,2).toUpperCase()}</div>);})}
            </div>)}
            {isSel&&canInteract&&!multiSel&&(card.type==="text"||card.type==="list"||card.type==="links")&&!isEdit&&(<div onMouseDown={e=>e.stopPropagation()} onClick={e=>{e.stopPropagation();setEditingId(card.id);}} style={{position:"absolute",bottom:-12,left:"50%",transform:"translateX(-50%)",padding:"3px 10px",borderRadius:20,cursor:"pointer",zIndex:20,background:"rgba(10,10,12,0.94)",border:"1px solid rgba(255,255,255,0.1)",display:"flex",alignItems:"center",gap:5,backdropFilter:"blur(8px)"}}><svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="2" strokeLinecap="round"><path d="M11 4H4a2 2 0 0 0-2 2v14c0 1.1.9 2 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg><span style={{fontFamily:MONO,fontSize:8,letterSpacing:1.5,color:"rgba(255,255,255,0.35)",textTransform:"uppercase"}}>edit</span></div>)}
            {isEdit&&canInteract&&(<div onMouseDown={e=>e.stopPropagation()} onClick={e=>{e.stopPropagation();setEditingId(null);}} style={{position:"absolute",bottom:-12,left:"50%",transform:"translateX(-50%)",padding:"3px 10px",borderRadius:20,cursor:"pointer",zIndex:20,background:"rgba(212,240,196,0.12)",border:"1px solid rgba(212,240,196,0.25)",fontFamily:MONO,fontSize:8,letterSpacing:1.5,color:"rgba(212,240,196,0.8)",textTransform:"uppercase"}}>done ✓</div>)}
            {isSel&&canInteract&&!multiSel&&!isEdit&&(<div onMouseDown={e=>e.stopPropagation()} onClick={e=>{e.stopPropagation();if(showMenu){setCardMenuId(null);setCardMenuRect(null);}else{const el=cardDivRefs.current[card.id];if(el)setCardMenuRect(el.getBoundingClientRect());setCardMenuId(card.id);setCardMenuTab("type");};}} style={{position:"absolute",top:-10,left:-10,width:20,height:20,borderRadius:"50%",background:"rgba(12,12,14,0.96)",border:"1px solid rgba(255,255,255,0.1)",cursor:"pointer",zIndex:20,display:"flex",alignItems:"center",justifyContent:"center",boxShadow:"0 2px 8px rgba(0,0,0,0.4)"}}><svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg></div>)}
            {isSel&&canInteract&&!multiSel&&(<LockBtn box={card} canvas={chromeCanvas} locked={!!card.locked} onClick={e=>{e.stopPropagation();updateCard(card.id,{locked:!card.locked});}} />)}
            {isSel&&canInteract&&!multiSel&&!isEdit&&!card.locked&&(<RotateHandle box={card} canvas={chromeCanvas} onMouseDown={e=>{e.stopPropagation();const el=e.currentTarget.parentElement;if(el){const r=el.getBoundingClientRect();startRotate(card.id,"card",e,r.left+r.width/2,r.top+r.height/2);}else{startRotate(card.id,"card",e,card.x+card.w/2,card.y+card.h/2);}}} />)}
            {isSel&&canInteract&&!multiSel&&!card.locked&&(<ResizeHandles onResizeMD={(h,e)=>startSingleResize(card.id,"card",h,e)} light={light} />)}
          </div>
        );
      })}

      {/* ── MEDIA CARDS ── */}
      {visMedias.map((media, i) => {
        const ps = getParallaxStyle(media.layer, media.depth);
        const _cx=viewerW/2,_cy=500;
        const _fx=!canEdit?Math.round((_cx-(media.x+media.w/2))*0.40):0;
        const _fy=!canEdit?Math.round((_cy-(media.y+media.h/2))*0.40):0;
        const _fd=!canEdit?Math.min(80+i*22,240):0;
        const _entry=!canEdit?{'--from-x':`${_fx}px`,'--from-y':`${_fy}px`,animation:`el-reveal 0.45s cubic-bezier(0.16,1,0.3,1) ${_fd}ms backwards`} as any:undefined;
        return (
          <WidgetBoundary key={media.id} label="media">
            <MediaCardWidget
              media={media}
              isSel={selectedIds.has(media.id)}
              draggingId={dragging?.id ?? null}
              parallaxTransform={ps.transform as string}
              entryAnimStyle={_entry}
              onMouseDown={media.locked ? e => e.stopPropagation() : e => onElementMouseDown(media.id, "media", media.x, media.y, e)}
              onClick={e => handleElementClick(media.id, e)}
              onResizeMD={media.locked ? (_h:ResizeHandle,e:React.MouseEvent)=>e.stopPropagation() : (h,e)=>startSingleResize(media.id,"media",h,e)}
              onRotateMD={media.locked ? e => e.stopPropagation() : e => startRotate(media.id, "media", e, media.x + media.w / 2, media.y + media.h / 2)}
              updateMedia={updateMedia}
              locked={!!media.locked}
              onToggleLock={() => updateMedia(media.id, { locked: !media.locked })}
              canInteract={canInteract}
            />
          </WidgetBoundary>
        );
      })}


      {groupBounds&&!dragging&&!resizing&&!rotating&&(
        <div style={{position:"absolute",left:groupBounds.x-4,top:groupBounds.y-4,width:groupBounds.w+8,height:groupBounds.h+8,border:"1px dashed rgba(255,255,255,0.1)",borderRadius:6,pointerEvents:"none",zIndex:GROUP_BOUNDS_Z}}>
          <div onMouseDown={e=>startGroupResize(e,groupBounds)} style={{position:"absolute",bottom:-5,right:-5,width:10,height:10,borderRadius:"50%",background:"rgba(255,255,255,0.6)",cursor:"nwse-resize",border:"1.5px solid rgba(0,0,0,0.2)",pointerEvents:"all"}} />
        </div>
      )}

      {/* Drop overlay */}
      {isDragOver && (
        <div style={{position:"fixed",inset:0,zIndex:9999,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:12,background:"rgba(8,8,10,0.82)",backdropFilter:"blur(8px)",pointerEvents:"none"}}>
          <div style={{width:72,height:72,borderRadius:20,border:"2px dashed rgba(212,240,196,0.5)",display:"flex",alignItems:"center",justifyContent:"center",boxShadow:"0 0 40px rgba(212,240,196,0.12)"}}>
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="rgba(212,240,196,0.7)" strokeWidth="1.5" strokeLinecap="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>
            </svg>
          </div>
          <span style={{fontFamily:"'Space Mono',monospace",fontSize:10,letterSpacing:3,color:"rgba(212,240,196,0.6)",textTransform:"uppercase"}}>DROP IMAGES</span>
        </div>
      )}

      </div>
      </div>{/* end viewer scale wrapper */}
      </div>
      )}

      {/* ── CARD MENU ── */}
      {(()=>{
        if(!cardMenuId||!cardMenuRect)return null;
        const mc=cards.find(c=>c.id===cardMenuId);
        if(!mc)return null;
        return(<CardMenu card={mc} cardMenuTab={cardMenuTab} setCardMenuTab={setCardMenuTab} updateCard={updateCard} bgCardId={bgCardId} bgImageRef={bgImageRef} cardRect={cardMenuRect}/>);
      })()}

      {/* ── GUESTBOOK MENU ── */}
      {(()=>{
        if(!gbMenuId||!gbMenuRect)return null;
        const gb=guestbooks.find(g=>g.id===gbMenuId);
        if(!gb)return null;
        return(
          <GuestbookMenu
            guestbook={gb}
            menuRect={gbMenuRect}
            updateGuestbook={updateGuestbook}
            onUploadBg={()=>{ gbBgIdRef.current=gb.id; gbBgFileRef.current?.click(); }}
            onClose={()=>{ setGbMenuId(null); setGbMenuRect(null); }}
          />
        );
      })()}

      {/* Hidden file input for global font */}
      <input
        ref={spaceFontRef}
        type="file"
        accept=".woff2,.woff,.ttf,.otf"
        style={{ display: "none" }}
        onChange={async e => {
          const f = e.target.files?.[0];
          if (!f) return;
          await handleFontUpload(f);
          e.target.value = "";
        }}
      />

      {/* Hidden file input for global music */}
      <input
        ref={spaceMusicRef}
        type="file"
        accept="audio/mpeg,.mp3"
        style={{ display: "none" }}
        onChange={async e => {
          const f = e.target.files?.[0];
          if (!f) return;
          await handleMusicUpload(f);
          e.target.value = "";
        }}
      />

      {/* Hidden file input for custom cursor */}
      <input
        ref={spaceCursorRef}
        type="file"
        accept="image/png,.png"
        style={{ display: "none" }}
        onChange={async e => {
          const f = e.target.files?.[0];
          if (!f) return;
          await handleCursorUpload(f);
          e.target.value = "";
        }}
      />

      {/* Hidden file input for guestbook bg image */}
      <input
        ref={gbBgFileRef}
        type="file"
        accept="image/*"
        style={{ display: "none" }}
        onChange={async e => {
          const f = e.target.files?.[0];
          if (!f || !gbBgIdRef.current) return;
          const { uploadToStorage } = await import("@/lib/storage");
          const { publicUrl } = await uploadToStorage(f);
          ownHistoryStep(() => updateGuestbook(gbBgIdRef.current!, { bgImage: publicUrl, bgMode: "cover" }));
          e.target.value = "";
        }}
      />

      {/* ── Inspector host (Editor v3 Phase B, D2) ── the one place the
          inspector mounts: driven by the editor selection, outside the
          transformed canvas wrapper (portal to <body>). */}
      {/* Phase H (D5): "Editando <parte> de la tarjeta · esc volver" — after a
          part was opened by clicking it (partNav), until the part changes or
          the inspector closes. Editor chrome (never public),
          outside the canvas wrapper, centered in the visible area, above the
          sheet; visual only (the change is announced by role=status). */}
      {canInteract && !!inspectorProfile && partNavShown && editorSel.target?.kind === "profile" && isPartRole(editorSel.target.objectId) && !(sheetMode && !inspectorCollapsed) && (
        <div data-mnemo-ui="" aria-hidden="true" className="mn-partpill"
          style={{
            left: sheetMode ? viewportW / 2 : railW + (viewportW - railW - (inspectorCollapsed ? INSPECTOR_COLLAPSED_W : inspLayout.width + UIT.ui.size.dockMargin)) / 2,
            bottom: sheetMode ? INSPECTOR_SHEET_COLLAPSED_H + 16 : 40 + (railShown ? DESK_STUDIO_DOCK_H : 0),
          }}>
          <span className="mn-partpill__dot" />
          <span className="mn-partpill__what">Editando {chipLabel(inspectorObject(editorSel.target.objectId))}</span>
          <span className="mn-partpill__of">de la tarjeta</span>
          <span className="mn-partpill__key"><span className="mn-partpill__kbd">esc</span> volver</span>
        </div>
      )}
      {/* Acceso directo (2026-11-06): the bar of profiles I gave a favorite —
          in the editor (beside the rail, clear of the dock) and on other
          people's profiles while signed in (computer). */}
      {/* Explorar + Feed (2026-11-28): two buttons side by side, centered in what the dock leaves free. */}
      {/* MyLand OS (Etapa 2): the Explorar · Feed / Widgets / Pro pills moved to the Dock (Inicio) and to Vos › myLand Pro. */}
      {deskShell && deskHome && !isLoading && !shareOpen && !tourOn && (
        <>
          <MenuBar menus={deskMenus} unread={unreadActivity} onBell={openNotices}
            status={publishState === "pending" || publishState === "publishing" ? { label: "Guardando…", tone: "busy" } : { label: "En vivo", tone: "live" }}
            avatarUrl={visProfiles[0]?.photo || null} avatarOpen={!!vosOpen} onAvatar={() => toggleDeskPanel("vos")} />
          <DeskDock unread={unreadActivity} widgets={!!uiFlags?.widgets} badges={badgesOn} mac={isMacUi} onRun={runDeskDock}
            open={{ inicio: !feedOpen && !exploreOpen && !proOpen && !widgetsOpen && !vosOpen && !wallOpen && !badgesOpen, insignias: badgesOpen === "badges", invitar: badgesOpen === "invite", social: feedOpen || exploreOpen,
              feed: feedOpen, explorar: exploreOpen, muro: wallOpen, avisos: noticesOn && (feedOpen || exploreOpen), widgets: widgetsOpen }} />
          {!wallOpen && <VerifyPill style={{ top: MENU_BAR_H + 12, left: 14, zIndex: 2147481100 }} />}
        </>
      )}
      {/* MyLand OS (Etapa 4a): Feed and Explorar are ONE Social window on a computer (the Dock, the menus and
          ⌥1 lead there); the view follows which of the two is open. */}
      {deskShell && (railShown || deskHome) && !tourOn && (feedOpen || exploreOpen) && (
        <DeskSocial view={exploreOpen ? "explorar" : "feed"}
          onView={v => { setNoticesOn(false); setSocialView(v); toggleDeskPanel(v, true); }} unread={unreadActivity} onNotices={openNotices}
          notices={noticesOn} onNoticeResources={noticeResources} landing={feedLanding} me={socialMe} dock={deskHome}
          top={deskPanelTop} bottom={deskPanelBottom} viewportW={viewportW} exploreTab={socialTab}
          onClose={() => { setFeedOpen(false); setExploreOpen(false); setNoticesOn(false); }} />
      )}
      {deskShell && vosOpen && !tourOn && (
        <VosPanel key={typeof vosOpen === "string" ? vosOpen : "root"} mode="dock" top={deskPanelTop} bottom={deskPanelBottom}
          initialPage={typeof vosOpen === "string" ? vosOpen : undefined} onClose={() => setVosOpen(false)} {...vosProps} />
      )}
      {(railShown || deskHome) && !tourOn && proOpen && (
        <ProPanel mode="dock" badgesOn={badgesOn} top={deskPanelTop} bottom={deskPanelBottom} initialTab={proTab} onClose={() => { setProOpen(false); setProTab(undefined); }}
          widgetsOn={!!uiFlags?.widgets} presets={{ save: saveRoomPreset, apply: applyRoomPreset }}
          player={visProfiles[0]?.proPlayer} onPlayer={next => { if (visProfiles[0]) updateProfile(visProfiles[0].id, { proPlayer: next }); }} onUploadSong={uploadSong} />
      )}
      {(railShown || deskHome) && !tourOn && widgetsOpen && (
        <WidgetsPanel mode="dock" top={deskPanelTop} bottom={deskPanelBottom} onClose={() => setWidgetsOpen(false)}
          player={visProfiles[0]?.proPlayer} onPlayer={next => { if (visProfiles[0]) updateProfile(visProfiles[0].id, { proPlayer: next }); }} onUploadSong={uploadSong}
          roomApps={roomAppsList} onPlace={canEdit && !mobileFit && !phoneEdit ? placeRoomApp : undefined} onRoomApps={canEdit ? saveRoomApps : undefined}
          card={visProfiles[0]} ownerUserId={wallOwnerId || undefined} ownerHandle={(userHandle || "").replace(/^@/, "")} />
      )}
      {/* MyLand OS (Etapa 5): at the bottom of someone else's profile, YOUR Dock (signed in: Inicio back to your room,
          Feed / Explorar here) or «Haz tu myLand gratis» (signed out). Replaces the Explorar · Feed pill and your avatar. */}
      {!canEdit && !shareOpen && !wallOpen && visProfiles.length > 0 && authResolved && (
        currentUserId
          ? <VisitorDock phone={!!mobileFit} mac={isMacUi} feedOpen={feedOpen || (!mobileFit && visitView === "feed")} exploreOpen={exploreOpen} onFeed={toggleFeed} onExplore={toggleExplore} />
          : !(mobileFit && exploreOpen) && <VisitorCta path={`/${(userHandle || "").replace(/^@/, "")}`} explore={<ExploreButton inline compact iconOnly open={exploreOpen} onToggle={toggleExplore} />} />
      )}
      {!canEdit && exploreOpen && (mobileFit
        ? <ExplorePanel mode="screen" bottom={currentUserId ? PHONE_DOCK_H : 0} onClose={() => setExploreOpen(false)} />
        : !currentUserId && <ExplorePanel mode="dock" bottom={14} onClose={() => setExploreOpen(false)} />)}
      {!canEdit && feedOpen && mobileFit && <FeedPanel mode="screen" bottom={PHONE_DOCK_H} onClose={() => setFeedOpen(false)} />}
      {!canEdit && !mobileFit && visitSocial && (
        <DeskSocial view={visitSocial} dock={!!currentUserId} onView={v => { setVisitView(null); setFeedOpen(v === "feed"); setExploreOpen(v === "explorar"); }} unread={0} onNotices={() => {}} top={14} bottom={DESK_DOCK_H + 18} viewportW={viewportW} me={socialMe} solo={!currentUserId} visiting={wallOwnerId || undefined}
          onClose={() => { setVisitView(null); setFeedOpen(false); setExploreOpen(false); showWall(null); }} />
      )}
      {wallOpen && visProfiles[0] && !shareOpen && !!wallOwnerId && (
        <WallPanel
          card={visProfiles[0]}
          ownerUserId={wallOwnerId}
          ownerHandle={(userHandle || visProfiles[0].handle || "").replace(/^@/, "")}
          getCard={() => document.querySelector<HTMLElement>(`[data-profile-card][data-card-id="${visProfiles[0].id}"]`)}
          closing={wallClosing}
          startTab={wallTab}
          startApp={wallApp}
          startKey={wallNonce}
          resources={wallResources}
          onDeleteResource={canEdit ? deleteResource : undefined}
          ownerPlayer={!!roomPro}
          onPatch={canEdit ? patch => updateProfile(visProfiles[0].id, patch) : undefined}
          onUploadSong={canEdit ? uploadSong : undefined}
          onClosed={() => { setWallOpen(false); setWallClosing(false); }}
          right={canEdit && inspectorShown && !phoneEdit ? (inspectorCollapsed ? INSPECTOR_COLLAPSED_W : inspLayout.width + UIT.ui.size.dockMargin) : 0}
          newTab={canEdit}
          // 2026-11-30: only the open sheet takes room under the wall (the Studio and the tabs hide while it shows;
          // reserving the Studio's 252 px made YOUR wall smaller and higher than everyone else's).
          // MyLand OS (Etapa 3a): in the Estudio's Muro the wall leaves room for its Dock / window.
          bottom={phoneEdit && !phonePreview && (phoneSheetOpen || studioScope === "muro") ? phoneSheetH
            // The Dock stays reachable: its Muro button also turns the card back.
            : !phoneEdit && !mobileFit && (deskHome || (!canEdit && currentUserId)) ? DESK_DOCK_H - 8 : 0}
          top={phoneEdit && !phonePreview ? phoneBarH : 0}
        />
      )}
      {shareOpen && visProfiles[0] && (() => {
        const prof = visProfiles[0];
        return (
          <ShareCardDialog
            onClose={() => setShareOpen(false)}
            getCard={() => document.querySelector<HTMLElement>(`[data-profile-card][data-card-id="${prof.id}"]`) ?? document.querySelector<HTMLElement>("[data-profile-card]")}
            returnFocusTo={() => shareReturnRef.current}
            card={prof}
            handle={prof.handle || userHandle}
            bg={{ color: bgColor, image: wallpaper || undefined, blur: wallpaperBlur, brightness: wallpaperBrightness, vignette: wallpaperVignette }}
          />
        );
      })()}
      {inspectorEnabled && (canInteract || roomShown || phoneEdit) && !phonePreview && (
        <EditorHost
          target={editorSel.target}
          // Only a card that is actually rendered (same set ProfileCard maps over).
          profile={inspectorProfile && visProfiles.some(p => p.id === inspectorProfile.id) ? inspectorProfile : undefined}
          facts={profileFacts?.id === inspectorCardId ? profileFacts.facts : undefined}
          canvas={canvasMode === "space_mobile" ? undefined : { w: viewportW, h: viewportH, topOffset: CANVAS_TOP_OFFSET }}
          // Phase D: the floating dock starts under the editor topbar.
          // Liquid glass (L5): with the capsules (no full bar) it floats 16px
          // from the top; the narrow layout keeps the compact bar above it.
          top={phoneEdit ? phoneBarH : deskStudio ? MENU_BAR_H + 10 : editorShell ? (sheetMode ? UIT.ui.size.editorTopbarH + UIT.ui.size.dockMargin : UIT.ui.size.dockMargin) : CANVAS_TOP_OFFSET}
          desk={deskStudio}
          layout={inspectorHostLayout}
          room={{
            bgColor, wallpaper, wallpaperBlur, wallpaperBrightness, wallpaperVignette, spaceMusic, spaceFont, spaceCursor,
            objectCount: elements.length,
            // The SAME ops the old "Ajustes de MyLand" submenu sent.
            enqueue: (op: RoomOp) => enqueueOp(op as CanvasOp),
            pickWallpaper: () => wallpaperRef.current?.click(),
            pickMusic: () => { if (musicLockedForMe()) { openPaywall("music"); return; } spaceMusicRef.current?.click(); },
            pickFont: () => spaceFontRef.current?.click(),
            pickCursor: () => spaceCursorRef.current?.click(),
            grid: gridOn, onGrid: setGridOn,
            snap: gridSnapOn, onSnap: setGridSnapOn,
            phone: phoneEdit,
          }}
          layers={layersOpen ? (() => {
            const items = [...toLayerItems(elements.filter(e => visibleIds.has(e.id))), ...widgetItemsNow()];
            const byId = new Map(elements.map(e => [e.id, e] as const));
            const labels = layerLabels(elements.filter(e => visibleIds.has(e.id)));
            const rows: LayerRow[] = visualOrder(items).reverse().map(it => {
              const wk = widgetOfLayerId(it.id);
              if (wk) {
                const app = widgetCardRef.current?.apps.find(a => a.id === wk);
                return { id: it.id, layer: it.layer, name: WIDGET_ROW_NAME[wk], detail: "Widget", widget: true, locked: wk === "player" ? undefined : !!app?.pin };
              }
              const el = byId.get(it.id)!;
              const { name, detail } = labels.get(it.id)!;
              return {
                id: it.id, layer: it.layer, name, detail,
                thumb: el.elementType === "image" ? el.src : undefined,
                // The ProfileCard is fixed and centered: no lock (capability matrix).
                locked: el.elementType === "profile" ? undefined : !!(el as { locked?: boolean }).locked,
              };
            });
            return {
              items, rows, selectedIds: layerWidgetSel && !selectedIds.size ? new Set([layerWidgetSel]) : selectedIds,
              onSelect: (id: string, additive: boolean) => {
                if (widgetOfLayerId(id)) { setLayerWidgetSel(id); setSelectedIds(new Set()); return; }
                setLayerWidgetSel(null);
                setSelectedIds(prev => {
                if (!additive) return new Set([id]);
                const next = new Set(prev);
                if (next.has(id)) next.delete(id); else next.add(id);
                return next;
              });
              },
              onReorder: (id: string, action: Parameters<typeof reorderLayers>[2]) => applyLayerChange(id, reorderLayers(layerItemsNow(), id, action)),
              onMove: (id: string, to: number) => applyLayerChange(id, moveWithinLayer(layerItemsNow(), id, to)),
              onSetLayer: (id: string, layer: 0 | 1 | 2) => applyLayerChange(id, setElementLayer(layerItemsNow(), id, layer)),
              onToggleLock: (id: string) => {
                const wk = widgetOfLayerId(id);
                if (wk) {
                  const c = widgetCardRef.current;
                  if (c && wk !== "player") saveRoomApps(c.apps.map(a => (a.id === wk ? (a.pin ? (({ pin: _p, ...r }) => r)(a) : { ...a, pin: true }) : a)));
                  return;
                }
                const el = elementsRef.current.find(e => e.id === id);
                if (!el || el.elementType === "profile") return;
                ownHistoryStep(() => enqueueOpRef.current(elementOps.update(el.elementType, id, { locked: !(el as { locked?: boolean }).locked })));
              },
            };
          })() : undefined}
          layersReturnFocus={() => {
            // Phase G: opened with "Ordenar en Capas" → back to that element's
            // "Editar" (still selected), else the rail / "+" as before.
            const from = layersFromElementRef.current;
            layersFromElementRef.current = null;
            return (from ? document.getElementById(elementEditButtonId(from)) : null)
              ?? document.getElementById(RAIL_LAYERS_BUTTON_ID) ?? addBtnRef.current;
          }}
          // Phase G: Texto / Imagen / Música — built only for the open target.
          text={inspectorElement?.elementType === "text" ? {
            text: inspectorElement, updateText,
            onOpenLayers: openLayersFromInspector,
            // Liquid glass: the footer's Fondo / Medio / Frente — Capas' own writer.
            onSetLayer: (layer: 0 | 1 | 2) => applyLayerChange(inspectorElement.id, setElementLayer(layerItemsNow(), inspectorElement.id, layer)),
            onToggleLock: () => toggleLockFromInspector(inspectorElement.id),
            onDelete: () => deleteFromInspector(inspectorElement.id),
            measures: measuresFor(inspectorElement),
          } : undefined}
          image={inspectorElement?.elementType === "image" ? {
            image: inspectorElement,
            updateImage: (id: string, patch: Partial<CanvasImageType>) => enqueueOp({ type: "update_image", id, patch }),
            onReplace: (file: File) => replaceImage(inspectorElement.id, file),
            onOpenLayers: openLayersFromInspector,
            // Liquid glass: the footer's Fondo / Medio / Frente — Capas' own writer.
            onSetLayer: (layer: 0 | 1 | 2) => applyLayerChange(inspectorElement.id, setElementLayer(layerItemsNow(), inspectorElement.id, layer)),
            onToggleLock: () => toggleLockFromInspector(inspectorElement.id),
            onDelete: () => deleteFromInspector(inspectorElement.id),
            measures: measuresFor(inspectorElement),
          } : undefined}
          music={inspectorElement?.elementType === "music" ? {
            // The card as rendered (stack style resolved), like MusicCardWidget.
            card: resolveModuleStyle(inspectorElement),
            updateCard: updateMusicCard,
            onOpenLayers: openLayersFromInspector,
            // Liquid glass: the footer's Fondo / Medio / Frente — Capas' own writer.
            onSetLayer: (layer: 0 | 1 | 2) => applyLayerChange(inspectorElement.id, setElementLayer(layerItemsNow(), inspectorElement.id, layer)),
            onToggleLock: () => toggleLockFromInspector(inspectorElement.id),
            onDelete: () => deleteFromInspector(inspectorElement.id),
            measures: measuresFor(inspectorElement),
          } : undefined}
          memory={editorSel.memory}
          onSelectObject={setInspectorObject}
          updateProfile={updateProfile}
          // Editor de celular: "Cerrar" folds the sheet to its bar (the card
          // grows); Tu sala closes back to the card's inspector.
          onClose={phoneEdit ? () => { setPhoneSheetOpen(false); if (editorSel.target?.kind !== "profile") { const c = visProfiles[0]; if (c) { setSelectedIds(new Set([c.id])); openProfile(c.id); } else closeInspector(); } } : handleInspectorClose}
          onExpand={phoneEdit ? () => setPhoneSheetOpen(true) : expandInspector}
          studio={phoneEdit ? {
            onPickPhoto: () => { const c = visProfiles[0]; if (c) { phonePhotoCardRef.current = c.id; crumb("photo:pick"); phonePhotoInputRef.current?.click(); } },
            win: studioWin, winHeight: studioWinHeight(!!studioWin?.tall, phoneScreenH), onWin: openStudioWin,
            onOpenPart: openStudioPart, onSticker: openStudioSticker, onUndo: () => runHistoryRef.current("undo"),
          } : undefined}
        />
      )}

      {/* ── Trash FAB ── */}
      {/* Phase D: with the rail, only the trash shows here (during a drag);
          "+" lives in the rail. Narrow viewports keep the floating "+". */}
      {!isReadOnly && !phoneEdit && !deskHome && (!fabHidden || isActive) && (!railShown || isActive) && (
      <div ref={trashRef} style={{position:"fixed",bottom:20+fabLift,right:20+fabShift,zIndex:1000}}>
        {isActive?(
          <div style={{width:38,height:38,borderRadius:"50%",border:overTrash?"1px solid rgba(255,80,60,0.5)":"1px solid rgba(255,255,255,0.08)",background:overTrash?"rgba(255,50,30,0.15)":"rgba(10,10,12,0.9)",display:"flex",alignItems:"center",justifyContent:"center",backdropFilter:"blur(12px)"}}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={overTrash?"rgba(255,100,80,0.9)":"rgba(255,255,255,0.3)"} strokeWidth="1.8" strokeLinecap="round">
              <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/>
            </svg>
          </div>
        ):(
          <button ref={addBtnRef} onClick={e=>{e.stopPropagation();setMenuOpen(m=>!m);}}
            aria-label="Agregar elemento" aria-expanded={menuOpen} aria-controls="mnemo-add-menu"
            style={{width:38,height:38,borderRadius:"50%",border:"1px solid rgba(255,255,255,0.08)",background:menuOpen?"rgba(255,255,255,0.10)":"rgba(10,10,12,0.9)",color:menuOpen?UIT.ui.text.primary:"rgba(255,255,255,0.5)",cursor:"pointer",backdropFilter:"blur(12px)",display:"flex",alignItems:"center",justifyContent:"center",transition:`background-color ${UIT.motion.fast}ms ${UIT.motion.ease}, color ${UIT.motion.fast}ms ${UIT.motion.ease}`}}>
            {/* Block 2: SVG icon instead of the "+"/"×" text glyphs. */}
            <Icon name={menuOpen?"close":"plus"} size={16} />
          </button>
        )}
      </div>
      )}

      {!isReadOnly && !phoneEdit && menuOpen && !fabHidden && (
        // Block 2: restyled with the editor system (data-mnemo-ui = editor.css
        // styling scope only — NOT an editor root for editorGuards). Same
        // items, same handlers; Block 4 moves/reworks this chrome.
        // Iteration 0: tabIndex=-1 — a click on a dead spot of the menu
        // focuses the menu (UI) instead of dropping focus to <body>; Esc
        // closes it and returns focus to "+".
        <div data-mnemo-ui="" id="mnemo-add-menu" role="group" aria-label="Agregar elemento" tabIndex={-1}
          onKeyDown={e=>{if(e.key==="Escape"){e.preventDefault();e.stopPropagation();closeAddMenu();}}}
          onClick={e=>e.stopPropagation()} className="mn-glassmenu mn-addmenu" data-side={railShown ? "rail" : "fab"}
          style={railShown
            ? {position:"fixed",left:addMenuLeft(),bottom:DESK_STUDIO_DOCK_H + 14,zIndex:2147481160}
            : {position:"fixed",bottom:66+fabLift,right:20+fabShift,zIndex:1000}}>
          {[
            // Stage 4.2-C.2.1: "New Card" (generic standalone CanvasCard),
            // "Links", "Media" and "Guestbook" were removed from here —
            // standalone functional modules contradict the current
            // architecture (ProfileCard is the only functional canvas
            // element; see CLAUDE.md). addLinksCard/addMedia/addGuestbook and
            // the creatingCard flow are deliberately left intact (unreachable
            // from the UI, still needed to render/replay any pre-existing
            // data of these types) — this is only Phase A (cut creation),
            // not the data/render-path purge, which is a separate decision.
            // Block 1: "Gallery" removed too — Gallery is out of the roadmap
            // (see CLAUDE.md). Same Phase-A-only approach: addGallery() and
            // the gallery render/replay paths stay for pre-existing data.
            // Iteration 0: activating an item closes the menu and returns
            // focus to "+" (it used to drop to <body>). "Card de
            // presentación" is not offered: the card always exists (it is
            // created blank on load — see the ensure-card effect).
            // Liquid glass (L5, DS add menu): 60px items — icon well, the
            // element's name (the same names its dock uses) and a one-line
            // hint. Same handlers.
            {label:"Texto",  sub:"Título, frase, lo que quieras", icon:"text" as IconName,  fn:()=>{setAddingText(true);      closeAddMenu();}},
            {label:"Imagen", sub:"Foto, logo o GIF",              icon:"image" as IconName, fn:()=>{imageRef.current?.click();closeAddMenu();}},
            {label:"Desde MyBoard", sub:"Tus boards, Reposts y suscriptos", icon:"image" as IconName, fn:()=>{setBoardImagePick(true);closeAddMenu();}},
          ].map(item=>(
            <button key={item.label} type="button" className="mn-glassmenu__item mn-addmenu__item" onClick={item.fn}>
              <span className="mn-addmenu__well" aria-hidden><Icon name={item.icon} size={18} /></span>
              <span className="mn-addmenu__text"><span className="mn-addmenu__label">{item.label}</span><span className="mn-addmenu__sub">{item.sub}</span></span>
            </button>
          ))}
          {!railShown && (
            <>
              <div aria-hidden className="mn-glassmenu__sep" />
              <button type="button" className="mn-glassmenu__item" onClick={()=>{setMenuOpen(false);openRoom();}}><Icon name="gear" size={16} />Tu sala</button>
              {canInteract && <button type="button" className="mn-glassmenu__item" onClick={()=>{setMenuOpen(false);openLayers();}}><Icon name="layers" size={16} />Capas</button>}
            </>
          )}
        </div>
      )}

      {isLoading && (
        <div style={{
          position: "fixed", inset: 0, zIndex: 9999,
          background: "#0a0a0c",
          display: "flex", alignItems: "center", justifyContent: "center",
          flexDirection: "column", gap: 12,
        }}>
          <div style={{ fontFamily: "'Space Mono', monospace", fontSize: 9,
            letterSpacing: 4, color: "rgba(255,255,255,0.25)", textTransform: "uppercase" }}>
            LOADING
          </div>
        </div>
      )}

      {/* ── Mobile notice — canvas editing requires desktop ── */}
      {canEdit && isMobile && !phoneEdit && (
        <div style={{
          position:    "fixed",
          bottom:      20,
          left:        "50%",
          transform:   "translateX(-50%)",
          zIndex:      8000,
          background:  "rgba(7,7,9,0.96)",
          border:      "1px solid rgba(255,255,255,0.1)",
          borderRadius: 6,
          padding:     "10px 18px",
          fontFamily:  "'Space Mono', monospace",
          fontSize:    8,
          letterSpacing: 1.8,
          color:       "rgba(255,255,255,0.4)",
          textTransform: "uppercase",
          whiteSpace:  "nowrap",
          pointerEvents: "none",
        }}>
          Canvas editing requires a desktop browser
        </div>
      )}

      {/* ── Beta notice + "Reportar un error" (BetaBits.tsx) ── */}
      {/* Etapa 3b: the beta notice sits under the menu bar; «Reportar un error» lives in Ayuda (no floating button). */}
      {railShown && !(inspectorShown && !sheetMode) && <BetaBanner top={MENU_BAR_H + 10} hideBelow={1180} onReport={() => setBugOpen(true)} />}
      {canEdit && <BugReport open={bugOpen} onOpenChange={setBugOpen} hideButton bottom={phoneEdit ? PHONE_DOCK_H + 8 : deskHome ? DESK_DOCK_H + 16 : 16} />}
      {canEdit && composeOpen && currentUserId && (
        <ComposeSheet meId={currentUserId} design={composeDesign} onClose={() => { setComposeOpen(false); setComposeDesign(false); }} />
      )}
      {!canEdit && <ShellToasts bottom={mobileFit ? (currentUserId ? PHONE_DOCK_H + 8 : 84) : currentUserId ? DESK_DOCK_H + 18 : 84} />}
      <SavedHost />
      {badgesOn && badgesOpen && badgeCard && badgeStatsNow && !shareOpen && !tourOn && (
        <BadgesHost open={badgesOpen} onOpen={o => (o ? openBadges(o) : setBadgesOpen(null))} phone={!!phoneEdit} card={badgeCard} ownerId={currentUserId} handle={myHandle} room={roomCss(wallpaper, bgColor)}
          stats={badgeStatsNow} premium={badgeStatsNow.premium || badgeStatsNow.pro} onLook={setBadgeLook} onAct={onBadgeAct} onPaywall={() => openPaywall("premium")}
          top={deskPanelTop} bottom={deskHome ? deskPanelBottom : DESK_STUDIO_DOCK_H + 16} width={badgesW} tall={badgesTall} onTall={() => setBadgesTall(t => !t)} screenH={phoneScreenH} />
      )}
      {won && wonShown && badgeStatsNow && !badgesOpen && (
        <WonDialog arts={won.arts} first={won.first} stats={badgeStatsNow} look={badgeCard?.badges} handle={myHandle} phone={!!phoneEdit} onLook={setBadgeLook} onClose={closeWon}
          onSee={() => { closeWon(); openBadges("badges"); }} />
      )}
      {canEdit && (phoneEdit || deskShell) && <ShellToasts bottom={phoneEdit ? undefined : deskHome ? DESK_DOCK_H + 18 : 24} />}

      {/* ── First-visit tour (only where the editor's rail is: computers) ── */}
      {tourStep && railShown && (
        <EditorTour step={tourStep} onSkip={() => { track("tour_skip", { step: tourStep }); endTour(); }}
          onNext={() => (tourStep === "add" ? setTourStep("publish") : (track("tour_done"), endTour()))} />
      )}

      {/* ── Novedades (once per browser, NewsDialog.tsx) ── */}
      {discordOpen && !tourOn && !(phoneEdit && isLoading) && !shareOpen && <DiscordNews onClose={() => setDiscordOpen(false)} />}
      {canEdit && !tourOn && !(phoneEdit && isLoading) && !shareOpen && (gotGift
        ? <PremiumGiftOpen gift={gotGift} onClose={() => { setGotGift(null); setXmasAd(false); }} />
        : xmasAd && <XmasAd onClose={() => setXmasAd(false)} />)}
      {updateOpen && canEdit && !gotGift && !discordOpen && !tourOn && !(phoneEdit && isLoading) && !shareOpen && (
        <UpdateNews phone={!!phoneEdit} handle={myHandle} onClose={() => { updateShownRef.current = true; setUpdateOpen(false); }} onInvite={BADGES_ON && badgeCard ? () => openBadges("invite") : undefined} onStore={openStore} />
      )}
      {newsOpen && myPro === null && !lockedRow && (railShown || deskHome || (phoneEdit && !isLoading)) && !tourOn && (
        // Cuenta nueva sin Premium: el paywall de Premium (2026-12-16). Las demás: el anuncio Pro de siempre, solo si
        // tocaba por la cuenta (la entrada extra de premiumCatchUpDue es solo para las cuentas nuevas).
        premiumLockedForMe()
          ? <PremiumPaywall reason="ad" ask="¿Todavía no tienes Premium?" onClose={() => { premiumCatchUpSeen(); closeNews(); }} />
          : proAdCounted()
            ? <NewsDialog segment={adSegment} onClose={() => { premiumCatchUpSeen(); closeNews(); }} onOpenFragments={visProfiles[0] && wallOn ? () => openWall("resources") : undefined} />
            : <CatchUpSkip onDone={() => { premiumCatchUpSeen(); closeNews(); }} />
      )}

      {nudge && myPro === null && !plansOpen && !newsOpen && <RecoveryNudge reason={nudge} onClose={() => setNudge(null)} />}

      {plansOpen && myPro === null && (
        <PremiumPaywall reason="plans" compare ask="¡Tu card ya está publicada! Mira lo que suma cada plan." onClose={() => setPlansOpen(false)} />
      )}

      {/* ── SpaceMusic global player ── */}
      {spaceMusic?.url && (
        <audio
          ref={spaceAudioRef}
          key={spaceMusic.url}
          src={spaceMusic.url}
          preload="none" /* 2026-12-24 (egress): the song downloads when it starts, not on every visit */
          style={{ display: "none" }}
          onError={() => {}}
        />
      )}

    </div>
  );
}

// Block 2: MyLand settings controls now compose the shared src/ui
// primitives (SliderRow: label association, editable value, double-click
// reset; ActionButton: system button, red only on hover for removals).
// Same signatures/operations as before; `defaultValue` and `danger` are new.
/** L1-like surface for the "+" menu and the MyLand settings submenu (no
 * blur: the editor body is solid; Block 4 gives the chrome its own L0). */
function TBtn({children,onClick,active,title}:{children:React.ReactNode;onClick:()=>void;active?:boolean;title?:string}) {
  return (
    <button onClick={onClick} title={title} style={{width:30,height:30,borderRadius:8,border:"none",background:active?"rgba(212,240,196,0.1)":"transparent",color:active?"rgba(212,240,196,0.8)":"rgba(255,255,255,0.38)",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",transition:"all 0.12s"}}
      onMouseEnter={e=>{if(!active){e.currentTarget.style.background="rgba(255,255,255,0.05)";e.currentTarget.style.color="rgba(255,255,255,0.75)";}}}
      onMouseLeave={e=>{e.currentTarget.style.background=active?"rgba(212,240,196,0.1)":"transparent";e.currentTarget.style.color=active?"rgba(212,240,196,0.8)":"rgba(255,255,255,0.38)";}}>
      {children}
    </button>
  );
}

// Iteration 0: real 24px <button>s (were 16/20px divs — not focusable, no
// name, the rotate dot sat on the ne resize handle). Outside the right edge,
// clear of the ne/e handles' 24px target circles. See CanvasChromeButton.
// Review r2: placed by resolveSideSpot (right of the element → left →
// below/inside) so they are never clipped by the canvas' overflow:hidden —
// a locked element at the right edge could not be unlocked with right:-40.
// Fixed slots (rotate 0, lock 1): the lock no longer jumps when toggled.
function sideStyle(box: ChromeBox | undefined, canvas: ChromeCanvas | undefined, slot: 0 | 1): React.CSSProperties {
  if (!box || !canvas) return { top: slot * 30, right: -40 };
  const s = resolveSideSpot(box, canvas, slot);
  return { top: s.top, left: s.left };
}

function LockBtn({ locked, onClick, name = "elemento", box, canvas }: { locked: boolean; onClick: (e: React.MouseEvent) => void; name?: string; box?: ChromeBox; canvas?: ChromeCanvas }) {
  return (
    <CanvasChromeButton
      icon={locked ? "lock" : "unlock"}
      label={locked ? `Desbloquear ${name}` : `Bloquear ${name}`}
      pressed={locked}
      style={sideStyle(box, canvas, 1)}
      onActivate={e => onClick(e)}
    />
  );
}

// Known 2.5.7 gap (Iteration 0, documented): rotation by pointer is still a
// drag only — a mouse CLICK on this button does nothing (keyboard Enter
// rotates 15°); image and free text have no single-pointer move/resize
// alternative yet (Medidas for them arrives with the inspector, Iteration 2).
function RotateHandle({ onMouseDown, onKeyRotate, name = "elemento", box, canvas }: { onMouseDown: (e: React.MouseEvent) => void; onKeyRotate?: () => void; name?: string; box?: ChromeBox; canvas?: ChromeCanvas }) {
  return (
    <CanvasChromeButton
      icon="rotate"
      label={onKeyRotate ? `Rotar ${name} (arrastrar; Enter gira 15°)` : `Rotar ${name} (arrastrar)`}
      style={sideStyle(box, canvas, 0)}
      onMouseDown={onMouseDown}
      onActivate={e => { if (e.detail === 0) onKeyRotate?.(); }}
    />
  );
}
