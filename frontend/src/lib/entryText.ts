import type { Instrument } from "./api";
import { findOne } from "./facts";
import type { MetalUnit } from "./metals";
import { isMetal } from "./metals";
import { type EntryType, type PortfolioData, sharesOn } from "./portfolio";

// Entries for the portfolio that the AI read out of a message. They only fill the form, the user saves them.

/** The line of the model, and what it means. Without `type` it could not be read. */
export interface EntryDraft {
  line: string; type?: EntryType; symbol?: string; date?: string;
  shares?: number; price?: number; amount?: number; fees?: number; unit?: MetalUnit;
  /** Numbers and dates that the user didn't write */
  unsure: ("date" | "shares" | "price" | "amount" | "fees")[];
}

const TYPES: EntryType[] = ["buy", "sell", "dividend", "deposit", "withdrawal", "interest", "fee"];
const OF_COMPANY: EntryType[] = ["buy", "sell", "dividend"];
const round = (v: number, digits: number) => Number(v.toFixed(digits));

/** Every number in a text, however it is written: "1.250" is 1250 and 1.25 */
const numbersIn = (text: string) => [...text.matchAll(/\d+(?:[.,]\d+)*/g)].flatMap(([n]) => {
  const at = Math.max(n.lastIndexOf("."), n.lastIndexOf(","));
  return at < 0 ? [Number(n)] : [Number(n.replace(/[.,]/g, "")), Number(`${n.slice(0, at).replace(/[.,]/g, "")}.${n.slice(at + 1)}`)];
});

const saysDate = (text: string) => /\d{1,2}[./-]\s?\d{1,2}|\d{1,2}\.?\s\p{L}{3,}|\p{L}{3,}\s\d{1,2}|danes|včeraj|predvčeraj|today|yesterday|ponedelj|tor[ek]k|sred[oa]|četrtek|petek|sobot|nedelj|monday|tuesday|wednesday|thursday|friday|saturday|sunday/iu.test(text);

/** Reads lines such as "buy KRKG shares=10 price=182 date=2026-12-30". `said` is all that the user wrote. */
export function readEntries(code: string, said: string, instruments: Instrument[], data: PortfolioData | null, portfolio: number | undefined, today: string): EntryDraft[] {
  const known = numbersIn(said);
  const companies = [...instruments.filter((i) => i.kind !== "index"), ...(data?.companies ?? []) as unknown as Instrument[]];
  return code.split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#")).slice(0, 20).map((line): EntryDraft => {
    const word = line.match(/^\w+/)?.[0].toLowerCase() as EntryType | undefined;
    const type = TYPES.find((x) => x === word);
    if (!type) return { line, unsure: [] };
    const values = Object.fromEntries([...line.matchAll(/(\w+)\s*=\s*"?([\w.,-]+)"?/g)].map((m) => [m[1].toLowerCase(), m[2]]));
    const number = (name: string) => { const v = values[name]; const n = v === undefined ? NaN : Number(v.replace(/,(?=\d+$)/, ".").replace(/,/g, "")); return Number.isFinite(n) && n >= 0 ? n : undefined; };
    const name = line.slice(type.length).replace(/\w+\s*=.*$/, "").trim();
    const company = OF_COMPANY.includes(type) ? findOne(name, companies) : undefined;
    if (OF_COMPANY.includes(type) && (!company || (type === "dividend" && isMetal(company.symbol)))) return { line, unsure: [] };
    const symbol = company?.symbol;
    const date = /^\d{4}-\d\d-\d\d$/.test(values.date ?? "") && !Number.isNaN(Date.parse(values.date)) && values.date <= today ? values.date : undefined;
    const isTrade = type === "buy" || type === "sell";
    const owned = symbol && data && portfolio !== undefined ? sharesOn(data, portfolio, symbol, date ?? today) : 0;
    const sure = (n: number | undefined) => n === undefined || known.some((k) => Math.abs(k - n) < 1e-9);

    const fees = number("fees");
    const total = number("total");
    const each = number("each");
    const all = type === "sell" && values.shares === "all" && owned > 0;
    const shares = !isTrade ? undefined : all ? owned : number("shares");
    const price = !isTrade ? undefined : number("price") ?? (total !== undefined && shares ? round((total + (type === "buy" ? -1 : 1) * (fees ?? 0)) / shares, 6) : undefined);
    const amount = isTrade ? undefined : number("amount") ?? (type === "dividend" && each !== undefined && owned > 0 ? round(each * owned, 2) : undefined);
    return {
      line, type, symbol, date, shares, price, amount, ...(isTrade || type === "dividend" ? { fees } : {}),
      unit: isTrade && isMetal(symbol) && (values.unit === "g" || values.unit === "oz") ? values.unit : undefined,
      unsure: [
        ...(!date || !saysDate(said) ? ["date" as const] : []),
        ...(!all && !sure(shares) ? ["shares" as const] : []),
        ...(!sure(number("price")) || !sure(total) ? ["price" as const] : []),
        ...(!sure(number("amount")) || !sure(each) ? ["amount" as const] : []),
        ...(!sure(fees) && fees !== 0 ? ["fees" as const] : []),
      ],
    };
  });
}

/** The same is already in the portfolio, so it isn't offered again. Without a date, the form starts with today. */
export const isSaved = (d: EntryDraft, data: PortfolioData | null, today: string) => !!data?.entries.some((e) =>
  e.type === d.type && e.symbol === (d.symbol ?? null) && e.date === (d.date ?? today)
  && (d.amount === undefined ? d.shares !== undefined && e.shares !== null && Math.abs(e.shares - d.shares) < 1e-6
    : Math.abs((e.amount ?? 0) - d.amount) < 0.005));
