"use client";

import { ReactNode, useCallback, useEffect, useMemo, useState } from "react";
import { AiStatus, CompanyOwners, Instrument, loadFundamentals, loadOwners, loadReported } from "@/lib/api";
import type { Sources } from "@/lib/facts";
import { changeColor, formatDate, formatPercent, formatPrice } from "@/lib/format";
import {
  BALANCE, DIVIDENDS, Group, Loaded, Moment, numbersOf, Part, RESULTS, Row, rowsFor, show, VALUATION,
} from "@/lib/fundamentals";
import { getLanguage, t, Text } from "@/lib/language";
import { Position } from "@/lib/portfolio";
import type { Known } from "@/lib/suggest";
import type { NewsDays } from "@/lib/articles";
import type { Theme } from "@/lib/theme";
import Logo from "../terminal/Logo";
import { Button, Dialog, Icon } from "../terminal/ui";
import type { EntryStart } from "../portfolio/EntryDialog";
import CompanyArticles, { CompanyArticlesTools } from "../news/CompanyArticles";
import { useTitles } from "../news/useTitles";
import About from "./About";
import Bars from "./Bars";
import Compare from "./Compare";
import CompanyChat from "./CompanyChat";
import Explain from "./Explain";
import FairValue from "./FairValue";
import { MyPosition, Score, StandsOut } from "./Judgement";
import NumbersTable, { toBars } from "./NumbersTable";
import CompanyPage from "./CompanyPage";
import Owners, { LargestOwners } from "./Owners";
import PriceLine from "./PriceLine";
import ReportedLists from "./ReportedLists";
import Statement from "./Statement";

export type CompanyTab = "overview" | "news" | "valuation" | "results" | "balance" | "dividends" | "owners" | "compare" | "fair" | "about";
const TABS: [CompanyTab, Text][] = [
  ["overview", "Overview"], ["news", "News"], ["valuation", "Valuation"], ["results", "Results"], ["balance", "Balance sheet"], ["dividends", "Dividends"], ["owners", "Owners"], ["compare", "Comparison"], ["fair", "Fair value"], ["about", "About the company"],
];
const INCOME: Part[] = ["income", "cash"];
const POSITION: Part[] = ["balance"];
/** What the first page shows, and in which tab there is more */
const TILES: [CompanyTab, string][] = [
  ["valuation", "market_value"], ["valuation", "pe"], ["valuation", "pb"], ["valuation", "dividend_yield"],
  ["results", "roe"], ["results", "net_margin"], ["results", "roa"], ["balance", "equity_ratio"], ["balance", "net_debt_ebitda"],
];
const DRAWN: [CompanyTab, string][] = [["results", "revenue"], ["results", "owners_profit"], ["results", "free_cash"], ["balance", "owners_equity"], ["dividends", "dividend"]];

export interface CompanyAi {
  status: AiStatus; known: Known; sources: Sources; running: boolean; /** It answers in another chat now */ isBusy: boolean;
  /** Another writer has to wait */ onWriting: (now: boolean) => void;
  /** On a wide screen the chat stands next to the numbers */ isOpen: boolean; onOpen: (open: boolean) => void;
  portfolio: number | undefined; onEntry: (start: Omit<EntryStart, "portfolio">) => void; onInsert: (code: string) => void; onRun: (code: string) => void; onRetryConnection: () => void;
}

