"use client";

import { t, tData, Text } from "@/lib/language";
import { ReactNode, useState } from "react";
import { changeColor, formatDate, formatOne, formatPercent, monthNames, sentenceCase, withPercent } from "@/lib/format";
import { calendarReturns, Company, Entry, holdingValue, risk, sum, Track } from "@/lib/portfolio";
import { sliceColors, Theme } from "@/lib/theme";
import { Button } from "../terminal/ui";
import { Money } from "./Holdings";
import Pie, { share, Slice } from "./Pie";

export function Section({ title, about, actions, className = "", children }: { title: string; about?: ReactNode; actions?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section aria-label={title} className={`surface min-w-0 rounded-2xl bg-panel p-3 md:p-5 ${className}`}>
      <div className="head mb-3 flex flex-wrap items-center justify-between gap-2">
        <div><h2 className="font-display text-lg font-semibold">{title}</h2>{about && <p className="text-xs text-muted">{about}</p>}</div>
        {actions}
      </div>
      {children}
    </section>
  );
}

const COUNTRY: Record<string, string> = { XLJU: "Slovenia", XZAG: "Croatia", XWBO: "Austria" };
const SPLIT_BY: Record<"company" | "sector" | "country", Text> = { company: "Company", sector: "Sector", country: "Country" };

