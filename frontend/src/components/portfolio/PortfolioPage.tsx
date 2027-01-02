"use client";

import { capital, t, tData, Text } from "@/lib/language";
import { isMetal } from "@/lib/metals";
import { FormEvent, ReactNode, useMemo, useState } from "react";
import { createEntry, createPortfolio, deleteEntry, deletePortfolio, Instrument, updatePortfolio } from "@/lib/api";
import { changeColor, countShares, formatDate, formatMoney, formatOwned, formatPercent } from "@/lib/format";
import {
  CandleSize, candles, dayGain, Entry, EntryType, holdingValue, indexReturns, Issue, PERIODS, Period, periodStart, Portfolio, PortfolioData, positions, returns, splitsFor, sum, track, yearlyReturn,
} from "@/lib/portfolio";
import { shortName } from "@/lib/market";
import { slotColor, Theme } from "@/lib/theme";
import Brand from "../terminal/Brand";
import Credit from "../terminal/Credit";
import { Button, Dialog, enterFullScreen, FullScreen, Icon, IconButton, inputClass, Menu, MenuItem, PrimaryButton } from "../terminal/ui";
import EntryDialog, { EntryStart } from "./EntryDialog";
import History from "./History";
import Business from "./Business";
import { CompanyData, portfolioBusiness } from "@/lib/portfolioBusiness";
import Holdings, { Money } from "./Holdings";
import { Allocation, Contributions, Dividends, Months, Risk, Section } from "./Insights";
import PerformanceChart, { Line } from "./PerformanceChart";
import Reports, { ReportTools } from "./Reports";

type Style = "area" | "line" | "candles";
const STYLES: Style[] = ["area", "line", "candles"];
const CANDLE_SIZES: CandleSize[] = ["day", "week", "month"];
const CANDLE_NAMES: Record<CandleSize, Text> = { day: "one day", week: "one week", month: "one month" };

/** What the page remembers. `shown` is a portfolio, or null for all of them together. */
export interface PortfolioView { shown: number | null; period: Period; mode: "value" | "return"; index: string; hideMoney: boolean; style: { value: Style; return: Style }; candle: CandleSize }
export const START_VIEW: PortfolioView = { shown: null, period: "All", mode: "value", index: "SBITOP", hideMoney: false, style: { value: "area", return: "line" }, candle: "week" };

const PERIOD_NAMES: Record<Period, Text> = { "1M": "Last month", "3M": "Last 3 months", YTD: "This year", "1Y": "Last year", "3Y": "Last 3 years", "5Y": "Last 5 years", All: "Since the first entry" };
const INDEX_NAMES: Record<string, Text> = { SBITOP: "SBITOP", SBITR: "SBITOP with dividends", CBX: "CROBEX", CBXTR: "CROBEX with dividends" };
const percent = (v: number) => formatPercent(v);
const HIDDEN = "€ •••";

function PortfolioForm({ start, onSave, onDelete, children }: { start?: Portfolio; onSave: (p: Omit<Portfolio, "id">) => Promise<void>; onDelete?: () => Promise<void>; children?: ReactNode }) {
  const [name, setName] = useState(start?.name ?? "");
  const [cash, setCash] = useState(start?.cash ?? true);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const run = (work: () => Promise<void>) => work().catch((e) => setError(e instanceof Error ? e.message : String(e)));
  return (
    <form className="flex flex-col gap-4 p-4 text-sm" onSubmit={(e: FormEvent) => { e.preventDefault(); run(() => onSave({ name: name.trim(), cash })); }}>
      {children}
      <label className="block"><span className="mb-1 block font-medium">{t("Name")}</span><input className={inputClass} value={name} maxLength={60} placeholder={t("Such as your broker")} onChange={(e) => setName(e.target.value)} /></label>
      <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border-2 border-line px-3 py-2">
        <span><span className="block font-semibold">{t("Track cash")}</span><span className="block text-xs text-muted">{t("Enter deposits and withdrawals too. Without it, only your companies count.")}</span></span>
        <input type="checkbox" role="switch" className="switch" checked={cash} onChange={(e) => setCash(e.target.checked)} />
      </label>
      {error && <p role="alert" className="rounded-lg border border-down/50 bg-down/10 px-3 py-2">{error}</p>}
      {deleting ? (
        <div className="rounded-lg border border-down/50 p-3">
          <p>{t("Delete {name} with all its entries? This can’t be undone.", { name: start?.name ?? "" })}</p>
          <div className="mt-2 flex gap-2"><Button className="border border-down/60 font-semibold text-down" onClick={() => run(onDelete!)}>{t("Delete portfolio")}</Button><Button onClick={() => setDeleting(false)}>{t("Keep")}</Button></div>
        </div>
      ) : (
        <div className="flex justify-between gap-2">
          {onDelete ? <Button className="text-down" onClick={() => setDeleting(true)}><Icon name="trash" size={16} />{t("Delete")}</Button> : <span />}
          <PrimaryButton type="submit" disabled={!name.trim()}>{start ? t("Save") : t("Create portfolio")}</PrimaryButton>
        </div>
      )}
    </form>
  );
}

