"use client";

import { t } from "@/lib/language";
import { KeyboardEvent, PointerEvent, useRef } from "react";

/** The next element in that direction which is shown and is not a separator itself */
function neighbour(from: Element, step: "previousElementSibling" | "nextElementSibling") {
  let el = from[step];
  while (el && (el.getAttribute("role") === "separator" || !(el as HTMLElement).offsetParent)) el = el[step];
  return el;
}

/**
 * A line between two parts of the page that can be dragged, or moved with the arrow keys.
 * It sizes the part before or after it. A double click goes back to the normal size.
 */
export default function Splitter({ label, direction, target, reversed = false, min, max, minOther = 0, quiet = false, gap = false, onResize, onReset, className = "" }: {
  label: string;
  /** Which way it moves */
  direction: "x" | "y";
  target: "before" | "after";
  /** The page shows the two parts in the opposite order */
  reversed?: boolean;
  min: number;
  max?: number;
  /** What the part on the other side keeps */
  minOther?: number;
  /** Shows only a small handle, where the two sides already have different backgrounds */
  quiet?: boolean;
  /** The parts float apart in the glass look */
  gap?: boolean;
  onResize: (size: number) => void;
  onReset: () => void;
  className?: string;
}) {
  const drag = useRef<{ from: number; size: number; max: number } | null>(null);
  const horizontal = direction === "x";
  const sign = (target === "before") === reversed ? -1 : 1;

  const measure = (el: Element) => {
    const sizeOf = (part: Element | null) => (part ? part.getBoundingClientRect()[horizontal ? "width" : "height"] : 0);
    const before = neighbour(el, "previousElementSibling");
    const after = neighbour(el, "nextElementSibling");
    const size = sizeOf(target === "before" ? before : after);
    const room = sizeOf(target === "before" ? after : before) - minOther;
    return { size, max: Math.max(min, max ?? size + Math.max(0, room)) };
  };
  const resize = (size: number, limit: number) => onResize(Math.round(Math.max(min, Math.min(limit, size))));

  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.preventDefault(); // no text selection
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { from: horizontal ? e.clientX : e.clientY, ...measure(e.currentTarget) };
  };
  const move = (e: PointerEvent) => {
    const d = drag.current;
    if (d) resize(d.size + sign * ((horizontal ? e.clientX : e.clientY) - d.from), d.max);
  };
  const end = () => { drag.current = null; };
  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = { [horizontal ? "ArrowRight" : "ArrowDown"]: 20, [horizontal ? "ArrowLeft" : "ArrowUp"]: -20 }[e.key];
    if (!step) return;
    e.preventDefault();
    const now = measure(e.currentTarget);
    resize(now.size + sign * step, now.max);
  };

  return (
    <div role="separator" tabIndex={0} aria-label={label} title={`${label}. ${t("Double-click for the normal size.")}`} aria-orientation={horizontal ? "vertical" : "horizontal"}
      onPointerDown={down} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onDoubleClick={onReset} onKeyDown={key}
      className={`${gap ? "gap" : ""} group relative z-20 shrink-0 touch-none select-none outline-none
        ${horizontal ? "cursor-col-resize after:-inset-x-1.5 after:inset-y-0 pointer-coarse:after:-inset-x-3" : "cursor-row-resize after:inset-x-0 after:-inset-y-1.5 pointer-coarse:after:-inset-y-2.5"}
        after:absolute after:content-['']
        ${quiet ? "" : `bg-line ${horizontal ? "w-px" : "h-px"}`} ${className}`}>
      {/* thicker while it is used, without moving anything */}
      <span className={`edge absolute bg-accent opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 group-active:opacity-100 ${horizontal ? "-inset-x-px inset-y-0" : "inset-x-0 -inset-y-px"}`} />
      <span className={`grip absolute ${quiet && !horizontal ? "left-1/3" : "left-1/2"} top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-muted/60 group-hover:bg-accent group-active:bg-accent ${horizontal ? "h-8 w-1" : "h-1 w-8"}`} />
    </div>
  );
}
