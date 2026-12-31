"use client";

import { ReactNode, useCallback, useEffect, useRef, useState } from "react";
import {
  AreaSeries, BarSeries, CandlestickSeries, createChart, CrosshairMode, HistogramSeries, IChartApi, ISeriesApi,
  LineSeries, LineStyle, Logical, MouseEventParams, PriceScaleMode, SeriesType, Time,
} from "lightweight-charts";
import { Candle, ChartModel, DOWN, ModelLine, UP } from "@/lib/chartModel";
import { Drawing, Grab, Point, pointsNeeded, Tool, XY } from "@/lib/drawings";
import { formatPrice } from "@/lib/format";
import { newId } from "@/lib/script";
import { DrawingLayer } from "./DrawingLayer";

export type ChartStyle = "candles" | "bars" | "line" | "area";
export type Range = "1M" | "3M" | "6M" | "YTD" | "1Y" | "3Y" | "5Y" | "All";
export const RANGES: Range[] = ["1M", "3M", "6M", "YTD", "1Y", "3Y", "5Y", "All"];

const EMPTY_SPACE = 6; // candles of free space at the right

interface Props {
  model: ChartModel;
  style: ChartStyle;
  log: boolean;
  hidden: Set<string>;
  highlighted: string | null;
  /** nonce makes choosing the same range again work */
  range: { value: Range; nonce: number };
  tool: Tool;
  drawingColor: string;
  drawings: Drawing[];
  selected: string | null;
  onDrawings: (drawings: Drawing[]) => void;
  onSelect: (id: string | null) => void;
  onToolDone: () => void;
  /** Legend of one pane; `time` is the date under the crosshair */
  legend: (pane: number, time: string | null) => ReactNode;
}

const allTimes = (lines: ModelLine[]) =>
  [...new Set(lines.flatMap((l) => l.candles.map((c) => c.time)))].sort();

function rangeStart(range: Range, last: string): string {
  const d = new Date(`${last}T00:00:00Z`);
  if (range === "YTD") return `${d.getUTCFullYear()}-01-01`;
  const months = { "1M": 1, "3M": 3, "6M": 6, "1Y": 12, "3Y": 36, "5Y": 60, All: 0 }[range];
  if (months === 0) return "";
  d.setUTCMonth(d.getUTCMonth() - months);
  return d.toISOString().slice(0, 10);
}

function addSeries(chart: IChartApi, line: ModelLine, pane: number, style: ChartStyle): ISeriesApi<SeriesType> {
  const last = line.candles.at(-1)?.close ?? 100;
  const small = Math.abs(last) < 1;
  const common = { priceFormat: { type: "custom" as const, formatter: formatPrice, minMove: small ? 0.0001 : 0.01 } };
  const plain = { ...common, priceLineVisible: false, lastValueVisible: line.kind === "line" && line.color !== "#5d6475", crosshairMarkerRadius: 3 };
  const closes = line.candles.map((c) => ({ time: c.time, value: c.close }));

  if (line.kind === "volume") {
    const series = chart.addSeries(HistogramSeries, {
      priceScaleId: "volume", priceFormat: { type: "volume" }, lastValueVisible: false, priceLineVisible: false,
    }, pane);
    series.priceScale().applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } });
    series.setData(line.volumes!.map((v) => ({ time: v.time, value: v.value, color: `${v.up ? UP : DOWN}66` })));
    return series;
  }
  if (line.kind === "histogram") {
    const series = chart.addSeries(HistogramSeries, { ...common, priceLineVisible: false, lastValueVisible: false }, pane);
    series.setData(closes.map((c) => ({ ...c, color: `${c.value >= 0 ? UP : DOWN}99` })));
    return series;
  }
  if (line.kind === "price" && style === "candles") {
    const series = chart.addSeries(CandlestickSeries, {
      ...common, upColor: UP, downColor: DOWN, wickUpColor: UP, wickDownColor: DOWN, borderVisible: false,
    }, pane);
    series.setData(line.candles);
    return series;
  }
  if (line.kind === "price" && style === "bars") {
    const series = chart.addSeries(BarSeries, { ...common, upColor: UP, downColor: DOWN }, pane);
    series.setData(line.candles);
    return series;
  }
  if (line.kind === "price" && style === "area") {
    const series = chart.addSeries(AreaSeries, {
      ...common, lineColor: line.color, lineWidth: 2, topColor: `${line.color}55`, bottomColor: `${line.color}05`,
    }, pane);
    series.setData(closes);
    return series;
  }
  const series = chart.addSeries(LineSeries, { ...plain, color: line.color, lineWidth: line.kind === "thin" ? 1 : 2 }, pane);
  series.setData(closes);
  return series;
}

