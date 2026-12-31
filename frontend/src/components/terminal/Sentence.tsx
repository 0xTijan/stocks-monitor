"use client";

import { ReactNode } from "react";
import { ChartStyle, Range, RANGES } from "@/components/chart/PriceChart";
import { compareSlot, indicatorLabel } from "@/lib/chartModel";
import { ChartConfig, TIMEFRAMES } from "@/lib/script";
import { isDashed, slotColor, Theme } from "@/lib/theme";
import Logo from "./Logo";
import { Icon, Menu, MenuItem } from "./ui";

const EVERY: Record<string, string> = { "1d": "daily", "1w": "weekly", "1m": "monthly", "3m": "quarterly", "1y": "yearly" };
export const STYLES: { value: ChartStyle; name: string }[] = [
  { value: "candles", name: "candles" }, { value: "bars", name: "bars" }, { value: "line", name: "line" }, { value: "area", name: "area" },
];
const capital = (s: string) => s[0].toUpperCase() + s.slice(1);
const monthYear = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" });

/** An underlined word that opens a menu */
const Word = ({ children, color, dashed, faded }: { children: ReactNode; color?: string; dashed?: boolean; faded?: boolean }) => (
  <span className={`word whitespace-nowrap border-b-2 leading-tight transition-colors group-hover:text-accent ${color ? "" : "border-ink/35 group-hover:border-accent"} ${dashed ? "border-dashed" : ""} ${faded ? "text-muted line-through" : ""}`}
    style={color ? { borderColor: color } : undefined}>{children}</span>
);

