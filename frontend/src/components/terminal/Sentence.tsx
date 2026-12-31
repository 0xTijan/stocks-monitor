"use client";

import { capital, getLanguage, t, Text } from "@/lib/language";
import { ReactNode } from "react";
import { ChartStyle, Range, RANGES } from "@/components/chart/PriceChart";
import { formatMonth } from "@/lib/format";
import { compareSlot, indicatorLabel } from "@/lib/chartModel";
import { ChartConfig, TIMEFRAMES } from "@/lib/script";
import { isDashed, slotColor, Theme } from "@/lib/theme";
import Logo from "./Logo";
import { Icon, Menu, MenuItem } from "./ui";

const EVERY: Record<string, Text> = { "1d": "daily", "1w": "weekly", "1m": "monthly", "3m": "quarterly", "1y": "yearly" };
export const STYLES: { value: ChartStyle; name: Text }[] = [
  { value: "candles", name: "candles" }, { value: "bars", name: "bars" }, { value: "line", name: "line" }, { value: "area", name: "area" },
];

/** An underlined word that opens a menu */
const Word = ({ children, color, dashed, faded, truncate }: { children: ReactNode; color?: string; dashed?: boolean; faded?: boolean; truncate?: boolean }) => (
  <span className={`word whitespace-nowrap border-b-2 leading-tight transition-colors group-hover:text-accent ${color ? "" : "border-ink/35 group-hover:border-accent"} ${dashed ? "border-dashed" : ""} ${faded ? "text-muted line-through" : ""} ${truncate ? "max-md:truncate" : ""}`}
    style={color ? { borderColor: color } : undefined}>{children}</span>
);

