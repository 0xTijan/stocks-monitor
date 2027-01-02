"use client";

import { t } from "@/lib/language";
import { CSSProperties, useRef, useState } from "react";
import { Definition, ScriptMistake } from "@/lib/evaluator";
import { Country, INDICATORS } from "@/lib/script";
import { OwnScript } from "@/lib/own";
import { Known } from "@/lib/suggest";
import CodeField, { useCheck } from "./CodeField";
import Credit from "./Credit";
import Mistake from "./Mistake";
import { CopyButton, SaveScript } from "./OwnDialogs";
import ScriptLibrary from "./ScriptLibrary";
import Splitter from "./Splitter";
import { Button, Icon, Menu, MenuItem, PrimaryButton } from "./ui";

const help = (only: Country | null): [string, string][] => [
  [`FILTER(items=[stocks], conditions=[RSI(14) < 30 AND ${only ? "price > 10" : "country = si"}])`, t("Find items. Use stocks, indexes, all, portfolio (what you own), or symbols. Conditions can use any indicator and {fields}.", { fields: `open, high, low, close, volume, change, market_cap${only ? "" : ", country (si, hr)"}` })],
  ["SORT(property=market_cap, dir=desc, limit=10)", t("Order the results by a value, an indicator, or a calculation such as MA(36) / MA(58).")],
  ["GROUP(conditions=[MA(36) > MA(58)], name=\"Bull trend\")", t("Give matching results a name. Chart one group with CHART(items=[\"Bull trend\"]).")],
  [`CHART(items=[${only === "hr" ? "KOEI" : "KRKG"}, RSI(14)], timeframe=1w)`, t("Draw a chart. Optional: from=2024-01-01, to=today, rebase=100. Without items it draws the results so far.")],
  [`BACKTEST(items=[stocks], rank=close / MA(200), hold=5, every=1m, against=${only === "hr" ? "CBX" : "SBITOP"})`, t("Test a strategy on the past. Or use buy=[...] and sell=[...], or add=300 to invest every month.")],
  ["trend = MA(50) / MA(200)", t("Give a calculation a name above the commands, then use the name in them. Everything after # is a comment.")],
  ["calm(n=13) = BBWP(n, 252) < 20", t("Your own indicator, with settings in brackets. Save keeps it for all scripts and for the chart.")],
  ["close > HIGHEST(high, 252)[1]", t("Calculate with + - * / and brackets. [1] is the value one candle ago, [5] five candles ago.")],
  ["CROSSES_ABOVE(MA(50), MA(200))", t("True on the day when the first rises above the second. CROSSES_BELOW is the opposite.")],
  ["volume > 2 * AVG(volume, 20)", t("Average, highest, lowest or sum of the last candles: AVG, HIGHEST, LOWEST, SUM.")],
  ["pe < 10 AND dividend_yield > 4", t("Dividends and results: pe, eps (earnings per share) and dividend_yield in %.")],
  ["roe > 12 AND pb < 2", t("From the yearly reports: revenue, net_profit, roe, debt, pb, payout and others. Type a letter to see them.")],
  ["owned > 0 AND gain < -10", t("Your portfolio: owned, average_price, gain and share (in %), days_held.")],
];

