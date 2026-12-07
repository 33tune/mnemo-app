"use client";
import React, { useEffect, useRef, useState, type CSSProperties } from "react";
import { T, uv } from "./tokens";
import { EDITOR_ATTR } from "@/lib/editorGuards";
import { usePanelFocus } from "./MenuPanel";
import { InspectorHeader } from "./InspectorHeader";
import { Icon, type IconName } from "./icons";
import { RevealContext, type RevealRequest } from "./MenuSection";
import { SettingsSearchRow, SettingsSearchResults, revealSetting, isSearchShortcut, OPEN_SETTINGS_SEARCH_EVENT, GO_SETTING_EVENT, type SettingsSearchConfig } from "./SettingsSearch";
import type { SettingHit } from "@/lib/settingsIndex";

/** id of the inspector's visible h2 — F6 (CanvasBoard) and "Editar" move
 * focus here; the tabpanel is labelled by it. */
export const INSPECTOR_TITLE_ID = "mnemo-inspector-title";
/** id of the collapsed overlay's expand button (2.4.11). */
export const INSPECTOR_EXPAND_ID = "mnemo-inspector-expand";
/** Width of the collapsed docked tab. */
export const INSPECTOR_COLLAPSED_W = T.ui.size.control + 2 * T.space[2];
/** Phase B: touch target inside the bottom sheet (design: 44px). */
export const SHEET_TARGET = 44;
/** Height of the collapsed bottom sheet (one 44px bar + its padding). */
export const INSPECTOR_SHEET_COLLAPSED_H = SHEET_TARGET + 2 * T.space[2];
/** Max width of the sheet's content column. */
export const SHEET_CONTENT_MAX = 560;

interface InspectorShellProps {
  /** The active object's name — the visible h2. */
  title:     string;
  /** Phase D header (InspectorHeader): route in mono, serif aside next to
   * the title, mono meta line (measures, counts). */
  path?:     string;
  aside?:    string;
  meta?:     string;
  /** Editor v3 Phase F: fixed under the title (the card's part picker). */
  headerExtra?: React.ReactNode;
  /** Liquid glass: the object's glyph in the header well. */
  icon?:     IconName;
  /** Liquid glass L6: "Buscar ajuste" (header button, `/` and ⌘K / Ctrl+K
   * inside the dock or on the canvas). Absent = no search. */
  search?: SettingsSearchConfig;
  /** Liquid glass L2: the element footer (capa, Capas, Bloquear, Eliminar)
   * pinned under the scrolling body. */
  footer?:   React.ReactNode;
  children:  React.ReactNode;
  onClose:   () => void;
  /** Where focus goes when the inspector closes ("Editar"); the canvas
   * when it is gone — never <body> (usePanelFocus). */
  returnFocusTo?: () => HTMLElement | null;
  /** Dock: distance from the top of the viewport (Phase D: the editor
   * topbar + the floating margin). */
  top:       number;
  width:     number;
  /** Phase B: "dock" (right edge) or "sheet" (narrow viewport: bottom
   * sheet below the selected element, 44px targets). */
  mode?:     "dock" | "sheet";
  /** Sheet height (mode "sheet"). */
  height?:   number;
  /** An inspector that would cover the element while focus is on the
   * canvas collapses (WCAG 2.4.11): to a tab at the right edge (dock) or to
   * a bar at the bottom (sheet). */
  collapsed?: boolean;
  onExpand?: () => void;
  bodyRef?:  React.Ref<HTMLDivElement>;
  onBodyScroll?: (e: React.UIEvent<HTMLDivElement>) => void;
  id?:       string;
}

