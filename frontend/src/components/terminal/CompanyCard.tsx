"use client";

import { t, tData, Text } from "@/lib/language";
import { useEffect, useState } from "react";
import { Instrument } from "@/lib/api";
import { changeColor, formatCompact, formatMoney, formatOwned, formatPercent, formatPrice, perUnit, sentenceCase, withEuro, withPercent } from "@/lib/format";
import { evaluate } from "@/lib/evaluator";
import { Period, Stat } from "@/lib/market";
import { Holding, holdingValue } from "@/lib/portfolio";
import Logo from "./Logo";
import { Button, Icon } from "./ui";

const PERIODS: { id: Period; label: Text }[] = [
  { id: "week", label: "1W" }, { id: "month", label: "1M" }, { id: "quarter", label: "3M" },
  { id: "half", label: "6M" }, { id: "ytd", label: "YTD" }, { id: "year", label: "1Y" },
];

/** P/E and dividend yield of today, calculated by the same engine as in scripts. Missing when they are not known. */
export function useValuation({ symbol, kind }: Instrument, refresh: number) {
  const [values, setValues] = useState<{ pe?: number; dividend_yield?: number }>({});
  useEffect(() => {
    if (kind !== "stock") return;
    let active = true;
    Promise.all((["pe", "dividend_yield"] as const).map(async (word) => {
      const { matching_items } = await evaluate(`SORT(items=[${symbol}], property=${word})`);
      const value = matching_items?.[0]?.extra_data.get(word);
      return [word, value && "Number" in value ? value.Number : undefined];
    })).then((all) => active && setValues(Object.fromEntries(all))).catch(() => {});
    return () => { active = false; };
  }, [symbol, kind, refresh]);
  return values;
}

export default function CompanyCard({ instrument, stat, holding, hideMoney, refresh, plain, onPortfolio, onAddTrade, onNumbers, onNews }: {
  instrument: Instrument;
  stat: Stat | undefined;
  /** When it is in the portfolio */
  holding: Holding | undefined;
  hideMoney: boolean;
  /** Its name and price already stand above */
  plain?: boolean;
  /** Changes when there are new prices or results */
  refresh: number;
  onPortfolio: () => void;
  onAddTrade: () => void;
  /** Opens the window with its business */
  onNumbers: () => void;
  onNews: () => void;
}) {
  const [more, setMore] = useState(false);
  const { pe, dividend_yield } = useValuation(instrument, refresh);
  const isMetal = instrument.kind === "metal";
  const facts = isMetal ? [] : [
    [t("Market cap"), instrument.marketCap && withEuro(formatCompact(instrument.marketCap))],
    [t("P/E"), pe !== undefined && formatPrice(pe), t("Price divided by the earnings per share of the last published year")],
    [t("Dividend yield"), dividend_yield !== undefined && withPercent(formatPrice(dividend_yield)), t("Dividends of a year as a part of the price")],
    [t("Sector"), instrument.sector && sentenceCase(tData(instrument.sector))],
    [t("Country"), instrument.country && tData(instrument.country)],
    ["ISIN", instrument.isin],
  ].filter(([, v]) => v);
  const gain = holding ? holdingValue(holding) - holding.cost : 0;

  return (
    <section aria-label={instrument.name} className={plain ? "text-sm" : "overflow-y-auto px-4 py-3 text-sm"}>
      {!plain && <div className="flex items-center gap-3">
        <Logo symbol={instrument.symbol} size={44} />
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold">{instrument.name}</h2>
          <p className="tabular-nums">
            <span className="text-xl font-semibold">{instrument.price === null ? "–" : formatPrice(instrument.price)}</span><span className="text-muted">{perUnit(instrument.symbol)}</span>{" "}
            {instrument.change !== null && <span className={changeColor(instrument.change)}>{formatPercent(instrument.change)}</span>}
          </p>
        </div>
      </div>}

      <dl className="mt-3 grid grid-cols-3 gap-1">
        {PERIODS.map(({ id, label }) => {
          const change = stat?.periods[id] ?? null;
          return (
            <div key={id} className="tile rounded bg-raised px-2 py-1.5">
              <dt className="text-xs text-muted">{t(label)}</dt>
              <dd className={`tabular-nums ${changeColor(change)}`}>{change === null ? "–" : formatPercent(change)}</dd>
            </div>
          );
        })}
      </dl>

      {holding ? (
        <button type="button" onClick={onPortfolio} title={t("Open the portfolio")} className="tile mt-1 flex w-full items-center justify-between gap-3 rounded bg-raised px-2 py-1.5 text-left tabular-nums hover:bg-selected">
          <span><span className="block text-xs text-muted">{t("You own {n}", { n: formatOwned(holding.symbol, holding.shares) })}</span>{hideMoney ? "€ •••" : formatMoney(holdingValue(holding))}</span>
          <span className="text-right"><span className="block text-xs text-muted">{t("Bought at {price}", { price: formatPrice(holding.cost / holding.shares) })}</span><span className={changeColor(gain)}>{holding.cost > 0 ? formatPercent((gain / holding.cost) * 100) : "–"}</span></span>
        </button>
      ) : instrument.kind !== "index" && <Button className="mt-2 border border-line" onClick={onAddTrade}>{t("Add to portfolio")}</Button>}

      <dl className="mt-3 space-y-1">
        {facts.map(([label, value, about]) => (
          <div key={String(label)} title={about || undefined} className="flex justify-between gap-4"><dt className="shrink-0 text-muted">{label}</dt><dd className="text-right">{value}</dd></div>
        ))}
      </dl>
      {instrument.kind === "stock" && <div className="mt-2 flex flex-wrap gap-1.5"><Button className="border border-line" title={t("Revenue, profit, debt, dividends and reports (key 0)")} onClick={onNumbers}><Icon name="ledger" size={16} />{t("Fundamentals")}</Button><Button className="border border-line" onClick={onNews}><Icon name="news" size={16} />{t("News")}</Button></div>}
      {isMetal && <p className="mt-3 text-muted">{t("World market price: the dollar price of futures in New York, turned into euros at the rate of the same day. Coins and small bars cost more in a shop.")}</p>}
      {instrument.description && (
        <p className="mt-3 text-muted">
          {more || instrument.description.length < 140 ? instrument.description : `${instrument.description.slice(0, 130)}… `}
          {!more && instrument.description.length >= 140 && <button type="button" className="text-accent underline" onClick={() => setMore(true)}>{t("More")}</button>}
        </p>
      )}
      {instrument.website && <a className="mt-2 inline-block text-accent underline" href={instrument.website} target="_blank" rel="noopener noreferrer">{t("Website")}</a>}
    </section>
  );
}
