"use client";

import { t, Text } from "@/lib/language";
import { ReactNode, useEffect, useMemo, useState } from "react";
import { createEntry, Instrument, loadClose, updateEntry } from "@/lib/api";
import { countShares, formatDate, formatMoney, formatOwned, formatPrice, typed } from "@/lib/format";
import { getMetalUnit, isMetal, MetalUnit, unitsIn } from "@/lib/metals";
import { crumb, Entry, EntryType, NewEntry, parseNumber, PortfolioData, sharesOn } from "@/lib/portfolio";
import Logo from "../terminal/Logo";
import { Button, Dialog, inputClass, PrimaryButton } from "../terminal/ui";

export const TYPE_NAMES: Record<EntryType, Text> = {
  buy: "Buy", sell: "Sell", dividend: "Dividend", deposit: "Deposit", withdrawal: "Withdrawal", interest: "Interest", fee: "Fee", split: "Share split",
};
const KUNA = 7.5345; // for one euro, the official rate
const KUNA_END = "2023-01-01";

export interface EntryStart { entry?: Entry; portfolio: number; type?: EntryType; symbol?: string; date?: string; amount?: number; shares?: number; price?: number; fees?: number; /** Of the weight and price, for gold and silver */ unit?: MetalUnit; inPortfolio?: number }

export const today = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
};
const text = (v: number | null | undefined) => (v === 0 ? "" : typed(v));
const round = (v: number, digits: number) => Number(v.toFixed(digits));

function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <div className="min-w-0 flex-1 basis-40 text-sm">
      <label className="block"><span className="mb-1 block font-medium">{label}</span>{children}</label>
      {hint && <div className="mt-1 text-xs text-muted">{hint}</div>}
    </div>
  );
}