export default function PortfolioPage({ data, error, view, onView, instruments, companies, theme, actions, chat, summary, reports, entry, onEntry, onReload, onOpenChart, onNumbers, onCharts, onNotice, onUndo }: {
  data: PortfolioData | null;
  /** Why there is no data */
  error: string | null;
  view: PortfolioView;
  onView: (change: Partial<PortfolioView>) => void;
  instruments: Instrument[];
  /** Their business numbers, in the fundamentals focus. Null while they are loading, undefined in the technical one. */
  companies: CompanyData[] | null | undefined;
  theme: Theme;
  actions: ReactNode;
  /** The local AI, if there is one */
  chat: ReactNode;
  /** What the AI wrote about the last day */
  summary: ReactNode;
  reports: ReportTools;
  /** The open form, also opened from other parts of the app */
  entry: Omit<EntryStart, "portfolio"> | null;
  onEntry: (start: Omit<EntryStart, "portfolio"> | null) => void;
  onReload: () => Promise<void>;
  onOpenChart: (symbol: string) => void; /** Opens the window with the business of a company */ onNumbers: (symbol: string) => void;
  onCharts: () => void;
  onNotice: (text: string) => void;
  onUndo: (text: string, run: () => void) => void;
}) {
  const [full, setFull] = useState(false);
  const [editing, setEditing] = useState<Portfolio | "new" | null>(null);

  const chosen = data?.portfolios.find((p) => p.id === view.shown);
  const shownId = chosen?.id ?? null;
  const ids = useMemo(() => (shownId === null ? data?.portfolios.map((p) => p.id) ?? [] : [shownId]), [data, shownId]);
  const all = useMemo(() => (data ? track(data, ids) : null), [data, ids]);
  // for the reports, which see only what is on the website
  const owned = useMemo(() => (all ? positions(all).filter((p) => instruments.some((i) => i.symbol === p.symbol)) : []), [all, instruments]);
  const isBusiness = companies !== undefined;
  const business = useMemo(() => (all && data && companies ? portfolioBusiness(all, data, ids, companies) : null), [all, data, ids, companies]);
  const start = all ? periodStart(all, view.period) : -1;
  const own = useMemo(() => (all ? returns(all, start) : []), [all, start]);
  const always = useMemo(() => (all ? returns(all, -1) : []), [all]);
  const dates = useMemo(() => all?.dates.slice(start + 1) ?? [], [all, start]);

  const indexes = Object.keys(INDEX_NAMES).filter((i) => data?.indexes[i]);
  const indexId = indexes.includes(view.index) ? view.index : indexes[0];
  const index = useMemo(() => (all && data && indexId ? indexReturns(data.indexes[indexId], all.dates, start) : null), [all, data, indexId, start]);
  const style = view.style[view.mode];
  const money: Money = useMemo(() => (view.hideMoney ? () => HIDDEN : formatMoney), [view.hideMoney]);
  const lines = useMemo((): Line[] => {
    if (!all) return [];
    if (view.mode === "return") return [
      { name: t("You"), color: theme.ink, values: own, ...(style === "candles"
        ? { look: "line", candles: candles(dates, own, 0, view.candle), gain: (c) => formatPercent(((1 + c.close / 100) / (1 + c.open / 100) - 1) * 100) }
        : { look: style }) },
      ...(index ? [{ name: t(INDEX_NAMES[indexId]), color: slotColor(3, theme), values: index, look: "line" as const }] : []),
    ];
    let put = 0;
    const paid = all.flows.map((f) => (put += f));
    return [
      { name: t("Value"), color: theme.ink, values: all.values.slice(start + 1), ...(style === "candles"
        ? {
          look: "line", gain: (c) => money(c.close - c.open, true),
          candles: candles(dates, all.values.slice(start + 1), start < 0 ? 0 : all.values[start], view.candle, all.flows.map((f, i) => f + all.gifts[i]).slice(start + 1)),
        }
        : { look: style }) },
      { name: t("Money you put in"), color: theme.muted, values: paid.slice(start + 1), look: "steps" },
    ];
  }, [all, own, index, indexId, view.mode, view.candle, style, money, dates, start, theme]);

  const chartMoney = useMemo(() => (v: number) => money(v), [money]);
  const names = useMemo(() => new Map([
    ...(data?.companies.map((c) => [c.symbol, isMetal(c.symbol) ? tData(c.name) : shortName(c.name)] as const) ?? []), ...instruments.map((i) => [i.symbol, i.name] as const),
  ]), [data, instruments]);
  const nameOf = (symbol: string) => names.get(symbol) ?? symbol;

  const remove = async (e: Entry) => {
    try {
      await deleteEntry(e.id);
      await onReload();
      onUndo(t("Entry deleted"), () => { createEntry(e).then(onReload).catch(() => onNotice(t("Could not bring the entry back"))); });
    } catch (x) {
      onNotice(x instanceof Error ? x.message : String(x));
    }
  };
  const create = async (p: Omit<Portfolio, "id">) => {
    const { id } = await createPortfolio(p);
    await onReload();
    onView({ shown: id });
    setEditing(null);
  };
  const add = (type?: EntryType, symbol?: string) => onEntry({ type, symbol });

  const chatCard = chat && <section aria-label={t("Ask about your portfolio")} className="surface flex max-h-[min(40rem,75dvh)] min-w-0 flex-col overflow-hidden rounded-2xl bg-panel">{chat}</section>;
  let content: ReactNode;
  if (!data) content = <p className="py-16 text-center text-sm text-muted">{error ?? t("Loading…")}</p>;
  else if (data.portfolios.length === 0) content = (
    <section className="surface mx-auto mt-[6dvh] w-full max-w-md rounded-2xl bg-panel">
      <PortfolioForm onSave={create}>
        <div><h2 className="font-display text-2xl font-semibold">{t("Start your portfolio")}</h2>
          <p className="mt-1 text-muted">{t("Type in what you bought, sold and received. The app follows its value with the saved prices, and compares you with an index. Everything stays in the database on your computer.")}</p></div>
      </PortfolioForm>
    </section>
  );
  else if (!all) content = (
    <>
    <section className="surface mx-auto mt-[6dvh] w-full max-w-md rounded-2xl bg-panel p-6 text-center">
      <h2 className="font-display text-2xl font-semibold">{chosen ? t("{name} is empty", { name: chosen.name }) : t("No entries yet")}</h2>
      <p className="mt-1 text-sm text-muted">{chosen?.cash ?? true ? t("Start with a deposit, then add what you bought with it.") : t("Start with the first company you bought.")}</p>
      <div className="mt-4 flex justify-center gap-2">
        {(chosen?.cash ?? true) && <Button className="border border-line" onClick={() => add("deposit")}>{t("Add a deposit")}</Button>}
        <PrimaryButton onClick={() => add("buy")}>{t("Add a purchase")}</PrimaryButton>
      </div>
    </section>
    {chatCard && <div className="mx-auto mt-3 w-full max-w-2xl">{chatCard}</div>}
    </>
  );
  else {
    const value = all.values[all.values.length - 1];
    const day = dayGain(all.values, all.flows, all.last);
    const dayBefore = all.values[all.last] - day;
    const gain = value - (start < 0 ? 0 : all.values[start]) - sum(all.flows, start + 1);
    const invested = sum(all.holdings.map((h) => h.cost));
    const worth = sum(all.holdings.map(holdingValue));
    const facts: [string, string, number | null][] = [
      [t("Money you put in"), money(sum(all.flows)), null],
      ...(all.tracksCash ? [[t("Cash"), money(all.cash), null] as [string, string, null]] : []),
      [t("Gain on shares you own"), money(worth - invested, true), worth - invested],
      [t("Gain on sold shares"), money(sum(all.holdings.map((h) => h.realized)), true), sum(all.holdings.map((h) => h.realized))],
      [t("Dividends"), money(sum(all.holdings.map((h) => h.dividends))), null],
    ];
    const closed = all.holdings.filter((h) => h.shares === 0 && (h.realized !== 0 || h.dividends !== 0)).sort((a, b) => b.realized - a.realized);
    const entries = data.entries.filter((e) => ids.includes(e.portfolio));
    // a split matters only when shares were owned
    const splits = splitsFor(data, entries).filter((s) => all.holdings.some((h) => h.symbol === s.symbol && (h.values[all.dates.indexOf(s.date) - 1] ?? 0) > 0));
    const late = view.mode === "return" && !index && indexId ? data.indexes[indexId]?.dates[0] : null;

    const chart = (
          <Section className="flex flex-col" title={view.mode === "value" ? t("Value over time") : t("Compared with an index")}
            about={<><span className={`text-sm tabular-nums ${changeColor(gain)}`}>{money(gain, true)} <span className="font-semibold">{formatPercent(own[own.length - 1] ?? 0)}</span></span> <span className="text-sm">{t(PERIOD_NAMES[view.period]).toLowerCase()}</span></>}
            actions={(
              <div className="flex flex-wrap items-center gap-1">
                <div role="group" aria-label={t("Chart shows")} className="flex"><Button active={view.mode === "value"} onClick={() => onView({ mode: "value" })}>{t("Value")}</Button><Button active={view.mode === "return"} onClick={() => onView({ mode: "return" })}>{t("Against an index")}</Button></div>
                <Menu label={t("Chart style")} align="right" button={<><Icon name={style} /><Icon name="down" size={16} /></>}>
                  {(close) => (
                    <>
                      {STYLES.map((s) => <MenuItem key={s} active={s === style} onClick={() => { onView({ style: { ...view.style, [view.mode]: s } }); close(); }}><Icon name={s} />{capital(t(s))}</MenuItem>)}
                      {style === "candles" && (
                        <div className="border-t border-line pt-1.5">
                          <p className="px-3 text-xs text-muted">{t("One candle is")}</p>
                          {CANDLE_SIZES.map((s) => <MenuItem key={s} active={s === view.candle} onClick={() => { onView({ candle: s }); close(); }}>{t(CANDLE_NAMES[s])}</MenuItem>)}
                        </div>
                      )}
                    </>
                  )}
                </Menu>
                <IconButton icon={full ? "shrink" : "expand"} label={full ? t("Leave full screen") : t("Full screen")} onClick={() => (full ? setFull(false) : enterFullScreen().then(() => setFull(true)))} />
                {view.mode === "return" && indexes.length > 0 && (
                  <Menu label={t("Index")} align="right" button={<>{t(INDEX_NAMES[indexId])}<Icon name="down" size={16} /></>}>
                    {(close) => indexes.map((i) => <MenuItem key={i} active={i === indexId} onClick={() => { onView({ index: i }); close(); }}>{t(INDEX_NAMES[i])}</MenuItem>)}
                  </Menu>
                )}
              </div>
            )}>
            {dates.length > 1 && lines.length > 0
              ? <PerformanceChart dates={dates} lines={lines} format={view.mode === "value" ? chartMoney : percent} theme={theme} label={view.mode === "value" ? t("Value of the portfolio over time") : t("Return of the portfolio and the index")} />
              : <p className="py-16 text-center text-sm text-muted">{t("The chart starts on the second trading day.")}</p>}
            {late && <p className="mt-2 text-sm text-muted">{t("The saved values of {index} start on {date}. Choose a shorter time to compare.", { index: t(INDEX_NAMES[indexId]), date: formatDate(late) })}</p>}
            {view.mode === "return" && index && !indexId.endsWith("TR") && sum(all.holdings.map((h) => h.dividends)) > 0 && <p className="mt-2 text-xs text-muted">{t("Your return includes dividends, this index does not. The version with dividends is the fairer comparison.")}</p>}
            <div role="group" aria-label={t("Period")} className="mt-2 flex flex-wrap">
              {PERIODS.map((p) => <Button key={p} active={p === view.period} aria-label={t(PERIOD_NAMES[p])} onClick={() => onView({ period: p })}>{t(p)}</Button>)}
            </div>
          </Section>
    );

    content = (
      <>
        {full && <FullScreen label={t("Chart")} onClose={() => setFull(false)}>{chart}</FullScreen>}
        {all.issues.map((issue, i) => <Problem key={i} issue={issue} data={data} nameOf={nameOf} money={money}
          onFix={() => (issue.kind === "cash" ? onEntry({ type: "deposit", date: issue.date, amount: Number(issue.amount.toFixed(2)), inPortfolio: issue.portfolio }) : onEntry({ entry: issue.entry }))} />)}

        <section aria-label={t("Summary")} className="summary px-1 pt-2">
          <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
            <div>
              <p className="total flex items-center gap-1 font-display text-5xl font-semibold tabular-nums tracking-tight">{money(value)}
                <IconButton icon={view.hideMoney ? "eyeOff" : "eye"} label={view.hideMoney ? t("Show amounts") : t("Hide amounts")} className="text-muted" onClick={() => onView({ hideMoney: !view.hideMoney })} /></p>
              <p className="mt-1 text-sm tabular-nums"><span className={changeColor(day)}>{money(day, true)}{dayBefore > 0 && ` (${formatPercent((day / dayBefore) * 100)})`}</span> <span className="text-muted">{t("on {date}", { date: formatDate(all.dates[all.last]) })}</span></p>
            </div>
            <dl className="flex flex-wrap gap-x-7 gap-y-2 text-sm tabular-nums">
              {facts.map(([label, text, v]) => <div key={label}><dt className="text-xs text-muted">{label}</dt><dd className={`font-medium ${v === null ? "" : changeColor(v)}`}>{text}</dd></div>)}
            </dl>
          </div>
        </section>
        {isBusiness && <Business business={business} cost={invested} nameOf={nameOf} money={money} onOpen={onNumbers} />}
        {summary}

        <div className="cells grid gap-3 max-md:gap-2 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          {full ? <div className="surface min-h-112 rounded-2xl bg-panel" /> : chart}
          <Allocation track={all} companies={data.companies} nameOf={nameOf} money={money} theme={theme} />
        </div>

        {chatCard}

        <Section title={t("Holdings")}><Holdings isBusiness={isBusiness} track={all} nameOf={nameOf} canOpen={(s) => instruments.some((i) => i.symbol === s)} money={money} onOpen={onOpenChart} onNumbers={onNumbers} onAdd={add} /></Section>

        <Reports tools={reports} positions={owned} hideMoney={view.hideMoney} onOpen={onOpenChart} onNumbers={onNumbers} />

        <div className="cells grid gap-3 max-md:gap-2 lg:grid-cols-2">
          <Contributions track={all} start={start} period={t(PERIOD_NAMES[view.period])} nameOf={nameOf} money={money} />
          {!isBusiness && <Risk dates={dates} percent={own} index={index && indexId ? { name: t(INDEX_NAMES[indexId]), percent: index } : null} yearly={yearlyReturn(all, start)} period={t(PERIOD_NAMES[view.period])} />}
          {isBusiness && <Dividends entries={entries} value={worth} nameOf={nameOf} money={money} />}
        </div>
        {!isBusiness && <Months dates={all.dates} percent={always} />}
        <div className="cells grid items-start gap-3 max-md:gap-2 lg:grid-cols-2">
          {!isBusiness && <Dividends entries={entries} value={worth} nameOf={nameOf} money={money} />}
          <Section title={t("Sold companies")} about={t("You no longer own these")}>
            {closed.length === 0 ? <p className="text-sm text-muted">{t("Nothing sold completely yet.")}</p> : (
              <ul className="text-sm tabular-nums">{closed.map((h) => (
                <li key={h.symbol} className="flex justify-between gap-3 border-t border-line/60 py-2"><span>{nameOf(h.symbol)}{h.dividends > 0 && <span className="block text-xs text-muted">{t("and {amount} in dividends", { amount: money(h.dividends) })}</span>}</span><span className={changeColor(h.realized)}>{money(h.realized, true)}</span></li>
              ))}</ul>
            )}
          </Section>
        </div>
        <History entries={entries} splits={splits} portfolios={data.portfolios} nameOf={nameOf} money={money} onEdit={(e) => onEntry({ entry: e })} onDelete={remove} />
        <Credit className="block px-1 pb-2" />
      </>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="bar flex h-12 shrink-0 items-center gap-1 px-3 max-md:h-11 max-md:px-2">
        <Brand className="mr-4 max-w-56 shrink-0 max-md:hidden" />
        <h1 className="flex min-w-0 items-center font-display text-lg font-semibold">
          {data && data.portfolios.length > 0 ? (
            <Menu label={t("Choose a portfolio")} plain button={<span className="word flex min-w-0 items-center gap-1 border-b-2 border-ink"><span className="truncate">{chosen?.name ?? (data.portfolios.length > 1 ? t("All portfolios") : data.portfolios[0].name)}</span><Icon name="down" size={16} /></span>}>
              {(close) => {
                const current = chosen ?? (data.portfolios.length === 1 ? data.portfolios[0] : undefined);
                return (
                  <>
                    {data.portfolios.length > 1 && <MenuItem active={!chosen} onClick={() => { onView({ shown: null }); close(); }}>{t("All portfolios")}</MenuItem>}
                    {data.portfolios.map((p) => <MenuItem key={p.id} active={p === current} onClick={() => { onView({ shown: p.id }); close(); }}>{p.name}</MenuItem>)}
                    <div className="border-t border-line">
                      <MenuItem onClick={() => { setEditing("new"); close(); }}><Icon name="plus" size={16} />{t("New portfolio")}</MenuItem>
                      {current && <MenuItem onClick={() => { setEditing(current); close(); }}><Icon name="pencil" size={16} />{t("Change or delete {name}", { name: current.name })}</MenuItem>}
                    </div>
                  </>
                );
              }}
            </Menu>
          ) : t("Portfolio")}
        </h1>
        <div className="flex-1" />
        {data && data.portfolios.length > 0 && <PrimaryButton className="mr-1" onClick={() => add()}><Icon name="plus" size={16} /><span className="max-sm:hidden">{t("Add an entry")}</span><span className="sm:hidden">{t("Add")}</span></PrimaryButton>}
        <Button className="max-md:hidden" onClick={onCharts}><Icon name={isBusiness ? "ledger" : "chart"} />{isBusiness ? t("Companies") : t("Charts")}</Button>
        {actions}
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-4 max-md:px-1.5 max-md:pb-2 cells-scroll"><div className="cells mx-auto flex max-w-[100rem] flex-col gap-3 max-md:gap-2">{content}</div></div>

      {editing && (
        <Dialog title={editing === "new" ? t("New portfolio") : t("Change portfolio")} onClose={() => setEditing(null)}>
          {editing === "new" ? <PortfolioForm onSave={create} /> : (
            <PortfolioForm start={editing}
              onSave={async (p) => { await updatePortfolio({ ...editing, ...p }); await onReload(); setEditing(null); }}
              onDelete={async () => { await deletePortfolio(editing.id); await onReload(); onView({ shown: null }); setEditing(null); }} />
          )}
        </Dialog>
      )}
      {entry && data && data.portfolios.length > 0 && (
        <EntryDialog start={{ ...entry, portfolio: entry.inPortfolio ?? chosen?.id ?? data.portfolios[0].id }} data={data} instruments={instruments}
          onSaved={async (text) => { await onReload(); onNotice(text); }} onClose={() => onEntry(null)} />
      )}
    </div>
  );
}

function Problem({ issue, data, nameOf, money, onFix }: { issue: Issue; data: PortfolioData; nameOf: (s: string) => string; money: Money; onFix: () => void }) {
  const several = data.portfolios.length > 1;
  return (
    <div role="note" className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-line bg-panel px-4 py-2 text-sm">
      <Icon name="info" />
      <span className="min-w-0 flex-1 basis-64">
        {issue.kind === "cash"
          ? <>{several && `${data.portfolios.find((p) => p.id === issue.portfolio)?.name}: `}{t("From {date} the cash falls to {amount}. A deposit is probably missing.", { date: formatDate(issue.date), amount: money(-issue.amount) })}</>
          : t("The sale of {shares} of {company} on {date} is more than the {owned} you owned. A purchase is probably missing.", { shares: countShares(issue.entry.symbol, issue.entry.shares!), company: nameOf(issue.entry.symbol!), date: formatDate(issue.entry.date), owned: formatOwned(issue.entry.symbol, issue.owned) })}
      </span>
      <Button className="border border-line" onClick={onFix}>{issue.kind === "cash" ? t("Add the deposit") : t("Edit the sale")}</Button>
    </div>
  );
}
