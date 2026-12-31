"use client";

import { formatOne, withPercent } from "@/lib/format";
import Logo from "../terminal/Logo";

export interface Slice { name: string; value: number; color: string; symbol?: string }

const SIZE = 240;
const RADIUS = 92;
const at = (turn: number, radius: number) => {
  const angle = turn * 2 * Math.PI - Math.PI / 2;
  return [SIZE / 2 + Math.cos(angle) * radius, SIZE / 2 + Math.sin(angle) * radius] as const;
};
export const share = (part: number) => withPercent(formatOne(part * 100));

/** Slices clockwise from the top, in the given order. The list next to it has the exact numbers. */
export default function Pie({ slices, active, onActive, label }: {
  slices: Slice[]; active: string | null; onActive: (name: string | null) => void; label: string;
}) {
  const total = slices.reduce((n, s) => n + s.value, 0);
  let turn = 0;
  const parts = slices.map((s) => {
    const part = s.value / total;
    const from = turn;
    turn += part;
    return { ...s, part, from, to: turn, middle: from + part / 2 };
  });
  const shown = parts.find((p) => p.name === active);
  return (
    <div className="relative mx-auto shrink-0" style={{ width: SIZE, height: SIZE }} onMouseLeave={() => onActive(null)}>
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label={`${label}: ${parts.map((p) => `${p.name} ${share(p.part)}`).join(", ")}`}>
        {parts.map((p) => {
          const [x1, y1] = at(p.from, RADIUS);
          const [x2, y2] = at(p.to, RADIUS);
          const look = {
            fill: p.color, stroke: "var(--solid-panel)", strokeWidth: 2, strokeLinejoin: "round" as const,
            className: `transition-opacity motion-reduce:transition-none ${shown && shown !== p ? "opacity-35" : ""}`,
            onMouseEnter: () => onActive(p.name), onClick: () => onActive(p.name),
          };
          // a full turn starts and ends at the same point, which would draw nothing
          return p.part > 0.9999
            ? <circle key={p.name} cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} {...look} />
            : <path key={p.name} d={`M${SIZE / 2} ${SIZE / 2}L${x1} ${y1}A${RADIUS} ${RADIUS} 0 ${p.part > 0.5 ? 1 : 0} 1 ${x2} ${y2}Z`} {...look} />;
        })}
        {parts.filter((p) => p.part >= 0.04).map((p) => {
          const [x, y] = at(p.middle, RADIUS + 14);
          return <text key={p.name} x={x} y={y} textAnchor="middle" dominantBaseline="central" className="fill-ink text-xs font-medium tabular-nums">{withPercent(Math.round(p.part * 100))}</text>;
        })}
      </svg>
      {parts.filter((p) => p.symbol && p.part >= 0.06).map((p) => {
        const [x, y] = at(p.middle, p.part > 0.9999 ? 0 : RADIUS * (p.part < 0.1 ? 0.8 : 0.68));
        return <span key={p.name} aria-hidden className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2" style={{ left: x, top: y }}><Logo symbol={p.symbol!} size={p.part < 0.1 ? 24 : 28} /></span>;
      })}
      {shown && (
        <div role="tooltip" className="pointer-events-none absolute left-1/2 top-1/2 z-10 max-w-52 -translate-x-1/2 -translate-y-1/2 truncate rounded-md bg-ink px-2.5 py-1.5 text-sm text-page">
          <span className="font-semibold">{shown.name}</span> <span className="tabular-nums">{share(shown.part)}</span>
        </div>
      )}
    </div>
  );
}
