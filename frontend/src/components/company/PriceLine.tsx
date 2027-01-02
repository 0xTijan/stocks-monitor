"use client";

import { PointerEvent, useEffect, useMemo, useRef, useState } from "react";
import { loadCloses, Reported } from "@/lib/api";
import { changeColor, formatDate, formatPercent, formatPrice, perUnit, withEuro } from "@/lib/format";
import { dayOfArticle, NewsDays, NewsTitle } from "@/lib/articles";
import type { YearNumbers } from "@/lib/fundamentals";
import { isMetal } from "@/lib/metals";
import { t, Text } from "@/lib/language";
import type { Theme } from "@/lib/theme";
import { daysOf, titlesText } from "../chart/NewsMarks";

type Span = "1Y" | "3Y" | "5Y" | "All";
const SPANS: [Span, number][] = [["1Y", 1], ["3Y", 3], ["5Y", 5], ["All", 100]];
interface Mark { kind: "dividends" | "results" | "news"; day: string; text: string; news?: NewsTitle }
interface Group { kind: Mark["kind"]; x: number; marks: Mark[] }

const RIGHT = 56; // for the prices
const TOP = 10;
const MARK = 16;
/** Rows of marks, and the years below them */
const MARKS: Record<Mark["kind"], number> = { dividends: 12, results: 32, news: 52 };
const KINDS = ["dividends", "results", "news"] as const;
const NO_NEWS: NewsTitle[] = [];
const time = (day: string) => Date.parse(`${day}T00:00:00Z`);

/** Round prices for the lines across: 1, 2 or 5 and zeros */
function steps(low: number, high: number): number[] {
  const rough = (high - low || high || 1) / 4;
  const unit = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 5, 10].map((n) => n * unit).find((s) => s >= rough)!;
  return Array.from({ length: 6 }, (_, i) => (Math.ceil(low / step) + i) * step).filter((v) => v <= high);
}

/** What a mark says, one line for each */
const textOf = ({ kind, marks }: Group) => (kind === "news" ? titlesText(marks.map((m) => m.news!).reverse()) : marks.map((m) => `${formatDate(m.day)}: ${m.text}`).join("\n"));

