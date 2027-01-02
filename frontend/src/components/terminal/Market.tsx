"use client";

import { withPercent } from "@/lib/format";
import { capital, t } from "@/lib/language";
import { isMetal } from "@/lib/metals";
import { CSSProperties, Fragment, ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { Instrument } from "@/lib/api";
import { formatLens, lensName, Lens, Measure, measureLens } from "@/lib/market";
import Brand from "./Brand";
import Logo from "./Logo";
import { Icon, IconButton, Menu, MenuItem } from "./ui";

const SIZES = [48, 42, 36, 32, 28, 24, 20, 16];
const GAP = 3;
const MARGIN = 28;

interface Dot { symbol: string; x: number; row: number; value: number }

/** Places every company at its value; those that would overlap move to another row, or a little to the right */
function place(values: [string, number][], toX: (v: number) => number, width: number, height: number): { size: number; dots: Dot[] } {
  const sorted = values.map(([symbol, value]) => ({ symbol, value, x: toX(value) })).sort((a, b) => a.x - b.x);
  for (const size of SIZES) {
    const rows = Math.max(1, Math.floor(height / (size + GAP)));
    // middle row first, then alternately above and below
    const order = Array.from({ length: rows }, (_, i) => (i % 2 ? (i + 1) / 2 : -i / 2)).filter((r) => Math.abs(r) <= (rows - 1) / 2 + 0.5);
    const last = new Map<number, number>();
    const dots: Dot[] = [];
    for (const item of sorted) {
      const next = (r: number) => Math.max(item.x, (last.get(r) ?? -Infinity) + size + GAP);
      const row = order.reduce((best, r) => (next(r) < next(best) ? r : best));
      const x = next(row);
      const fits = x - item.x <= size * 0.8 && x <= width - size / 2;
      if (!fits && size !== SIZES[SIZES.length - 1]) break;
      last.set(row, x);
      dots.push({ ...item, x: Math.min(x, width - size / 2), row });
    }
    if (dots.length === sorted.length) {
      // with an even number of rows the middle lies between two of them
      const middle = (Math.max(...dots.map((d) => d.row), 0) + Math.min(...dots.map((d) => d.row), 0)) / 2;
      return { size, dots: dots.map((d) => ({ ...d, row: d.row - middle })) };
    }
  }
  return { size: SIZES[0], dots: [] };
}

const LABEL = 6.8; // width of a letter
const MIDDLE = 20; // room for half of the number in the middle

/**
 * Where the names of the marks below the line go: each under its own mark, or next to it when another name or the
 * number in the middle is in the way.
 */
function placeLabels(marks: { x: number; name: string }[], middle: number | null, width: number) {
  const row = (part: typeof marks, from: number, to: number) => {
    const half = part.map((m) => (m.name.length * LABEL) / 2 + 3);
    const at: number[] = [];
    part.forEach((m, i) => { at.push(Math.max(m.x, (i ? at[i - 1] + half[i - 1] : from) + half[i])); });
    for (let i = part.length - 1, end = to; i >= 0; end = at[i] - half[i], i--) at[i] = Math.min(at[i], end - half[i]);
    return { at, fits: !part.length || at[0] - half[0] >= from - 0.5 };
  };
  if (middle === null) return { at: row(marks, 0, width).at, showMiddle: true };
  const left = marks.filter((m) => m.x < middle);
  const [below, above] = [row(left, 0, middle - MIDDLE), row(marks.slice(left.length), middle + MIDDLE, width)];
  if (below.fits && above.fits) return { at: [...below.at, ...above.at], showMiddle: true };
  return { at: row(marks, 0, width).at, showMiddle: false };
}

const quantile = (sorted: number[], q: number) => sorted[Math.round((sorted.length - 1) * q)] ?? 0;

/** Every company of both exchanges on one line, in the order of a lens */
export default function Market({ instruments, lens, lenses, onlyCompanies, measures, values, loading, group, owned, current, open, height, onOpen, onLens, onMeasure, onPick, actions, className }: {
  instruments: Instrument[];
  lens: Lens;
  /** To choose from */
  lenses: Lens[];
  /** Without the indexes and gold */
  onlyCompanies: boolean;
  /** Made by the user */
  measures: Measure[];
  values: Map<string, number>;
  loading: boolean;
  /** Companies to keep in full color, with the name of their list */
  group: { name: string; symbols: Set<string> } | null;
  /** Companies in the portfolio get a small mark */
  owned: Set<string>;
  current: string;
  open: boolean;
  /** When changed by hand */
  height: number | undefined;
  onOpen: (open: boolean) => void;
  onLens: (id: string) => void;
  /** Opens the window of a measure, or a new one that starts with a calculation */
  onMeasure: (measure: Measure | undefined, code?: string) => void;
  onPick: (symbol: string) => void;
  actions: ReactNode;
  className: string;
}) {
  const field = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ width: 0, height: 0 });
  const [hovered, setHovered] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const observer = new ResizeObserver(([entry]) => setBox({ width: entry.contentRect.width, height: entry.contentRect.height }));
    observer.observe(field.current!);
    return () => observer.disconnect();
  }, [open]);

  const stocks = useMemo(() => instruments.filter((i) => i.kind === "stock"), [instruments]);
  const known = useMemo(() => stocks.flatMap((i): [string, number][] => (values.has(i.symbol) ? [[i.symbol, values.get(i.symbol)!]] : [])), [stocks, values]);

  const { size, dots, toX } = useMemo(() => {
    const sorted = known.map(([, v]) => v).sort((a, b) => a - b);
    let low = quantile(sorted, 0.04);
    let high = quantile(sorted, 0.96);
    if (lens.middle !== undefined) {
      // same distance on both sides, so the balance of the market is visible
      const reach = Math.max(high - lens.middle, lens.middle - low) || 1;
      low = lens.middle - reach;
      high = lens.middle + reach;
    }
    const margin = MARGIN;
    // the few extremes wait at the edge instead of squeezing everyone else together
    const toX = (v: number) => margin + Math.max(0, Math.min(1, (lens.lowFirst ? high - v : v - low) / (high - low || 1))) * Math.max(0, box.width - 2 * margin);
    return { ...(box.width ? place(known, toX, box.width, box.height - 26) : { size: SIZES[0], dots: [] }), toX };
  }, [known, lens, box]);

  const middleX = lens.middle === undefined ? null : toX(lens.middle);
  const mine = measures.find((m) => lens.id === `own:${m.id}`);
  const above = lens.middle === undefined ? 0 : known.filter(([, v]) => v > lens.middle!).length;
  const below = lens.middle === undefined ? 0 : known.filter(([, v]) => v < lens.middle!).length;
  // the words at both ends need the room of the marks
  const indexes = instruments.filter((i) => !onlyCompanies && !lens.ends && (["SBITOP", "CBX"].includes(i.symbol) || i.kind === "metal") && values.has(i.symbol))
    .map((i) => ({ ...i, name: isMetal(i.symbol) ? i.name : i.symbol, x: toX(values.get(i.symbol)!) })).sort((a, b) => a.x - b.x);
  const labels = placeLabels(indexes, middleX, box.width);
  const byName = new Map(instruments.map((i) => [i.symbol, i]));
  const tip = dots.find((d) => d.symbol === hovered);
  const center = (box.height - 26) / 2;

  return (
    <section aria-label={t("Market")} className={`surface shrink-0 flex-col ${open ? "h-[var(--height,13rem)] max-h-[60dvh] max-md:h-[var(--height,16rem)]" : ""} ${className}`}
      style={height === undefined ? undefined : { "--height": `${height}px` } as CSSProperties}>
      <div className="flex h-12 shrink-0 items-center gap-1 px-3 max-md:h-11 max-md:px-2">
        <Brand className="mr-4 max-w-56 shrink-0 max-md:hidden" />
        <h1 className="flex min-w-0 items-center font-display text-lg font-semibold">
          <span className="mr-1.5 hidden shrink-0 text-muted sm:block">{t("The market by")}</span>
          <Menu label={t("Order the market by")} plain button={<span className="flex min-w-0 items-center gap-1 word border-b-2 border-ink"><span className="truncate">{lensName(lens)}</span><Icon name="down" size={16} /></span>}>
            {(close) => (
              <>
                {lenses.map((l, n) => (
                  <Fragment key={l.id}>
                    {l.part && n > 0 && <p className="mt-1 border-t border-line px-3 pb-1 pt-2 text-xs font-normal text-muted">{t(l.part)}</p>}
                    <MenuItem active={l.id === lens.id} onClick={() => { onLens(l.id); close(); }}>{capital(lensName(l))}</MenuItem>
                  </Fragment>
                ))}
                <div className="mt-1 border-t border-line pt-1">
                  {measures.map((m) => <MenuItem key={m.id} active={m === mine} onClick={() => { onLens(measureLens(m).id); close(); }}>{m.name}</MenuItem>)}
                  {mine && <MenuItem onClick={() => { onMeasure(mine); close(); }}><Icon name="pencil" size={16} />{t("Change {name}", { name: mine.name })}</MenuItem>}
                  <MenuItem onClick={() => { onMeasure(undefined, lens.id.startsWith("= ") ? lens.script : undefined); close(); }}><Icon name="plus" size={16} />{t("New measure")}</MenuItem>
                </div>
              </>
            )}
          </Menu>
        </h1>
        {loading
          ? <span className="ml-3 text-sm text-muted">{t("Calculating…")}</span>
          : lens.middle !== undefined && known.length > 0 && (
            <p className="ml-3 hidden shrink-0 text-sm tabular-nums md:block">
              <span className={lens.lowFirst ? "text-down" : "text-up"}>{above} {t(lens.middle === 0 ? "up" : "above")}</span>
              <span className="text-muted">, </span>
              <span className={lens.lowFirst ? "text-up" : "text-down"}>{below} {t(lens.middle === 0 ? "down" : "below")}</span>
            </p>
          )}
        <div className="flex-1" />
        {actions}
        <IconButton icon={open ? "up" : "down"} label={open ? t("Fold the market") : t("Show the market")} className="max-md:hidden" onClick={() => onOpen(!open)} />
      </div>

      {open && (
        <div ref={field} className="relative min-h-0 flex-1" onMouseLeave={() => setHovered(null)}>
          {/* The scale: terracotta below the middle, blue above */}
          <div aria-hidden className="absolute inset-x-7 bottom-5 flex h-0.5">
            {middleX === null
              ? <span className="flex-1 bg-line" />
              : <><span className="bg-down" style={{ width: middleX - MARGIN }} /><span className="flex-1 bg-up" /></>}
          </div>
          {middleX !== null && (
            <>
              <span aria-hidden className="absolute bottom-5 top-0 w-px bg-line" style={{ left: middleX }} />
              {labels.showMiddle && <span aria-hidden className="absolute bottom-0 -translate-x-1/2 text-xs tabular-nums text-muted" style={{ left: middleX }}>{lens.unit === "number" ? lens.middle : withPercent(lens.middle!)}</span>}
            </>
          )}
          {lens.ends?.map((end, n) => <span key={end} className={`absolute bottom-0 text-xs text-muted ${n === 0 ? "left-7" : "right-7"}`}>{t(end)}</span>)}
          {indexes.map((i, n) => (
            <button key={i.symbol} type="button" onClick={() => onPick(i.symbol)} title={`${i.name} ${formatLens(values.get(i.symbol), lens)}`}
              className="absolute bottom-0 h-6 -translate-x-1/2 whitespace-nowrap px-0.5 pt-2 text-xs font-semibold leading-4 hover:text-accent" style={{ left: labels.at[n] }}>
              <span className={`absolute top-0 h-2 -translate-x-1/2 ${i.symbol === "GOLD" ? "w-1 bg-[#d9a520]" : i.symbol === "SILVER" ? "w-1 bg-[#9aa3ad]" : "w-0.5 bg-ink"}`} style={{ left: `calc(50% + ${i.x - labels.at[n]}px)` }} />
              {i.name}
            </button>
          ))}
          {dots.map((d) => {
            const faded = group && !group.symbols.has(d.symbol) && d.symbol !== current;
            return (
              <button key={d.symbol} type="button"
                aria-label={`${byName.get(d.symbol)?.name}, ${formatLens(d.value, lens)}`}
                onClick={() => onPick(d.symbol)} onMouseEnter={() => setHovered(d.symbol)} onFocus={() => setHovered(d.symbol)} onBlur={() => setHovered(null)}
                style={{ translate: `${d.x - size / 2}px ${center + d.row * (size + GAP) - size / 2}px` }}
                className={`bubble absolute left-0 top-0 rounded-full transition-[translate,opacity] duration-500 ease-out motion-reduce:transition-none
                  ${faded ? "opacity-15 hover:opacity-100" : ""} ${d.symbol === current ? "z-10 outline-3 outline-offset-1 outline-accent" : ""} hover:z-10`}>
                <Logo symbol={d.symbol} size={size} />
                {owned.has(d.symbol) && <span aria-hidden className="absolute -right-0.5 -top-0.5 z-10 size-2.5 rounded-full bg-accent ring-2 ring-page" />}
              </button>
            );
          })}
          {tip && (
            <div role="tooltip" className="pointer-events-none absolute z-20 -translate-x-1/2 whitespace-nowrap rounded-md bg-ink px-2.5 py-1.5 text-sm text-page"
              style={{ left: Math.max(90, Math.min(box.width - 90, tip.x)), top: Math.min(box.height - 34, center + tip.row * (size + GAP) + size / 2 + 6) }}>
              <span className="font-semibold">{byName.get(tip.symbol)?.name}</span> <span className="tabular-nums">{formatLens(tip.value, lens)}</span>
            </div>
          )}
          {!loading && known.length === 0 && <p className="absolute inset-0 flex items-center justify-center text-sm text-muted">{t("No values for this order yet.")}</p>}
        </div>
      )}
    </section>
  );
}