const Add = ({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) => (
  <button type="button" aria-label={label} title={label} onClick={onClick}
    className="flex items-center gap-1 rounded-full border border-dashed border-muted/70 px-2.5 text-[0.72em] font-medium leading-[1.9] text-muted hover:border-accent hover:text-accent">
    <Icon name="plus" size={13} />{children}
  </button>
);

/** The chart described in words. Every word is a control, and the sentence says the same as the script. */
export default function Sentence(props: {
  config: ChartConfig;
  name: string;
  isScript: boolean;
  timeframe: string;
  style: ChartStyle;
  log: boolean;
  canLog: boolean;
  range: Range;
  zoom: { from: string; to: string } | null;
  hidden: Set<string>;
  theme: Theme;
  onSymbol: () => void;
  onTimeframe: (t: string) => void;
  onStyle: (s: ChartStyle) => void;
  onLog: () => void;
  onRange: (r: Range) => void;
  onScript: () => void;
  onAddIndicator: () => void;
  onAddCompare: () => void;
  onToggle: (id: string) => void;
  onSettings: (indicator: string) => void;
  onRemoveIndicator: (id: string) => void;
  onRemoveCompare: (symbol: string) => void;
  onOpenSymbol: (symbol: string) => void;
  nameOf: (symbol: string) => string;
}) {
  const { config, isScript, hidden, theme } = props;
  const range = RANGES.find((r) => r.value === props.range)!;
  const isComparison = !isScript && config.compare.length > 0; // always lines, without indicators
  const isRatio = config.symbol.includes("/");
  return (
    <div role="group" aria-label="Chart settings" className="flex min-w-0 flex-1 flex-wrap items-center gap-x-1.5 gap-y-1 font-display text-lg text-muted md:text-xl [&_button]:text-ink">
      {isScript
        ? <button type="button" className="group font-semibold" onClick={props.onScript}><Word>Your script</Word></button>
        : (
          <button type="button" aria-label="Change symbol" title="Change company (or just start typing)" onClick={props.onSymbol} className="group flex items-center gap-2 font-semibold">
            {!isRatio && <Logo symbol={config.symbol} size={26} />}<Word>{props.name}</Word>
          </button>
        )}
      <span>as</span>
      <Menu label="Timeframe" plain button={<Word>{EVERY[props.timeframe] ?? props.timeframe}</Word>}>
        {(close) => TIMEFRAMES.map((t, i) => (
          <MenuItem key={t.value} active={t.value === props.timeframe} onClick={() => { props.onTimeframe(t.value); close(); }}>
            <span className="flex-1">{capital(EVERY[t.value])}</span><kbd className="font-mono text-xs text-muted">{i + 1}</kbd>
          </MenuItem>
        ))}
      </Menu>
      {isComparison ? <span>lines</span> : <Menu label="Chart style" plain button={<Word>{props.style}</Word>}>
        {(close) => (
          <>
            {STYLES.map((s) => <MenuItem key={s.value} active={s.value === props.style} onClick={() => { props.onStyle(s.value); close(); }}><Icon name={s.value} />{capital(s.name)}</MenuItem>)}
            {props.canLog && <div className="border-t border-line"><MenuItem active={props.log} onClick={() => { props.onLog(); close(); }}><span className="w-[18px]">{props.log && <Icon name="check" size={16} />}</span>Logarithmic scale</MenuItem></div>}
          </>
        )}
      </Menu>}
      <span>{props.zoom ? "from" : "over"}</span>
      <Menu label="Visible dates" plain button={<Word>{props.zoom ? `${monthYear(props.zoom.from)} to ${monthYear(props.zoom.to)}` : range.name}</Word>}>
        {(close) => RANGES.map((r) => <MenuItem key={r.value} active={!props.zoom && r.value === props.range} onClick={() => { props.onRange(r.value); close(); }}>{capital(r.name)}</MenuItem>)}
      </Menu>

      {!isScript && (
        <>
          {!isComparison && <span>with</span>}
          {!isComparison && config.indicators.map((i) => {
            const label = indicatorLabel(i);
            return (
              <Menu key={i.id} label={label} plain button={<Word color={slotColor(i.color, theme)} dashed={isDashed(i.color)} faded={hidden.has(i.id)}>{label}</Word>}>
                {(close) => (
                  <>
                    <MenuItem onClick={() => { props.onSettings(i.id); close(); }}><Icon name="settings" size={16} />Settings</MenuItem>
                    <MenuItem onClick={() => { props.onToggle(i.id); close(); }}><Icon name={hidden.has(i.id) ? "eye" : "eyeOff"} size={16} />{hidden.has(i.id) ? "Show" : "Hide"}</MenuItem>
                    <MenuItem onClick={() => { props.onRemoveIndicator(i.id); close(); }}><Icon name="close" size={16} />Remove</MenuItem>
                  </>
                )}
              </Menu>
            );
          })}
          {!isComparison && <Add label="Add an indicator" onClick={props.onAddIndicator}>indicator</Add>}
          {isComparison && <span>against</span>}
          {config.compare.map((symbol, i) => (
            <Menu key={symbol} label={`Compared with ${symbol}`} plain button={<Word color={slotColor(compareSlot(i), theme)} dashed={isDashed(compareSlot(i))} faded={hidden.has(symbol)}>{props.nameOf(symbol)}</Word>}>
              {(close) => (
                <>
                  <MenuItem onClick={() => { props.onOpenSymbol(symbol); close(); }}><Icon name="chart" size={16} />Open its chart</MenuItem>
                  <MenuItem onClick={() => { props.onToggle(symbol); close(); }}><Icon name={hidden.has(symbol) ? "eye" : "eyeOff"} size={16} />{hidden.has(symbol) ? "Show" : "Hide"}</MenuItem>
                  <MenuItem onClick={() => { props.onRemoveCompare(symbol); close(); }}><Icon name="close" size={16} />Remove</MenuItem>
                </>
              )}
            </Menu>
          ))}
          <span className="flex items-center gap-1.5">
            {!isComparison && "against"}
            <Add label="Compare with another" onClick={props.onAddCompare}>company</Add>
          </span>
        </>
      )}
    </div>
  );
}
