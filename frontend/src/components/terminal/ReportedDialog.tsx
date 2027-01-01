"use client";

import { FormEvent, ReactNode, useEffect, useState } from "react";
import { deleteReported, Dividend, Instrument, loadReported, Reported, Result, saveDividend, saveResult } from "@/lib/api";
import { formatDate, formatPrice, typed, withEuro } from "@/lib/format";
import { t } from "@/lib/language";
import { parseNumber } from "@/lib/portfolio";
import { Button, Dialog, Icon, IconButton, inputClass, PrimaryButton } from "./ui";

const KUNA = 7.5345; // for one euro, the official rate
const FIRST = 6;
type Kind = "dividends" | "results";
type Form = { kind: "dividends"; old?: Dividend } | { kind: "results"; old?: Result };

/** In euros for one share of that time, as the backend saves what is typed in */
const then = (amount: number, currency: string) => Number((currency === "HRK" ? amount / KUNA : amount).toFixed(6));
const euros = (v: number) => withEuro(formatPrice(v));
/** What was written at the time, when it is not the same as for one share of today */
const original = (amount: number, currency: string, now: number) =>
  currency === "HRK" ? `${formatPrice(amount)}\u00a0kn` : Math.abs(amount - now) > 1e-9 ? euros(amount) : null;

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="min-w-0 flex-1 basis-40">
      <label className="block"><span className="mb-1 block font-medium">{label}</span>{children}</label>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}

function DividendForm({ old, onSave, children }: { old?: Dividend; onSave: (d: { ex: string; pay: string | null; amount: number }) => void; children: ReactNode }) {
  const [ex, setEx] = useState(old?.ex ?? "");
  const [pay, setPay] = useState(old?.pay ?? "");
  const [amount, setAmount] = useState(typed(old && then(old.amount, old.currency)));
  const submit = (e: FormEvent) => { e.preventDefault(); onSave({ ex, pay: pay || null, amount: parseNumber(amount) ?? 0 }); };
  return (
    <form onSubmit={submit} className="my-2 rounded-xl border border-line p-3">
      <div className="flex flex-wrap gap-3">
        <Field label={t("Dividend for one share, in €")}><input autoFocus className={`${inputClass} tabular-nums`} inputMode="decimal" autoComplete="off" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
        <Field label={t("First day without it")} hint={t("The ex-date. Whoever buys on this day or later does not get the dividend.")}><input type="date" className={inputClass} value={ex} onChange={(e) => setEx(e.target.value)} /></Field>
        <Field label={t("Paid on (optional)")}><input type="date" className={inputClass} value={pay} onChange={(e) => setPay(e.target.value)} /></Field>
      </div>
      {children}
    </form>
  );
}

function ResultForm({ old, onSave, children }: { old?: Result; onSave: (r: { year: number; eps: number; published: string }) => void; children: ReactNode }) {
  const [year, setYear] = useState(String(old?.year ?? new Date().getFullYear() - 1));
  const [eps, setEps] = useState(typed(old && then(old.eps, old.currency)));
  const [published, setPublished] = useState(old?.published ?? "");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const loss = /^\s*[-−]/.test(eps);
    const value = parseNumber(eps.replace(/^\s*[-−]/, ""));
    // what is not a number becomes null, and the backend asks for one
    onSave({ year: Number(year), eps: (value === null ? null : loss ? -value : value) as number, published });
  };
  return (
    <form onSubmit={submit} className="my-2 rounded-xl border border-line p-3">
      <div className="flex flex-wrap gap-3">
        <Field label={t("Year of the results")}><input className={`${inputClass} tabular-nums`} inputMode="numeric" autoComplete="off" value={year} onChange={(e) => setYear(e.target.value)} /></Field>
        <Field label={t("Earnings per share, in €")} hint={t("Of the whole group. A loss has a minus.")}><input autoFocus className={`${inputClass} tabular-nums`} autoComplete="off" value={eps} onChange={(e) => setEps(e.target.value)} /></Field>
        <Field label={t("Published on")} hint={t("Scripts know the number only from this day on.")}><input type="date" className={inputClass} value={published} onChange={(e) => setPublished(e.target.value)} /></Field>
      </div>
      {children}
    </form>
  );
}

