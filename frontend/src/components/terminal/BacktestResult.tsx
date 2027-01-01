"use client";

import { t, tData, Text } from "@/lib/language";
import { ReactNode, useContext, useMemo, useState } from "react";
import { changeColor, countShares, formatDate, formatMoney, formatOne, formatPercent, formatPrice, formatShares, withPercent } from "@/lib/format";
import { risk, sum, yearlyReturn } from "@/lib/portfolio";
import { slotColor } from "@/lib/theme";
import { Backtest, Trade } from "@/types/types";
import { Months, Section } from "@/components/portfolio/Insights";
import PerformanceChart, { Line } from "@/components/portfolio/PerformanceChart";
import { ThemeContext } from "./theme-context";
import { Button, Icon } from "./ui";

/** Part of a day's trading above which an order would have moved the price */
const LARGE = 0.1;
/** With fewer sales than this, luck decides */
const FEW = 30;
const SHOWN = 50;

/** Growth in percent since the start, without the money that was paid in */
function growth(values: number[], flows: number[]): number[] {
  let all = 1;
  return values.map((value, i) => {
    const before = (values[i - 1] ?? 0) + flows[i];
    if (before > 0) all *= value / before;
    return (all - 1) * 100;
  });
}

const years = (dates: string[]) => (Date.parse(dates[dates.length - 1]) - Date.parse(dates[0])) / (365.25 * 86_400_000);
const aYear = (percent: number, time: number) => (time < 1 || percent <= -100 ? null : ((1 + percent / 100) ** (1 / time) - 1) * 100);
const isLarge = (trade: Trade) => (trade.part ?? 0) > LARGE;
const money = (v: number) => formatMoney(v);
const percent = (v: number) => formatPercent(v);