const Add = ({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) => (
  <button type="button" aria-label={label} title={label} onClick={onClick}
    className="flex items-center gap-1 rounded-full border border-dashed border-muted/70 px-2.5 text-[0.72em] font-medium leading-[1.9] text-muted hover:border-accent hover:text-accent">
    <Icon name="plus" size={13} />{children}
  </button>
);

/** Words between the controls, which a phone has no room for */
const Filler = ({ children }: { children: ReactNode }) => <span className="max-md:hidden">{children}</span>;

/**
 * The chart described in words. Every word is a control, and the sentence says the same as the script.
 * On a phone it is two lines in the header around it: the company, then the other controls side by side, to swipe.
 */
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
    <div role="group" aria-label={t("Chart settings")} className="min-w-0 flex-1 flex-wrap items-center gap-x-1.5 gap-y-1 font-display text-lg text-muted max-md:contents md:flex md:text-xl [&_button]:text-ink">
      {isScript
        ? <button type="button" className="group font-semibold max-md:flex-1 max-md:text-left" onClick={props.onScript}><Word>{t("Your script")}</Word></button>
        : (
          <button type="button" aria-label={t("Change symbol")} title={t("Change company (or just start typing)")} onClick={props.onSymbol} className="group flex min-w-0 items-center gap-2 font-semibold max-md:min-h-9 max-md:flex-1">
            {!isRatio && <Logo symbol={config.symbol} size={26} />}<Word truncate>{props.name}</Word>
          </button>
        )}
      <div className="swipe order-last flex w-full gap-x-2 text-base *:shrink-0 max-md:-mx-3 max-md:w-[calc(100%+1.5rem)] max-md:items-center max-md:overflow-x-auto max-md:px-3 max-md:py-0.5 md:contents md:text-xl">
      {getLanguage() === "en" && <Filler>as</Filler>}
      <Menu label={t("Timeframe")} plain button={<Word>{EVERY[props.timeframe] ? t(EVERY[props.timeframe]) : props.timeframe}</Word>}>
        {(close) => TIMEFRAMES.map((x, i) => (
          <MenuItem key={x.value} active={x.value === props.timeframe} onClick={() => { props.onTimeframe(x.value); close(); }}>
            <span className="flex-1">{capital(t(EVERY[x.value]))}</span><kbd className="font-mono text-xs text-muted">{i + 1}</kbd>
          </MenuItem>
        ))}
      </Menu>
      {getLanguage() === "sl" && <Filler>kot</Filler>}
      {isComparison ? <Filler>{t("lines")}</Filler> : <Menu label={t("Chart style")} plain button={<Word>{t(props.style)}</Word>}>
        {(close) => (
          <>
            {STYLES.map((s) => <MenuItem key={s.value} active={s.value === props.style} onClick={() => { props.onStyle(s.value); close(); }}><Icon name={s.value} />{capital(t(s.name))}</MenuItem>)}
            {props.canLog && <div className="border-t border-line"><MenuItem active={props.log} onClick={() => { props.onLog(); close(); }}><span className="w-[18px]">{props.log && <Icon name="check" size={16} />}</span>{t("Logarithmic scale")}</MenuItem></div>}
          </>
        )}
      </Menu>}
      <Filler>{t(props.zoom ? "from" : "over")}</Filler>
      <Menu label={t("Visible dates")} plain button={<Word>{props.zoom ? t("{from} to {to}", { from: formatMonth(props.zoom.from), to: formatMonth(props.zoom.to) }) : t(range.name)}</Word>}>
        {(close) => RANGES.map((r) => <MenuItem key={r.value} active={!props.zoom && r.value === props.range} onClick={() => { props.onRange(r.value); close(); }}>{capital(t(r.name))}</MenuItem>)}
      </Menu>

      {!isScript && (
        <>
          {!isComparison && <Filler>{t("with")}</Filler>}
          {!isComparison && config.indicators.map((i) => {
            const label = indicatorLabel(i);
            return (
              <Menu key={i.id} label={label} plain button={<Word color={slotColor(i.color, theme)} dashed={isDashed(i.color)} faded={hidden.has(i.id)}>{label}</Word>}>
                {(close) => (
                  <>
                    <MenuItem onClick={() => { props.onSettings(i.id); close(); }}><Icon name="settings" size={16} />{t("Settings")}</MenuItem>
                    <MenuItem onClick={() => { props.onToggle(i.id); close(); }}><Icon name={hidden.has(i.id) ? "eye" : "eyeOff"} size={16} />{hidden.has(i.id) ? t("Show") : t("Hide")}</MenuItem>
                    <MenuItem onClick={() => { props.onRemoveIndicator(i.id); close(); }}><Icon name="close" size={16} />{t("Remove")}</MenuItem>
                  </>
                )}
              </Menu>
            );
          })}
          {!isComparison && <Add label={t("Add an indicator")} onClick={props.onAddIndicator}>{t("indicator")}</Add>}
          {isComparison && <span>{t("against")}</span>}
          {config.compare.map((symbol, i) => (
            <Menu key={symbol} label={t("Compared with {name}", { name: symbol })} plain button={<Word color={slotColor(compareSlot(i), theme)} dashed={isDashed(compareSlot(i))} faded={hidden.has(symbol)}>{props.nameOf(symbol)}</Word>}>
              {(close) => (
                <>
                  <MenuItem onClick={() => { props.onOpenSymbol(symbol); close(); }}><Icon name="chart" size={16} />{t("Open its chart")}</MenuItem>
                  <MenuItem onClick={() => { props.onToggle(symbol); close(); }}><Icon name={hidden.has(symbol) ? "eye" : "eyeOff"} size={16} />{hidden.has(symbol) ? t("Show") : t("Hide")}</MenuItem>
                  <MenuItem onClick={() => { props.onRemoveCompare(symbol); close(); }}><Icon name="close" size={16} />{t("Remove")}</MenuItem>
                </>
              )}
            </Menu>
          ))}
          <span className="flex items-center gap-1.5">
            {!isComparison && <Filler>{t("against")}</Filler>}
            <Add label={t("Compare with another")} onClick={props.onAddCompare}>{t("company")}</Add>
          </span>
        </>
      )}
      </div>
    </div>
  );
}