/** Everything the app knows about the business of a company */
export default function CompanyWindow({ instrument, instruments, position, hideMoney, compared, onCompared, onOpen, start = "overview", startDays = null, onTab, news, newsMarks, onReported, ai, theme, page, onClose }: {
  instrument: Instrument; instruments: Instrument[]; start?: CompanyTab; /** Of the news */ startDays?: NewsDays | null; news: CompanyArticlesTools; /** Also as marks below the price */ newsMarks: boolean; onTab?: (tab: CompanyTab) => void;
  /** Set when it is a part of the page and not a window */ page?: { refresh: number }; theme: Theme;
  /** What the user owns of it */ position: Position | undefined; hideMoney: boolean;
  /** Symbols it was compared with the last time */ compared: string[]; onCompared: (symbols: string[]) => void; /** The window of another company */ onOpen: (symbol: string) => void;
  /** Dividends or earnings per share were changed, which scripts use too */ onReported: () => void;
  /** Null without a model */ ai: CompanyAi | null;
  onClose: () => void;
}) {
  const { isin, price } = instrument;
  const [data, setData] = useState<(Loaded & { owners: CompanyOwners | null | undefined }) | null>(null);
  const [failed, setFailed] = useState(false);
  const [tab, setTab] = useState(start);
  const [newsDays, setNewsDays] = useState(startDays);
  const titles = useTitles(page && newsMarks ? isin : undefined, page?.refresh);
  const [picked, setPicked] = useState<Partial<Record<CompanyTab, string>>>({});
  const [editing, setEditing] = useState(false);
  /** Years without any number yet, to type in */
  const [added, setAdded] = useState<number[]>([]);

  /** On a small screen the chat covers the numbers */
  const [asking, setAsking] = useState(false);
  const [isAnswering, setAnswering] = useState(false);
  const [isExplaining, setExplaining] = useState(false);
  const isWriting = isAnswering || isExplaining;
  const onWriting = ai?.onWriting;
  useEffect(() => {
    onWriting?.(isWriting);
    return () => onWriting?.(false);
  }, [isWriting, onWriting]);

  const load = useCallback(async () => {
    const [numbers, reported, owners] = await Promise.all([loadFundamentals(isin), loadReported(isin), loadOwners(isin, getLanguage()).catch(() => undefined)]);
    return { ...numbers, reported, owners };
  }, [isin]);
  useEffect(() => {
    let active = true;
    load().then((d) => active && setData(d), () => active && setFailed(true));
    return () => { active = false; };
  }, [load]);
  const reload = async () => setData(await load());

  const shown = useMemo(() => {
    if (!data) return null;
    const numbers = numbersOf(instrument, data, added);
    return { ...numbers, numbers, sources: Object.fromEntries(numbers.years.map((y) => [y.year, y.source])) };
  }, [data, added, instrument]);

  const go = (to: CompanyTab, row?: string) => { setTab(to); setNewsDays(null); onTab?.(to); setAsking(false); if (row) setPicked((p) => ({ ...p, [to]: row })); };
  const heading = (
    <div className="flex min-w-0 items-center gap-3">
      <Logo symbol={instrument.symbol} size={36} />
      <div className="min-w-0">
        <h2 className="truncate font-display text-lg font-semibold leading-tight">{instrument.name}</h2>
        <p className="text-sm tabular-nums leading-tight">
          {price === null ? <span className="text-muted">{t("No price yet")}</span> : <>{formatPrice(price)} € {instrument.change !== null && <span className={changeColor(instrument.change)}>{formatPercent(instrument.change)}</span>}</>}
        </p>
      </div>
    </div>
  );

  let content: ReactNode = <p className={failed ? "text-down" : "text-muted"}>{failed ? t("Could not reach the backend. Is the app still running?") : t("Loading…")}</p>;
  if (shown && data) {
    const { kind, years, all, now, dividends, scale, sources, numbers } = shown;
    const withToday = [now, ...all];
    const groups: Record<Exclude<CompanyTab, "overview" | "news" | "owners" | "compare" | "fair" | "about">, Group[]> =
      { valuation: rowsFor(VALUATION, kind), results: rowsFor(RESULTS, kind), balance: rowsFor(BALANCE, kind), dividends: rowsFor(DIVIDENDS, kind) };
    const columns: Record<keyof typeof groups, Moment[]> = { valuation: withToday, results: all, balance: all, dividends };
    const table = (of: keyof typeof groups, canEdit = false) => (
      <NumbersTable isin={isin} groups={groups[of]} columns={columns[of]} scale={scale} sources={of === "dividends" ? {} : sources} picked={picked[of] ?? null}
        onPick={(key) => go(of, key)} editing={canEdit && editing} onChanged={async () => { onReported(); await reload(); }} withUsual={of === "valuation"} />
    );
    const oldest = all.at(-1)?.year as number | undefined;
    const newest = all[0]?.year as number | undefined;
    const lastYear = new Date().getFullYear() - 1;
    const years_ = [newest === undefined ? lastYear : newest < lastYear ? newest + 1 : null, oldest === undefined ? null : oldest - 1].flatMap((y) => y ?? []);
    const correct = (
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button active={editing} className={editing ? "" : "border border-line"} onClick={() => { setEditing(!editing); setAdded([]); }}><Icon name="pencil" size={16} />{editing ? t("Done") : t("Correct the numbers")}</Button>
        {editing && years_.map((y) => <Button key={y} className="border border-line" onClick={() => setAdded([...added, y])}><Icon name="plus" size={16} />{t("Add {year}", { year: y })}</Button>)}
      </div>
    );
    const nothing = (
      <div className="max-w-prose rounded-xl border border-line p-4">
        <p>{t("The app has no numbers of this company. It did not publish a yearly report that a computer can read, or there is none yet.")}</p>
        <p className="mt-2 text-muted">{t("Look for its report under About the company, and type in the numbers that you need.")}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button className="border border-line" onClick={() => { go("results"); setEditing(true); setAdded([lastYear]); }}><Icon name="pencil" size={16} />{t("Type in numbers")}</Button>
          <Button className="border border-line" onClick={() => go("about")}>{t("About the company")}</Button>
        </div>
      </div>
    );

    /** Opens the tab that has this row */
    const openRow = (key: string) => {
      const of = (["dividends", "valuation", "results", "balance"] as const).find((g) => groups[g].some((x) => x.rows.some((r) => r.key === key)));
      if (of) go(of, key);
    };
    if (tab === "overview") {
      const find = ([of, key]: [CompanyTab, string]) => {
        const row = groups[of as keyof typeof groups].flatMap((g) => g.rows).find((r) => r.key === key);
        return row ? [{ of, row }] : [];
      };
      const latest = years.find((y) => y.published);
      const tile = ({ of, row }: { of: CompanyTab; row: Row }) => (
        <button key={row.key} type="button" title={t(row.about)} onClick={() => go(of, row.key)} className="tile rounded-xl bg-raised px-3 py-2.5 text-left hover:bg-selected">
          <span className="block text-xs text-muted">{t(row.label)}</span>
          <span className="mt-0.5 block text-lg font-semibold tabular-nums">{show(row.of(now), row.unit, scale, true)}</span>
        </button>
      );
      content = (
        <div className="space-y-5">
          {page && <PriceLine symbol={instrument.symbol} theme={theme} refresh={page.refresh} reported={data.reported} years={years} news={titles} onMark={(kind, days) => { go(kind); if (days) setNewsDays(days); }} />}
          {all.length === 0 && nothing}
          {all.length > 0 && <div className="grid gap-x-8 gap-y-5 @3xl:grid-cols-2"><Score numbers={numbers} /><StandsOut numbers={numbers} onRow={openRow} /></div>}
          {ai && all.length > 0 && <Explain instrument={instrument} numbers={numbers} known={ai.known} isReady={ai.status.state === "ready"} isBusy={ai.isBusy || isAnswering} onWriting={setExplaining} />}
          {position && position.owned > 0 && <MyPosition numbers={numbers} position={position} price={price} hideMoney={hideMoney} />}
          <div className="grid grid-cols-2 gap-2 @xl:grid-cols-4">{TILES.flatMap(find).map(tile)}</div>
          <div className="grid gap-x-8 gap-y-6 @xl:grid-cols-2">
            {DRAWN.flatMap(find).filter(({ of, row }) => columns[of as keyof typeof groups].some((m) => row.of(m) !== null)).slice(0, 4).map(({ of, row }) => (
              <section key={row.key}>
                <h3 className="mb-1"><button type="button" title={t(row.about)} onClick={() => go(of, row.key)} className="font-display text-base font-semibold hover:text-accent hover:underline">{t(row.label)}</button></h3>
                <Bars bars={toBars(columns[of as keyof typeof groups].slice(0, 7), row)} format={(v) => show(v, row.unit, scale, true)} label={t(row.label)} height={120} />
              </section>
            ))}
          </div>
          {data.owners && <LargestOwners data={data.owners} theme={theme} onAll={() => go("owners")} />}
          {latest && (
            <p className="text-xs text-muted">
              {t("Numbers of {year}, published on {date}, with the price of today.", { year: latest.year, date: formatDate(latest.published!) })}{" "}
              {latest.source && <a className="text-accent underline" href={latest.source} target="_blank" rel="noopener noreferrer">{t("Source")}</a>}
            </p>
          )}
        </div>
      );
    } else if (tab === "about") content = <About instrument={instrument} shares={shown.total} />;
    else if (tab === "owners") content = <Owners inRegister={instrument.country === "Croatia"} data={data.owners} theme={theme} worth={shown.total && price !== null ? shown.total * price : null} shares={shown.total} mine={position?.owned ?? 0} hideMoney={hideMoney} />;
    else if (tab === "compare") content = <Compare instrument={instrument} numbers={numbers} instruments={instruments} chosen={compared} onChosen={onCompared} onOpen={onOpen} />;
    else if (tab === "fair") content = <FairValue instrument={instrument} numbers={numbers} />;
    else if (tab === "dividends") content = (
      <>
        {dividends.length > 0 && <div className="mb-6">{table("dividends")}</div>}
        <ReportedLists isin={isin} kind="dividends" data={data.reported} onChanged={async () => { onReported(); await reload(); }} />
      </>
    );
    else if (tab === "results") content = (
      <>
        {all.length > 0 ? <>{table("results", true)}{correct}<Statement years={data.years} parts={INCOME} scale={scale} /></> : nothing}
        <div className="mt-6"><ReportedLists isin={isin} kind="results" data={data.reported} onChanged={async () => { onReported(); await reload(); }} /></div>
      </>
    );
    else if (all.length === 0) content = nothing;
    else if (tab === "balance") content = <>{table("balance", true)}{correct}<Statement years={data.years} parts={POSITION} scale={scale} /></>;
    else content = (
      <>
        {table("valuation")}
        <p className="mt-4 max-w-prose text-xs text-muted">{t("Years use the last price of that year with the numbers of the same year. Today uses the newest numbers. A dash means that a number is missing, or that the result would say nothing, as with a loss.")}</p>
      </>
    );
  }

  if (tab === "news") content = <CompanyArticles {...news} instrument={instrument} instruments={instruments} days={newsDays} onDays={setNewsDays} onOpen={onOpen} />;

  const body = (
    <div className="@container/body flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 items-center border-b border-line">
      <div className="swipe flex min-w-0 flex-1 gap-1 overflow-x-auto px-2">
        {TABS.map(([id, label]) => (
          <button key={id} type="button" aria-pressed={tab === id} onClick={(e) => { go(id); setEditing(false); setAdded([]); e.currentTarget.scrollIntoView({ inline: "center", block: "nearest" }); }}
            className={`h-10 shrink-0 rounded-none! border-b-2 px-2.5 text-sm ${tab === id && !asking ? "border-accent font-semibold" : "border-transparent text-muted hover:text-ink"}`}>{t(label)}</button>
        ))}
      </div>
        {ai && (
          <div className="shrink-0 px-1.5">
            <Button active={asking} className="@4xl/body:hidden" onClick={() => setAsking(!asking)}><Icon name="chat" size={16} />{t("Ask")}</Button>
            <Button active={ai.isOpen} className="@max-4xl/body:hidden" onClick={() => ai.onOpen(!ai.isOpen)}><Icon name="chat" size={16} />{t("Ask the AI")}</Button>
          </div>
        )}
      </div>
      <div className="flex min-h-0 flex-1">
        <div key={tab} className={`@container min-h-0 min-w-0 flex-1 overflow-y-auto p-5 text-sm max-md:p-3 ${asking ? "@max-4xl/body:hidden" : ""}`}>{content}</div>
        {ai && (
          <section aria-label={t("Ask about {name}", { name: instrument.name })} className={`min-h-0 min-w-0 @max-4xl/body:flex-1 @4xl/body:w-88 @6xl/body:w-96 @4xl/body:shrink-0 @4xl/body:border-l @4xl/body:border-line ${asking ? "flex" : "hidden"} ${ai.isOpen ? "@4xl/body:flex" : "@4xl/body:hidden"}`}>
            <CompanyChat instrument={instrument} numbers={shown?.numbers ?? null} owners={data?.owners ?? null} tab={tab} data={ai.sources.portfolio} ai={ai} onAnswering={setAnswering} />
          </section>
        )}
      </div>
    </div>
  );
  if (page) return <CompanyPage name={t("Fundamentals of {name}", { name: instrument.name })} heading={heading} onBack={onClose}>{body}</CompanyPage>;
  return (
    <Dialog title={t("Fundamentals of {name}", { name: instrument.name })} heading={heading} size={ai?.isOpen ? "max-w-5xl lg:max-w-[88rem]" : "max-w-5xl"} tall onClose={onClose}>
      {body}
    </Dialog>
  );
}