/** The price over the years as one line. Dividends, yearly reports and news are marked below it. */
export default function PriceLine({ symbol, theme, refresh, reported, years, news = NO_NEWS, tall, onMark }: {
  symbol: string; theme: Theme; refresh: number; reported?: Reported; years?: YearNumbers[]; news?: NewsTitle[]; tall?: boolean; /** Opens the page with the numbers */ onMark?: (kind: Mark["kind"], days?: NewsDays) => void;
}) {
  const [closes, setCloses] = useState<[string, number][] | null>(null);
  const [failed, setFailed] = useState(false);
  const [span, setSpan] = useState<Span>("5Y");
  const [width, setWidth] = useState(0);
  const [at, setAt] = useState<number | null>(null);
  const [open, setOpen] = useState<Group | null>(null);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let active = true;
    loadCloses(symbol).then((c) => { if (active) { setCloses(c); setFailed(false); } }, () => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [symbol, refresh]);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, []);

  const shown = useMemo(() => {
    if (!closes?.length) return [];
    const last = closes.at(-1)![0];
    const from = `${Number(last.slice(0, 4)) - SPANS.find(([s]) => s === span)![1]}${last.slice(4)}`;
    return closes.filter(([day]) => day >= from);
  }, [closes, span]);

  const marks = useMemo((): Mark[] => {
    const written = news.map((n): Mark => ({ kind: "news", day: dayOfArticle(n), text: n.title, news: n }));
    if (!reported) return written;
    // one report: the day of the statement, or that of the earnings per share when there is none
    const reports = new Map<number, { day: string; eps?: number }>(reported.results.map((r) => [r.year, { day: r.published, eps: r.now }]));
    for (const y of years ?? []) if (y.published) reports.set(y.year, { ...reports.get(y.year), day: y.published });
    return [
      ...reported.dividends.map((d): Mark => ({ kind: "dividends", day: d.ex, text: t("Dividend {amount}", { amount: withEuro(formatPrice(d.now)) }) })),
      ...[...reports].map(([year, { day, eps }]): Mark => ({ kind: "results", day, text: eps === undefined ? t("Report of {year}", { year }) : t("Report of {year}: {amount} a share", { year, amount: withEuro(formatPrice(eps)).replace("€−", "−€") }) })),
      ...written,
    ];
  }, [reported, years, news]);

  const plotHeight = tall ? 300 : 170;
  const hasMarks = marks.length > 0;
  const height = TOP + plotHeight + (news.length > 0 ? 66 : hasMarks ? 46 : 0) + 20;
  const plot = useMemo(() => {
    const inner = width - RIGHT;
    if (shown.length < 2 || inner < 80) return null;
    const [start, end] = [time(shown[0][0]), time(shown.at(-1)![0])];
    const values = shown.map(([, v]) => v);
    const [min, max] = [Math.min(...values), Math.max(...values)];
    const room = (max - min || max) * 0.06;
    const [low, high] = [Math.max(0, min - room), max + room];
    const toX = (day: string) => ((time(day) - start) / (end - start)) * inner;
    const toY = (v: number) => TOP + (1 - (v - low) / (high - low)) * plotHeight;
    const points = shown.map(([day, v]) => [toX(day), toY(v)] as const);
    // as many points as there are pixels are enough
    const every = Math.max(1, Math.floor(points.length / inner));
    const path = points.filter((_, i) => i % every === 0 || i === points.length - 1).map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join("L");
    const groups: Group[] = [];
    for (const kind of KINDS) {
      for (const m of marks.filter((x) => x.kind === kind && x.day >= shown[0][0] && (x.kind === "news" || x.day <= shown.at(-1)![0])).sort((a, b) => (a.day < b.day ? -1 : 1))) {
        const x = Math.max(MARK / 2, Math.min(inner - MARK / 2, toX(m.day)));
        const last = groups.at(-1);
        if (last?.kind === kind && x - last.x < MARK + 2) last.marks.push(m);
        else groups.push({ kind, x, marks: [m] });
      }
    }
    const first = Number(shown[0][0].slice(0, 4));
    const last = Number(shown.at(-1)![0].slice(0, 4));
    const few = Math.max(1, Math.ceil((last - first) / (inner / 48)));
    const ticks = Array.from({ length: last - first }, (_, i) => first + 1 + i).filter((y) => (last - y) % few === 0).map((y) => ({ y, x: toX(`${y}-01-01`) })).filter(({ x }) => x > 14 && x < inner - 10);
    return { inner, points, path, toY, lines: steps(low, high), groups, ticks };
  }, [shown, marks, width, plotHeight]);

  const move = (e: PointerEvent<SVGSVGElement>) => {
    if (!plot) return;
    const x = e.clientX - e.currentTarget.getBoundingClientRect().left;
    let [low, high] = [0, plot.points.length - 1];
    while (high - low > 1) { const middle = (low + high) >> 1; if (plot.points[middle][0] < x) low = middle; else high = middle; }
    setAt(x - plot.points[low][0] < plot.points[high][0] - x ? low : high);
  };
  const point = at !== null ? shown[at] : undefined;
  const [end] = shown.slice(-1);
  const change = shown.length > 1 ? ((point ?? end)[1] / shown[0][1] - 1) * 100 : null;
  const color = theme.accent;
  const row = (kind: Mark["kind"]) => TOP + plotHeight + MARKS[kind];
  const names: Record<Mark["kind"], [Text, Text]> = { dividends: ["D", "Dividend"], results: ["R", "Yearly report"], news: ["N", "News"] };

  return (
    <section aria-label={t("Price")}>
      <div className="mb-1 flex flex-wrap items-center gap-x-3 gap-y-1">
        <h3 className="font-display text-base font-semibold">{t("Price")}</h3>
        <p className="min-w-0 text-sm tabular-nums" aria-live="off">
          {(point ?? end) && <><span className="text-muted">{formatDate((point ?? end)[0])}</span> {formatPrice((point ?? end)[1])}{isMetal(symbol) ? perUnit(symbol) : ""}{" "}</>}
          {change !== null && <span className={changeColor(change)} title={t("Since the start of the line")}>{formatPercent(change)}</span>}
        </p>
        <div role="group" aria-label={t("Visible dates")} className="ml-auto flex">
          {SPANS.map(([s]) => (
            <button key={s} type="button" aria-pressed={s === span} onClick={() => { setSpan(s); setAt(null); setOpen(null); }}
              className={`h-8 rounded-full px-2.5 text-xs hover:bg-ink/8 ${s === span ? "bg-selected font-semibold" : "text-muted"}`}>{t(s)}</button>
          ))}
        </div>
      </div>
      <div ref={box} className="relative" style={{ height: (closes && shown.length < 2) || (failed && !closes) ? undefined : height }}>
        {failed && !closes && <p className="text-down">{t("Could not reach the backend. Is the app still running?")}</p>}
        {closes && shown.length < 2 && <p className="text-muted">{t("There are no prices to show.")}</p>}
        {plot && (
          <>
            <svg width={width} height={height} role="img" className="block touch-pan-y" onPointerMove={move} onPointerDown={move} onPointerLeave={() => setAt(null)}
              aria-label={t("Price from {from} to {until}: {change}", { from: formatDate(shown[0][0]), until: formatDate(end[0]), change: formatPercent((end[1] / shown[0][1] - 1) * 100) })}>
              {plot.lines.map((v) => (
                <g key={v}>
                  <path d={`M0 ${plot.toY(v)}H${plot.inner}`} stroke={theme.chart.grid} />
                  <text x={plot.inner + 8} y={plot.toY(v) + 4} className="fill-muted text-xs tabular-nums">{formatPrice(v).replace(/[.,]00$/, "")}</text>
                </g>
              ))}
              {plot.ticks.map(({ y, x }) => <text key={y} x={x} y={height - 4} textAnchor="middle" className="fill-muted text-xs tabular-nums">{y}</text>)}
              {open && <path d={`M${open.x} ${TOP}V${row(open.kind)}`} className="stroke-muted" strokeDasharray="2 3" />}
              <path d={`M0,${TOP + plotHeight}L${plot.path}L${plot.inner},${TOP + plotHeight}Z`} fill={color} opacity={0.08} />
              <path d={`M${plot.path}`} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" />
              {at !== null && plot.points[at] && (
                <>
                  <path d={`M${plot.points[at][0]} ${TOP}V${TOP + plotHeight}`} className="stroke-muted" />
                  <circle cx={plot.points[at][0]} cy={plot.points[at][1]} r={4.5} fill={color} stroke={theme.panel} strokeWidth={2} />
                </>
              )}
            </svg>
            {plot.groups.map((g) => {
              const text = textOf(g);
              return (
                <button key={`${g.kind}${g.marks[0].day}`} type="button" aria-label={text} onClick={() => onMark?.(g.kind, g.kind === "news" ? daysOf(g.marks.map((m) => m.news!)) : undefined)}
                  onPointerEnter={() => setOpen(g)} onPointerLeave={() => setOpen(null)} onFocus={() => setOpen(g)} onBlur={() => setOpen(null)}
                  className={`absolute flex items-center justify-center border border-muted bg-panel text-[0.625rem] font-semibold leading-none text-muted hover:border-accent hover:text-accent ${g.kind === "dividends" ? "rounded-full!" : "rounded-[3px]!"}`}
                  style={{ left: g.x - MARK / 2, top: row(g.kind) - MARK / 2, width: MARK, height: MARK }}>{t(names[g.kind][0])}</button>
              );
            })}
            {open && (
              <div role="tooltip" className="pointer-events-none absolute z-20 w-max max-w-64 -translate-x-1/2 whitespace-pre-line rounded-md bg-ink px-2.5 py-1.5 text-xs text-page"
                style={{ left: Math.max(100, Math.min(width - 100, open.x)), bottom: height - row(open.kind) + MARK / 2 + 6 }}>
                {textOf(open)}
              </div>
            )}
          </>
        )}
      </div>
      {plot && hasMarks && (
        <p className="mt-1 flex flex-wrap gap-x-4 text-xs text-muted">
          {KINDS.filter((k) => marks.some((m) => m.kind === k)).map((k) => <span key={k}><b className="font-semibold">{t(names[k][0])}</b> {t(names[k][1])}</span>)}
        </p>
      )}
    </section>
  );
}