export default function EntryDialog({ start, data, instruments, onSaved, onClose }: {
  start: EntryStart;
  data: PortfolioData;
  instruments: Instrument[];
  onSaved: (message: string) => Promise<void>;
  onClose: () => void;
}) {
  const { entry } = start;
  const [portfolio, setPortfolio] = useState(entry?.portfolio ?? start.portfolio);
  const [type, setType] = useState<EntryType>(entry?.type ?? start.type ?? "buy");
  const [symbol, setSymbol] = useState(entry?.symbol ?? start.symbol ?? null);
  const [date, setDate] = useState(entry?.date ?? start.date ?? today());
  // gold and silver can be typed in either unit; everything outside this window is in the unit of the settings
  const [weightUnit, setWeightUnit] = useState<MetalUnit>(entry?.unit ?? start.unit ?? getMetalUnit());
  const typedIn = entry?.unit ? unitsIn(getMetalUnit(), entry.unit) : 1;
  const [shares, setShares] = useState(text(entry ? entry.shares && round(entry.shares * typedIn, 6) : start.shares));
  const [price, setPrice] = useState((entry ?? start).price === 0 ? "0" : text(entry ? entry.price && round(entry.price / typedIn, 6) : start.price));
  const [amount, setAmount] = useState(text(entry?.amount ?? start.amount));
  const [fees, setFees] = useState(text(entry?.fees ?? start.fees));
  const [note, setNote] = useState(entry?.note ?? "");
  const [kuna, setKuna] = useState(false);
  const [query, setQuery] = useState("");
  const [close, setClose] = useState<{ date: string; close: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);

  const tracksCash = data.portfolios.find((p) => p.id === portfolio)?.cash ?? true;
  const types: EntryType[] = ["buy", "sell", "dividend", ...(tracksCash ? ["deposit", "withdrawal"] as const : []), "interest", "fee", "split"];
  const isTrade = type === "buy" || type === "sell";
  const ofCompany = isTrade || type === "dividend" || type === "split";
  const metal = isTrade && isMetal(symbol) ? weightUnit : null;
  const withFees = isTrade || type === "dividend";

  const companies = useMemo(() => {
    const known = new Map(data.companies.map((c) => [c.symbol, { symbol: c.symbol, name: c.name, croatian: c.mic === "XZAG" }]));
    for (const i of instruments) if (i.kind !== "index") known.set(i.symbol, { symbol: i.symbol, name: i.name, croatian: i.country === "Croatia" });
    return known;
  }, [data.companies, instruments]);
  const company = symbol ? companies.get(symbol) : undefined;
  const owned = symbol && date ? sharesOn(data, portfolio, symbol, date, entry?.id) : 0;

  const ownedIn = (u: MetalUnit | null) => round(owned * (u ? unitsIn(getMetalUnit(), u) : 1), 6);
  const closeIn = (u: MetalUnit | null) => (close ? close.close / (u ? unitsIn(getMetalUnit(), u) : 1) : 0);
  /** What was typed stays, only what the app filled in is converted */
  const changeUnit = (next: MetalUnit) => {
    if (owned > 0 && shares === text(ownedIn(metal))) setShares(text(ownedIn(next)));
    if (close && price === text(round(closeIn(metal), 4))) setPrice(text(round(closeIn(next), 4)));
    setWeightUnit(next);
  };

  const inKuna = kuna && ofCompany && !!company?.croatian && date < KUNA_END;
  const canKuna = ofCompany && type !== "split" && !!company?.croatian && date !== "" && date < KUNA_END;
  const rate = inKuna ? KUNA : 1;

  useEffect(() => {
    setClose(null);
    if (!symbol || !isTrade || !date) return;
    let active = true;
    loadClose(symbol, date).then((c) => active && setClose(c)).catch(() => {});
    return () => { active = false; };
  }, [symbol, date, isTrade]);

  const options = useMemo(() => {
    const q = query.trim().toLowerCase();
    const held = (s: string) => (sharesOn(data, portfolio, s, date || today(), entry?.id) > 0 ? 0 : 1);
    return instruments
      .filter((i) => (i.kind === "stock" || (i.kind === "metal" && isTrade)) && (!q || i.symbol.toLowerCase().includes(q) || i.name.toLowerCase().includes(q)))
      .map((i) => ({ ...i, held: held(i.symbol) }))
      .filter((i) => q || type === "buy" || i.held === 0)
      .sort((a, b) => a.held - b.held || Number(b.symbol.toLowerCase().startsWith(q)) - Number(a.symbol.toLowerCase().startsWith(q)) || a.name.localeCompare(b.name));
  }, [instruments, query, data, portfolio, date, entry, type, isTrade]);

  const numbers = { shares: parseNumber(shares, isTrade), price: parseNumber(price), amount: parseNumber(amount, true), fees: fees.trim() ? parseNumber(fees, true) : 0 };
  const total = isTrade
    ? numbers.shares !== null && numbers.price !== null && numbers.fees !== null ? (numbers.shares * numbers.price + (type === "buy" ? 1 : -1) * numbers.fees) / rate : null
    : type === "split" || numbers.amount === null || numbers.fees === null ? null : (numbers.amount - (withFees ? numbers.fees : 0)) / rate;
  const paid = type === "buy" || type === "fee";

  const build = (): NewEntry | string => {
    if (ofCompany && !symbol) return t("Choose a company.");
    if (!date) return t("Choose a date.");
    if ((isTrade || type === "split") && !numbers.shares) return type === "split" ? t("Enter how many new shares you got for each old one.") : metal ? t("Enter the weight.") : t("Enter the number of shares.");
    if (isTrade && (numbers.price === null || (type === "sell" && numbers.price === 0))) return metal ? t("Enter the price.") : t("Enter the price of one share.");
    if (!isTrade && type !== "split" && !numbers.amount) return t("Enter the amount.");
    if (withFees && numbers.fees === null) return t("The fees are not a number.");
    if (type === "sell" && numbers.shares! * (metal ? unitsIn(metal, getMetalUnit()) : 1) > owned + crumb(symbol)) return t("You owned {shares} of {company} on {date}. Enter the purchase first, or check the date.", { shares: metal ? formatOwned(symbol, ownedIn(metal), metal) : countShares(symbol, owned, true), company: company?.name ?? symbol!, date: formatDate(date) });
    return {
      portfolio, type, date, symbol: ofCompany ? symbol : null,
      shares: isTrade || type === "split" ? numbers.shares : null,
      price: isTrade ? round(numbers.price! / rate, 6) : null,
      amount: isTrade || type === "split" ? null : round(numbers.amount! / rate, 2),
      fees: withFees ? round(numbers.fees! / rate, 2) : 0,
      note,
      unit: metal,
    };
  };

  const save = async (another: boolean) => {
    const next = build();
    if (typeof next === "string") return setError(next);
    setBusy(true);
    setError(null);
    try {
      if (entry) await updateEntry(entry.id, next);
      else await createEntry(next);
      const type_ = t(TYPE_NAMES[type]);
      const what = symbol && ofCompany ? t("{type} of {company}", { type: type_, company: company?.name ?? symbol }) : type_;
      await onSaved(t("{what} saved", { what }));
      if (!another) return onClose();
      setSaved(t("{what} saved. Enter the next one.", { what }));
      setShares(""); setPrice(""); setAmount(""); setFees(""); setNote(""); setSymbol(null); setQuery("");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const decimal = { className: `${inputClass} tabular-nums`, inputMode: "decimal" as const, autoComplete: "off" };
  const unit = inKuna ? "kn" : "€";

  return (
    <Dialog title={entry ? t("Edit entry") : t("Add an entry")} onClose={onClose}>
      <form className="flex min-h-0 flex-1 flex-col" onSubmit={(e) => { e.preventDefault(); save(false); }}>
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
          <div role="group" aria-label={t("What happened")} className="flex flex-wrap gap-1">
            {types.map((x) => <Button key={x} active={x === type} className="border border-line" onClick={() => { setType(x); if ((x === "dividend" || x === "split") && isMetal(symbol)) setSymbol(null); setError(null); setSaved(null); }}>{t(TYPE_NAMES[x])}</Button>)}
          </div>

          {ofCompany && (symbol ? (
            <div className="flex items-center gap-3 rounded-lg bg-raised px-3 py-2 text-sm">
              <Logo symbol={symbol} size={32} />
              <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{company?.name ?? symbol}</span><span className="block text-xs text-muted">{symbol}{owned > 0 ? `, ${t("you own {n}", { n: formatOwned(symbol, owned) })}` : ""}</span></span>
              <Button onClick={() => { setSymbol(null); setQuery(""); }}>{t("Choose another")}</Button>
            </div>
          ) : (
            <div className="text-sm">
              <label className="block"><span className="mb-1 block font-medium">{isTrade ? t("Company, gold or silver") : t("Company")}</span>
                <input autoFocus className={inputClass} value={query} placeholder={t("Name or symbol")} autoComplete="off" onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (options[0]) setSymbol(options[0].symbol); } }} />
              </label>
              <div className="mt-1 max-h-44 overflow-y-auto">
                {options.map((o) => (
                  <button key={o.symbol} type="button" onClick={() => setSymbol(o.symbol)} className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left hover:bg-raised">
                    <Logo symbol={o.symbol} size={24} /><span className="w-14 shrink-0 font-semibold">{o.symbol}</span><span className="min-w-0 flex-1 truncate">{o.name}</span>
                    {o.held === 0 && <span className="shrink-0 text-xs text-muted">{t("owned")}</span>}
                  </button>
                ))}
                {options.length === 0 && <p className="px-2 py-3 text-muted">{query ? t("No company has this name.") : t("You own no companies on this date.")}</p>}
              </div>
            </div>
          ))}

          <div className="flex flex-wrap gap-3">
            <Field label={t("Date")}><input type="date" className={inputClass} value={date} max={today()} onChange={(e) => setDate(e.target.value)} /></Field>
            {data.portfolios.length > 1 && (
              <Field label={t("Portfolio")}>
                <select className={inputClass} value={portfolio} onChange={(e) => {
                  const id = Number(e.target.value);
                  setPortfolio(id);
                  if (!data.portfolios.find((p) => p.id === id)?.cash && (type === "deposit" || type === "withdrawal")) setType("buy");
                }}>
                  {data.portfolios.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </Field>
            )}
          </div>

          {canKuna && (
            <div role="group" aria-label={t("Currency")} className="flex items-center gap-1 text-sm">
              <span className="mr-2">{t("Prices were in")}</span>
              {[false, true].map((k) => <Button key={String(k)} active={kuna === k} className="border border-line" onClick={() => setKuna(k)}>{k ? t("Kuna") : t("Euros")}</Button>)}
            </div>
          )}

          {metal && (
            <div role="group" aria-label={t("Unit of weight")} className="flex flex-wrap items-center gap-1 text-sm">
              <span className="mr-2">{t("Weight and price in")}</span>
              {(["oz", "g"] as const).map((u) => <Button key={u} active={u === metal} className="border border-line" onClick={() => changeUnit(u)}>{u === "oz" ? t("Ounces") : t("Grams")}</Button>)}
              {numbers.shares ? <span className="ml-2 text-xs text-muted">= {formatOwned(symbol, round(numbers.shares * unitsIn(metal, metal === "oz" ? "g" : "oz"), 4), metal === "oz" ? "g" : "oz")}</span> : null}
            </div>
          )}

          {isTrade && (
            <div className="flex flex-wrap gap-3">
              <Field label={metal ? `${t("Weight")}, ${metal}` : t("Shares")} hint={type === "sell" && owned > 0 && <button type="button" className="text-accent underline" onClick={() => setShares(text(ownedIn(metal)))}>{t("All {n}", { n: formatOwned(symbol, ownedIn(metal), metal ?? undefined) })}</button>}>
                <input {...decimal} value={shares} onChange={(e) => setShares(e.target.value)} />
              </Field>
              <Field label={metal ? `${t("Price")}, €/${metal}` : `${t("Price of one share")}, ${unit}`} hint={close && (
                <button type="button" className="text-left text-accent underline" onClick={() => setPrice(text(round(closeIn(metal) * rate, 4)))}>{t("Closed at {price}", { price: formatPrice(closeIn(metal) * rate) })}{close.date !== date ? ` ${t("on {date}", { date: formatDate(close.date) })}` : ""}</button>
              )}>
                <input {...decimal} value={price} onChange={(e) => setPrice(e.target.value)} />
              </Field>
            </div>
          )}
          {type === "split" && (
            <Field label={t("New shares for each old one")} hint={t("20 for a 20 to 1 split, 0.1 when ten shares became one. Enter 1 to cancel a split that the app found by mistake.")}>
              <input {...decimal} value={shares} onChange={(e) => setShares(e.target.value)} />
            </Field>
          )}
          {!isTrade && type !== "split" && (
            <Field label={type === "dividend" ? `${t("Total received")}, ${unit}` : `${t("Amount")}, ${unit}`}
              hint={type === "dividend" ? numbers.amount && owned > 0 ? t("{amount} for each of your {shares}", { amount: formatMoney(numbers.amount / rate / owned), shares: countShares(symbol, owned, true) }) : t("What arrived in your account") : undefined}>
              <input {...decimal} value={amount} onChange={(e) => setAmount(e.target.value)} />
            </Field>
          )}
          <div className="flex flex-wrap gap-3">
            {withFees && <Field label={`${t("Fees")}, ${unit}`}><input {...decimal} value={fees} placeholder="0" onChange={(e) => setFees(e.target.value)} /></Field>}
            <Field label={t("Note")}><input className={inputClass} value={note} maxLength={500} placeholder={t("Optional")} onChange={(e) => setNote(e.target.value)} /></Field>
          </div>
        </div>

        <div className="border-t border-line p-4">
          {error && <p role="alert" className="mb-3 rounded-lg border border-down/50 bg-down/10 px-3 py-2 text-sm">{error}</p>}
          {saved && !error && <p role="status" className="mb-3 text-sm text-muted">{saved}</p>}
          <div className="flex flex-wrap items-center gap-2">
            <p className="min-w-0 flex-1 text-sm tabular-nums">{total !== null && <>{isTrade && <span className="block text-xs text-muted">{formatOwned(symbol, numbers.shares!, metal ?? undefined)} × {formatPrice(numbers.price!)} {inKuna ? "kn" : ""}</span>}<span className="text-muted">{type === "deposit" ? t("You put in") : type === "withdrawal" ? t("You took out") : paid ? t("You paid") : t("You got")}</span> <span className="font-semibold">{formatMoney(total)}</span></>}</p>
            {!entry && <Button className="border border-line" disabled={busy} onClick={() => save(true)}>{t("Save and add another")}</Button>}
            <PrimaryButton type="submit" disabled={busy}>{t("Save")}</PrimaryButton>
          </div>
        </div>
      </form>
    </Dialog>
  );
}
