"use client";
import React, { useEffect, useRef } from "react";
import SideScroll from "@/components/ui/SideScroll";

/** A row that scrolls sideways with a finger, the mouse wheel, dragging with the mouse (DragScroll, for the whole app),
 * or the arrows and the small bar that show up when there is more to see (SideScroll). */
export default function HRow({ children, gap = 8, label, pills }: { children: React.ReactNode; gap?: number; label?: string;
  /** Grafito v2: the row is a pill well (tabs), the chosen one in lime gel. */
  pills?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    // A vertical wheel over the row moves it sideways (only while it can move), also in rows too tall for DragScroll.
    const wheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX) || el.scrollWidth <= el.clientWidth) return;
      const before = el.scrollLeft;
      el.scrollLeft += e.deltaY;
      if (el.scrollLeft !== before) e.preventDefault();
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, []);
  return (
    <SideScroll rowRef={ref} role={label ? "group" : undefined} aria-label={label} className={pills ? "gf-pills" : undefined} {...{ "data-wheel-own": "" }}
      style={{ display: "flex", gap, overflowX: "auto", ...(pills ? { width: "fit-content", maxWidth: "100%", boxSizing: "border-box" } : {}), scrollbarWidth: "none", paddingBottom: 2, overscrollBehaviorX: "contain", WebkitOverflowScrolling: "touch" }}>
      {children}
    </SideScroll>
  );
}
