"use client";

import { t } from "@/lib/language";
import { PointerEvent, useEffect, useMemo, useRef, useState } from "react";
import { IChartApi, Logical } from "lightweight-charts";

const MIN_CANDLES = 10;
const HEIGHT = 40;

/** The whole history in a strip, with a window over the part that the chart shows */
export default function Overview({ chart, closes, onDone }: {
  chart: IChartApi;
  closes: { time: string; close: number | null }[];
  onDone: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [view, setView] = useState({ from: 0, to: 1 });
  const drag = useRef<{ x: number; part: "from" | "to" | "both"; from: number; to: number } | null>(null);
  const count = Math.max(2, closes.length);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const scale = chart.timeScale();
    const update = () => {
      const range = scale.getVisibleLogicalRange();
      if (range) setView({ from: range.from, to: range.to });
    };
    update();
    scale.subscribeVisibleLogicalRangeChange(update);
    return () => scale.unsubscribeVisibleLogicalRangeChange(update);
  }, [chart, closes]);

  const { path, years } = useMemo(() => {
    const step = Math.max(1, Math.floor(count / 400));
    const points = closes.map((c, i) => ({ i, close: c.close })).filter((p) => p.close !== null && (p.i % step === 0 || p.i === count - 1));
    const values = points.map((p) => p.close!);
    const low = Math.min(...values);
    const size = Math.max(...values) - low || 1;
    const line = points.map((p) => `${((p.i / (count - 1)) * 1000).toFixed(1)},${(HEIGHT - 3 - ((p.close! - low) / size) * (HEIGHT - 8)).toFixed(1)}`);
    return {
      path: line.length > 1 ? `M${line.join("L")}` : "",
      years: closes.flatMap((c, i) => (i > 0 && c.time.slice(0, 4) !== closes[i - 1].time.slice(0, 4) ? [{ year: c.time.slice(0, 4), at: i / (count - 1) }] : [])),
    };
  }, [closes, count]);

  const toX = (logical: number) => Math.max(0, Math.min(1, logical / (count - 1))) * width;
  const left = toX(view.from);
  const right = Math.max(left + 6, toX(view.to));
  const everyYear = Math.max(1, Math.ceil((years.length * 44) / Math.max(1, width)));

  const show = (from: number, to: number) => chart.timeScale().setVisibleLogicalRange({ from: from as Logical, to: to as Logical });

  const down = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const x = e.clientX - box.current!.getBoundingClientRect().left;
    const slop = e.pointerType === "touch" ? 16 : 8;
    let { from, to } = view;
    let part: "from" | "to" | "both" = "both";
    if (Math.abs(x - left) < slop) part = "from";
    else if (Math.abs(x - right) < slop) part = "to";
    else if (x < left || x > right) {
      const move = (x / width) * (count - 1) - (from + to) / 2;
      from += move;
      to += move;
      show(from, to);
    }
    drag.current = { x, part, from, to };
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    const by = ((e.clientX - box.current!.getBoundingClientRect().left - d.x) / width) * (count - 1);
    if (d.part === "both") show(d.from + by, d.to + by);
    if (d.part === "from") show(Math.min(d.from + by, d.to - MIN_CANDLES), d.to);
    if (d.part === "to") show(d.from, Math.max(d.to + by, d.from + MIN_CANDLES));
  };
  const up = () => {
    if (drag.current) onDone();
    drag.current = null;
  };

  return (
    <div
      ref={box}
      role="slider"
      tabIndex={0}
      aria-label={t("Visible dates. Drag to move, drag an edge to zoom.")}
      aria-valuemin={0}
      aria-valuemax={count - 1}
      aria-valuenow={Math.round(Math.max(0, view.from))}
      aria-valuetext={`${closes[Math.max(0, Math.round(view.from))]?.time ?? ""} – ${closes[Math.min(closes.length - 1, Math.round(view.to))]?.time ?? ""}`}
      className="relative h-full min-w-0 flex-1 cursor-grab touch-none select-none overflow-hidden rounded-md bg-raised active:cursor-grabbing"
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
      onKeyDown={(e) => {
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
        const by = ((view.to - view.from) / 8) * (e.key === "ArrowLeft" ? -1 : 1);
        show(view.from + by, view.to + by);
        onDone();
      }}
    >
      <svg viewBox={`0 0 1000 ${HEIGHT}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden>
        <path d={path} fill="none" className="stroke-muted" strokeWidth={1.25} vectorEffect="non-scaling-stroke" />
      </svg>
      {years.filter((_, i) => i % everyYear === 0).map((y) => (
        <span key={y.year} className="pointer-events-none absolute top-0.5 pl-1 text-[10px] leading-none text-muted" style={{ left: `${y.at * 100}%` }}>{y.year}</span>
      ))}
      <div className="pointer-events-none absolute inset-y-0 left-0 bg-panel/65" style={{ width: left }} />
      <div className="pointer-events-none absolute inset-y-0 right-0 bg-panel/65" style={{ left: right }} />
      <div className="absolute inset-y-0 rounded-md border-2 border-accent" style={{ left, width: right - left }}>
        <span className="absolute -left-1 inset-y-0 w-2 cursor-ew-resize" />
        <span className="absolute -right-1 inset-y-0 w-2 cursor-ew-resize" />
      </div>
    </div>
  );
}
