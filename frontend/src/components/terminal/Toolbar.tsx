"use client";

import { ReactNode } from "react";
import { ChartStyle, Range, RANGES } from "@/components/chart/PriceChart";
import { TIMEFRAMES } from "@/lib/script";
import { STYLES } from "./Sentence";
import Brand from "./Brand";
import { Button, Icon, Menu, MenuItem } from "./ui";

const Divider = () => <span className="mx-1 h-5 w-px shrink-0 bg-line" />;

/** Chart settings of the classic layout */
export default function Toolbar({ symbol, isScript, isComparison, timeframe, style, range, zoomed, onSymbol, onTimeframe, onStyle, onRange, onIndicators, onCompare, actions, className }: {
  symbol: string;
  isScript: boolean;
  /** Always lines, without indicators */
  isComparison: boolean;
  timeframe: string;
  style: ChartStyle;
  range: Range;
  zoomed: boolean;
  onSymbol: () => void;
  onTimeframe: (t: string) => void;
  onStyle: (s: ChartStyle) => void;
  onRange: (r: Range) => void;
  onIndicators: () => void;
  onCompare: () => void;
  actions: ReactNode;
  className: string;
}) {
  const unavailable = isScript ? "Not available for a script chart. Pick a company first." : undefined;
  return (
    <header className={`h-12 shrink-0 items-center gap-0.5 overflow-x-auto border-b border-line bg-panel px-2 ${className}`}>
      <Brand className="ml-1 mr-3 max-w-48 shrink-0 max-md:hidden" />
      <Button aria-label="Change symbol" title="Change company (or just start typing)" className="font-semibold" onClick={onSymbol}>
        <Icon name="search" size={16} />{isScript ? "Script" : symbol}
      </Button>
      <Divider />
      <div role="group" aria-label="Timeframe" className="flex shrink-0">
        {TIMEFRAMES.map((t) => (
          <Button key={t.value} active={timeframe === t.value} title={t.name} aria-label={t.name} className="min-w-9" onClick={() => onTimeframe(t.value)}>{t.label}</Button>
        ))}
      </div>
      <Divider />
      {isComparison ? <Button disabled aria-label="Chart style" title="A comparison is always drawn as lines"><Icon name="line" /></Button> : <Menu label="Chart style" button={<><Icon name={style} /><Icon name="down" size={16} /></>}>
        {(close) => STYLES.map((s) => (
          <MenuItem key={s.value} active={s.value === style} onClick={() => { onStyle(s.value); close(); }}>
            <Icon name={s.value} />{s.name[0].toUpperCase() + s.name.slice(1)}
          </MenuItem>
        ))}
      </Menu>}
      <div className="shrink-0 md:hidden">
        <Menu label="Visible dates" button={<>{zoomed ? "Dates" : range}<Icon name="down" size={16} /></>}>
          {(close) => RANGES.map((r) => <MenuItem key={r.value} active={!zoomed && r.value === range} onClick={() => { onRange(r.value); close(); }}>{r.name[0].toUpperCase() + r.name.slice(1)}</MenuItem>)}
        </Menu>
      </div>
      <Button disabled={isScript || isComparison} title={unavailable ?? (isComparison ? "Indicators are hidden while you compare" : "Add an indicator")} onClick={onIndicators}><Icon name="indicator" />Indicators</Button>
      <Button disabled={isScript} title={unavailable ?? "Compare with another company"} onClick={onCompare}><Icon name="compare" />Compare</Button>
      <div className="flex-1" />
      {actions}
    </header>
  );
}

/** Shortcuts for the visible dates, below the chart */
export function RangeButtons({ range, zoomed, log, canLog, onRange, onLog }: {
  range: Range; zoomed: boolean; log: boolean; canLog: boolean; onRange: (r: Range) => void; onLog: () => void;
}) {
  const button = (active: boolean) => `h-8 rounded-full px-2 text-xs hover:bg-ink/8 ${active ? "font-semibold text-accent underline underline-offset-4" : ""}`;
  return (
    <div className="hidden shrink-0 md:flex">
      {RANGES.map((r) => (
        <button key={r.value} type="button" title={r.name[0].toUpperCase() + r.name.slice(1)} aria-pressed={!zoomed && range === r.value} onClick={() => onRange(r.value)} className={button(!zoomed && range === r.value)}>{r.value}</button>
      ))}
      {canLog && <button type="button" title="Logarithmic price scale" aria-pressed={log} onClick={onLog} className={button(log)}>Log</button>}
    </div>
  );
}
