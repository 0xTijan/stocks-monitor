"use client";

import { useMemo, useState } from "react";
import type { CompanyOwners } from "@/lib/api";
import { formatCompact, formatDate, formatDigits, formatShares, withEuro, withPercent } from "@/lib/format";
import { t } from "@/lib/language";
import { KINDS, ownerKinds, restOf, whoDecides } from "@/lib/owners";
import { sliceColors, Theme } from "@/lib/theme";
import Pie, { Slice } from "../portfolio/Pie";
import { Button } from "../terminal/ui";

const part = (v: number) => withPercent(formatDigits(v, v < 1 ? 2 : 1));

interface Row { name: string; about: string | null; share: number; color: string; /** Of the slice that it is in */ slice: string }

/** Every owner gets a line. In the pie, the smallest share a slice, because more colors could not be told apart. */
function split(data: CompanyOwners, theme: Theme) {
  const colors = sliceColors(theme);
  const seen = new Map<string, number>();
  const owners = data.owners.map(({ name, kind, share }) => {
    const times = (seen.get(name) ?? 0) + 1;
    seen.set(name, times);
    return { name: times > 1 ? `${name} (${times})` : name, about: kind === "group" || kind === "own" ? null : t(KINDS[kind].one), share };
  });
  const large = owners.length > colors.length ? colors.length - 1 : owners.length;
  const small = t("{n} smaller", { n: owners.length - large });
  const rows: Row[] = owners.map((o, n) => (n < large ? { ...o, color: colors[n], slice: o.name } : { ...o, color: theme.muted, slice: small }));
  const rest = restOf(data);
  if (rest > 0) rows.push({ name: t("Everyone else"), about: null, share: rest, color: theme.chart.rest, slice: t("Everyone else") });
  const slices: Slice[] = [];
  for (const { slice, share, color } of rows) {
    const found = slices.find((x) => x.name === slice);
    if (found) found.value += share; else slices.push({ name: slice, value: share, color });
  }
  return { rows, slices };
}