/** What a strategy would have done: the value over time, the trades, and why not to trust it blindly */
export default function BacktestResult({ test, nameOf, feesSet, onFees, onPick }: {
  test: Backtest; nameOf: (symbol: string) => string; feesSet: boolean; onFees: () => void; onPick: (symbol: string) => void;
}) {
  const theme = useContext(ThemeContext);
  const [mode, setMode] = useState<"value" | "return">("value");
  const [all, setAll] = useState(false);
  const { dates, values, flows, trades, owned, against } = test;
  const rival = against.symbol ?? t("All equally");
  const own = useMemo(() => growth(values, flows), [values, flows]);
  const other = useMemo(() => growth(against.values, flows), [against, flows]);
  const lines = useMemo((): Line[] => {
    let put = 0;
    const paid = flows.map((f) => (put += f));
    const color = slotColor(3, theme);
    return mode === "value" ? [
      { name: t("Strategy"), color: theme.ink, values, look: "area" },
      { name: rival, color, values: against.values, look: "line" },
      { name: t("Money put in"), color: theme.muted, values: paid, look: "steps" },
    ] : [
      { name: t("Strategy"), color: theme.ink, values: own, look: "line" },
      { name: rival, color, values: other, look: "line" },
    ];
  }, [mode, theme, values, against, flows, own, other, rival]);

  const last = values.length - 1;
  const paid = sum(flows);
  const gain = values[last] - paid;
  const adds = flows.some((f, i) => i > 0 && f > 0);
  const time = years(dates);
  const [risks, otherRisks] = [risk(dates, own), risk(dates, other)];
  const inYear = (v: number | null) => (v === null ? "–" : formatPercent(v));
  const swing = (v: number | null) => (v === null ? "–" : `±${withPercent(formatOne(v))}`);
  const rows: [Text, string, string, string?][] = [
    ["Value at the end", money(values[last]), money(against.values[last])],
    ["Return", formatPercent(own[last]), formatPercent(other[last])],
    ["Return in a year", inYear(aYear(own[last], time)), inYear(aYear(other[last], time))],
    ...(adds ? [["Yearly return on the money", inYear(yearlyReturn({ dates, flows, values }, -1)), inYear(yearlyReturn({ dates, flows, values: against.values }, -1)), t("Counts when and how much was put in")] as [Text, string, string, string]] : []),
    ["Biggest fall", formatPercent(risks.fall.percent), formatPercent(otherRisks.fall.percent), risks.fall.percent < 0 ? t("From the high on {from} to {to}", { from: formatDate(risks.fall.from), to: formatDate(risks.fall.to) }) : undefined],
    ["Ups and downs in a year", swing(risks.volatility), swing(otherRisks.volatility)],
  ];

  const sales = trades.filter((x) => x.gain !== undefined);
  const won = sales.filter((x) => x.gain! > 0).length;
  const fees = test.from_fees + test.monthly_fees;
  const idle = sum(values.map((v, i) => (v > 0 ? Math.max(0, test.cash[i]) / v : 1))) / values.length;
  const facts: [Text, string][] = [
    ["Trades", formatShares(trades.length)],
    ["Sold with a gain", sales.length ? `${withPercent(Math.round((won / sales.length) * 100))} (${won}/${sales.length})` : "–"],
    ["Average sale", sales.length ? formatPercent(sum(sales.map((x) => x.gain_percent ?? 0)) / sales.length) : "–"],
    ["Fees paid", money(fees)],
    ["Not invested, on average", withPercent(Math.round(idle * 100))],
  ];

  // the company that brought the most
  const gains = new Map<string, number>();
  for (const x of sales) gains.set(x.symbol, (gains.get(x.symbol) ?? 0) + x.gain!);
  for (const o of owned) gains.set(o.symbol, (gains.get(o.symbol) ?? 0) + o.value - o.cost);
  const [best, bestGain] = [...gains].sort((a, b) => b[1] - a[1])[0] ?? ["", 0];
  const large = trades.filter(isLarge).length;

  const warnings: ReactNode[] = [
    ...test.jumps.slice(0, 3).map((j) => t("{company} changed {times} times in one day, on {date}. Look at the chart before you trust this result: the saved prices may be wrong there.", {
      company: nameOf(j.symbol), times: formatOne(j.times >= 1 ? j.times : 1 / j.times), date: formatDate(j.date),
    })),
    ...(!feesSet ? [<>{t("This test has no broker fees, so the result is too good.")} <button type="button" className="font-semibold text-accent underline" onClick={onFees}>{t("Enter your fees")}</button></>] : []),
    ...(large > 0 ? [t("{n} of {all} trades were larger than a tenth of all trading in that company on that day. In reality, the price would have been worse, or there would have been nobody to trade with.", { n: large, all: trades.length })] : []),
    ...(gain > 0 && gains.size > 1 && bestGain > gain / 2 ? [t("Most of the gain came from one company: {company} brought {amount} of {all}. Without it, the strategy looks very different.", { company: nameOf(best), amount: money(bestGain), all: money(gain) })] : []),
    ...(sales.length > 0 && sales.length < FEW ? [t("It sold only {n} times. That is too few to tell a good strategy from luck.", { n: sales.length })] : []),
  ];
  const limits = [
    t("Companies that have left the exchange are missing. Many of them did badly, so the result looks better than it would have been."),
    against.symbol?.endsWith("TR") ? t("Dividends are missing in the strategy, but {index} includes them.", { index: against.symbol }) : t("Dividends are missing, in the strategy and in the comparison."),
    against.symbol ? t("{index} gets the same money on the same days, without fees.", { index: against.symbol }) : t("“All equally” puts the same money in all companies of the test and keeps them, without fees."),
    t("What worked in the past can stop working."),
  ];
  const newest = useMemo(() => [...trades].reverse(), [trades]);
  const head = "px-2 py-1.5 font-normal";

  return (
    <div className="cells min-h-0 flex-1 space-y-3 overflow-y-auto p-2 md:p-3">
      <section aria-label={t("Summary")} className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3 px-2 pt-1">
        <div>
          <p className="font-display text-3xl font-semibold tabular-nums">{money(values[last])}</p>
          <p className="text-sm tabular-nums"><span className={changeColor(gain)}>{formatMoney(gain, true)} ({formatPercent(own[last])})</span> <span className="text-muted">{t("with {amount} put in, {from} to {to}", { amount: money(paid), from: formatDate(dates[0]), to: formatDate(dates[last]) })}</span></p>
        </div>
        <dl className="flex flex-wrap gap-x-6 gap-y-2 text-sm tabular-nums">
          {facts.map(([label, text]) => <div key={label}><dt className="text-xs text-muted">{t(label)}</dt><dd className="font-medium">{text}</dd></div>)}
        </dl>
      </section>

      {warnings.length > 0 && (
        <ul role="note" aria-label={t("Warnings")} className="space-y-1.5 rounded-xl border border-down/50 bg-down/10 px-3 py-2 text-sm">
          {warnings.map((w, i) => <li key={i} className="flex gap-2"><span className="mt-px shrink-0"><Icon name="info" size={18} /></span><span>{w}</span></li>)}
        </ul>
      )}

      <div className="cells grid gap-3 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Section className="flex flex-col" title={t("Value over time")} actions={(
          <div role="group" aria-label={t("Chart shows")} className="flex">
            <Button active={mode === "value"} onClick={() => setMode("value")}>{t("Value")}</Button><Button active={mode === "return"} onClick={() => setMode("return")}>{t("In percent")}</Button>
          </div>
        )}>
          {dates.length > 1 && <PerformanceChart dates={dates} lines={lines} format={mode === "value" ? money : percent} theme={theme} label={t("Value of the strategy and of the comparison")} />}
        </Section>
        <Section title={t("Risk and return")}>
          <table className="w-full text-sm tabular-nums">
            <thead className="text-xs text-muted"><tr><td /><th scope="col" className="pb-1 text-right font-normal">{t("Strategy")}</th><th scope="col" className="pb-1 pl-3 text-right font-normal">{rival}</th></tr></thead>
            <tbody>
              {rows.map(([name, mine, theirs, about]) => (
                <tr key={name} className="border-t border-line/60 align-top">
                  <th scope="row" className="py-1.5 pr-2 text-left font-normal">{t(name)}{about && <span className="block text-xs text-muted">{about}</span>}</th>
                  <td className="whitespace-nowrap py-1.5 text-right font-semibold">{mine}</td><td className="whitespace-nowrap py-1.5 pl-3 text-right">{theirs}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>
      </div>

      <Section title={t("What this test doesn’t know")}><ul className="list-disc space-y-1 pl-5 text-sm">{limits.map((l) => <li key={l}>{l}</li>)}</ul></Section>

      {owned.length > 0 && (
        <Section title={t("What it has at the end")}>
          <ul className="grid gap-x-8 text-sm tabular-nums sm:grid-cols-2 xl:grid-cols-3">
            {[...owned].sort((a, b) => b.value - a.value).map((o) => (
              <li key={o.symbol} className="flex items-baseline justify-between gap-3 border-t border-line/60 py-1.5">
                <span className="min-w-0"><button type="button" className="font-medium hover:underline" onClick={() => onPick(o.symbol)}>{tData(nameOf(o.symbol))}</button> <span className="text-xs text-muted">{countShares(o.symbol, o.shares)}</span></span>
                <span className="whitespace-nowrap">{money(o.value)} <span className={`text-xs ${changeColor(o.value - o.cost)}`}>{formatPercent((o.value / o.cost - 1) * 100)}</span></span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section title={t("All trades")} about={t("The newest first. Prices are the opening prices of the day.")}>
        {trades.length === 0 ? <p className="text-sm text-muted">{t("The strategy never bought anything.")}{test.too_expensive > 0 && ` ${t("The money was not enough for one share.")}`}</p> : (
          <div className="overflow-x-auto">
            <table className="w-full whitespace-nowrap text-right text-sm tabular-nums">
              <thead className="text-xs text-muted"><tr>
                <th className={`${head} text-left`}>{t("Date")}</th><th className={`${head} text-left`}>{t("Company")}</th><th className={`${head} text-left`}>{t("Trade")}</th>
                <th className={head}>{t("Price")}</th><th className={head}>{t("Amount")}</th><th className={head}>{t("Fee")}</th><th className={head}>{t("Part of the day’s trading")}</th><th className={head}>{t("Result")}</th>
              </tr></thead>
              <tbody>
                {newest.slice(0, all ? undefined : SHOWN).map((x, i) => (
                  <tr key={i} className="border-t border-line/60">
                    <td className="px-2 py-1.5 text-left">{formatDate(x.date)}</td>
                    <td className="px-2 text-left"><button type="button" title={nameOf(x.symbol)} className="font-medium hover:underline" onClick={() => onPick(x.symbol)}>{x.symbol}</button></td>
                    <td className="px-2 text-left">{x.shares > 0 ? t("Bought") : t("Sold")} {countShares(x.symbol, Math.abs(x.shares))}</td>
                    <td className="px-2">{formatPrice(x.price)}</td><td className="px-2">{money(Math.abs(x.shares * x.price))}</td><td className="px-2">{money(x.fee)}</td>
                    <td className={`px-2 ${isLarge(x) ? "font-semibold text-down" : ""}`}>{x.part === undefined ? "–" : x.part > 1 ? t("more than all") : withPercent(formatOne(x.part * 100))}</td>
                    <td className={`px-2 ${changeColor(x.gain)}`}>{x.gain === undefined ? "" : `${formatMoney(x.gain, true)} (${formatPercent(x.gain_percent ?? 0)})`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {!all && trades.length > SHOWN && <Button className="mt-2 border border-line" onClick={() => setAll(true)}>{t("Show all {n}", { n: trades.length })}</Button>}
      </Section>
      <Months dates={dates} percent={own} />
    </div>
  );
}
