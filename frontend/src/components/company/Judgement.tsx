"use client";

import { useState } from "react";
import { formatDigits, formatMoney, formatPrice, formatShares, withEuro, withPercent } from "@/lib/format";
import { Numbers } from "@/lib/fundamentals";
import { t } from "@/lib/language";
import { Position } from "@/lib/portfolio";
import { LEAST, remarks, score, ScorePart, total } from "@/lib/score";
import { Icon } from "../terminal/ui";

const Answer = ({ met }: { met: boolean | null }) => (
  <span className={`mt-0.5 shrink-0 ${met === null ? "text-muted" : met ? "text-up" : "text-down"}`}>
    {met === null ? <span aria-hidden className="inline-block w-4 text-center">–</span> : <Icon name={met ? "check" : "close"} size={16} />}
    <span className="sr-only">{t(met === null ? "Missing" : met ? "Yes" : "No")}</span>
  </span>
);

function Part({ part, open, onOpen }: { part: ScorePart; open: boolean; onOpen: () => void }) {
  const isKnown = part.known >= LEAST;
  return (
    <div className="tile self-start overflow-hidden rounded-xl bg-raised">
      <button type="button" aria-expanded={open} onClick={onOpen} className="block w-full px-3 py-2.5 text-left hover:bg-selected">
        <span className="flex items-baseline justify-between gap-2">
          <span className="font-semibold">{t(part.label)}</span>
          <span className="flex items-center gap-1 tabular-nums text-muted">{isKnown ? t("{n} of {all}", { n: part.points, all: part.known }) : t("too few numbers")}<Icon name={open ? "up" : "down"} size={14} /></span>
        </span>
        {/* one piece for every rule: met, not met, and not known */}
        <span aria-hidden className="mt-2 flex gap-0.5">
          {[...part.rules].sort((a, b) => Number(b.met ?? -1) - Number(a.met ?? -1)).map((r, i) => (
            <span key={i} className={`h-2 flex-1 rounded-sm ${r.met && isKnown ? "bg-accent" : r.met === null || !isKnown ? "border border-dashed border-muted/60" : "bg-line"}`} />
          ))}
        </span>
      </button>
      {open && (
        <ul className="space-y-1.5 border-t border-line px-3 py-2.5">
          {part.rules.map((r) => (
            <li key={r.text} className="flex gap-2"><Answer met={r.met} /><span className="min-w-0 flex-1">{r.text}</span><span className="max-w-[45%] text-right tabular-nums text-muted">{r.found}</span></li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Four parts with up to five points each. Every point is a rule that can be read. */
export function Score({ numbers }: { numbers: Numbers }) {
  const [open, setOpen] = useState<string[]>([]);
  const parts = score(numbers);
  const { points, known } = total(parts);
  const isMissing = parts.some((p) => p.known < p.rules.length);
  return (
    <section>
      <h3 className="mb-2 flex flex-wrap items-baseline gap-x-3 font-display text-base font-semibold">{t("Score")}
        <span className="font-sans text-sm font-normal text-muted">{known > 0 ? t("{n} of {all} points", { n: points, all: known }) : t("too few numbers")}</span></h3>
      <div className="grid gap-2 @xl:grid-cols-2">
        {parts.map((p) => <Part key={p.id} part={p} open={open.includes(p.id)} onOpen={() => setOpen(open.includes(p.id) ? open.filter((x) => x !== p.id) : [...open, p.id])} />)}
      </div>
      <p className="mt-2 text-xs text-muted">{t("A point for every rule that is met. Open a part to see its rules.")} {isMissing && t("Rules without a number don’t count.")} {t("The same rules apply to very different companies, so the score is a start and no advice.")}</p>
    </section>
  );
}

export function StandsOut({ numbers, onRow }: { numbers: Numbers; onRow: (row: string) => void }) {
  const found = remarks(numbers);
  if (found.length === 0) return null;
  return (
    <section>
      <h3 className="mb-2 font-display text-base font-semibold">{t("What stands out")}</h3>
      <ul className="space-y-1">
        {found.map((r) => (
          <li key={r.text}>
            <button type="button" title={t("Show the numbers")} onClick={() => onRow(r.row)} className="group flex w-full gap-2 py-0.5 text-left">
              <span className={`mt-0.5 shrink-0 ${r.tone === "good" ? "text-up" : r.tone === "bad" ? "text-down" : "text-muted"}`}><Icon name={r.tone === "good" ? "plus" : r.tone === "bad" ? "minus" : "info"} size={16} /><span className="sr-only">{t(r.tone === "good" ? "Good" : r.tone === "bad" ? "Bad" : "Note")}: </span></span>
              <span className="group-hover:text-accent group-hover:underline">{r.text}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

const HIDDEN = "•••••";
/** The company as the user owns it: with the price that they paid, not that of today */
export function MyPosition({ numbers: { now }, position: { owned: shares, average_price }, price, hideMoney }: { numbers: Numbers; position: Position; price: number | null; hideMoney: boolean }) {
  const money = (v: number) => (hideMoney ? HIDDEN : formatMoney(v));
  const part = (v: number) => withPercent(formatDigits(v, 1));
  // free shares have no price
  const paid = average_price > 0 ? average_price : null;
  const rows: [string, string, string?][] = [
    [t("Shares"), formatShares(shares)],
    ...(price ? [[t("Value"), money(shares * price)] as [string, string]] : []),
    ...(paid ? [[t("Average price"), withEuro(formatPrice(paid)), t("With fees")] as [string, string, string]] : []),
    ...(now.eps !== null ? [[t("Your part of the yearly profit"), money(shares * now.eps), t("Your shares × earnings per share, also when it is not paid out")] as [string, string, string]] : []),
    ...(now.eps !== null && now.eps > 0 && paid ? [[t("P/E at your price"), formatDigits(paid / now.eps, 1), t("Your average price ÷ earnings per share")] as [string, string, string]] : []),
    ...(now.dividends !== null ? [[t("Dividends of the last 12 months"), money(shares * now.dividends), t("For the shares that you own today, before tax")] as [string, string, string]] : []),
    ...(now.dividends !== null && paid ? [[t("Yield on your price"), part((now.dividends / paid) * 100), t("Dividends of the last 12 months ÷ your average price")] as [string, string, string]] : []),
  ];
  return (
    <section>
      <h3 className="mb-2 font-display text-base font-semibold">{t("My position")}</h3>
      <dl className="grid gap-x-8 @xl:grid-cols-2">
        {rows.map(([name, value, about]) => (
          <div key={name} className="flex items-baseline justify-between gap-3 border-b border-line/60 py-1.5">
            <dt>{name}{about && <span className="block text-xs text-muted">{about}</span>}</dt><dd className="whitespace-nowrap font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
