"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AreaSeries, createChart, CrosshairMode, IChartApi, LineSeries, LineStyle, LineType } from "lightweight-charts";
import { chartLocale, formatDate } from "@/lib/format";
import { Theme } from "@/lib/theme";

export interface Line { name: string; color: string; values: number[]; look: "area" | "line" | "steps" }

/** Lines over the days of a portfolio, always all of them */
export default function PerformanceChart({ dates, lines, format, theme, label }: {
  dates: string[]; lines: Line[]; format: (v: number) => string; theme: Theme; label: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const chart = useRef<IChartApi | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const at = useMemo(() => (hovered ? dates.indexOf(hovered) : -1), [hovered, dates]);
  const shown = at < 0 ? dates.length - 1 : at;

  useEffect(() => {
    const c = createChart(box.current!, {
      autoSize: true, handleScroll: false, handleScale: false,
      layout: { fontFamily: "'Geist Variable', system-ui, sans-serif", attributionLogo: false, background: { color: "transparent" } },
      grid: { vertLines: { visible: false } },
      crosshair: { mode: CrosshairMode.Magnet, horzLine: { visible: false, labelVisible: false } },
      rightPriceScale: { borderVisible: false }, timeScale: { borderVisible: false, minBarSpacing: 0.001 },
      localization: chartLocale(),
    });
    chart.current = c;
    c.subscribeCrosshairMove((p) => setHovered((p.time as string | undefined) ?? null));
    const observer = new ResizeObserver(() => requestAnimationFrame(() => chart.current?.timeScale().fitContent()));
    observer.observe(box.current!);
    return () => { observer.disconnect(); chart.current = null; c.remove(); };
  }, []);

  useEffect(() => {
    const c = chart.current!;
    c.applyOptions({
      layout: { textColor: theme.muted }, grid: { horzLines: { color: theme.chart.grid } },
      crosshair: { vertLine: { color: theme.muted, labelBackgroundColor: theme.ink } },
    });
    const series = lines.map((line) => {
      const common = {
        priceFormat: { type: "custom" as const, formatter: (v: number) => format(v).replace(/[.,]00(?=\s?[%€]?$)/, ""), minMove: 0.01 },
        priceLineVisible: false, lastValueVisible: false, crosshairMarkerRadius: 4, lineWidth: 2 as const,
      };
      const s = line.look === "area"
        ? c.addSeries(AreaSeries, { ...common, lineColor: line.color, topColor: `${line.color}26`, bottomColor: `${line.color}03` })
        : c.addSeries(LineSeries, { ...common, color: line.color, ...(line.look === "steps" ? { lineType: LineType.WithSteps, lineStyle: LineStyle.Dashed } : {}) });
      s.setData(dates.map((time, i) => ({ time, value: line.values[i] })));
      return s;
    });
    c.timeScale().fitContent();
    return () => { if (chart.current) series.forEach((s) => c.removeSeries(s)); };
  }, [dates, lines, format, theme]);

  return (
    <>
      <div className="flex min-h-6 flex-wrap items-center gap-x-4 gap-y-1 text-sm tabular-nums">
        <span className="font-semibold">{formatDate(dates[shown])}</span>
        {lines.map((l) => (
          <span key={l.name} className="flex items-center gap-1.5">
            <span aria-hidden className={`w-4 border-t-2 ${l.look === "steps" ? "border-dashed" : ""}`} style={{ borderColor: l.color }} />
            <span className="text-muted">{l.name}</span> {format(l.values[shown])}
          </span>
        ))}
      </div>
      {/* grows with the box it is in; the chart is laid over it, so its own size never keeps the box tall */}
      <div className="relative mt-2 min-h-64 flex-1 md:min-h-72"><div ref={box} role="img" aria-label={label} className="absolute inset-0" /></div>
    </>
  );
}