export default function PriceChart(props: Props) {
  const { model, style, log, hidden, highlighted, range, tool, drawings, selected, legend } = props;
  const container = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef(new Map<string, { series: ISeriesApi<SeriesType>; line: ModelLine }>());
  const layer = useRef(new DrawingLayer());
  const times = useRef<string[]>([]);
  const shown = useRef({ key: "", nonce: -1 });
  /** Share of the height of each indicator panel */
  const paneShares = useRef(new Map<number, number>());
  const paneIds = useRef<number[]>([0]);
  const latest = useRef(props);
  latest.current = props;

  const [paneTops, setPaneTops] = useState<{ pane: number; top: number }[]>([{ pane: 0, top: 0 }]);
  const [hoverTime, setHoverTime] = useState<string | null>(null);

  const measurePanes = useCallback(() => {
    const chart = chartRef.current;
    if (!chart) return;
    let top = 0;
    const next = chart.panes().map((p, i) => {
      const entry = { pane: paneIds.current[i] ?? 0, top };
      top += p.getHeight() + 1;
      return entry;
    });
    setPaneTops((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next));
  }, []);

  // Create the chart once
  useEffect(() => {
    const chart = createChart(container.current!, {
      autoSize: true,
      layout: {
        background: { color: "#131722" },
        textColor: "#8d94a5",
        fontFamily: "system-ui, sans-serif",
        panes: { separatorColor: "#2a2f3e", separatorHoverColor: "#4c8dff55", enableResize: true },
      },
      grid: { vertLines: { color: "#1e2330" }, horzLines: { color: "#1e2330" } },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: { color: "#8d94a5", labelBackgroundColor: "#2a2f3e" },
        horzLine: { color: "#8d94a5", labelBackgroundColor: "#2a2f3e" },
      },
      rightPriceScale: { borderColor: "#2a2f3e" },
      timeScale: { borderColor: "#2a2f3e", minBarSpacing: 0.2 },
      localization: { dateFormat: "dd MMM yyyy" },
    });
    chartRef.current = chart;
    chart.subscribeCrosshairMove((p: MouseEventParams) => {
      setHoverTime((p.time as string | undefined) ?? null);
      measurePanes();
    });
    const observer = new ResizeObserver(() => requestAnimationFrame(measurePanes));
    observer.observe(container.current!);
    // Remember panel sizes after a separator was dragged
    const resized = () => requestAnimationFrame(() => {
      const heights = chart.panes().map((p) => p.getHeight());
      const total = heights.reduce((a, b) => a + b, 0);
      if (total > 0) heights.forEach((h, i) => i > 0 && paneShares.current.set(paneIds.current[i], h / total));
      measurePanes();
    });
    const el = container.current!;
    el.addEventListener("pointerup", resized);
    const map = seriesRef.current;
    return () => {
      observer.disconnect();
      el.removeEventListener("pointerup", resized);
      chart.remove();
      chartRef.current = null;
      map.clear();
      shown.current = { key: "", nonce: -1 };
    };
  }, [measurePanes]);

  // Redraw the series, keeping the visible dates and panel sizes when only details changed
  useEffect(() => {
    const chart = chartRef.current!;
    const sameChart = shown.current.key === model.key;
    const visible = chart.timeScale().getVisibleLogicalRange();
    const oldTimes = times.current;

    // The price goes last, so that its pane and scale stay in place
    for (const { series, line } of [...seriesRef.current.values()].reverse()) {
      if (line.kind === "price") series.detachPrimitive(layer.current);
      chart.removeSeries(series);
    }
    seriesRef.current.clear();

    const visibleLines = model.lines
      .filter((l) => !hidden.has(l.indicator ?? l.id))
      .sort((a, b) => a.pane - b.pane); // panes are created in this order
    const panels = [...new Set(model.lines.map((l) => l.pane))].filter((p) => p > 0).sort((a, b) => a - b);
    // hidden indicators give up their panel
    paneIds.current = [0, ...panels.filter((p) => visibleLines.some((l) => l.pane === p))];

    for (const line of visibleLines) {
      const series = addSeries(chart, line, paneIds.current.indexOf(line.pane), style);
      seriesRef.current.set(line.id, { series, line });
    }
    for (const pane of paneIds.current.slice(1)) {
      const first = [...seriesRef.current.values()].find((s) => s.line.pane === pane && s.line.guides);
      first?.line.guides?.forEach((price) =>
        first.series.createPriceLine({
          price, color: "#5d6475", lineWidth: 1, axisLabelVisible: false,
          lineStyle: price === 50 ? LineStyle.Dotted : LineStyle.Dashed,
        })
      );
    }

    times.current = allTimes(visibleLines);
    layer.current.setTimes(times.current);
    const price = [...seriesRef.current.values()].find((s) => s.line.kind === "price");
    price?.series.attachPrimitive(layer.current);

    // The price keeps at least 40% of the height
    const shares = paneIds.current.slice(1).map((pane) => paneShares.current.get(pane) ?? 0.2);
    const sum = shares.reduce((a, b) => a + b, 0);
    const fit = Math.min(1, 0.6 / (sum || 1));
    chart.panes().forEach((p, i) => p.setStretchFactor(i === 0 ? 1 - sum * fit : shares[i - 1] * fit));

    if (sameChart && visible && oldTimes.length > 0) {
      // Dates can be added at the front, for example by a comparison with a longer history
      const from = oldTimes[Math.max(0, Math.min(oldTimes.length - 1, Math.round(visible.from)))];
      const shift = times.current.indexOf(from) - oldTimes.indexOf(from);
      const offset = times.current.includes(from) ? shift : 0;
      chart.timeScale().setVisibleLogicalRange({ from: visible.from + offset, to: visible.to + offset });
    }
    requestAnimationFrame(measurePanes);
  }, [model, hidden, style, measurePanes]);

  // Zoom to the chosen range for a new chart, or when a range is clicked
  useEffect(() => {
    if (times.current.length === 0) return;
    if (shown.current.key === model.key && shown.current.nonce === range.nonce) return;
    shown.current = { key: model.key, nonce: range.nonce };
    const all = times.current;
    const start = rangeStart(range.value, all[all.length - 1]);
    const from = Math.max(0, all.findIndex((t) => t >= start));
    // always show a few candles, also for a month of monthly ones
    const first = Math.min(from, Math.max(0, all.length - 12));
    chartRef.current!.timeScale().setVisibleLogicalRange({ from: first as Logical, to: all.length - 1 + EMPTY_SPACE });
    chartRef.current!.priceScale("right").applyOptions({ autoScale: true });
  }, [model, range]);

  useEffect(() => {
    const chart = chartRef.current!;
    const main = model.percent ? PriceScaleMode.Percentage : log ? PriceScaleMode.Logarithmic : PriceScaleMode.Normal;
    chart.panes().forEach((_, i) => chart.priceScale("right", i).applyOptions({ mode: i === 0 ? main : PriceScaleMode.Normal }));
  }, [model, log, hidden, style]);

  useEffect(() => {
    for (const { series, line } of seriesRef.current.values()) {
      if (line.kind !== "line") continue;
      const active = line.id === highlighted;
      series.applyOptions({ lineWidth: active ? 4 : 2, color: active && line.color === "#5d6475" ? "#ffffff" : line.color });
    }
  }, [highlighted, model, hidden, style]);

  // ---- drawing with the pointer
  const draft = useRef<Drawing | null>(null);
  const [measured, setMeasured] = useState<Drawing | null>(null);

  useEffect(() => {
    layer.current.update([...drawings, ...(measured ? [measured] : [])], selected);
  }, [drawings, measured, selected, model, hidden, style]);

  useEffect(() => {
    draft.current = null;
    setMeasured(null);
    layer.current.update(latest.current.drawings, latest.current.selected);
    container.current!.style.cursor = tool === "cursor" ? "" : "crosshair";
    const free = tool === "cursor";
    chartRef.current!.applyOptions({ handleScroll: free, handleScale: free });
  }, [tool, model.key]);

  useEffect(() => {
    const el = container.current!;
    let start: XY = { x: 0, y: 0 };
    let drag: { grab: Grab; from: XY; original: Drawing } | null = null;
    let moved: Drawing | null = null;

    const setFree = (free: boolean) => chartRef.current?.applyOptions({ handleScroll: free, handleScale: free });
    const position = (e: PointerEvent): XY => {
      const box = el.getBoundingClientRect();
      return { x: e.clientX - box.left, y: e.clientY - box.top };
    };
    const paneSize = () => chartRef.current!.paneSize(0);
    const inside = (p: XY) => p.x >= 0 && p.y >= 0 && p.x < paneSize().width && p.y < paneSize().height;
    const show = (extra: Drawing | null, without?: string) => {
      const base = latest.current.drawings.filter((d) => d.id !== without);
      layer.current.update(extra ? [...base, extra] : base, latest.current.selected);
    };
    const finish = (drawing: Drawing) => {
      draft.current = null;
      if (drawing.type === "measure") setMeasured(drawing);
      else {
        latest.current.onDrawings([...latest.current.drawings, drawing]);
        latest.current.onSelect(drawing.id);
        latest.current.onToolDone();
      }
    };

    const down = (e: PointerEvent) => {
      const { tool, drawingColor } = latest.current;
      const at = position(e);
      if (e.button !== 0 || !inside(at)) return;
      start = at;

      if (tool === "cursor") {
        const grab = layer.current.find(at, paneSize().width, e.pointerType === "touch" ? 14 : 6);
        latest.current.onSelect(grab?.id ?? null);
        const original = grab && latest.current.drawings.find((d) => d.id === grab.id);
        if (!grab || !original) return;
        setFree(false);
        drag = { grab, from: at, original };
        el.setPointerCapture(e.pointerId);
        return;
      }

      const point = layer.current.toPoint(at);
      if (!point) return;
      if (draft.current) {
        finish({ ...draft.current, points: [draft.current.points[0], point] });
        return;
      }
      setMeasured(null);
      const drawing: Drawing = { id: newId(), type: tool, points: [point], color: drawingColor };
      if (pointsNeeded(tool) === 1) finish(tool === "text" ? { ...drawing, text: "" } : drawing);
      else {
        draft.current = { ...drawing, points: [point, point] };
        show(draft.current);
      }
    };

    const move = (e: PointerEvent) => {
      const at = position(e);
      if (draft.current) {
        const point = layer.current.toPoint(at);
        if (point) {
          draft.current = { ...draft.current, points: [draft.current.points[0], point] };
          show(draft.current);
        }
        return;
      }
      if (drag) {
        const { grab, from, original } = drag;
        const points = original.points.map((p, i): Point => {
          if (grab.handle === i) return layer.current.toPoint(at) ?? p;
          if (grab.handle !== null) return p;
          const xy = layer.current.toXY(p);
          return (xy && layer.current.toPoint({ x: xy.x + at.x - from.x, y: xy.y + at.y - from.y })) ?? p;
        });
        moved = { ...original, points };
        show(moved, original.id);
        return;
      }
      if (latest.current.tool === "cursor" && e.pointerType === "mouse") {
        const grab = inside(at) && layer.current.find(at, paneSize().width, 6);
        el.style.cursor = grab ? (grab.handle === null ? "move" : "pointer") : "";
      }
    };

    const up = (e: PointerEvent) => {
      const at = position(e);
      // Drawn in one drag; a plain click waits for the second click
      if (draft.current && Math.hypot(at.x - start.x, at.y - start.y) > 8) finish(draft.current);
      if (drag) {
        setFree(true);
        if (moved) latest.current.onDrawings(latest.current.drawings.map((d) => (d.id === moved!.id ? moved! : d)));
        drag = moved = null;
      }
    };

    el.addEventListener("pointerdown", down, true);
    el.addEventListener("pointermove", move, true);
    el.addEventListener("pointerup", up, true);
    el.addEventListener("pointercancel", up, true);
    return () => {
      el.removeEventListener("pointerdown", down, true);
      el.removeEventListener("pointermove", move, true);
      el.removeEventListener("pointerup", up, true);
      el.removeEventListener("pointercancel", up, true);
    };
  }, []);

  return (
    <div className="absolute inset-0">
      <div ref={container} className={`absolute inset-0 ${tool === "cursor" ? "" : "touch-none"}`} />
      {paneTops.map(({ pane, top }) => (
        <div key={pane} className="pointer-events-none absolute left-2 right-20 z-10" style={{ top: top + 6 }}>
          {legend(pane, hoverTime)}
        </div>
      ))}
    </div>
  );
}

/** Candle at a date (or the last one), and the close before it */
export function candleAt(candles: Candle[], time: string | null): { candle: Candle; previous: Candle | undefined } | null {
  if (candles.length === 0) return null;
  let i = candles.length - 1;
  if (time) {
    i = candles.findIndex((c) => c.time === time);
    if (i < 0) return null;
  }
  return { candle: candles[i], previous: candles[i - 1] };
}