/** Dividends and yearly results of one company: where they come from, and a place to correct or add them */
export default function ReportedDialog({ instrument, onChanged, onClose }: { instrument: Instrument; onChanged: () => void; onClose: () => void }) {
  const [data, setData] = useState<Reported | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  /** The row to delete, when it waits for a yes */
  const [asked, setAsked] = useState<string | null>(null);
  const [all, setAll] = useState<Partial<Record<Kind, boolean>>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { isin } = instrument;
  useEffect(() => {
    let active = true;
    loadReported(isin).then((d) => active && setData(d)).catch(() => active && setError(t("Could not reach the backend. Is the app still running?")));
    return () => { active = false; };
  }, [isin]);

  const change = async (action: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
      setForm(null);
      setAsked(null);
      onChanged();
      setData(await loadReported(isin));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  const open = (next: Form | null) => { setForm(next); setAsked(null); setError(null); };

  const buttons = (
    <>
      {form?.old && original(1, form.old.currency, form.old.now / ("eps" in form.old ? form.old.eps : form.old.amount)) && (
        <p className="mt-2 text-xs text-muted">{t("In euros, for one share of that time. The app converts it to shares of today.")}</p>
      )}
      {error && <p role="alert" className="mt-3 text-down">{error}</p>}
      <div className="mt-3 flex gap-2"><PrimaryButton type="submit" disabled={busy}>{t("Save")}</PrimaryButton><Button onClick={() => open(null)}>{t("Cancel")}</Button></div>
    </>
  );
  const row = (kind: Kind, r: Dividend | Result, title: string, about: string, value: number, before: string | null, edit: () => void) => {
    const key = `${kind} ${r.id}`;
    return (
      <li key={key} className="flex items-center gap-3 border-t border-line/60 py-1.5">
        <span className="min-w-0 flex-1">
          <span className="font-medium tabular-nums">{title}</span>
          <span className="block text-xs text-muted">
            {about}{about && ". "}
            {r.typed ? t("Typed in") : r.source && <a href={r.source} target="_blank" rel="noopener noreferrer" className="text-accent underline">{t("Source")}</a>}
          </span>
        </span>
        {asked === key ? (
          <span className="flex shrink-0 gap-1">
            <Button className="text-down" disabled={busy} onClick={() => change(() => deleteReported(isin, kind, r.id))}>{t("Delete")}</Button>
            <Button onClick={() => setAsked(null)}>{t("Keep")}</Button>
          </span>
        ) : (
          <>
            <span className={`shrink-0 text-right tabular-nums ${value < 0 ? "text-down" : ""}`}>{euros(value)}{before && <span className="block text-xs text-muted" title={t("As written at the time")}>{before}</span>}</span>
            <span className="flex shrink-0">
              <IconButton icon="pencil" size={16} className="w-9 px-0!" label={`${t("Edit")}: ${title}`} onClick={edit} />
              <IconButton icon="trash" size={16} className="w-9 px-0!" label={`${t("Delete")}: ${title}`} onClick={() => { open(null); setAsked(key); }} />
            </span>
          </>
        )}
      </li>
    );
  };
  const section = (kind: Kind, title: string, about: string, empty: string, items: ReactNode[], newForm: ReactNode) => (
    <section className="mb-5">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-display text-base font-semibold">{title}</h3>
        <Button className="border border-line" onClick={() => open({ kind })}><Icon name="plus" size={16} />{t("Add")}</Button>
      </div>
      <p className="mb-2 mt-1 text-xs text-muted">{about}</p>
      {newForm}
      {items.length === 0 ? <p className="border-t border-line/60 py-3 text-muted">{empty}</p> : <ul>{all[kind] ? items : items.slice(0, FIRST)}</ul>}
      {items.length > FIRST && !all[kind] && <Button className="border border-line" onClick={() => setAll({ ...all, [kind]: true })}>{t("Show all {n}", { n: items.length })}</Button>}
    </section>
  );

  return (
    <Dialog title={`${instrument.name}: ${t("dividends and results")}`} size="max-w-xl" onClose={onClose}>
      <div className="min-h-0 flex-1 overflow-y-auto p-4 text-sm">
        {error && !form && <p role="alert" className="mb-3 text-down">{error}</p>}
        {data && (
          <>
            {section("dividends", t("Dividends"), t("For one share, before tax. A dividend counts from the first day without it."), t("The app knows of no dividends. Add those that you know."),
              data.dividends.map((d) => form?.kind === "dividends" && form.old?.id === d.id
                ? <li key={d.id}><DividendForm old={d} onSave={(v) => change(() => saveDividend(isin, v, d.id))}>{buttons}</DividendForm></li>
                : row("dividends", d, formatDate(d.ex), d.pay ? t("Paid on {date}", { date: formatDate(d.pay) }) : "", d.now, original(d.amount, d.currency, d.now), () => open({ kind: "dividends", old: d }))),
              form?.kind === "dividends" && !form.old && <DividendForm onSave={(v) => change(() => saveDividend(isin, v))}>{buttons}</DividendForm>)}
            {section("results", t("Earnings per share"), t("The profit of a year for one share. It counts from the day it was published."), t("The app knows of no results. Add those that you know."),
              data.results.map((r) => form?.kind === "results" && form.old?.id === r.id
                ? <li key={r.id}><ResultForm old={r} onSave={(v) => change(() => saveResult(isin, v, r.id))}>{buttons}</ResultForm></li>
                : row("results", r, String(r.year), t("Published on {date}", { date: formatDate(r.published) }), r.now, original(r.eps, r.currency, r.now), () => open({ kind: "results", old: r }))),
              form?.kind === "results" && !form.old && <ResultForm onSave={(v) => change(() => saveResult(isin, v))}>{buttons}</ResultForm>)}
            <p className="text-xs text-muted">{t("The app looks for new ones by itself. What you change or delete here stays that way.")}</p>
          </>
        )}
      </div>
    </Dialog>
  );
}