// Menu redesign Phase 2: the docked inspector. It EVOLVES MenuPanel instead
// of being a second panel system:
// - same editor root contract (data-mnemo-editor → keyboard guards, focus
//   return via the shared usePanelFocus, mousedown/click stopped so nothing
//   here starts a canvas drag or selects the card);
// - same surface (.mn-panel) with the --docked modifier (editor.css) —
//   Editor v3 Phase D: floating 12px from the edges, radius 22, shadow, and
//   the design's header (InspectorHeader).
// A landmark, not a dialog (non-modal, the canvas keeps working): <aside>
// with a STABLE name ("Inspector"); the visible h2 changes with the active
// object. Header (h2 + Cerrar) stays put; the body scrolls.
// Rendered through a portal to <body> by its owner — never inside the
// canvas wrapper, whose view-offset transform would re-anchor a fixed box.
export function InspectorShell({
  title, path, aside, meta, headerExtra, icon, search, footer, children, onClose, returnFocusTo, top, width, mode = "dock", height = 0, collapsed, onExpand, bodyRef, onBodyScroll, id,
}: InspectorShellProps) {
  const sheet = mode === "sheet";
  // Review B-UX-5: a full-width sheet on a ~900px window would stretch the
  // controls; its content stays a centered column of at most 560px.
  const sideGutter = sheet
    ? `max(${T.ui.size.panelPad}px, calc((100% - ${SHEET_CONTENT_MAX}px) / 2))`
    : `${T.ui.size.panelPad}px`;
  const rootRef = useRef<HTMLElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  usePanelFocus(rootRef, { focusOnMount: () => titleRef.current, returnFocusTo });

  // Liquid glass L6: the search replaces the header row and the body (the
  // object's controls stay mounted, hidden, so their state survives).
  const [query, setQuery] = useState<string | null>(null);
  const [reveal, setReveal] = useState<RevealRequest | null>(null);
  const innerBodyRef = useRef<HTMLDivElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const searching = query !== null && !!search && !collapsed;
  useEffect(() => {
    if (!search) return;
    const open = () => setQuery(q => q ?? "");
    window.addEventListener(OPEN_SETTINGS_SEARCH_EVENT, open);
    return () => window.removeEventListener(OPEN_SETTINGS_SEARCH_EVENT, open);
  }, [search]);
  const closeSearch = () => { setQuery(null); requestAnimationFrame(() => titleRef.current?.focus({ preventScroll: true })); };
  const go = (hit: SettingHit) => {
    setQuery(null);
    search?.go?.(hit);
    setReveal(r => ({ card: hit.card, seq: (r?.seq ?? 0) + 1 }));
    const reduced = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    void revealSetting(innerBodyRef.current, hit, !!reduced);
  };
  const goRef = useRef(go);
  goRef.current = go;
  useEffect(() => {
    if (!search) return;
    const on = (e: Event) => { const hit = (e as CustomEvent<SettingHit>).detail; if (hit) goRef.current(hit); };
    window.addEventListener(GO_SETTING_EVENT, on);
    return () => window.removeEventListener(GO_SETTING_EVENT, on);
  }, [search]);
  const setBodyRef = (el: HTMLDivElement | null) => {
    innerBodyRef.current = el;
    if (typeof bodyRef === "function") bodyRef(el);
    else if (bodyRef) (bodyRef as React.MutableRefObject<HTMLDivElement | null>).current = el;
  };

  // Dock: right edge, under the topbar. Sheet: full-width, from the bottom.
  const box: CSSProperties = sheet
    ? { left: 0, right: 0, bottom: 0, height: collapsed ? INSPECTOR_SHEET_COLLAPSED_H : height }
    // Phase D: a FLOATING dock — dockMargin from the right / bottom edges.
    : { top, right: T.ui.size.dockMargin, bottom: T.ui.size.dockMargin, width: collapsed ? INSPECTOR_COLLAPSED_W : width };
  const base: CSSProperties = {
    position:  "fixed",
    ...box,
    zIndex:    T.z.inspector,
    display:   "flex",
    flexDirection: "column",
    fontFamily: T.uiFont.sans,
    color:     uv("text-primary"),
    outline:   "none",
  };

  // Sheet on a touch screen: a swipe down on its top strip (grip + header)
  // folds it, a swipe up on the folded bar opens it — the usual phone gesture
  // (the buttons do the same: Cerrar, the bar).
  const swipeRef = useRef<{ y: number; t: number } | null>(null);
  const onTouchStart = (e: React.TouchEvent) => {
    if (!sheet || e.touches.length !== 1) return;
    const top = rootRef.current?.getBoundingClientRect().top ?? 0;
    // Only from the top strip: the body below scrolls.
    swipeRef.current = e.touches[0].clientY - top < (collapsed ? 80 : 96) ? { y: e.touches[0].clientY, t: Date.now() } : null;
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    const s0 = swipeRef.current; swipeRef.current = null;
    if (!s0) return;
    const dy = (e.changedTouches[0]?.clientY ?? s0.y) - s0.y;
    if (Date.now() - s0.t > 900) return;
    if (!collapsed && dy > 56) onClose();
    else if (collapsed && dy < -36) onExpand?.();
  };

  return (
    <aside
      ref={rootRef}
      onTouchStart={sheet ? onTouchStart : undefined}
      onTouchEnd={sheet ? onTouchEnd : undefined}
      id={id}
      {...{ [EDITOR_ATTR]: "" }}
      aria-label="Inspector"
      className={`mn-panel ${sheet ? "mn-panel--sheet" : "mn-panel--docked"}`}
      data-collapsed={collapsed ? "" : undefined}
      tabIndex={-1}
      onMouseDown={e => e.stopPropagation()}
      onClick={e => e.stopPropagation()}
      onKeyDown={e => {
        if (search && !collapsed && !e.defaultPrevented && isSearchShortcut(e)) { e.preventDefault(); setQuery(q => q ?? ""); return; }
        // Esc layering: a popover / draft input stops its own Esc first.
        if (e.key !== "Escape" || e.defaultPrevented) return;
        e.preventDefault();
        e.stopPropagation();
        if (searching) closeSearch();
        else onClose();
      }}
      data-mode={mode}
      style={base}
    >
      {collapsed ? (
        <button
          id={INSPECTOR_EXPAND_ID}
          type="button"
          className={sheet ? "mn-inspector__bar" : "mn-inspector__tab"}
          aria-label={`Mostrar inspector: ${title}`}
          // Review B-A11y-4: the collapsed state is exposed (4.1.2).
          aria-expanded={false}
          onMouseDown={e => e.stopPropagation()}
          onClick={e => { e.stopPropagation(); onExpand?.(); }}
        >
          <Icon name={sheet ? "chevron-up" : "chevron-left"} size={16} />
          <span aria-hidden="true" className={sheet ? "mn-inspector__bar-label" : "mn-inspector__tab-label"}>{title}</span>
        </button>
      ) : (
        <>
          {sheet && <span aria-hidden="true" className="mn-inspector__grab" />}
          <InspectorHeader path={path} title={title} titleId={INSPECTOR_TITLE_ID} titleRef={titleRef} icon={icon}
            onSearch={search ? () => setQuery("") : undefined}
            searchRow={searching ? (
              <SettingsSearchRow query={query!} placeholder={search!.placeholder} onQuery={setQuery} onClose={closeSearch}
                onFirst={() => listRef.current?.querySelector<HTMLButtonElement>(".mn-result")?.click()}
                onDown={() => listRef.current?.querySelector<HTMLButtonElement>(".mn-result")?.focus()} />
            ) : undefined}
            aside={aside} meta={meta} onClose={onClose} sheet={sheet}>
            {headerExtra}
          </InspectorHeader>
          <div
            ref={setBodyRef}
            onScroll={onBodyScroll}
            className="mn-inspector__body"
            style={{
              flex: 1, minHeight: 0, overflowY: "auto",
              // Liquid glass (DS .lg-scroll): no visible scrollbar; 2px top,
              // 14px sides, 28px bottom.
              padding: `2px ${sideGutter} 28px`,
              scrollbarWidth: "none" as CSSProperties["scrollbarWidth"],
            }}
          >
            {searching && <SettingsSearchResults config={search!} query={query!} onGo={go} listRef={listRef} />}
            <div style={{ display: searching ? "none" : "contents" }}>
              <RevealContext.Provider value={reveal}>{children}</RevealContext.Provider>
            </div>
          </div>
          {footer && <div className="mn-inspector__footer">{footer}</div>}
        </>
      )}
    </aside>
  );
}
