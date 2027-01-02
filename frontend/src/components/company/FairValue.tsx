"use client";

import { useState } from "react";
import { Instrument } from "@/lib/api";
import { formatDigits, formatPrice, typed, withEuro, withPercent } from "@/lib/format";
import { expectedGrowth, expectedReturn, fairValue, futureEps, futurePrice, Guess } from "@/lib/fairValue";
import { Numbers, usual, valueOf, yearlyGrowth } from "@/lib/fundamentals";
import { t, Text } from "@/lib/language";
import { parseNumber } from "@/lib/portfolio";
import { Button, Icon, inputClass } from "../terminal/ui";

type Key = keyof Guess;
const LIMITS: Record<Key, [number, number]> = { eps: [0.0001, 1e6], growth: [-50, 100], years: [1, 30], pe: [0.1, 200], wanted: [0, 50] };
const yearly = (v: number) => withPercent(`${v >= 0.05 ? "+" : ""}${formatDigits(v, 1)}`);
const euros = (v: number) => withEuro(formatPrice(v));

/** A calculator: what the user thinks of the future, and the price that follows from it */
export default function FairValue({ instrument: { price }, numbers: { all, now } }: { instrument: Instrument; numbers: Numbers }) {
  const past = yearlyGrowth(all, (m) => m.eps) ?? yearlyGrowth(all, (m) => m.main.owners_profit ?? null);
  const pe = usual(all, (m) => valueOf("pe", m));
  const middle = usual(all, (m) => m.eps);
  const paid = now.dividends !== null && price ? (now.dividends / price) * 100 : null;
  // careful ones: nothing grows by more than 8 % for long, and no company stays very expensive
  const round = (v: number) => Math.round(v * 10) / 10;
  const start: Record<Key, string> = {
    eps: typed(now.eps !== null && now.eps > 0 ? now.eps : middle && middle.value > 0 ? Number(middle.value.toFixed(2)) : null),
    growth: typed(past ? round(Math.min(8, Math.max(0, past.value))) : 3), years: "5", pe: typed(round(Math.min(20, pe?.value ?? 12))), wanted: "10",
  };
  const [text, setText] = useState(start);
  const read = (key: Key) => {
    const sign = /^\s*[-−]/.test(text[key]) ? -1 : 1;
    const n = parseNumber(text[key].replace(/^\s*[-−]/, "").replace("%", ""));
    const [low, high] = LIMITS[key];
    return n === null || sign * n < low || sign * n > high || (key === "years" && !Number.isInteger(n)) ? null : sign * n;
  };
  const values = Object.fromEntries((Object.keys(LIMITS) as Key[]).map((k) => [k, read(k)])) as Record<Key, number | null>;
  const guess = Object.values(values).some((v) => v === null) ? null : (values as Guess);
  const fair = guess && fairValue(guess);

  const fields: { key: Key; label: Text; unit: string; hint: string }[] = [
    { key: "eps", label: "Earnings per share", unit: "€", hint: now.eps === null ? t("Not known") : t("Last year: {n}", { n: euros(now.eps) }) + (middle ? `, ${t("usually {n}", { n: euros(middle.value) })}` : "") },
    { key: "growth", label: "Growth in a year", unit: "%", hint: past ? t("In the last {years} years: {n}", { years: past.years, n: yearly(past.value) }) : t("Growth of the past is not known") },
    { key: "years", label: "Years", unit: "", hint: t("How long you would keep it") },
    { key: "pe", label: "P/E at the end", unit: "", hint: pe ? t("Usually {n}", { n: formatDigits(pe.value, 1) }) : t("The usual one is not known") },
    { key: "wanted", label: "Return that you want", unit: "%", hint: t("In a year. The more risk, the more it should be.") },
  ];
  const isChanged = (Object.keys(start) as Key[]).some((k) => text[k] !== start[k]);
  const away = fair && price ? (fair / price - 1) * 100 : null;

  // what happens when the two hardest guesses are wrong
  const growths = guess ? [-4, -2, 0, 2, 4].map((d) => guess.growth + d).filter((g) => g > -100) : [];
  const ratios = guess ? [0.7, 0.85, 1, 1.15, 1.3].map((f) => Math.round(guess.pe * f * 10) / 10) : [];

  return (
    <div className="space-y-5">
      <p className="max-w-prose text-muted">{t("You say how the company will do, and the app calculates which price would be right today. The result is only as good as your guesses.")}</p>
      <div className="grid gap-x-8 gap-y-5 @2xl:grid-cols-2">
        <div className="space-y-3">
          {fields.map((f) => (
            <label key={f.key} className="grid grid-cols-[1fr_7.5rem] items-center gap-x-3">
              <span><span className="block font-medium">{t(f.label)}</span><span className="block text-xs text-muted">{f.hint}</span></span>
              <span className="relative"><input className={`${inputClass} pr-7 text-right tabular-nums`} inputMode={f.key === "growth" ? "text" : "decimal"} autoComplete="off" value={text[f.key]} aria-invalid={values[f.key] === null}
                onChange={(e) => setText({ ...text, [f.key]: e.target.value })} />
                <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-muted">{f.unit}</span></span>
              {values[f.key] === null && text[f.key].trim() !== "" && <span role="alert" className="col-span-2 mt-1 text-right text-xs text-down">{f.key === "years" ? t("Enter whole years, from 1 to 30.") : f.key === "eps" ? t("Enter a number above zero. With a loss, this can’t be calculated.") : t("Enter a number from {low} to {high}.", { low: formatDigits(LIMITS[f.key][0], f.key === "pe" ? 1 : 0), high: LIMITS[f.key][1] })}</span>}
            </label>
          ))}
          {isChanged && <Button className="border border-line" onClick={() => setText(start)}><Icon name="history" size={16} />{t("Back to the suggested numbers")}</Button>}
        </div>
        <div aria-live="polite" className="tile self-start rounded-xl bg-raised p-4">
          {guess && fair ? (
            <>
              <p className="text-xs text-muted">{t("Fair value of one share today")}</p>
              <p className="text-3xl font-semibold tabular-nums">{euros(fair)}</p>
              {price && away !== null && <p className="mt-1"><span className={away >= 0 ? "text-up" : "text-down"}>{t(away >= 0 ? "{part} above the price of {price}" : "{part} below the price of {price}", { part: withPercent(formatDigits(Math.abs(away), 0)), price: euros(price) })}</span></p>}
              <ol className="mt-4 space-y-1.5 border-t border-line pt-3 tabular-nums">
                <li className="flex justify-between gap-3"><span className="text-muted">{t("Earnings per share in {years} years", { years: guess.years })}</span>{euros(futureEps(guess))}</li>
                <li className="flex justify-between gap-3"><span className="text-muted">{t("Price then, with a P/E of {n}", { n: formatDigits(guess.pe, 1) })}</span>{euros(futurePrice(guess))}</li>
                <li className="flex justify-between gap-3"><span className="text-muted">{t("Worth today, with {n} a year", { n: withPercent(formatDigits(guess.wanted, 1)) })}</span>{euros(fair)}</li>
              </ol>
              {price && <p className="mt-3 border-t border-line pt-3">{t("Bought at the price of today, it would bring {n} a year.", { n: yearly(expectedReturn(guess, price)) })} {t("The price of today is right if earnings change by {n} a year.", { n: yearly(expectedGrowth(guess, price)) })}</p>}
              <p className="mt-3 text-xs text-muted">{t("Dividends are not counted.")} {paid ? t("The last ones were {n} of the price, which would come on top.", { n: withPercent(formatDigits(paid, 1)) }) : ""}</p>
            </>
          ) : <p className="text-muted">{t("Fill in all the numbers to see the result.")}</p>}
        </div>
      </div>
      {guess && (
        <section>
          <h3 className="font-display text-base font-semibold">{t("If you are wrong")}</h3>
          <p className="mb-2 text-muted">{t("The fair value with another growth and another P/E.")}{price ? ` ${t("Those above the price of today have the color of a gain.")}` : ""}</p>
          <div className="overflow-x-auto max-md:-mx-3"><table className="w-full whitespace-nowrap text-right tabular-nums">
            <thead><tr className="text-xs text-muted"><th scope="col" className="py-2 pl-3 pr-3 text-left font-normal">{t("Growth in a year")}</th>{ratios.map((r, n) => <th key={n} scope="col" className={`px-3 py-2 ${n === 2 ? "font-semibold text-ink" : "font-normal"}`}>P/E {formatDigits(r, 1)}</th>)}</tr></thead>
            <tbody>{growths.map((g, i) => (
              <tr key={g} className="border-t border-line/60"><th scope="row" className={`py-2 pl-3 pr-3 text-left ${i === 2 ? "font-semibold" : "font-normal"}`}>{yearly(g)}</th>
                {ratios.map((r, n) => { const v = fairValue({ ...guess, growth: g, pe: r }); return <td key={n} className={`px-3 ${price ? (v >= price ? "text-up" : "text-down") : ""} ${i === 2 && n === 2 ? "font-semibold" : ""}`}>{formatPrice(v)}</td>; })}</tr>
            ))}</tbody>
          </table></div>
        </section>
      )}
    </div>
  );
}
