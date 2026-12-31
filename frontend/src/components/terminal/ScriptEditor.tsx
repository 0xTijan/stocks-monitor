"use client";

import { t } from "@/lib/language";
import { CSSProperties, useState } from "react";
import { Country, INDICATORS, presetsFor } from "@/lib/script";
import Credit from "./Credit";
import Splitter from "./Splitter";
import { Icon, Menu, MenuItem, PrimaryButton } from "./ui";

const help = (only: Country | null): [string, string][] => [
  [`FILTER(items=[stocks], conditions=[RSI(14) < 30 AND ${only ? "price > 10" : "country = si"}])`, t("Find items. Use stocks, indexes, all, portfolio (what you own), or symbols. Conditions can use {fields} and any indicator.", { fields: `price, change, market_cap${only ? "" : ", country (si, hr)"}` })],
  ["SORT(property=market_cap, dir=desc, limit=10)", t("Order the results by a value, an indicator, or a ratio such as MA(36) / MA(58).")],
  ["GROUP(conditions=[MA(36) > MA(58)], name=\"Bull trend\")", t("Give matching results a name. Chart one group with CHART(items=[\"Bull trend\"]).")],
  [`CHART(items=[${only === "hr" ? "KOEI" : "KRKG"}, RSI(14)], timeframe=1w)`, t("Draw a chart. Optional: from=2024-01-01, to=today, rebase=100. Without items it draws the results so far.")],
];

export default function ScriptEditor({ value, only, running, error, helpWidth, onHelpWidth, onChange, onRun }: {
  value: string; only: Country | null; running: boolean; error: string | null; helpWidth: number | undefined; onHelpWidth: (w: number | undefined) => void; onChange: (v: string) => void; onRun: (script: string) => void;
}) {
  const [showHelp, setHelp] = useState(false);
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
                <MenuItem key={p.title} onClick={() => { const code = p.code(); onChange(code); onRun(code); close(); }}>
                  <span className="py-1.5"><span className="block">{t(p.title)}</span><span className="block text-xs text-muted">{t(p.about)}</span></span>
                </MenuItem>
              ))}
            </div>
          ))}
        </Menu>
        <button type="button" onClick={() => setHelp(!showHelp)} aria-expanded={showHelp} className={`h-9 rounded-full px-2.5 text-sm hover:bg-ink/8 ${showHelp ? "text-accent" : ""}`}>{t("Help")}</button>
        <span className="ml-auto hidden text-xs text-muted sm:block">{t("Shift + Enter to run")}</span>
      </div>
      {error && <p role="alert" className="mx-2 mb-1.5 rounded border border-down/50 bg-down/10 px-3 py-2 text-sm">{error}</p>}
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <textarea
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
          className="min-h-24 min-w-0 flex-1 resize-none bg-transparent p-3 font-mono text-base leading-relaxed focus:outline-none md:text-sm"
        />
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
            <a href="/docs#script" target="_blank" className="mt-4 block text-accent underline">{t("All commands and examples")}</a>
            <Credit className="mt-4 block" />
          </div>
        )}
      </div>
    </div>
  );
}
