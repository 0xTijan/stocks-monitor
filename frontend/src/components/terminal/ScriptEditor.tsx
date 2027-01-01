"use client";

import { t } from "@/lib/language";
import { CSSProperties, useRef, useState } from "react";
import { ScriptMistake } from "@/lib/evaluator";
import { Country, INDICATORS, presetsFor } from "@/lib/script";
import { highlight } from "./highlight";
import Credit from "./Credit";
import Mistake from "./Mistake";
import Splitter from "./Splitter";
import { Icon, Menu, MenuItem, PrimaryButton } from "./ui";

const help = (only: Country | null): [string, string][] => [
  [`FILTER(items=[stocks], conditions=[RSI(14) < 30 AND ${only ? "price > 10" : "country = si"}])`, t("Find items. Use stocks, indexes, all, portfolio (what you own), or symbols. Conditions can use any indicator and {fields}.", { fields: `open, high, low, close, volume, change, market_cap${only ? "" : ", country (si, hr)"}` })],
  ["SORT(property=market_cap, dir=desc, limit=10)", t("Order the results by a value, an indicator, or a calculation such as MA(36) / MA(58).")],
  ["GROUP(conditions=[MA(36) > MA(58)], name=\"Bull trend\")", t("Give matching results a name. Chart one group with CHART(items=[\"Bull trend\"]).")],
  [`CHART(items=[${only === "hr" ? "KOEI" : "KRKG"}, RSI(14)], timeframe=1w)`, t("Draw a chart. Optional: from=2024-01-01, to=today, rebase=100. Without items it draws the results so far.")],
  [`BACKTEST(items=[stocks], rank=close / MA(200), hold=5, every=1m, against=${only === "hr" ? "CBX" : "SBITOP"})`, t("Test a strategy on the past. Or use buy=[...] and sell=[...], or add=300 to invest every month.")],
  ["trend = MA(50) / MA(200)", t("Give a calculation a name above the commands, then use the name in them. Everything after # is a comment.")],
  ["close > HIGHEST(high, 252)[1]", t("Calculate with + - * / and brackets. [1] is the value one candle ago, [5] five candles ago.")],
  ["CROSSES_ABOVE(MA(50), MA(200))", t("True on the day when the first rises above the second. CROSSES_BELOW is the opposite.")],
  ["volume > 2 * AVG(volume, 20)", t("Average, highest, lowest or sum of the last candles: AVG, HIGHEST, LOWEST, SUM.")],
  ["owned > 0 AND gain < -10", t("Your portfolio: owned, average_price, gain and share (in %), days_held.")],
];

/** The text field and the colors under it need exactly the same letters */
const TEXT = "col-start-1 row-start-1 m-0 min-w-0 whitespace-pre-wrap [overflow-wrap:anywhere] p-3 font-mono text-base leading-relaxed md:text-sm";

export default function ScriptEditor({ value, only, running, error, notes, helpWidth, onHelpWidth, onChange, onRun }: {
  value: string; only: Country | null; running: boolean; error: Error | null; notes: ScriptMistake[]; helpWidth: number | undefined; onHelpWidth: (w: number | undefined) => void; onChange: (v: string) => void; onRun: (script: string) => void;
}) {
  const [showHelp, setHelp] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);
  // selects the part that a message is about, unless the script has changed since
  const show = (e: Error) => e instanceof ScriptMistake && e.parts && e.script === value
    ? () => { area.current?.focus(); area.current?.setSelectionRange(e.start!, e.end!); } : undefined;
  const [helpHeight, setHelpHeight] = useState<number>(); // on a phone it is below the script
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 items-center gap-1 px-2 py-1.5">
        <PrimaryButton onClick={() => onRun(value)} disabled={!value.trim() || running}>
          <Icon name="play" size={14} filled />{running ? t("Running…") : t("Run")}
        </PrimaryButton>
        <Menu label={t("Examples")} button={<>{t("Examples")}<Icon name="down" size={16} /></>}>
          {(close) => presetsFor(only).map(({ group, items }) => (
            <div key={group}>
              <p className="px-3 pb-1 pt-2 text-xs text-muted">{t(group)}</p>
              {items.map((p) => (
                <MenuItem key={p.title} onClick={() => { const code = p.code(only); onChange(code); onRun(code); close(); }}>
                  <span className="py-1.5"><span className="block">{t(p.title)}</span><span className="block text-xs text-muted">{t(p.about)}</span></span>
                </MenuItem>
              ))}
            </div>
          ))}
        </Menu>
        <button type="button" onClick={() => setHelp(!showHelp)} aria-expanded={showHelp} className={`h-9 rounded-full px-2.5 text-sm hover:bg-ink/8 ${showHelp ? "text-accent" : ""}`}>{t("Help")}</button>
        <span className="ml-auto hidden text-xs text-muted sm:block">{t("Shift + Enter to run")}</span>
      </div>
      {error && <div role="alert" className="mx-2 mb-1.5 shrink-0 rounded border border-down/50 bg-down/10 px-3 py-2 text-sm"><Mistake error={error} onShow={show(error)} /></div>}
      {!error && notes.some((n) => n.script === value) && (
        <div role="status" className="mx-2 mb-1.5 max-h-28 shrink-0 space-y-2 overflow-y-auto rounded border border-line bg-raised px-3 py-2 text-sm">
          {notes.map((n) => <Mistake key={n.start} error={n} onShow={show(n)} />)}
        </div>
      )}
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        {/* The colors lie under a see-through text field. Both are as high as the text, and the box around them scrolls. */}
        <div className="grid min-h-24 min-w-0 flex-1 overflow-y-auto" onClick={(e) => { if (e.target === e.currentTarget) area.current?.focus(); }}>
        <pre aria-hidden className={`${TEXT} pointer-events-none`}>{highlight(value)}{"\n"}</pre>
        <textarea
          ref={area}
          value={value}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          aria-label={t("Script")}
          placeholder={t("Write a script, or pick one from Examples")}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.shiftKey || e.ctrlKey || e.metaKey)) {
              e.preventDefault();
              if (value.trim() && !running) onRun(value);
            }
          }}
          className={`${TEXT} resize-none overflow-hidden bg-transparent text-transparent caret-ink placeholder:text-muted focus:outline-none`}
        />
        </div>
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