/** The pie with its list. Pointing at one marks it in the other. */
function OwnersPie({ data, theme, worth, most }: { data: CompanyOwners; theme: Theme; /** What all shares cost */ worth: number | null; /** Lines in the list */ most?: number }) {
  const [active, setActive] = useState<string | null>(null);
  const { rows, slices } = useMemo(() => split(data, theme), [data, theme]);
  return (
    <div className="flex flex-col gap-4 @xl:flex-row @xl:items-start @xl:gap-8">
      <Pie slices={slices} active={active} onActive={setActive} label={t("Owners")} />
      <ul className="min-w-0 flex-1 tabular-nums" onMouseLeave={() => setActive(null)}>
        {rows.slice(0, most).map((r) => (
          <li key={r.name} onMouseEnter={() => setActive(r.slice)} className={`flex items-center gap-2.5 rounded-lg px-2 py-1.5 ${active === r.slice ? "bg-raised" : ""}`}>
            <span aria-hidden className="size-3 shrink-0 rounded-sm" style={{ background: r.color }} />
            <span className="min-w-0 flex-1 break-words">{r.name}{r.about && <span className="block text-xs text-muted">{r.about}</span>}</span>
            <span className="shrink-0 whitespace-nowrap text-right"><strong className="font-semibold">{part(r.share)}</strong>{worth !== null && <span className="block text-xs text-muted">{withEuro(formatCompact((worth * r.share) / 100))}</span>}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The pie with the largest owners, for the first page */
export function LargestOwners({ data, theme, onAll }: { data: CompanyOwners; theme: Theme; onAll: () => void }) {
  return (
    <section>
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display text-base font-semibold">{t("Largest owners")} <span className="text-xs font-normal text-muted">{t("On {date}", { date: formatDate(data.date) })}</span></h3>
        <Button className="border border-line" onClick={onAll}>{t("All owners")}</Button>
      </div>
      <OwnersPie data={data} theme={theme} worth={null} most={5} />
    </section>
  );
}

/** The register in Zagreb shows the ten largest accounts of today, but only to people: it asks whether you are a robot */
const Register = () => <p className="mt-3 text-muted"><a className="text-accent underline" href="https://www.skdd.hr/portal/f?p=100:52" target="_blank" rel="noopener noreferrer">{t("The ten largest accounts today")}</a>: {t("choose the company on the page of the Croatian share register.")}</p>;

/** Who owns the company, from its newest yearly report that says so */
export default function Owners({ data, theme, worth, shares, mine, hideMoney, inRegister }: {
  /** Traded in Zagreb */ inRegister: boolean;
  /** Null when it isn't known, undefined when it could not be loaded */ data: CompanyOwners | null | undefined; theme: Theme; /** Market value */ worth: number | null; shares: number | null;
  /** How many shares the user has */ mine: number; hideMoney: boolean;
}) {
  if (data === undefined) return <p className="text-muted">{t("The owners could not be loaded. Close this page and open it again.")}</p>;
  if (data === null) return (
    <div className="max-w-prose rounded-xl border border-line p-4">
      <p>{t("The app doesn’t know the owners of this company, because there is no recent yearly report that names them.")}</p>
      <p className="mt-2 text-muted">{t("Look for its reports under About the company.")}</p>
      {inRegister && <Register />}
    </div>
  );
  const kinds = ownerKinds(data);
  const [decides, values] = whoDecides(data);
  const hasAccounts = data.owners.some((o) => o.kind === "account");
  const myPart = mine > 0 && shares ? (mine / shares) * 100 : null;
  return (
    <div className="space-y-6">
      <section>
        <h3 className="font-display text-base font-semibold">{t("Owners")}</h3>
        <p className="mb-4 text-xs text-muted">
          {t("On {date}, from the yearly report.", { date: formatDate(data.date) })}{" "}
          <a className="text-accent underline" href={data.source} target="_blank" rel="noopener noreferrer">{t("Source")}</a>
          {worth !== null && ` ${t("The amounts use the price of today.")}`}
        </p>
        <OwnersPie data={data} theme={theme} worth={worth} />
        {inRegister && <Register />}
      </section>
      <div className="grid gap-x-10 gap-y-6 @2xl:grid-cols-2">
        <section>
          <h3 className="mb-1 font-display text-base font-semibold">{t("Who decides")}</h3>
          <p className="leading-relaxed">{t(decides, values)}</p>
          {data.holders && <p className="mt-2 text-muted">{t("Shareholders in total: {n}", { n: formatShares(data.holders) })}</p>}
          {data.note && <p className="mt-2 text-muted">{data.note}</p>}
        </section>
        {kinds.length > 1 && (
          <section>
            <h3 className="mb-1 font-display text-base font-semibold">{t("By kind of owner")}</h3>
            <dl>{kinds.map(({ kind, share }) => (
              <div key={kind} className="flex items-baseline justify-between gap-3 border-b border-line/60 py-1.5"><dt>{t(KINDS[kind].many)}</dt><dd className="font-semibold tabular-nums">{part(share)}</dd></div>
            ))}</dl>
            {hasAccounts && <p className="mt-2 text-xs text-muted">{t("A bank or broker holds such shares for its clients. Who they are isn’t public. They can be funds, companies or people, and also more than one.")}</p>}
          </section>
        )}
        {myPart !== null && (
          <section>
            <h3 className="mb-1 font-display text-base font-semibold">{t("Your part")}</h3>
            <p>{hideMoney ? t("Hidden, like your amounts.") : t("You own {part} of the company: one share of every {n}.", { part: withPercent(myPart >= 0.01 ? formatDigits(myPart, 2) : myPart.toLocaleString(document.documentElement.lang, { maximumSignificantDigits: 2 })), n: formatShares(Math.round(100 / myPart)) })}</p>
          </section>
        )}
        {data.later.length > 0 && (
          <section>
            <h3 className="mb-1 font-display text-base font-semibold">{t("Announced since then")}</h3>
            <p className="text-xs text-muted">{t("The list above doesn’t include these changes.")}</p>
            <ul>{data.later.map((x) => (
              <li key={x.url} className="border-t border-line/60 py-2 first:border-t-0"><a href={x.url} target="_blank" rel="noopener noreferrer" className="break-words text-accent underline">{x.title}</a><span className="block text-xs text-muted">{formatDate(x.published)}</span></li>
            ))}</ul>
          </section>
        )}
      </div>
    </div>
  );
}