export default function ScriptEditor({ value, known, scripts, onScripts, onIndicator, only, symbol, running, error, notes, helpWidth, onHelpWidth, onChange, onRun, onFix }: {
  value: string; known: Known; scripts: OwnScript[]; onScripts: (all: OwnScript[]) => void; /** Saves a definition of the script */ onIndicator: (code: string) => void; only: Country | null; /** On the chart, for the scripts of the library */ symbol: string; running: boolean; error: Error | null; notes: ScriptMistake[]; helpWidth: number | undefined; onHelpWidth: (w: number | undefined) => void; onChange: (v: string) => void; onRun: (script: string) => void; /** Asks the AI to correct the script */ onFix?: () => void;
}) {
  const [showHelp, setHelp] = useState(false);
  const [showLibrary, setLibrary] = useState(false);
  const [saving, setSaving] = useState(false);
  /** Name of the own script that was opened or saved last */
  const [last, setLast] = useState<string>();
  /** A message that the script was changed after */
  const [old, setOld] = useState<Error | null>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const checked = useCheck(value, known);
  const change = (next: string) => { onChange(next); setOld(error); };
  const run = (script: string) => { setOld(null); onRun(script); };
  const isNew = (d: Definition) => !known.own.some((o) => o.name === d.name && o.code === d.code);
  // selects the part that a message is about, unless the script has changed since
  const show = (e: Error) => e instanceof ScriptMistake && e.parts && e.script === value
    ? () => { area.current?.focus(); area.current?.setSelectionRange(e.start!, e.end!); } : undefined;
  const [helpHeight, setHelpHeight] = useState<number>(); // on a phone it is below the script
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {showLibrary && <ScriptLibrary business={!!known.business} only={only} symbol={symbol} hasScript={value.trim() !== ""} own={scripts} onOwn={onScripts} onClose={() => setLibrary(false)}
        onPick={(code, runs, name) => { setLibrary(false); setLast(name); change(code); if (runs) run(code); else area.current?.focus(); }} />}
      {saving && <SaveScript code={value} last={last} all={scripts} onClose={() => setSaving(false)}
        onSave={(s) => { onScripts(scripts.some((x) => x.id === s.id) ? scripts.map((x) => (x.id === s.id ? s : x)) : [...scripts, s]); setLast(s.name); setSaving(false); }} />}
      <div className="flex shrink-0 items-center gap-1 px-2 py-1.5">
        <PrimaryButton onClick={() => run(value)} disabled={!value.trim() || running}>
          <Icon name="play" size={14} filled />{running ? t("Running…") : t("Run")}
        </PrimaryButton>
        <Button aria-label={t("Script library")} onClick={() => setLibrary(true)}><Icon name="book" size={16} /><span className="max-md:hidden">{t("Script library")}</span><span className="md:hidden">{t("Library")}</span></Button>
        <Menu label={t("Save")} button={<><Icon name="save" size={16} /><span className="max-md:hidden">{t("Save")}</span></>}>
          {(close) => (
            <>
              <MenuItem disabled={!value.trim()} onClick={() => { close(); setSaving(true); }}>{t("Save the script in the library")}</MenuItem>
              {checked?.definitions.map((d) => (
                <MenuItem key={d.name} disabled={!isNew(d)} onClick={() => { close(); onIndicator(d.code); }}>{t("Save {name} as an indicator", { name: d.name })}</MenuItem>
              ))}
            </>
          )}
        </Menu>
        <CopyButton code={value} compact />
        <button type="button" onClick={() => setHelp(!showHelp)} aria-expanded={showHelp} className={`h-9 rounded-full px-2.5 text-sm hover:bg-ink/8 ${showHelp ? "text-accent" : ""}`}>{t("Help")}</button>
        <span className="ml-auto hidden text-xs text-muted lg:block">{t("Shift + Enter to run")}</span>
      </div>
      {error && error !== old && <div role="alert" className="mx-2 mb-1.5 shrink-0 rounded border border-down/50 bg-down/10 px-3 py-2 text-sm"><Mistake error={error} onShow={show(error)} />{onFix && error instanceof ScriptMistake && error.script === value && <Button className="mt-1.5 border border-line" onClick={onFix}><Icon name="chat" size={16} />{t("Let the AI correct it")}</Button>}</div>}
      {(!error || error === old) && notes.some((n) => n.script === value) && (
        <div role="status" className="mx-2 mb-1.5 max-h-28 shrink-0 space-y-2 overflow-y-auto rounded border border-line bg-raised px-3 py-2 text-sm">
          {notes.map((n) => <Mistake key={n.start} error={n} onShow={show(n)} />)}
        </div>
      )}
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <CodeField value={value} known={known} checked={checked} area={area} label={t("Script")} placeholder={t("Write a script, or pick one from the library")}
          className="min-h-24 flex-1" onChange={change} onRun={() => value.trim() && !running && run(value)} />
        {showHelp && <Splitter label={t("Width of the help")} direction="x" target="after" min={200} minOther={240} className="max-md:hidden" onResize={onHelpWidth} onReset={() => onHelpWidth(undefined)} />}
        {showHelp && <Splitter label={t("Height of the help")} direction="y" target="after" min={80} minOther={100} className="md:hidden" onResize={setHelpHeight} onReset={() => setHelpHeight(undefined)} />}
        {showHelp && (
          <div style={{ "--width": helpWidth === undefined ? "45%" : `${helpWidth}px`, "--height": helpHeight === undefined ? "50%" : `${helpHeight}px` } as CSSProperties}
            className="shrink-0 overflow-y-auto p-3 text-sm max-md:h-[var(--height)] md:w-[var(--width)] md:max-w-[75%]">
            <p className="text-muted">{t("Join commands with &. Each one works on the results of the previous one.")}</p>
            {help(only).map(([code, about]) => (
              <div key={code} className="mt-3">
                <code className="block break-words font-mono text-xs text-accent">{code}</code>
                <p className="mt-0.5 text-muted">{about}</p>
              </div>
            ))}
            <p className="mt-3">{t("Indicators")}</p>
            <ul className="mt-1 space-y-1">
              {INDICATORS.map((i) => (
                <li key={i.key}>
                  <code className="font-mono text-xs text-accent">
                    {i.calls(i.params.map((p) => p.value)).map((c) => `${c.fn}(${c.args.join(", ")})`).join("  ")}
                  </code>{" "}
                  <span className="text-muted">{t(i.name)}</span>
                </li>
              ))}
            </ul>
            <a href="/docs/script" target="_blank" className="mt-4 block text-accent underline">{t("All commands and examples")}</a>
            <Credit className="mt-4 block" />
          </div>
        )}
      </div>
    </div>
  );
}
