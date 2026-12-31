import { Text } from "@/lib/language";

export type Tool = "cursor" | "trend" | "ray" | "hline" | "vline" | "rect" | "fib" | "text" | "measure";

export interface Point { time: string; price: number }

export interface Drawing {
  id: string;
  type: Exclude<Tool, "cursor">;
  points: Point[];
  color: string;
  text?: string;
}

export const TOOLS: { tool: Tool; name: Text }[] = [
  { tool: "cursor", name: "Select" },
  { tool: "trend", name: "Trend line" },
  { tool: "ray", name: "Ray" },
  { tool: "hline", name: "Horizontal line" },
  { tool: "vline", name: "Vertical line" },
  { tool: "rect", name: "Rectangle" },
  { tool: "fib", name: "Fibonacci retracement" },
  { tool: "text", name: "Text" },
  { tool: "measure", name: "Measure" },
];

export const pointsNeeded = (tool: Tool) => (["hline", "vline", "text"].includes(tool) ? 1 : 2);

export const FIB_LEVELS = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];

export interface XY { x: number; y: number }

/** Where a ray through a and b leaves the pane */
export function rayEnd(a: XY, b: XY, width: number): XY {
  if (a.x === b.x) return { x: a.x, y: b.y > a.y ? 1e5 : -1e5 };
  const x = b.x > a.x ? Math.max(width, b.x) : Math.min(0, b.x);
  return { x, y: a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x) };
}

const toSegment = (p: XY, a: XY, b: XY) => {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
};

export type Grab = { id: string; handle: number | null };

/** The part of a drawing under the pointer: one of its points, or its body (handle null) */
export function hitTest(p: XY, id: string, type: Drawing["type"], pts: XY[], width: number, text: string, slop: number): Grab | null {
  const [a, b] = pts;
  if (type !== "hline" && type !== "vline" && type !== "text") {
    const handle = pts.findIndex((q) => Math.hypot(p.x - q.x, p.y - q.y) <= slop + 2);
    if (handle >= 0) return { id, handle };
  }
  const near = (q: XY, r: XY) => toSegment(p, q, r) <= slop;
  const x = b && [Math.min(a.x, b.x), Math.max(a.x, b.x)];
  const hit = {
    hline: () => Math.abs(p.y - a.y) <= slop,
    vline: () => Math.abs(p.x - a.x) <= slop,
    text: () => p.x >= a.x - slop && p.x <= a.x + text.length * 8 + slop && Math.abs(p.y - a.y) <= 10 + slop,
    trend: () => near(a, b),
    ray: () => near(a, rayEnd(a, b, width)),
    rect: () => near(a, { x: b.x, y: a.y }) || near({ x: b.x, y: a.y }, b) || near(b, { x: a.x, y: b.y }) || near({ x: a.x, y: b.y }, a),
    fib: () => near(a, b) || (p.x >= x[0] && p.x <= x[1] && FIB_LEVELS.some((l) => Math.abs(p.y - (b.y + (a.y - b.y) * l)) <= slop)),
    measure: () => false,
  }[type]();
  return hit ? { id, handle: null } : null;
}
