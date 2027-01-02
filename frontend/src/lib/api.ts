import { t, tError } from "@/lib/language";
import { Index, Stock } from "@/types/types";
import type { Article, NewsOverview, NewsTitle } from "./articles";
import type { Looked } from "./facts";
import { shortName, Stat } from "./market";
import { isMetal, MetalUnit, setMetalUnit } from "./metals";
import type { Main, YearNumbers } from "./fundamentals";
import { NewEntry, Portfolio, PortfolioData } from "./portfolio";
import { Country } from "./script";

export interface Instrument {
  symbol: string;
  isin: string;
  kind: "stock" | "index" | "metal";
  name: string;
  /** None for gold and silver */
  country: "Slovenia" | "Croatia" | "Austria" | null;
  price: number | null;
  change: number | null;
  marketCap: number | null;
  sector?: string;
  description?: string;
  website?: string;
}

const COUNTRIES: Record<string, Instrument["country"]> = { XZAG: "Croatia", XWBO: "Austria" };
const toNumber = (v: unknown) => (v === null || v === undefined || v === "" ? null : Number(v));

const INDEX_NAMES: Record<string, string> = {
  SBITOP: "Slovenian blue-chip index",
  SBITR: "Slovenian total return index",
  CBX: "Zagreb main index",
  CBX10: "Zagreb top 10 index",
  CBXTR: "Zagreb total return index",
  CBXPR: "Zagreb prime index",
  C10TR: "Zagreb top 10 total return index",
  ADRPR: "Adria prime index",
};

export function toInstrument(item: { Stock: Stock } | { Index: Index }): Instrument {
  if ("Stock" in item) {
    const s = item.Stock;
    const price = toNumber(s.last_price);
    return {
      symbol: s.symbol,
      isin: s.isin,
      kind: isMetal(s.symbol) ? "metal" : "stock",
      name: shortName(s.name || s.symbol),
      country: isMetal(s.symbol) ? null : COUNTRIES[s.mic] ?? "Slovenia",
      price,
      change: toNumber(s.change_prev_close_percentage),
      marketCap: price !== null && s.quantity ? price * Number(s.quantity) : null,
      sector: s.sector_name || undefined,
      description: s.description || undefined,
      website: s.website_url || undefined,
    };
  }
  const i = item.Index;
  return {
    symbol: i.symbol,
    isin: i.isin,
    kind: "index",
    name: i.name || INDEX_NAMES[i.symbol] || i.symbol,
    country: COUNTRIES[i.mic] ?? "Slovenia",
    price: toNumber(i.last_value),
    change: toNumber(i.change_prev_close_percentage),
    marketCap: null,
  };
}

/** The country, when the backend shows only one (SHOW_ONLY in backend/.env) */
export function onlyCountry(instruments: Instrument[]): Country | null {
  const countries = new Set(instruments.flatMap((i) => i.country ?? []));
  return countries.size !== 1 ? null : countries.has("Slovenia") ? "si" : countries.has("Croatia") ? "hr" : null;
}

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new Error(`The backend answered ${res.status}`);
  return res.json();
}

export async function loadInstruments(): Promise<Instrument[]> {
  const [stocks, indexes, { unit, metals }] = await Promise.all([
    getJson<Stock[]>("/api/stocks"),
    getJson<Index[]>("/api/indexes"),
    getJson<{ unit: MetalUnit; metals: Stock[] }>("/api/metals"),
  ]);
  setMetalUnit(unit);
  return [
    ...stocks.map((s) => toInstrument({ Stock: s })),
    ...indexes.map((i) => toInstrument({ Index: i })),
    // without any price yet there is nothing to show
    ...metals.filter((m) => m.last_price !== null).map((m) => toInstrument({ Stock: m })),
  ];
}

/** Afterwards all prices of gold and silver have to be loaded again */
export async function saveMetalUnit(unit: MetalUnit) {
  const res = await fetch("/api/metals/unit", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ unit }) });
  if (!res.ok) throw new Error(`The backend answered ${res.status}`);
}

/** Performance of every stock and index */
export const loadMarket = () => getJson<Stat[]>("/api/market");

export const downloadNewPrices = () =>
  getJson<{ updated: number; upToDate: number; failed: string[]; downloaded: number }>("/daily-update");

export interface TradedDay {
  date: string; stocks: { symbol: string; change: number | null; turnover: number | null; /** On a day when it is traded */ usual: number | null }[];
  indexes: { symbol: string; change: number | null }[];
}
/** Only what was really traded on the newest day */
export const loadLastDay = () => getJson<TradedDay | null>("/api/market/last-day");
/** Dividends [ex-date, euros] and results [published, euros] of every company, by ISIN */
export const loadAllReported = () => getJson<Record<string, { dividends: [string, number][]; results: [string, number][] }>>("/api/reported");

