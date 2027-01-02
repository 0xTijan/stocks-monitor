"use client";

import { ReactNode, useEffect, useState } from "react";
import { CompanyNews, Instrument, loadCompanyNews } from "@/lib/api";
import { formatDate, formatShares, sentenceCase } from "@/lib/format";
import { getLanguage, t, tData } from "@/lib/language";
import { Button } from "../terminal/ui";

const FIRST = 8;

function Links({ title, items, empty }: { title: string; items: { title: string; published: string; url: string; more?: number }[]; empty: string }) {
  const [all, setAll] = useState(false);
  return (
    <section>
      <h3 className="font-display text-base font-semibold">{title}</h3>
      {items.length === 0 ? <p className="mt-1 text-muted">{empty}</p> : (
        <ul className="mt-1">
          {(all ? items : items.slice(0, FIRST)).map((x) => (
            <li key={x.url} className="border-t border-line/60 py-2">
              <a href={x.url} target="_blank" rel="noopener noreferrer" className="break-words text-accent underline">{x.title}</a>
              <span className="block text-xs text-muted">{formatDate(x.published)}{x.more ? `, ${t("and {n} older with the same title", { n: x.more })}` : ""}</span>
            </li>
          ))}
        </ul>
      )}
      {!all && items.length > FIRST && <Button className="mt-2 border border-line" onClick={() => setAll(true)}>{t("Show all {n}", { n: items.length })}</Button>}
    </section>
  );
}

/** Who the company is, and links to what it published */
export default function About({ instrument, shares }: { instrument: Instrument; shares: number | null }) {
  const [news, setNews] = useState<CompanyNews | "failed" | null>(null);
  useEffect(() => {
    let active = true;
    loadCompanyNews(instrument.isin, getLanguage()).then((n) => active && setNews(n), () => active && setNews("failed"));
    return () => { active = false; };
  }, [instrument.isin]);
  const isZagreb = instrument.country === "Croatia";
  const facts: [string, ReactNode][] = ([
    [t("Symbol"), instrument.symbol], ["ISIN", instrument.isin],
    [t("Exchange"), isZagreb ? t("Zagreb") : t("Ljubljana")],
    [t("Sector"), instrument.sector && sentenceCase(tData(instrument.sector))],
    [t("Shares"), shares && formatShares(Math.round(shares))],
    [t("Website"), instrument.website && <a className="text-accent underline" href={instrument.website} target="_blank" rel="noopener noreferrer">{instrument.website.replace(/^https?:\/\/(www\.)?|\/$/g, "")}</a>],
  ] as [string, ReactNode][]).filter(([, v]) => v);
  const quarter = (r: { year?: number; quarter?: number }) =>
    r.quarter ? t("Report of the {n}. quarter of {year}", { n: r.quarter, year: r.year ?? "" }) : t("Yearly report {year}", { year: r.year ?? "" });
  return (
    <div className="space-y-6">
      {instrument.description && <p className="max-w-prose leading-relaxed">{instrument.description}</p>}
      <dl className="grid grid-cols-2 gap-x-6 gap-y-3 @xl:grid-cols-3">
        {facts.map(([label, value]) => <div key={label} className="min-w-0"><dt className="text-xs text-muted">{label}</dt><dd className="break-words">{value}</dd></div>)}
      </dl>
      {news === null ? <p className="text-muted">{t("Asking the exchange for reports and announcements…")}</p>
        : news === "failed" ? <p className="text-muted">{t("The website of the exchange did not answer, so reports and announcements are missing. Try again later.")}</p> : (
          <>
            <div className="grid gap-x-10 gap-y-6 @2xl:grid-cols-2">
              <Links title={t("Reports")} items={news.reports.map((r) => ({ ...r, title: r.title ?? quarter(r) }))} empty={t("There are none on the website of the exchange.")} />
              <Links title={t("Announcements")} items={news.announcements} empty={t("There are none on the website of the exchange.")} />
            </div>
            <p className="text-xs text-muted">{t("Links open the official page of the exchange, with the documents as PDF.")} <a className="text-accent underline" href={news.page} target="_blank" rel="noopener noreferrer">{isZagreb ? t("Everything of this company") : t("Search all announcements")}</a></p>
          </>
        )}
    </div>
  );
}
