"use client";

import { useEffect, useMemo, useState } from "react";
import { Instrument, loadFundamentals, loadReported } from "@/lib/api";
import { formatDigits } from "@/lib/format";
import { Loaded, Moment, Numbers, numbersOf, Row, rowOf, scaleFor, show, usual, valueOf, yearlyGrowth } from "@/lib/fundamentals";
import { t, Text } from "@/lib/language";
import { score, total } from "@/lib/score";
import Logo from "../terminal/Logo";
import { Icon, IconButton, inputClass } from "../terminal/ui";
import Bars from "./Bars";

export const MOST_COMPARED = 4;
interface Line { key: string; label: Text; about: Text; of: (n: Numbers) => number | null; past: (n: Numbers) => number | null; write: (v: number | null, alone?: boolean) => string; /** Which one is the best */ best?: "high" | "low" }

/** Next to its own past, and next to other companies */
export default function Compare({ instrument, numbers, instruments, chosen, onChosen, onOpen }: {
  instrument: Instrument; numbers: Numbers; instruments: Instrument[]; /** Symbols */ chosen: string[]; onChosen: (symbols: string[]) => void; onOpen: (symbol: string) => void;
}) {
  const [loaded, setLoaded] = useState<Record<string, Loaded | "failed">>({});
  const [picked, setPicked] = useState("pe");
  const others = useMemo(() => chosen.flatMap((s) => instruments.find((i) => i.symbol === s) ?? []), [chosen, instruments]);
  const missing = others.filter((o) => !loaded[o.symbol]);
  useEffect(() => {
    missing.forEach((o) => Promise.all([loadFundamentals(o.isin), loadReported(o.isin)])
      .then(([found, reported]) => setLoaded((l) => ({ ...l, [o.symbol]: { ...found, reported } })), () => setLoaded((l) => ({ ...l, [o.symbol]: "failed" }))));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chosen.join()]);

  const columns = [{ instrument, numbers: numbers as Numbers | null, failed: false }, ...others.map((o) => {
    const found = loaded[o.symbol];
    return { instrument: o, numbers: found && found !== "failed" ? numbersOf(o, found) : null, failed: found === "failed" };
  })];
  const scale = scaleFor(columns.flatMap((c) => c.numbers?.years ?? []), Math.max(...columns.map((c) => c.instrument.marketCap ?? 0)));

  const row = (key: string, from: "now" | "last" | "dividends", best?: Line["best"]): Line => {
    const r = (rowOf(key, numbers.kind) ?? rowOf(key, "company"))!;
    const of: Row["of"] = (m: Moment) => valueOf(key, m);
    return { key, label: r.label, about: r.about, best, write: (v, alone) => show(v, r.unit, scale, alone),
      of: (n) => { const m = from === "now" ? n.now : from === "last" ? n.all[0] : n.dividends.find((d) => of(d) !== null); return m ? of(m) : null; },
      past: (n) => usual(from === "dividends" ? n.dividends : from === "last" ? n.all.slice(1) : n.all, of)?.value ?? null };
  };
  const yearly = (key: string, label: Text): Line => ({
    key: `${key}_yearly`, label, about: "On average in a year, over up to five years.", best: "high", write: (v) => show(v, "change", scale), of: (n) => yearlyGrowth(n.all, (m) => valueOf(key, m))?.value ?? null, past: () => null,
  });
  const LINES: Line[] = [
    { key: "score", label: "Score", about: "The part of the rules that are met. See Overview.", best: "high", write: (v) => show(v, "percent", scale), of: (n) => { const s = total(score(n)); return s.known > 0 ? (s.points / s.known) * 100 : null; }, past: () => null },
    row("market_value", "now"), row("pe", "now", "low"), row("pb", "now", "low"), row("ev_ebitda", "now", "low"), row("dividend_yield", "now", "high"),
    yearly("revenue", "Growth of revenue in a year"), yearly("owners_profit", "Growth of net profit in a year"),
    row("net_margin", "last", "high"), row("roe", "last", "high"), row("equity_ratio", "last"), row("net_debt_ebitda", "last", "low"), row("payout", "dividends"),
  ];
  const line = LINES.find((l) => l.key === picked)!;
  const bars = [...columns.map((c) => ({ label: c.instrument.symbol, value: c.numbers && line.of(c.numbers) }))];
  const past = line.past(numbers);
  const similar = instruments.filter((i) => i.kind === "stock" && i.symbol !== instrument.symbol && !chosen.includes(i.symbol));
  const same = similar.filter((i) => i.sector && instrument.sector && i.sector.toLowerCase() === instrument.sector.toLowerCase()).slice(0, 5);
  const add = (symbol: string) => onChosen([...chosen, symbol].slice(0, MOST_COMPARED));
  const isFull = chosen.length >= MOST_COMPARED;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <select aria-label={t("Compare with a company")} value="" disabled={isFull} onChange={(e) => e.target.value && add(e.target.value)} className={`${inputClass} w-auto! max-w-full`}>
          <option value="">{isFull ? t("Up to {n} companies", { n: MOST_COMPARED }) : t("Compare with a company")}</option>
          {similar.sort((a, b) => a.name.localeCompare(b.name)).map((i) => <option key={i.symbol} value={i.symbol}>{i.name} ({i.symbol})</option>)}
        </select>
        {!isFull && same.length > 0 && <span className="flex flex-wrap items-center gap-1.5 text-xs text-muted">{t("Same sector")}:
          {same.map((i) => <button key={i.symbol} type="button" title={i.name} onClick={() => add(i.symbol)} className="rounded-full border border-line px-2.5 py-1 text-ink hover:border-accent">+ {i.symbol}</button>)}</span>}
      </div>
      <div className="grid gap-x-8 gap-y-3 @2xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div><h3 className="font-display text-base font-semibold">{t(line.label)}</h3><p className="mt-1 text-muted">{t(line.about)}</p>
          {past !== null && <p className="mt-2">{t("Usually {n} at {name}", { n: line.write(past, true), name: instrument.name })}</p>}</div>
        {others.length > 0 && <Bars bars={bars} format={(v) => line.write(v, true)} label={t(line.label)} height={120} all />}
      </div>
      <div className="overflow-x-auto max-md:-mx-3">
        <table className="w-full whitespace-nowrap text-right tabular-nums">
          <thead><tr className="align-bottom text-xs">
            <th scope="col" className="sticky left-0 z-10 bg-(--solid-panel) py-2 pl-3 pr-3 text-left font-normal"><span className="sr-only">{t("Number")}</span></th>
            {columns.map((c, n) => [
              <th key={c.instrument.symbol} scope="col" className={`px-3 py-2 ${n === 0 ? "font-semibold" : "font-normal"}`}>
                <span className="inline-flex items-center gap-1.5"><Logo symbol={c.instrument.symbol} size={20} />
                  {n === 0 ? c.instrument.symbol : <button type="button" title={t("Fundamentals of {name}", { name: c.instrument.name })} onClick={() => onOpen(c.instrument.symbol)} className="text-accent underline">{c.instrument.symbol}</button>}
                  {n > 0 && <span className="-mr-2"><IconButton icon="close" size={14} label={t("Remove {name}", { name: c.instrument.name })} onClick={() => onChosen(chosen.filter((s) => s !== c.instrument.symbol))} /></span>}</span>
              </th>,
              ...(n === 0 ? [<th key="past" scope="col" className="px-3 py-2 font-normal text-muted">{t("usually")}</th>] : []),
            ])}
          </tr></thead>
          <tbody>{LINES.map((l) => {
            const values = columns.map((c) => c.numbers && l.of(c.numbers));
            const known = values.filter((v) => v !== null);
            const best = l.best && known.length > 1 ? (l.best === "high" ? Math.max(...known) : Math.min(...known)) : null;
            return (
              <tr key={l.key} onClick={() => setPicked(l.key)} className="group cursor-pointer border-t border-line/60">
                <th scope="row" className={`sticky left-0 z-10 max-w-[46vw] bg-(--solid-panel) p-0 text-left ${l === line ? "font-semibold" : "font-normal"}`}>
                  <button type="button" aria-pressed={l === line} onClick={() => setPicked(l.key)} className={`block w-full truncate rounded-none! border-l-2 py-2 pl-2.5 pr-3 text-left ${l === line ? "border-accent" : "border-transparent group-hover:border-line"}`}>{t(l.label)}{l.key === "market_value" && <span className="font-normal text-muted">, {t(scale.name)}</span>}</button>
                </th>
                {columns.map((c, n) => [
                  <td key={c.instrument.symbol} className={`px-3 ${values[n] !== null && values[n] === best ? "font-semibold text-up" : ""}`}>
                    {c.numbers ? l.write(values[n]) : <span className="text-muted">{c.failed ? "–" : "…"}</span>}
                    {values[n] !== null && values[n] === best && <span className="inline-block w-0"><Icon name="check" size={12} /></span>}</td>,
                  ...(n === 0 ? [<td key="past" className="px-3 text-muted">{l.past(numbers) === null ? "–" : l.write(l.past(numbers))}</td>] : []),
                ])}
              </tr>
            );
          })}</tbody>
        </table>
      </div>
      <p className="max-w-prose text-xs text-muted">{t("“Usually” is the middle value of the past years of this company, when at least {n} are known. A tick marks the lowest price or the best result in a row. Banks and insurers have no EV/EBITDA and no net debt, and need less equity.", { n: formatDigits(3, 0) })}</p>
    </div>
  );
}