/** The newest days with prices, the last one first, and when the backend last downloaded something (unix ms) */
export const loadTradingDays = () => getJson<{ days: string[]; downloaded: number }>("/api/market/days");

/** ISINs that have a logo; `loading` while the backend is still downloading some */
export const loadLogos = () => getJson<{ isins: string[]; loading: boolean }>("/api/logos");

export const loadUserData = () => getJson<Record<string, unknown>>("/api/user-data");

export async function saveUserData(key: string, value: unknown) {
  const res = await fetch(`/api/user-data/${encodeURIComponent(key)}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ value }),
  });
  if (!res.ok) throw new Error(`The backend answered ${res.status}`);
}

/** The focus that backend/.env sets for good, or null */
export const loadStart = () => getJson<{ focus: "technical" | "fundamentals" | null }>("/api/start");
/** Name from backend/.env, or null when it is not shown */
export const loadBranding = () => getJson<{ name: string | null }>("/api/branding");

export interface PhoneCode { url: string; svg: string }
/** Addresses of this computer for a phone: on the Wi-Fi, and with Tailscale */
export const loadPhoneCodes = () => getJson<{ home: PhoneCode | null; away: PhoneCode | null }>("/api/phone");

export const loadPortfolios = () => getJson<PortfolioData>("/api/portfolios");
/** Price at the end of a day, or of the last trading day before it */
/** Every day with its last price, the oldest first */
export const loadCloses = (symbol: string) => getJson<[day: string, close: number][]>(`/api/general/${encodeURIComponent(symbol)}/closes`);
export const loadClose = (symbol: string, date: string) => getJson<{ date: string; close: number } | null>(`/api/portfolios/close/${encodeURIComponent(symbol)}/${date}`);

async function send(method: string, path: string, body?: unknown) {
  const res = await fetch(`/api${path}`, {
    method, headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body),
  }).catch(() => { throw new Error(t("Could not reach the backend. Is the app still running?")); });
  if (!res.ok) {
    const { error } = await res.json().catch(() => ({ error: null }));
    throw new Error(error ? tError(error) : t("Could not save this. Is the app still running?"));
  }
  return res.status === 204 ? null : res.json();
}
export const createPortfolio = (p: Omit<Portfolio, "id">): Promise<{ id: number }> => send("POST", "/portfolios", p);
export const updatePortfolio = ({ id, ...p }: Portfolio) => send("PUT", `/portfolios/${id}`, p);
export const deletePortfolio = (id: number) => send("DELETE", `/portfolios/${id}`);
export const createEntry = (e: NewEntry): Promise<{ id: number }> => send("POST", "/portfolios/entries", e);
export const updateEntry = (id: number, e: NewEntry) => send("PUT", `/portfolios/entries/${id}`, e);
export const deleteEntry = (id: number) => send("DELETE", `/portfolios/entries/${id}`);

/** `now` is in euros for one share of today, `amount` and `eps` are as they were written at the time */
interface ReportedRow { id: number; currency: string; now: number; source: string | null; /** By the user */ typed: boolean }
export interface Dividend extends ReportedRow { /** The first day without the right to it */ ex: string; pay: string | null; amount: number }
export interface Result extends ReportedRow { year: number; eps: number; published: string }
/** The newest first */
export interface Reported { dividends: Dividend[]; results: Result[] }

export const loadReported = (isin: string) => getJson<Reported>(`/api/reported/${isin}`);
/** Adds one, or replaces the one with the id. In euros. */
export const saveDividend = (isin: string, d: Pick<Dividend, "ex" | "pay" | "amount">, id?: number) => send(id ? "PUT" : "POST", `/reported/${isin}/dividends${id ? `/${id}` : ""}`, d);
export const saveResult = (isin: string, r: Pick<Result, "year" | "eps" | "published">, id?: number) => send(id ? "PUT" : "POST", `/reported/${isin}/results${id ? `/${id}` : ""}`, r);
export const deleteReported = (isin: string, kind: "dividends" | "results", id: number) => send("DELETE", `/reported/${isin}/${kind}/${id}`);

// ---- the news

export interface NewsQuery { language: string; topic?: string; saved?: boolean; isins?: string; sources?: string; search?: string; from?: string; until?: string; since?: string; onlyNew?: boolean; /** `next` of the page before */ after?: string; limit?: string }
/** The newest first */
export const loadNews = ({ saved, onlyNew, ...rest }: NewsQuery) => {
  const params = new URLSearchParams(Object.entries(rest).filter((e): e is [string, string] => !!e[1]));
  if (saved) params.set("saved", "1");
  if (onlyNew) params.set("new", "1");
  return getJson<{ items: Article[]; next: string | null }>(`/api/news?${params}`);
};
export const loadNewsOverview = (language: string, since?: string) => getJson<NewsOverview>(`/api/news/overview?language=${language}${since ? `&since=${since}` : ""}`);
/** Everything about one company, for the marks on its chart */
export const loadNewsTitles = (isin: string, language: string) => getJson<NewsTitle[]>(`/api/news/titles/${isin}?language=${language}`);
/** Only what is given changes */
export const markNews = (id: string, change: { saved?: boolean; opened?: boolean }) => send("PUT", `/news/marks/${id}`, change);
/** Reads all sources now */
export const checkNews = () => send("POST", "/news/check");

// ---- the local AI

/** Numbers of the yearly reports of a company, the newest year first */
export const loadFundamentals = (isin: string) => getJson<{ years: YearNumbers[]; /** The last price of each year that is over */ closes: Record<string, number> }>(`/api/fundamentals/${isin}`);
export type OwnerKind = "state" | "pension" | "fund" | "company" | "person" | /** Of a bank, for its clients */ "account" | /** Bought back by the company */ "own" | "group";
export interface CompanyOwners {
  /** The day of the list */ date: string; source: string; /** How many shareholders there are */ holders: number | null; note: string | null;
  /** The largest first, in percent of all shares */ owners: { name: string; kind: OwnerKind; share: number }[];
  /** Announcements about changes after that day */ later: { published: string; title: string; url: string }[];
}
/** Null when the app has no list */
export const loadOwners = (isin: string, language: string) => getJson<CompanyOwners | null>(`/api/fundamentals/${isin}/owners?language=${language}`);
/** The same of every company, with its dividends and results, by ISIN. Without the lines of the statements. */
export const loadAllFundamentals = () => getJson<Record<string, { years: YearNumbers[]; closes: Record<string, number>; reported: Reported }>>("/api/fundamentals/companies");
/** In euros. It stays, whatever the report says. */
export const saveNumber = (isin: string, year: number, name: Main, value: number) => send("PUT", `/fundamentals/${isin}/${year}/${name}`, { value });
/** Back to the number of the report */
export const deleteNumber = (isin: string, year: number, name: Main) => send("DELETE", `/fundamentals/${isin}/${year}/${name}`);

export interface Announcement { title: string; published: string; url: string; /** How many older ones have the same title */ more?: number }
/** Without a title, it is the report of a quarter, or of the year (0) */
export interface ReportLink { title: string | null; year?: number; quarter?: number; published: string; url: string }
export interface CompanyNews { page: string; announcements: Announcement[]; reports: ReportLink[] }
/** Of all companies in the last months, the newest first */
export interface MarketAnnouncement extends Announcement { isin: string; id: number; more: number }
export const loadAnnouncements = (language: string) => getJson<MarketAnnouncement[]>(`/api/fundamentals/announcements?language=${language}`);
export const loadCompanyNews = (isin: string, language: string) => getJson<CompanyNews>(`/api/fundamentals/${isin}/news?language=${language}`);

export interface AiStatus {
  model: string | null;
  /** off: no model is set in backend/.env. missing: Ollama runs, but doesn't have the model. */
  state: "off" | "ready" | "missing" | "unreachable";
  think: boolean;
  /** The model doesn't run on this computer */
  cloud: boolean;
}
export interface ChatMessage { role: "user" | "assistant"; text: string; /** What the answer is made from */ looked?: Looked[]; /** Numbers in it that don't come from there */ strange?: string[] }
/** Every company has its own conversations, by its ISIN */
export type ChatPlace = "script" | "portfolio" | `company:${string}`;
export interface ChatInfo { id: number; title: string; updated: string }

export const loadAi = () => getJson<AiStatus>("/api/ai");
export const loadAiModels = () => getJson<string[]>("/api/ai/models");
export const loadChats = (place: ChatPlace) => getJson<ChatInfo[]>(`/api/ai/chats?place=${encodeURIComponent(place)}`);
export const loadChat = (id: number) => getJson<{ id: number; title: string; messages: ChatMessage[] }>(`/api/ai/chats/${id}`);
export const saveChat = (id: number | null, place: ChatPlace, title: string, messages: ChatMessage[]): Promise<{ id: number }> =>
  send(id === null ? "POST" : "PUT", `/ai/chats${id === null ? "" : `/${id}`}`, { place, title, messages });
export const deleteChat = (id: number) => send("DELETE", `/ai/chats/${id}`);
