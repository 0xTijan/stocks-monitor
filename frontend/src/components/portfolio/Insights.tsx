"use client";

import { ReactNode, useState } from "react";
import { changeColor, formatDate, formatPercent, sentenceCase } from "@/lib/format";
import { calendarReturns, Company, Entry, holdingValue, risk, sum, Track } from "@/lib/portfolio";
import { Button } from "../terminal/ui";
import { Money } from "./Holdings";

export function Section({ title, about, actions, className = "", children }: { title: string; about?: ReactNode; actions?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section aria-label={title} className={`surface min-w-0 rounded-2xl bg-panel p-4 md:p-5 ${className}`}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div><h2 className="font-display text-lg font-semibold">{title}</h2>{about && <p className="text-xs text-muted">{about}</p>}</div>
        {actions}
      </div>
      {children}
    </section>
  );
}

const COUNTRY: Record<string, string> = { XLJU: "Slovenia", XZAG: "Croatia", XWBO: "Austria" };
const SPLIT_BY = { company: "Company", sector: "Sector", country: "Country" };

/** How the value is divided */
export function Allocation({ track, companies, nameOf, money }: { track: Track; companies: Company[]; nameOf: (s: string) => string; money: Money }) {
  const [by, setBy] = useState<keyof typeof SPLIT_BY>("company");
  const parts = new Map<string, number>();
  for (const h of track.holdings) {
    if (h.shares <= 0) continue;
    const c = companies.find((x) => x.symbol === h.symbol);
    const name = by === "company" ? nameOf(h.symbol) : by === "country" ? COUNTRY[c?.mic ?? ""] ?? "Other" : c?.sector ? sentenceCase(c.sector) : "Other";
    parts.set(name, (parts.get(name) ?? 0) + holdingValue(h));
  }
  if (track.cash > 0.005) parts.set("Cash", track.cash);
  const rows = [...parts].sort((a, b) => b[1] - a[1]);
  const total = sum(rows.map((r) => r[1]));
  const largest = rows[0]?.[1] ?? 1;
  return (
    <Section title="How it is split" actions={(
      <div role="group" aria-label="Split by" className="flex">{(Object.keys(SPLIT_BY) as (keyof typeof SPLIT_BY)[]).map((k) => <Button key={k} active={k === by} onClick={() => setBy(k)}>{SPLIT_BY[k]}</Button>)}</div>
    )}>
      {rows.length === 0 ? <p className="text-sm text-muted">Nothing to split yet.</p> : (
        <ul className="max-h-80 space-y-2.5 overflow-y-auto pr-1 text-sm tabular-nums">
          {rows.map(([name, value]) => (
            <li key={name} title={money(value)}>
              <div className="flex justify-between gap-3"><span className="truncate">{name}</span><span className="shrink-0"><span className="text-muted">{money(value)}</span> <span className="inline-block w-14 text-right font-medium">{((value / total) * 100).toFixed(1)}%</span></span></div>
              <div aria-hidden className="mt-1 h-2 rounded-r bg-accent" style={{ width: `${Math.max(0.5, (value / largest) * 100)}%`, opacity: name === "Cash" ? 0.45 : 1 }} />
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

/** Gain or loss of each company in the chosen period */
export function Contributions({ track, start, period, nameOf, money }: { track: Track; start: number; period: string; nameOf: (s: string) => string; money: Money }) {
  const gain = (values: number[], flows: number[]) => values[values.length - 1] - (start < 0 ? 0 : values[start]) - sum(flows, start + 1);
  const rows = track.holdings.map((h) => ({ name: nameOf(h.symbol), gain: gain(h.values, h.flows) }));
  const other = gain(track.values, track.flows) - sum(rows.map((r) => r.gain));
  if (Math.abs(other) > 0.005) rows.push({ name: "Interest and account fees", gain: other });
  const shown = rows.filter((r) => Math.abs(r.gain) > 0.005).sort((a, b) => b.gain - a.gain);
  const largest = Math.max(...shown.map((r) => Math.abs(r.gain)), 1e-9);
  return (
    <Section title="What moved it" about={`Gain or loss of each company, with dividends. ${period}.`}>
      {shown.length === 0 ? <p className="text-sm text-muted">No gains or losses in this time.</p> : (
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

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function Months({ dates, percent }: { dates: string[]; percent: number[] }) {
  const rows = calendarReturns(dates, percent);
  const largest = Math.max(4, ...rows.flatMap((r) => r.months.map((m) => Math.min(15, Math.abs(m ?? 0)))));
  const cell = (v: number | null, key: string | number, bold = false) => (
    <td key={key} className={`h-9 min-w-13 rounded text-center ${bold ? "font-semibold" : ""}`}
      style={v === null ? undefined : { background: `color-mix(in srgb, var(--color-${v >= 0 ? "up" : "down"}) ${Math.round(Math.min(1, Math.abs(v) / largest) * 32)}%, transparent)` }}>
      {v === null ? "" : `${v > 0.04 ? "+" : v < -0.04 ? "−" : ""}${Math.abs(v).toFixed(1)}`}
    </td>
  );
  return (
    <Section title="Month by month" about="Return in percent">
      <div className="overflow-x-auto">
        <table className="w-full border-separate border-spacing-0.5 text-xs tabular-nums">
          <thead><tr className="text-muted"><td /><th scope="col" className="px-1 text-center font-semibold text-ink">Year</th>{MONTHS.map((m) => <th key={m} scope="col" className="font-normal">{m}</th>)}</tr></thead>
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
    <Section title="Dividends">
      {paid.length === 0 ? <p className="text-sm text-muted">Add the dividends you receive, and they count in your return.</p> : (
        <div className="text-sm tabular-nums">
          <p><span className="font-display text-2xl font-semibold">{money(recent)}</span> <span className="text-muted">in the last 12 months{value > 0 ? `, ${((recent / value) * 100).toFixed(1)}% of today’s value` : ""}</span></p>
          <ul className="mt-3 space-y-1.5">
            {years.map(([year, amount]) => (
              <li key={year} className="grid grid-cols-[2.5rem_1fr_auto] items-center gap-3"><span>{year}</span><span aria-hidden className="h-3.5"><span className="block h-full rounded-r bg-accent" style={{ width: `${Math.max(0, amount / largest) * 100}%` }} /></span><span>{money(amount)}</span></li>
            ))}
          </ul>
          <p className="mt-4 text-xs text-muted">By company, all years</p>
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
    ["Biggest fall", formatPercent(own.fall.percent), other && formatPercent(other.fall.percent), own.fall.percent < 0 ? `From the high on ${formatDate(own.fall.from)} to ${formatDate(own.fall.to)}` : "No fall in this time"],
    ["Ups and downs in a year", own.volatility === null ? "–" : `±${own.volatility.toFixed(1)}%`, other && (other.volatility === null ? "–" : `±${other.volatility.toFixed(1)}%`), "Volatility of the daily changes. Lower is calmer."],
    ["Yearly return on your money", yearly === null ? "–" : formatPercent(yearly), null, yearly === null ? "Shown for a year or more" : "Counts when and how much you put in"],
  ];
  return (
    <Section title="Risk and return" about={`${period}.`}>
      <table className="w-full text-sm tabular-nums">
        <thead className="text-xs text-muted"><tr><td /><th scope="col" className="pb-1 text-right font-normal">You</th>{index && <th scope="col" className="pb-1 pl-4 text-right font-normal">{index.name}</th>}</tr></thead>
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