/** How the value is divided */
export function Allocation({ track, companies, nameOf, money, theme }: { track: Track; companies: Company[]; nameOf: (s: string) => string; money: Money; theme: Theme }) {
  const [by, setBy] = useState<keyof typeof SPLIT_BY>("company");
  const [active, setActive] = useState<string | null>(null);
  const parts = new Map<string, { value: number; symbol?: string }>();
  // in the order of buying, so that a color stays with its company when values change
  for (const h of track.holdings) {
    if (h.shares <= 0) continue;
    const c = companies.find((x) => x.symbol === h.symbol);
    const name = by === "company" ? nameOf(h.symbol) : by === "country" ? tData(COUNTRY[c?.mic ?? ""] ?? "Other") : c?.sector ? sentenceCase(tData(c.sector)) : t("Other");
    parts.set(name, { value: (parts.get(name)?.value ?? 0) + holdingValue(h), symbol: by === "company" ? h.symbol : undefined });
  }
  const colors = sliceColors(theme);
  const bySize = [...parts].map(([name, p]) => ({ name, ...p })).filter((p) => p.value > 0).sort((a, b) => b.value - a.value);
  // more than eight colors cannot be told apart, so the smallest share one slice
  const own = bySize.slice(0, bySize.length > colors.length ? colors.length - 1 : colors.length);
  const small = bySize.slice(own.length);
  const order = [...parts.keys()].filter((name) => own.some((p) => p.name === name));
  const colorOf = (name: string) => (order.includes(name) ? colors[order.indexOf(name)] : theme.muted);
  const cash = track.cash > 0.005 ? [{ name: t("Cash"), value: track.cash, color: theme.chart.rest }] : [];
  const rest = t("{n} smaller", { n: small.length });
  const slices: Slice[] = [
    ...own.map((p) => ({ ...p, color: colorOf(p.name) })),
    ...(small.length ? [{ name: rest, value: sum(small.map((p) => p.value)), color: theme.muted }] : []),
    ...cash,
  ];
  const rows = [...bySize.map((p) => ({ name: p.name, value: p.value, color: colorOf(p.name) })), ...cash].sort((a, b) => b.value - a.value);
  const total = sum(rows.map((r) => r.value));
  const sliceOf = (name: string) => (small.some((p) => p.name === name) ? rest : name);
  return (
    <Section title={t("How it is split")} className="@container" actions={(
      <div role="group" aria-label={t("Split by")} className="flex">{(Object.keys(SPLIT_BY) as (keyof typeof SPLIT_BY)[]).map((k) => <Button key={k} active={k === by} onClick={() => { setBy(k); setActive(null); }}>{t(SPLIT_BY[k])}</Button>)}</div>
    )}>
      {rows.length === 0 ? <p className="text-sm text-muted">{t("Nothing to split yet.")}</p> : (
        <div className="flex flex-col gap-3 @xl:flex-row @xl:items-center @xl:gap-6">
          <Pie slices={slices} active={active} onActive={setActive} label={`${t("Split by")}: ${t(SPLIT_BY[by])}`} />
          <ul className="max-h-64 min-w-0 flex-1 overflow-y-auto text-sm tabular-nums" onMouseLeave={() => setActive(null)}>
            {rows.map((r) => (
              <li key={r.name} title={r.name} onMouseEnter={() => setActive(sliceOf(r.name))} className={`flex items-center gap-2 rounded-lg px-1.5 py-1 ${active === sliceOf(r.name) ? "bg-raised" : ""}`}>
                <span aria-hidden className="size-3 shrink-0 rounded-sm" style={{ background: r.color }} />
                <span className="min-w-0 flex-1 truncate">{r.name}</span>
                <span className="shrink-0 text-muted">{money(r.value)}</span>
                <span className="w-14 shrink-0 text-right font-medium">{share(r.value / total)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Section>
  );
}

/** Gain or loss of each company in the chosen period */
export function Contributions({ track, start, period, nameOf, money }: { track: Track; start: number; period: string; nameOf: (s: string) => string; money: Money }) {
  const gain = (values: number[], flows: number[]) => values[values.length - 1] - (start < 0 ? 0 : values[start]) - sum(flows, start + 1);
  const rows = track.holdings.map((h) => ({ name: nameOf(h.symbol), gain: gain(h.values, h.flows) }));
  const other = gain(track.values, track.flows) - sum(rows.map((r) => r.gain));
  if (Math.abs(other) > 0.005) rows.push({ name: t("Interest and account fees"), gain: other });
  const shown = rows.filter((r) => Math.abs(r.gain) > 0.005).sort((a, b) => b.gain - a.gain);
  const largest = Math.max(...shown.map((r) => Math.abs(r.gain)), 1e-9);
  return (
    <Section title={t("What moved it")} about={`${t("Gain or loss of each company, with dividends.")} ${period}.`}>
      {shown.length === 0 ? <p className="text-sm text-muted">{t("No gains or losses in this time.")}</p> : (
        <ul className="max-h-80 space-y-1.5 overflow-y-auto pr-1 text-sm tabular-nums">
          {shown.map((r) => (
            <li key={r.name} className="grid grid-cols-[minmax(0,9rem)_1fr_auto] items-center gap-3">
              <span className="truncate">{r.name}</span>
              <span aria-hidden className="flex h-3.5">
                <span className="flex flex-1 justify-end border-r border-muted">{r.gain < 0 && <span className="rounded-l bg-down" style={{ width: `${(-r.gain / largest) * 100}%` }} />}</span>
                <span className="flex-1">{r.gain > 0 && <span className="block h-full rounded-r bg-up" style={{ width: `${(r.gain / largest) * 100}%` }} />}</span>
              </span>
              <span className={`w-24 text-right ${changeColor(r.gain)}`}>{money(r.gain, true)}</span>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

export function Months({ dates, percent }: { dates: string[]; percent: number[] }) {
  const rows = calendarReturns(dates, percent);
  const largest = Math.max(4, ...rows.flatMap((r) => r.months.map((m) => Math.min(15, Math.abs(m ?? 0)))));
  const cell = (v: number | null, key: string | number, bold = false) => (
    <td key={key} className={`h-9 min-w-13 rounded text-center ${bold ? "font-semibold" : ""}`}
      style={v === null ? undefined : { background: `color-mix(in srgb, var(--color-${v >= 0 ? "up" : "down"}) ${Math.round(Math.min(1, Math.abs(v) / largest) * 32)}%, transparent)` }}>
      {v === null ? "" : `${v > 0.04 ? "+" : v < -0.04 ? "−" : ""}${formatOne(v)}`}
    </td>
  );
  return (
    <Section title={t("Month by month")} about={t("Return in percent")}>
      <div className="overflow-x-auto">
        <table className="w-full border-separate border-spacing-0.5 text-xs tabular-nums">
          <thead><tr className="text-muted"><td /><th scope="col" className="px-1 text-center font-semibold text-ink">{t("Year")}</th>{monthNames().map((m) => <th key={m} scope="col" className="font-normal">{m}</th>)}</tr></thead>
          <tbody>{rows.map((r) => <tr key={r.name}><th scope="row" className="pr-2 text-left font-medium">{r.name}</th>{cell(r.year, "year", true)}{r.months.map((m, i) => cell(m, i))}</tr>)}</tbody>
        </table>
      </div>
    </Section>
  );
}

export function Dividends({ entries, value, nameOf, money }: { entries: Entry[]; value: number; nameOf: (s: string) => string; money: Money }) {
  const paid = entries.filter((e) => e.type === "dividend");
  const add = (key: (e: Entry) => string) => {
    const all = new Map<string, number>();
    for (const e of paid) all.set(key(e), (all.get(key(e)) ?? 0) + e.amount! - e.fees);
    return [...all];
  };
  const years = add((e) => e.date.slice(0, 4)).sort((a, b) => b[0].localeCompare(a[0]));
  const companies = add((e) => nameOf(e.symbol!)).sort((a, b) => b[1] - a[1]);
  const yearAgo = new Date(Date.now() - 365 * 86_400_000).toISOString().slice(0, 10);
  const recent = sum(paid.filter((e) => e.date > yearAgo).map((e) => e.amount! - e.fees));
  const largest = Math.max(...years.map((y) => y[1]), 1e-9);
  return (
    <Section title={t("Dividends")}>
      {paid.length === 0 ? <p className="text-sm text-muted">{t("Add the dividends you receive, and they count in your return.")}</p> : (
        <div className="text-sm tabular-nums">
          <p><span className="font-display text-2xl font-semibold">{money(recent)}</span> <span className="text-muted">{t("in the last 12 months")}{value > 0 ? `, ${t("{part} of today’s value", { part: withPercent(formatOne((recent / value) * 100)) })}` : ""}</span></p>
          <ul className="mt-3 space-y-1.5">
            {years.map(([year, amount]) => (
              <li key={year} className="grid grid-cols-[2.5rem_1fr_auto] items-center gap-3"><span>{year}</span><span aria-hidden className="h-3.5"><span className="block h-full rounded-r bg-accent" style={{ width: `${Math.max(0, amount / largest) * 100}%` }} /></span><span>{money(amount)}</span></li>
            ))}
          </ul>
          <p className="mt-4 text-xs text-muted">{t("By company, all years")}</p>
          <ul className="mt-1 space-y-1">{companies.map(([name, amount]) => <li key={name} className="flex justify-between gap-3"><span className="truncate">{name}</span><span>{money(amount)}</span></li>)}</ul>
        </div>
      )}
    </Section>
  );
}

export function Risk({ dates, percent, index, yearly, period }: { dates: string[]; percent: number[]; index: { name: string; percent: number[] } | null; yearly: number | null; period: string }) {
  const own = risk(dates, percent);
  const other = index && risk(dates, index.percent);
  const rows: [string, string, string | null, string][] = [
    [t("Biggest fall"), formatPercent(own.fall.percent), other && formatPercent(other.fall.percent), own.fall.percent < 0 ? t("From the high on {from} to {to}", { from: formatDate(own.fall.from), to: formatDate(own.fall.to) }) : t("No fall in this time")],
    [t("Ups and downs in a year"), own.volatility === null ? "–" : `±${withPercent(formatOne(own.volatility))}`, other && (other.volatility === null ? "–" : `±${withPercent(formatOne(other.volatility))}`), t("Volatility of the daily changes. Lower is calmer.")],
    [t("Yearly return on your money"), yearly === null ? "–" : formatPercent(yearly), null, yearly === null ? t("Shown for a year or more") : t("Counts when and how much you put in")],
  ];
  return (
    <Section title={t("Risk and return")} about={`${period}.`}>
      <table className="w-full text-sm tabular-nums">
        <thead className="text-xs text-muted"><tr><td /><th scope="col" className="pb-1 text-right font-normal">{t("You")}</th>{index && <th scope="col" className="pb-1 pl-4 text-right font-normal">{index.name}</th>}</tr></thead>
        <tbody>
          {rows.map(([name, mine, theirs, about]) => (
            <tr key={name} className="border-t border-line/60 align-top">
              <th scope="row" className="py-2 pr-3 text-left font-normal">{name}<span className="block text-xs text-muted">{about}</span></th>
              <td className="py-2 text-right font-semibold">{mine}</td>{index && <td className="py-2 pl-4 text-right">{theirs ?? ""}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </Section>
  );
}
