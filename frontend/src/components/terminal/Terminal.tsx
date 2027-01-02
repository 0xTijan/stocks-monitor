"use client";

import { Language, setLanguage, t, tData, Text } from "@/lib/language";
import { Look, LOOK_CLASS, saveLook } from "@/lib/look";
import { CSSProperties, useCallback, useEffect, useMemo, useRef, useState } from "react";
import PriceChart, { ChartStyle, Range } from "@/components/chart/PriceChart";
import { AiStatus, downloadNewPrices, Instrument, loadAi, loadInstruments, loadLogos, loadMarket, loadStart, loadTradingDays, loadUserData, onlyCountry, saveMetalUnit, saveUserData } from "@/lib/api";
import { ChartModel, configModel, ModelLine, scriptModel, shownConfig } from "@/lib/chartModel";
import { Drawing, Tool } from "@/lib/drawings";
import { clearPriceCache, evaluate, ScriptMistake } from "@/lib/evaluator";
import { getMetalUnit, MetalUnit, priceFactor, setMetalUnit } from "@/lib/metals";
import { ownIndicators, OwnIndicator, OwnScript, setOwnIndicators } from "@/lib/own";
import { canWatch, News } from "@/lib/news";
import { Known } from "@/lib/suggest";
import {
  buildScript, ChartConfig, freeColor, hasChart, indicatorType, knownIndicators, newId, parseScript, scriptTimeframe, TIMEFRAMES, usesPortfolio, withTimeframe,
} from "@/lib/script";
import { isThemeName, SLOTS, SYSTEM_THEMES, ThemeChoice, ThemeName, THEMES } from "@/lib/theme";
import { BUSINESS_LENSES, findLens, lensName, LENSES, Measure, measureLens, Stat } from "@/lib/market";
import { Backtest, BrokerFees, Item, Response } from "@/types/types";
import CompanyCard from "./CompanyCard";
import PortfolioPage, { PortfolioView, START_VIEW } from "@/components/portfolio/PortfolioPage";
import { EntryStart } from "@/components/portfolio/EntryDialog";
import { Mark, usePortfolios } from "@/components/portfolio/usePortfolios";
import { SCRIPT_VERSION, upgradeSaved } from "@/lib/upgrade";
import { DrawingBar, DrawingColumn, SelectedDrawing, TOOLS_WIDTH, toolsWidth } from "./DrawingTools";
import { IndicatorPicker, IndicatorSettings } from "./IndicatorDialogs";
import { IndicatorEditor } from "./OwnDialogs";
import LayoutMenu, { NamedLayout } from "./LayoutMenu";
import Legend from "./Legend";
import { Logos } from "./Logo";
import Market from "./Market";
import NewsDialog, { ScriptNews } from "./NewsDialog";
import { useCompanyNews } from "./useCompanyNews";
import CompanyNews from "@/components/company/CompanyNews";
import CompanyTable from "@/components/company/CompanyTable";
import { START_COLUMNS, START_SORT, TableSort } from "@/lib/companyTable";
import FocusSwitch, { Focus } from "./FocusSwitch";
import CompanyWindow, { CompanyTab } from "@/components/company/CompanyWindow";
import PricePage from "@/components/company/PricePage";
import { useDownloads, useNews } from "./useNews";
import { portfolioDay, Summary, useSummary } from "./useSummary";
import MarketRecap from "./MarketRecap";
import { look as lookUp, lookAtMarket } from "@/lib/facts";
import DaySummary from "./DaySummary";
import Mistake from "./Mistake";
import BacktestResult from "./BacktestResult";
import ResultsTable from "./ResultsTable";
import ScriptEditor from "./ScriptEditor";
import AiChat from "./AiChat";
import { useChat } from "./useChat";
import Sentence from "./Sentence";
import Settings, { PageLayout } from "./Settings";
import Splitter from "./Splitter";
import { Stats } from "./SymbolCard";
import NewsPage from "../news/NewsPage";
import { useArticles } from "../news/useArticles";
import { useMyArticles } from "../news/useMyArticles";
import { useTitles } from "../news/useTitles";
import type { ArticleChange } from "../news/ArticleDays";
import type { Article, NewsDays, NewsTitle, NewsVisit } from "@/lib/articles";
import SymbolSearch from "./SymbolSearch";
import Toolbar, { RangeButtons } from "./Toolbar";
import { ThemeContext } from "./theme-context";
import Brand from "./Brand";
import Credit from "./Credit";
import { Button, Dialog, Icon, IconButton, IconName } from "./ui";
import { ColumnsDialog, MeasureDialog, MOST_COLUMNS } from "./Measures";
import ScriptPicker from "./ScriptPicker";
import { useLensValues, useScript } from "./useMeasures";
import Watchlist, { AutomaticList, scriptList, HOLDINGS, listName, listSymbols, MATCHES, COUNTRY_LISTS, OTHER_LISTS, WatchlistData } from "./Watchlist";

/** Everything a layout remembers */
interface Workspace {
  config: ChartConfig;
  /** Set when the chart comes from a script that the toolbar can't express */
  script: string | null;
  style: ChartStyle;
  log: boolean;
  hidden: string[];
  range: Range;
}
type Layout = NamedLayout & { workspace: Workspace };

/** Parts of the page that were resized, in pixels */
type Sizes = Partial<Record<"market" | "companies" | "card" | "bottom" | "strip" | "help" | "tools" | "chat", number>>;
const BOTTOM = 280;
const CHAT = 380;

/** `phonePage` is the layout on narrow screens, which fits other things than a wide one */
interface Panels { focus: Focus; /** Of the market line in the fundamentals focus */ businessLens: string; /** Measures in the list next to a company there */ businessColumns: string[]; /** A P/E up to this part of the usual one is good */ goodValue: number; /** Of the table with all companies */ table: { columns: string[]; sort: TableSort }; page: PageLayout; phonePage: PageLayout; glass: boolean; market: boolean; sidebar: boolean; lens: string; /** Measures in the lists. Without any, they follow the market line. */ columns: string[]; bottom: boolean; /** Next to the script and results */ chat: boolean; /** In the window of a company */ companyChat: boolean; sizes: Sizes; panes: Record<string, number>; watchlist: string; layout: string | null; marks: boolean; /** On the chart too */ newsMarks: boolean; /** Written by the AI, once a day */ summary: boolean; /** The AI writes about the whole market too */ recap: boolean; /** The day whose summary was folded */ recapFolded: string | null; portfolio: PortfolioView }

/** In the editor at the start of the fundamentals focus */
const BUSINESS_SCRIPT = "FILTER(items=[stocks], conditions=[pe < 12 AND roe > 10])\n  & SORT(property=pe, dir=asc)";

const START: Workspace = {
  config: {
    symbol: "SBITOP",
    timeframe: "1d",
    indicators: [
      { id: "ma36", type: "MA", params: [36], color: 0 },
      { id: "ma58", type: "MA", params: [58], color: 1 },
      { id: "rsi", type: "RSI", params: [14], color: 2 },
    ],
    compare: [],
  },
  script: null,
  style: "candles",
  log: false,
  hidden: [],
  range: "1Y",
};

type Tab = "market" | "chart" | "script" | "results" | "chat";
/** In the address, before the symbol */
const COMPANY = "#company/";
const NO_MARKS: Mark[] = [];
const NO_TITLES: NewsTitle[] = [];
const NO_VALUES = new Map<string, number>();
const TABS: { tab: Tab; label: Text; icon: IconName }[] = [
  { tab: "market", label: "Market", icon: "market" },
  { tab: "chart", label: "Chart", icon: "chart" },
  { tab: "script", label: "Script", icon: "code" },
  { tab: "results", label: "Results", icon: "table" },
  { tab: "chat", label: "AI", icon: "chat" },
];

type Popup =
  | { kind: "symbol"; initial: string } | { kind: "compare" } | { kind: "watch" } | { kind: "about" } | { kind: "preferences" } | { kind: "indicators" } | { kind: "news" } | { kind: "company"; symbol: string; tab?: CompanyTab; days?: NewsDays } | { kind: "columns" } | { kind: "fill" }
  | { kind: "measure"; measure?: Measure; code?: string; from: "market" | "columns" }
  | { kind: "settings"; indicator: string } | { kind: "own"; indicator?: OwnIndicator; code?: string };

/** Are all companies of a chart on the website? Not so when it was saved before SHOW_ONLY was set. */
const isKnown = ({ config }: Workspace, instruments: Instrument[]) =>
  [...config.symbol.split("/"), ...config.compare].every((s) => instruments.some((i) => i.symbol === s.trim()));

const asError = (e: unknown) => (e instanceof Error ? e : new Error(String(e)));

/** Saves a value shortly after it stops changing */
function useSaveSoon(key: string, value: unknown, ready: boolean, save: (key: string, value: unknown) => void) {
  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => save(key, value), 400);
    return () => clearTimeout(timer);
  }, [key, value, ready, save]);
}

/** `language` is the saved choice, as the server knows it */
export default function Terminal({ language: saved }: { language: Language }) {
  const [language, setLanguageState] = useState(saved);
  const [ready, setReady] = useState(false);
  const [work, setWork] = useState<Workspace>(START);
  const [panels, setPanels] = useState<Panels>({ focus: "technical", businessLens: "pe", businessColumns: [], goodValue: 0.8, table: { columns: START_COLUMNS, sort: START_SORT }, page: "market", phonePage: "classic", glass: false, market: true, sidebar: true, lens: "day", columns: [], bottom: false, chat: false, companyChat: true, sizes: {}, panes: {}, watchlist: "all", layout: null, marks: true, newsMarks: true, summary: true, recap: true, recapFolded: null, portfolio: START_VIEW });
  const [summary, setSummary] = useState<Summary | null>(null);
  /** The companies that each one is compared with in its window */
  const [compared, setCompared] = useState<Record<string, string[]>>({});
  const [marketSummary, setMarketSummary] = useState<Summary | null>(null);
  const [lists, setLists] = useState<WatchlistData[]>([]);
  const [layouts, setLayouts] = useState<Layout[]>([]);
  const [drawings, setDrawings] = useState<Record<string, Drawing[]>>({});

  const [loaded, setInstruments] = useState<Instrument[]>([]);
  // the names of the indexes are not in the database
  const instruments = useMemo(() => (language === "sl" ? loaded.map((i) => (i.kind !== "stock" ? { ...i, name: tData(i.name) } : i)) : loaded), [loaded, language]);
  const [model, setModel] = useState<ChartModel | null>(null);
  const [results, setResults] = useState<Item[] | null>(null);
  /** The newest strategy test, until another script shows its results */
  const [test, setTest] = useState<{ script: string; result: Backtest } | null>(null);
  const [fees, setFees] = useState<BrokerFees | null>(null);
  const [editor, setEditor] = useState("");
  const [error, setError] = useState<Error | null>(null);
  const [notes, setNotes] = useState<ScriptMistake[]>([]);
  const [running, setRunning] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [rangeNonce, setRangeNonce] = useState(0);

  /** The business of the companies instead of charts. Everything of the other focus stays as it was. */
  /** From .env, where it can be set for good. Undefined until it is known, null without one. */
  const [fixedFocus, setFixedFocus] = useState<Focus | null>();
  const focus = fixedFocus ?? panels.focus;
  const isBusiness = focus === "fundamentals";
  const [phoneTab, setPhoneTab] = useState<Tab>("chart"); // which part a phone shows
  const tab = isBusiness && phoneTab === "chart" ? "market" : phoneTab;
  const [bottomTab, setBottomTab] = useState<"script" | "results">("script");
  const setTab = (t: Tab) => {
    setPhoneTab(t);
    if (t === "script" || t === "results") setBottomTab(t);
  };
  const [popup, setPopup] = useState<Popup | null>(null);
  /** The company that was opened last in the fundamentals focus */
  const [opened, setOpened] = useState("");
  /** It stays when another company is opened next to the list */
  const [companyTab, setCompanyTab] = useState<CompanyTab>("overview");
  /** Counts the times a tab was asked for from elsewhere, to open it again in the same company */
  const [jumps, setJumps] = useState(0);
  const [tool, setTool] = useState<Tool>("cursor");
  const [drawingColor, setDrawingColor] = useState("0");
  const [drawing, setDrawing] = useState(false);
  const [zoom, setZoom] = useState<{ from: string; to: string } | null>(null);
  const [themeName, setThemeName] = useState<ThemeName>("light");
  const theme = THEMES[themeName];
  const [selected, setSelected] = useState<string | null>(null);
  const [highlighted, setHighlighted] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [updating, setUpdating] = useState(false);

  // indicators and scripts of the user
  const [own, setOwn] = useState<OwnIndicator[]>([]);
  const [scripts, setScripts] = useState<OwnScript[]>([]);
  const [measures, setMeasures] = useState<Measure[]>([]);

  const { script } = work;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const config = useMemo((): ChartConfig => ({ ...work.config, indicators: knownIndicators(work.config.indicators) }), [work.config, own]);

  // The portfolio and a company in the fundamentals focus are pages of their own, with an address, so that Back and bookmarks work
  const [page, setPage] = useState<"charts" | "portfolio" | "news">("charts");
  const [studied, setStudied] = useState("");
  useEffect(() => {
    const read = () => {
      setPage(window.location.hash === "#portfolio" ? "portfolio" : window.location.hash === "#news" ? "news" : "charts");
      const symbol = window.location.hash.startsWith(COMPANY) ? decodeURIComponent(window.location.hash.slice(COMPANY.length)) : "";
      setStudied(symbol);
      if (symbol) setOpened(symbol);
      setZoom(null); // the chart starts over
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  const showPortfolio = () => { window.location.hash = "portfolio"; };
  const showNews = () => { window.location.hash = "news"; };
  const showCharts = () => {
    if (window.location.hash !== "") window.history.pushState(null, "", "/");
    setPage("charts");
    setStudied("");
  };
  /** In the middle of the page, or null for the table */
  const study = (isBusiness && page === "charts" && instruments.find((i) => i.symbol === studied)) || null;
  const portfolio = usePortfolios(refresh);
  const articles = useArticles({ ready, isOpen: page === "news", language });
  const loadVisit = articles.load;
  const { holdings, marksOf, owned: positions } = portfolio;
  const [entry, setEntry] = useState<Omit<EntryStart, "portfolio"> | null>(null);

  const [themeChoice, setThemeChoice] = useState<ThemeChoice>("system");
  useEffect(() => {
    const saved = localStorage.getItem("theme");
    if (isThemeName(saved)) setThemeChoice(saved);
  }, []);
  useEffect(() => {
    if (!ready) return; // until then the script in the page's head has decided
    const dark = matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const next = themeChoice === "system" ? (dark.matches ? SYSTEM_THEMES.dark : SYSTEM_THEMES.light) : themeChoice;
      document.documentElement.dataset.theme = next;
      setThemeName(next);
    };
    apply();
    dark.addEventListener("change", apply);
    return () => dark.removeEventListener("change", apply);
  }, [themeChoice, ready]);
  const chooseTheme = (choice: ThemeChoice) => {
    if (choice === "system") localStorage.removeItem("theme");
    else localStorage.setItem("theme", choice);
    setThemeChoice(choice);
  };
  const changeLanguage = (next: Language) => {
    setLanguage(next);
    setLanguageState(next);
    setZoom(null); // the chart starts over
  };
  const [isPhone, setPhone] = useState(false);
  useEffect(() => {
    const narrow = matchMedia("(width < 48rem)"); // as max-md in the styles
    const apply = () => setPhone(narrow.matches);
    apply();
    narrow.addEventListener("change", apply);
    return () => narrow.removeEventListener("change", apply);
  }, []);
  const layout = isPhone ? panels.phonePage : panels.page;
  const isClassic = layout === "classic";
  const glass = panels.glass && !isClassic; // see globals.css
  const look: Look = isClassic ? "classic" : glass ? "glass" : "market";
  useEffect(() => { if (ready) saveLook(look); }, [ready, look]);

  // ---- loading and saving
  const reloadInstruments = useCallback(
    () => loadInstruments().then(setInstruments).catch(() => setNotice(t("Could not load the stocks. Is the backend running?"))),
    []
  );

  const downloads = useRef<number | null>(null);
  /** The page has asked for new prices once */
  const [checked, setChecked] = useState(false);
  const updatePrices = useCallback(async (announce: boolean) => {
    setUpdating(true);
    try {
      downloads.current = null;
      const { updated, failed, downloaded } = await downloadNewPrices();
      downloads.current = downloaded;
      if (updated > 0) {
        clearPriceCache();
        await reloadInstruments();
        setRefresh((n) => n + 1);
      }
      if (failed.length > 0 && failed.length <= 3) setNotice(t("No new prices for {names}. The reason is in the window where the app runs.", { names: failed.join(", ") }));
      else if (failed.length > 0) setNotice(t("No new prices for {n} symbols. Check your internet connection.", { n: failed.length }));
      else if (announce) setNotice(updated > 0 ? t("Prices are up to date") : t("You already have the latest prices"));
    } catch {
      if (announce) setNotice(t("Could not check for new prices. Is the backend running?"));
    } finally {
      downloads.current ??= 0;
      setUpdating(false);
      setChecked(true);
    }
  }, [reloadInstruments]);
  // the backend also looks for prices by itself, every hour
  const takeNewPrices = useCallback(async () => {
    clearPriceCache();
    await reloadInstruments();
    setRefresh((n) => n + 1);
  }, [reloadInstruments]);
  useDownloads(downloads, takeNewPrices);

  useEffect(() => {
    (async () => {
      const [saved, start, all] = await Promise.all([
        loadUserData().catch(() => null),
        loadStart().catch(() => undefined),
        loadInstruments().catch(() => [] as Instrument[]),
      ]);
      setInstruments(all);
      if (saved && saved.script_version !== SCRIPT_VERSION) {
        // scripts from an older version get the brackets they need now; the version goes last, so an interrupted upgrade starts over
        try {
          const changes = await upgradeSaved(saved);
          Object.assign(saved, changes);
          for (const [key, value] of [...Object.entries(changes), ["script_version", SCRIPT_VERSION] as const]) await saveUserData(key, value);
        } catch {
          // tried again the next time
        }
      }
      if (!saved) setNotice(t("Could not reach the backend. Start the app again and reload this page."));
      // One country has its own last chart, so the one for both comes back later
      const only = onlyCountry(all);
      const own = only && (saved?.[`workspace:${only}`] as Workspace | undefined);
      let next: Workspace = { ...START, ...(own || (saved?.workspace as Workspace | undefined)) };
      if (only && (!isKnown(next, all) || (next.script && !own))) {
        next = { ...next, script: null, config: { ...next.config, symbol: only === "hr" ? "CBX" : "SBITOP", compare: [] } };
      }
      const savedPanels = saved?.panels as Partial<Panels> | undefined;
      const firstFocus: Focus = start?.focus ?? savedPanels?.focus ?? "technical";
      setFixedFocus(start?.focus ?? null);
      if (saved) {
        setPanels((p) => ({ ...p, ...savedPanels }));
        setFees((saved.fees as BrokerFees | undefined) ?? null);
        setOwnIndicators((saved.indicators as OwnIndicator[] | undefined) ?? []);
        setOwn(ownIndicators());
        if (saved.news) loadNews.current(saved.news as News);
        loadVisit(saved.newsVisit as NewsVisit | undefined);
        loadSeen.current((saved.seenNews as string[] | undefined) ?? []);
        setSummary((saved.summary as Summary | undefined) ?? null);
        setCompared((saved.compared as Record<string, string[]> | undefined) ?? {});
        setMarketSummary((saved.marketSummary as Summary | undefined) ?? null);
        setMeasures((saved.measures as Measure[] | undefined) ?? []);
        setScripts((saved.scripts as OwnScript[] | undefined) ?? []);
        setLists((saved.watchlists as WatchlistData[] | undefined) ?? []);
        setLayouts((saved.layouts as Layout[] | undefined) ?? []);
        setDrawings(Object.fromEntries(
          Object.entries(saved).filter(([k]) => k.startsWith("drawings:")).map(([k, v]) => [k.slice(9), v as Drawing[]])
        ));
      }

      // Links: /?symbol=KRKG, /?isin=SI0031102120, /?script=...
      const url = new URLSearchParams(window.location.search);
      let openLinked = "";
      const linked = url.get("symbol") ?? all.find((i) => i.isin === url.get("isin"))?.symbol;
      if (linked && firstFocus === "fundamentals" && all.some((i) => i.symbol === linked)) openLinked = linked;
      else if (linked) next = { ...next, script: null, config: { ...next.config, symbol: linked, compare: [] } };
      const linkedScript = url.get("script");
      if (linkedScript) {
        const parsed = parseScript(linkedScript, SLOTS);
        next = parsed ? { ...next, script: null, config: parsed } : { ...next, script: hasChart(linkedScript) ? linkedScript : null };
        if (!parsed) setEditor(linkedScript);
        // a screen has no chart to show, so it runs as soon as everything it needs is there
        if (!hasChart(linkedScript)) setLinkedScreen(linkedScript);
      }
      // in one step, because the router could drop an address that is set right after this
      if (window.location.search) window.history.replaceState(null, "", `/${openLinked ? COMPANY + encodeURIComponent(openLinked) : window.location.hash}`);
      if (openLinked) { setStudied(openLinked); setOpened(openLinked); }
      setWork(next);
      setReady(true);
      // With the backend unreachable nothing was loaded, so nothing may be overwritten either
      canSave.current = saved !== null;
    })();
    updatePrices(false);
  }, [updatePrices]);

  // Logos arrive one by one while the backend downloads them for the first time
  const [logoIsins, setLogoIsins] = useState<string[]>([]);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let active = true;
    const load = async () => {
      try {
        const { isins, loading } = await loadLogos();
        if (!active) return;
        setLogoIsins((old) => (old.length === isins.length ? old : isins));
        if (loading) timer = setTimeout(load, 3000);
      } catch {
        // letters are shown instead
      }
    };
    load();
    return () => { active = false; clearTimeout(timer); };
  }, []);
  const logos = useMemo(() => {
    const available = new Set(logoIsins);
    return new Map(instruments.filter((i) => available.has(i.isin)).map((i) => [i.symbol, `/api/logos/${i.isin}`]));
  }, [instruments, logoIsins]);

  // ---- the whole market, in the order of the chosen lens
  const [stats, setStats] = useState<Map<string, Stat>>(new Map());
  useEffect(() => {
    let active = true;
    loadMarket()
      .then((all) => active && setStats(new Map(all.map((s) => [s.symbol, s]))))
      .catch(() => {}); // loading the stocks already shows a message
    return () => { active = false; };
  }, [refresh]);

  const lensKey = isBusiness ? "businessLens" : "lens";
  const lensId = panels[lensKey];
  const columnsKey = isBusiness ? "businessColumns" : "columns";
  const lens = useMemo(() => (isClassic && !isBusiness ? undefined : findLens(lensId, measures)) ?? (isBusiness ? BUSINESS_LENSES : LENSES)[0], [isClassic, isBusiness, lensId, measures]);
  const columns = useMemo(() => panels[columnsKey].flatMap((id) => findLens(id, measures) ?? []), [panels, columnsKey, measures]);
  // gold and indexes have no business numbers, only a change of the price
  const showsDay = isBusiness && OTHER_LISTS.includes(panels.watchlist);
  const listLenses = useMemo(() => (showsDay ? [LENSES[0]] : columns.length > 0 ? columns : [lens]), [showsDay, columns, lens]);
  const lenses = useMemo(() => [lens, ...[...columns, ...(showsDay ? [LENSES[0]] : [])].filter((c) => c.id !== lens.id)], [lens, columns, showsDay]);
  // what is owned, as far as it is on the website
  const owns = useMemo(() => positions?.filter((p) => instruments.some((i) => i.symbol === p.symbol)), [positions, instruments]);
  const values = useLensValues({ ready, lenses, instruments, stats, portfolio: owns, own, refresh, onError: (failed, e) => {
    setNotice(failed.title || failed.id.startsWith("=") ? t("“{name}” can’t be calculated", { name: lensName(failed) }) : e.message);
    if (failed.id === lens.id) setPanels((p) => ({ ...p, [lensKey]: isBusiness ? "pe" : "day" }));
  } });

  // Companies found by the last screen; they stay in color on the market line
  const [matches, setMatches] = useState<string[] | null>(null);
  const only = useMemo(() => onlyCountry(instruments), [instruments]);
  const filling = useMemo(() => scripts.filter((s) => s.list && canWatch(s.code)), [scripts]);
  const openList = filling.find((s) => scriptList(s) === panels.watchlist);
  const filled = useScript(openList, { ready, portfolio: owns, own, refresh });
  const automatic = useMemo((): AutomaticList[] => [
    ...(holdings.length > 0 ? [{ id: HOLDINGS, name: t("My holdings"), symbols: holdings.map((h) => h.symbol) }] : []),
    ...(matches ? [{ id: MATCHES, name: t("Script matches"), symbols: matches }] : []),
    ...filling.map((s): AutomaticList => ({
      id: scriptList(s), name: s.name, script: s, ...(s !== openList ? { symbols: [], state: "waiting" } : { symbols: filled?.symbols ?? [], state: filled ? "ready" : "loading", error: filled?.error ?? undefined }),
    })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
  ], [holdings, matches, filling, openList, filled, language]);
  const owned = useMemo(() => new Set(holdings.map((h) => h.symbol)), [holdings]);
  const gone = panels.watchlist.startsWith("script:") && !openList;
  const activeList = gone || (isBusiness && !study && OTHER_LISTS.includes(panels.watchlist)) || (only && COUNTRY_LISTS.includes(panels.watchlist)) ? "all" : panels.watchlist;
  const group = useMemo(() => {
    const id = activeList;
    if (id === "all" || id === "indexes" || id === "metals" || ((id === MATCHES || id === HOLDINGS) && !automatic.some((l) => l.id === id))) return null;
    if (automatic.some((l) => l.id === id && l.script && (l.state !== "ready" || l.error))) return null;
    return { name: listName(id, lists, automatic), symbols: new Set(listSymbols(id, lists, instruments, automatic)) };
  }, [activeList, lists, instruments, automatic]);

  const canSave = useRef(false);
  const save = useCallback((key: string, value: unknown) => {
    if (canSave.current) saveUserData(key, value).catch(() => setNotice(t("Your last change could not be saved. Is the backend running?")));
  }, []);
  useSaveSoon(only ? `workspace:${only}` : "workspace", work, ready, save);
  useSaveSoon("panels", panels, ready, save);

  const changeLists = (next: WatchlistData[]) => { setLists(next); save("watchlists", next); };
  const changeScripts = (next: OwnScript[]) => { setScripts(next); save("scripts", next); };
  const changeMeasures = (next: Measure[]) => { setMeasures(next); save("measures", next); };
  const changeOwn = (next: OwnIndicator[]) => { setOwnIndicators(next); setOwn(next); save("indicators", next); };
  const changeLayouts = (next: Layout[]) => { setLayouts(next); save("layouts", next); };

  // ---- news from the scripts that the user follows
  const news = useNews({ ready: ready && checked, scripts, own, instruments, only, portfolio: owns, refresh,
    onNew: (n) => setNotice(n === 1 ? t("There is news from one of your scripts") : t("News from your scripts: {n}", { n })) });
  const loadNews = useRef(news.load);
  // the companies in the portfolio and in the user's own lists
  const followed = useMemo(() => { const symbols = new Set([...owned, ...lists.flatMap((l) => l.symbols)]); return instruments.filter((i) => i.kind === "stock" && symbols.has(i.symbol)).map((i) => i.isin).sort().join(); }, [instruments, owned, lists]);
  const myArticles = useMyArticles({ ready, isins: followed, language, onNew: () => setNotice(t("There is news about your companies")) });
  const companyNews = useCompanyNews({ active: ready && isBusiness, instruments, refresh, language, limit: panels.goodValue, articles: myArticles.items, followed });
  const loadSeen = useRef(companyNews.load);
  const unread = news.unread + companyNews.unread.length;

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 5000);
    return () => clearTimeout(timer);
  }, [notice]);

  // ---- running scripts
  const chartScript = useMemo(() => script ?? buildScript(shownConfig(config)), [script, config]);
  const run = useRef(0);
  const [linkedScreen, setLinkedScreen] = useState<string | null>(null);
  const known = useMemo((): Known => ({ own, instruments, only, business: isBusiness }), [own, instruments, only, isBusiness]);
  const needsPortfolio = usesPortfolio(chartScript);
  const waiting = needsPortfolio && !portfolio.data && !portfolio.error;
  const showNotes = (script: string, response: Response) =>
    setNotes((response.notes ?? []).map((n) => new ScriptMistake(n.message, script, n.start, n.end, n.line)));

  // The chart always shows the result of `chartScript`
  useEffect(() => {
    if (!ready || waiting || isBusiness) return;
    const id = ++run.current;
    setRunning(true);
    evaluate(chartScript, needsPortfolio ? owns : undefined)
      .then((response) => {
        if (id !== run.current) return;
        setModel(script ? scriptModel(script, response) : configModel(shownConfig(config), response));
        if (script) setResults(response.matching_items ?? []);
        showNotes(chartScript, response);
        setError(null);
      })
      .catch((e) => id === run.current && setError(asError(e)))
      .finally(() => id === run.current && setRunning(false));
    // colors change without a new script
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, waiting, isBusiness, chartScript, config, refresh, own, needsPortfolio ? owns : null]);

  // Keep the editor in step with the toolbar, unless it holds something else
  const synced = useRef("");
  const ownScript = isBusiness ? BUSINESS_SCRIPT : chartScript;
  useEffect(() => {
    if (!ready) return;
    const before = synced.current;
    synced.current = ownScript;
    setEditor((text) => (text.trim() === "" || text === before ? ownScript : text));
  }, [ready, ownScript]);

  // ---- the local AI, if a model is set in backend/.env
  const [ai, setAi] = useState<AiStatus | null>(null);
  const connectAi = useCallback(() => loadAi().then(setAi, () => {}), []);
  useEffect(() => { connectAi(); }, [connectAi]);
  const hasAi = ai !== null && ai.state !== "off";
  const mistake = error instanceof ScriptMistake && error.script === editor ? error : null;
  const sources = { instruments, portfolio: portfolio.data, hideMoney: panels.portfolio.hideMoney, news: news.items, results: { items: results, test: test?.result ?? null }, companies: isBusiness ? companyNews.companies : null };
  const chat = useChat({ place: "script", known, script: editor, problem: mistake?.english,
    page: `${isBusiness ? study ? `The page shows ${study.symbol}.` : "The page shows a table with the business numbers of all companies." : script ? "" : `The chart shows ${config.symbol}.`}${test ? " The results of a strategy test are on the page." : results ? ` The results of a script are on the page: ${results.length} found.` : ""}`,
    sources: { ...sources, shown: null },
  });
  const shownPortfolio = portfolio.data?.portfolios.find((p) => p.id === panels.portfolio.shown);
  const portfolioChat = useChat({ place: "portfolio", known, script: "", page: "The user is on the portfolio page.", sources: { ...sources, shown: shownPortfolio?.id ?? null } });
  const canWrite = ready && checked && !updating && !news.running && ai?.state === "ready";
  const isTalking = chat.step !== null || portfolioChat.step !== null;
  /** In the window of a company. The summaries wait for it, because the model does one thing at a time. */
  const [isExplaining, setExplaining] = useState(false);
  const ownDay = useMemo(() => portfolioDay(portfolio.data), [portfolio.data]);
  const daySummary = useSummary({
    id: "summary", about: "portfolio", day: ownDay, ready: canWrite && panels.summary, busy: isTalking || isExplaining,
    saved: summary, onSaved: setSummary, lookUp: () => lookUp("today", { ...sources, shown: null }, false), known,
  });
  // the market of the last trading day. Gold is left out of the key, because its price changes all the time.
  const [marketDate, setMarketDate] = useState<string | null>(null);
  useEffect(() => { if (ready) loadTradingDays().then(({ days }) => setMarketDate(days[0] ?? null), () => {}); }, [ready, instruments]);
  const marketDay = useMemo(() => ({
    date: marketDate, key: `${marketDate} ${instruments.reduce((n, i) => n + (i.kind === "metal" ? 0 : i.price ?? 0), 0).toFixed(2)}`,
  }), [marketDate, instruments]);
  const marketRecap = useSummary({
    id: "marketSummary", about: "main", day: marketDay, ready: canWrite && panels.recap, busy: isTalking || isExplaining || daySummary.writing || daySummary.isDue,
    saved: marketSummary, onSaved: setMarketSummary, lookUp: () => lookAtMarket(instruments), known,
  });
  const recapDate = marketRecap.current?.date ?? marketDate;
  const showChat = () => {
    setPhoneTab("chat");
    setPanels((p) => ({ ...p, bottom: true, chat: true }));
    if (ai?.state !== "ready") connectAi();
  };
  const insertScript = (code: string) => {
    const before = editor;
    setEditor(code);
    setError(null);
    showPanel("script");
    if (before.trim()) setUndo({ text: t("The script was replaced"), run: () => setEditor(before) });
  };

  const showPanel = (t: "script" | "results") => {
    setTab(t);
    setPanels((p) => ({ ...p, bottom: true }));
  };

  const runScript = async (text: string, costs = fees) => {
    const id = ++run.current;
    setRunning(true);
    try {
      const response = await evaluate(text, usesPortfolio(text) ? owns : undefined, costs ?? undefined);
      if (id !== run.current) return;
      setError(null);
      showNotes(text, response);
      synced.current = text; // the toolbar may take over from here
      if (response.backtest) {
        setTest({ script: text, result: response.backtest });
        showPanel("results");
        return;
      }
      const parsed = parseScript(text, SLOTS);
      if (parsed) {
        // the script of a comparison doesn't mention the indicators, which are only hidden
        const keep = parsed.compare.length > 0 && parsed.indicators.length === 0;
        if (isBusiness) askForChart();
        setWork((w) => ({ ...w, config: keep ? { ...parsed, indicators: w.config.indicators } : parsed, script: null, hidden: [] }));
      }
      else if (hasChart(text)) {
        setTest(null);
        if (isBusiness) askForChart();
        setWork((w) => ({ ...w, script: text, hidden: [] }));
      }
      else {
        const items = response.matching_items ?? [];
        setResults(items);
        setTest(null);
        setMatches(items.flatMap(({ item }) => ("Stock" in item ? [item.Stock.symbol] : [])));
        setPanels((p) => ({ ...p, watchlist: MATCHES }));
        showPanel("results");
        return;
      }
      setTab("chart");
    } catch (e) {
      if (id === run.current) setError(asError(e));
    } finally {
      if (id === run.current) setRunning(false);
    }
  };

  useEffect(() => {
    // the chart goes first, or it would stay empty
    if (!ready || !linkedScreen || (!isBusiness && !model && !error) || (usesPortfolio(linkedScreen) && !portfolio.data && !portfolio.error)) return;
    setLinkedScreen(null);
    runScript(linkedScreen);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, linkedScreen, model, error, portfolio.data, portfolio.error]);

  // ---- changing the chart
  const setConfig = (change: Partial<ChartConfig>) => setWork((w) => ({ ...w, script: null, config: { ...w.config, ...change } }));

  const setFocus = (focus: Focus) => {
    setPanels((p) => ({ ...p, focus }));
    setError(null);
    setTool("cursor");
    setSelected(null);
    setUndo(null);
  };
  const askForChart = (run?: () => void) => fixedFocus ? setNotice(t("This view has no charts. FOCUS in backend/.env keeps the app in it.")) : setUndo({ text: t("Charts are in the technical focus."), label: t("Show the chart"), run: () => { setFocus("technical"); showCharts(); setTab("chart"); run?.(); } });

  const showSymbol = (symbol: string) => {
    setConfig({ symbol, compare: [] });
    setSelected(null);
    setPopup(null);
    setTab("chart");
    if (test) setBottomTab("script"); // a strategy test would cover the chart
    showCharts();
  };

  const openCompany = (symbol: string, tab?: CompanyTab, days?: NewsDays) => {
    if (!isBusiness) { setPopup({ kind: "company", symbol, tab, days }); return; }
    setPopup(null);
    setTab("market");
    if (test) setBottomTab("script"); // a strategy test would cover it
    window.location.hash = COMPANY + encodeURIComponent(symbol);
  };
  const pickSymbol = (symbol: string) => {
    if (!isBusiness) showSymbol(symbol);
    else if (instruments.some((i) => i.symbol === symbol)) openCompany(symbol);
    else { setPopup(null); askForChart(() => showSymbol(symbol)); }
  };

  const addIndicator = (key: string) =>
    setConfig({
      indicators: [...config.indicators, {
        id: newId(), type: key, params: indicatorType(key).params.map((p) => p.value), color: freeColor(config.indicators, SLOTS),
      }],
    });

  const removeLine = (line: ModelLine) => {
    if (line.indicator) setConfig({ indicators: config.indicators.filter((i) => i.id !== line.indicator) });
    else setConfig({ compare: config.compare.filter((c) => c !== line.compare) });
  };

  const toggle = (id: string) =>
    setWork((w) => ({ ...w, hidden: w.hidden.includes(id) ? w.hidden.filter((h) => h !== id) : [...w.hidden, id] }));
  // volume has the same setting for every symbol
  const hidden = useMemo(() => {
    const ids = new Set(work.hidden);
    if (ids.has("volume")) model?.lines.forEach((l) => l.volumes && ids.add(l.id));
    return ids;
  }, [work.hidden, model]);

  const timeframe = script ? scriptTimeframe(script) : config.timeframe;
  const setTimeframe = (value: string) => {
    if (script) setWork((w) => ({ ...w, script: withTimeframe(script, value) }));
    else setConfig({ timeframe: value });
  };

  const setTimeframeRef = useRef(setTimeframe);
  setTimeframeRef.current = setTimeframe;
  const openRef = useRef((_: string) => {});
  useEffect(() => setZoom(null), [config.symbol, timeframe, script]);

  // ---- drawings
  const item = model?.item ?? null;
  const itemDrawings = useMemo(() => (item && drawings[item]) || [], [drawings, item]);
  const changeDrawings = useCallback((next: Drawing[]) => {
    if (!item) return;
    setDrawings((d) => ({ ...d, [item]: next }));
    save(`drawings:${item}`, next);
  }, [item, save]);
  const chosen = itemDrawings.find((d) => d.id === selected);
  const deleteSelected = useCallback(() => {
    changeDrawings(itemDrawings.filter((d) => d.id !== selected));
    setSelected(null);
  }, [changeDrawings, itemDrawings, selected]);
  // ---- gold and silver in grams or ounces
  const changeMetalUnit = async (unit: MetalUnit) => {
    if (unit === getMetalUnit()) return;
    try {
      await saveMetalUnit(unit);
      setMetalUnit(unit);
    } catch {
      setNotice(t("Your last change could not be saved. Is the backend running?"));
      return;
    }
    const moved = Object.entries(drawings).flatMap(([item, all]) => {
      const factor = priceFactor(item, unit);
      return factor === 1 || all.length === 0 ? [] : [[item, all.map((d) => ({ ...d, points: d.points.map((p) => ({ ...p, price: p.price * factor })) }))] as const];
    });
    setDrawings((d) => ({ ...d, ...Object.fromEntries(moved) }));
    for (const [item, all] of moved) save(`drawings:${item}`, all);
    clearPriceCache();
    await reloadInstruments();
    setRefresh((n) => n + 1);
  };
  const clearDrawings = () => {
    const before = itemDrawings;
    changeDrawings([]);
    setSelected(null);
    setUndo({ text: t("Drawings removed"), run: () => changeDrawings(before) });
  };
  const [undo, setUndo] = useState<{ text: string; /** Instead of Undo */ label?: string; run: () => void } | null>(null);
  useEffect(() => {
    if (!undo) return;
    const timer = setTimeout(() => setUndo(null), 8000);
    return () => clearTimeout(timer);
  }, [undo]);
  useEffect(() => setUndo(null), [item]);

  // ---- keyboard: type a symbol, a number, Delete, Escape
  const chartCompany = isBusiness ? opened || null : !script && instruments.some((i) => i.symbol === config.symbol && i.kind === "stock") ? config.symbol : null;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (popup || document.querySelector("dialog[open]") || e.ctrlKey || e.metaKey || e.altKey || target.closest("input, textarea, dialog, [role=menu]")) return;
      const timeframe = page === "charts" && !isBusiness && TIMEFRAMES[Number(e.key) - 1];
      if (timeframe) setTimeframeRef.current(timeframe.value);
      else if (e.key === "0" && page === "charts" && chartCompany) openRef.current(chartCompany);
      else if (e.key === "Escape" && study) showCharts();
      else if (e.key === "Escape") { setTool("cursor"); setSelected(null); }
      else if ((e.key === "Delete" || e.key === "Backspace") && chosen) deleteSelected();
      else if (/^[a-zA-Z]$/.test(e.key)) { e.preventDefault(); setPopup({ kind: "symbol", initial: e.key.toUpperCase() }); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [popup, chosen, deleteSelected, page, chartCompany, isBusiness, study]);

  // ---- layouts
  const openLayout = (id: string) => {
    const layout = layouts.find((l) => l.id === id);
    if (!layout) return;
    setWork({ ...START, ...layout.workspace });
    setRangeNonce((n) => n + 1);
    setPanels((p) => ({ ...p, layout: id }));
  };

  openRef.current = openCompany;
  const instrument = isBusiness ? study ?? undefined : instruments.find((i) => i.symbol === config.symbol && !script);
  const current = isBusiness ? study?.symbol ?? opened : script ? "" : config.symbol;
  const card = instrument && <CompanyCard key={instrument.symbol} instrument={instrument} stat={stats.get(instrument.symbol)}
    holding={holdings.find((h) => h.symbol === instrument.symbol)} hideMoney={panels.portfolio.hideMoney} refresh={refresh}
    plain={isBusiness} onNumbers={() => openCompany(instrument.symbol)} onNews={() => openCompany(instrument.symbol, "news")}
    onPortfolio={() => { setPopup(null); showPortfolio(); }}
    onAddTrade={() => { setPopup(null); showPortfolio(); setEntry({ type: "buy", symbol: instrument.symbol }); }} />;
  const single = panels.marks && model?.item && !model.percent ? model.item : null;
  const average = holdings.find((h) => h.symbol === single);
  const companyOf = (symbol: string) => instruments.find((i) => i.symbol === symbol && i.kind === "stock");
  /** The company of the chart, when its news are marked there */
  const written = panels.newsMarks && !isBusiness && model?.item && !model.percent ? companyOf(model.item) : undefined;
  const nameOf = (symbol: string) => instruments.find((i) => i.symbol === symbol)?.name ?? symbol;
  const setRange = (range: Range) => {
    setWork((w) => ({ ...w, range }));
    setRangeNonce((n) => n + 1);
    setZoom(null);
  };

  const { sizes } = panels;
  const setSize = (part: keyof Sizes, size: number | undefined) => setPanels((p) => ({ ...p, sizes: { ...p.sizes, [part]: size } }));
  // a strategy test has more to show than a list, so it takes the place of the chart
  const showsTest = panels.bottom && bottomTab === "results" && test !== null;
  const bottomSize = panels.bottom ? sizes.bottom ?? BOTTOM : 40;
  // The closed panel is a single bar, which can be dragged open
  const resizeBottom = (size: number) => {
    if (!panels.bottom && size > 50) showPanel(bottomTab);
    if (size < 90) setPanels((p) => ({ ...p, bottom: false }));
    else setSize("bottom", Math.max(120, size));
  };

  const marked = useTitles(written?.isin, articles.overview?.newest);
  const titles = written ? marked : NO_TITLES;
  const marks = useMemo(() => (single ? marksOf(single) : NO_MARKS), [single, marksOf]);

  if (!ready) return <main className="flex h-dvh flex-col items-center justify-center gap-4 bg-page text-muted"><Brand large className="max-w-[90vw]" /><p>{t("Loading…", undefined, language)}</p></main>;

  const entryTools = {
    data: portfolio.data, portfolio: shownPortfolio?.id ?? portfolio.data?.portfolios[0]?.id,
    onEntry: (start: Omit<EntryStart, "portfolio">) => { showPortfolio(); setEntry(start); },
  };
  const layoutMenu = (
    <LayoutMenu
      layouts={only ? layouts.filter((l) => l.workspace.script || isKnown(l.workspace, instruments)) : layouts}
      current={panels.layout}
      onOpen={openLayout}
      onSave={() => { changeLayouts(layouts.map((l) => (l.id === panels.layout ? { ...l, workspace: work } : l))); setNotice(t("Layout saved")); }}
      onSaveAs={(name) => {
        const layout = { id: newId(), name, workspace: work };
        changeLayouts([...layouts, layout]);
        setPanels((p) => ({ ...p, layout: layout.id }));
      }}
      onDelete={(id) => { changeLayouts(layouts.filter((l) => l.id !== id)); setPanels((p) => ({ ...p, layout: null })); }}
    />
  );
  const settingsButton = <IconButton icon="gear" label={t("Settings")} className={isClassic && page === "charts" ? "max-md:order-first" : ""} onClick={() => setPopup({ kind: "preferences" })} />;
  const refreshButton = (
      <span className={updating ? "animate-pulse" : ""}>
        <IconButton icon="refresh" label={updating ? t("Downloading prices") : t("Check for new prices")} disabled={updating} onClick={() => updatePrices(true)} />
      </span>
  );
  const scriptNews = {
    items: news.items, states: news.states, running: news.running, scripts, nameOf, onScripts: changeScripts, onRead: news.markRead, onPick: pickSymbol,
    onRun: (code: string) => { setPopup(null); showCharts(); setEditor(code); runScript(code); },
    onEditor: () => { setPopup(null); showCharts(); showPanel("script"); },
  };
  const markMine = (a: Article, change: ArticleChange) => { myArticles.mark(a, change).then(() => articles.reload(), () => setNotice(t("Your last change could not be saved. Is the backend running?"))); };
  const articlesCount = articles.count;
  const articlesIcon = <span className="relative"><Icon name="news" />{articlesCount > 0 && <span className="absolute -right-1 -top-1 size-2 rounded-full bg-accent" />}</span>;
  const articlesLabel = articlesCount > 0 ? t("News, {n} new", { n: articlesCount }) : t("News");
  const articlesButton = <Button className="max-md:hidden" title={articlesLabel} aria-label={articlesLabel} onClick={showNews}>{articlesIcon}<span className={isClassic ? "hidden xl:block" : "hidden lg:block"}>{t("News")}</span></Button>;
  const newsButton = (
    <Button title={t("What’s new")} className={isClassic && page === "charts" && unread > 0 ? "max-md:order-first" : ""} aria-label={unread > 0 ? t("What’s new, {n} unread", { n: unread }) : t("What’s new")} onClick={() => setPopup({ kind: "news" })}>
      <span className="relative"><Icon name="bell" />
        {unread > 0 && <span className="absolute -right-2 -top-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[0.65rem] font-semibold leading-none text-page">{unread > 9 ? "9+" : unread}</span>}
      </span>
    </Button>
  );
  const commonActions = (
    <>
      {fixedFocus === null && <FocusSwitch focus={focus} onFocus={setFocus} className={isClassic && !isBusiness ? "order-first" : ""} />}
      <Button className="max-md:hidden" title={t("Your portfolio")} onClick={showPortfolio}><Icon name="portfolio" /><span className={isClassic ? "hidden xl:block" : "hidden lg:block"}>{t("Portfolio")}</span></Button>
      {articlesButton}
      {newsButton}
      {refreshButton}
      {settingsButton}
    </>
  );
  const findButton = <Button title={t("Find a company (or just start typing)")} onClick={() => setPopup({ kind: "symbol", initial: "" })}><Icon name="search" /><span className="hidden lg:block">{t("Find a company")}</span></Button>;
  const listTools = {
    instruments, lists, automatic, active: activeList,
    onActive: (watchlist: string) => setPanels((p) => ({ ...p, watchlist })), onLists: changeLists, onAdd: () => setPopup({ kind: "watch" }), onFill: () => setPopup({ kind: "fill" }),
    onOpenScript: (s: OwnScript) => { setEditor(s.code); showPanel("script"); },
    onRemoveScript: (s: OwnScript) => { changeScripts(scripts.map((x) => (x.id === s.id ? { ...x, list: undefined } : x))); setNotice(t("The list is gone. Its script stays in the library.")); },
  };
  const drawingBar = (
    <DrawingBar open={drawing && !!item} tool={tool} disabled={!item} count={itemDrawings.length}
      onOpen={(open) => { setDrawing(open); setTool("cursor"); }} onTool={setTool} onClear={clearDrawings} />
  );
  const about = instrument && !isBusiness && <IconButton icon="info" label={t("About {name}", { name: instrument.name })} className="md:hidden" onClick={() => setPopup({ kind: "about" })} />;

  /** The business of a company, as a window or in the middle of the page */
  const business = (i: Instrument, inPage: boolean, tab?: CompanyTab, days?: NewsDays) => (
    <CompanyWindow theme={theme} key={inPage ? `${i.symbol}:${jumps}` : i.symbol} instrument={i} instruments={instruments} position={positions?.find((p) => p.symbol === i.symbol)} hideMoney={panels.portfolio.hideMoney}
      {...(inPage ? { page: { refresh }, start: companyTab, onTab: setCompanyTab } : { start: tab, startDays: days })} newsMarks={panels.newsMarks}
      news={{ sources: articles.overview?.sources ?? [], since: articles.since, owned, onOpened: articles.reload, onNotice: setNotice }}
      compared={compared[i.symbol] ?? []} onCompared={(symbols) => { const next = { ...compared, [i.symbol]: symbols }; setCompared(next); save("compared", next); }} onOpen={openCompany} onReported={() => { clearPriceCache(); setRefresh((n) => n + 1); }}
      ai={hasAi ? {
        status: ai, known, sources: { ...sources, shown: null }, running, isBusy: isTalking, onWriting: setExplaining, portfolio: entryTools.portfolio, onRetryConnection: connectAi,
        isOpen: panels.companyChat, onOpen: (open) => setPanels((p) => ({ ...p, companyChat: open })),
        onEntry: (start) => { setPopup(null); entryTools.onEntry(start); },
        onInsert: (code) => { setPopup(null); if (!inPage) showCharts(); insertScript(code); },
        onRun: (code) => { setPopup(null); showCharts(); setEditor(code); runScript(code); },
      } : null} onClose={inPage ? showCharts : () => setPopup(null)} />
  );

  return (
    <Logos.Provider value={logos}>
    <Stats.Provider value={stats}>
    <ThemeContext.Provider value={theme}>
    <main className={`flex h-dvh flex-col overflow-hidden bg-page text-ink ${LOOK_CLASS[look]} ${isClassic && page !== "charts" ? "tiles" : ""}`}>
      {/* On a phone the headers have no room for it */}
      <Brand className="h-8 shrink-0 justify-center px-3 md:hidden" />
      {page === "portfolio" ? (
        <PortfolioPage
          key={language}
          data={portfolio.data} error={portfolio.error} onReload={portfolio.reload} instruments={instruments} companies={isBusiness ? companyNews.companies : undefined} theme={theme}
          view={{ ...START_VIEW, ...panels.portfolio }} onView={(change) => setPanels((p) => ({ ...p, portfolio: { ...START_VIEW, ...p.portfolio, ...change } }))}
          actions={<>{articlesButton}{newsButton}{refreshButton}{settingsButton}</>}
          chat={hasAi && <AiChat ai={ai} chat={portfolioChat} known={known} place="portfolio" topic="" hasResults={false} script={editor} hasMistake={false} running={running} {...entryTools} onRetryConnection={connectAi}
            onInsert={(code) => { showCharts(); insertScript(code); }} onRun={(code) => { showCharts(); setEditor(code); runScript(code); }} />}
          summary={hasAi && panels.summary && <DaySummary summary={daySummary} several={(portfolio.data?.portfolios.length ?? 0) > 1} />}
          reports={{ business: isBusiness, scripts, onScripts: changeScripts, own, refresh, only, onRun: (code) => { showCharts(); setEditor(code); runScript(code); }, onEditor: () => { showCharts(); showPanel("script"); } }}
          entry={entry} onEntry={setEntry} onOpenChart={pickSymbol} onNumbers={openCompany} onCharts={showCharts}
          onNotice={setNotice} onUndo={(text, run) => setUndo({ text, run })}
        />
      ) : page === "news" ? (
        <NewsPage key={language} instruments={instruments} owned={owned} lists={lists} since={articles.since} overview={articles.overview} onOverview={articles.reload} isBusiness={isBusiness}
          actions={<><Button className="max-md:hidden" title={t("Your portfolio")} onClick={showPortfolio}><Icon name="portfolio" /><span className="hidden lg:block">{t("Portfolio")}</span></Button>{newsButton}{settingsButton}</>}
          onOpen={pickSymbol} onCharts={showCharts} onNotice={setNotice} />
      ) : <>
      {isClassic && isBusiness ? (
        <header className={`h-12 shrink-0 items-center gap-0.5 border-b border-line bg-panel px-2 ${tab === "market" && !study ? "flex" : "hidden md:flex"}`}>
          <Brand className="ml-1 mr-3 max-w-48 shrink-0 max-md:hidden" />
          <h1 className="min-w-0 truncate px-2 font-semibold">{t("Companies")}</h1>
          <div className="flex-1" />
          {findButton}
          {commonActions}
          {study && <IconButton icon="list" label={t("Companies panel")} className="max-md:hidden" active={panels.sidebar} onClick={() => setPanels((p) => ({ ...p, sidebar: !p.sidebar }))} />}
        </header>
      ) : isClassic ? (
        <Toolbar
          className={tab === "chart" ? "flex" : "hidden md:flex"}
          symbol={config.symbol} isScript={!!script} isComparison={!script && config.compare.length > 0} timeframe={timeframe} style={work.style} range={work.range} zoomed={zoom !== null}
          onSymbol={() => setPopup({ kind: "symbol", initial: "" })}
          onTimeframe={setTimeframe}
          onStyle={(style) => setWork((w) => ({ ...w, style }))}
          onRange={setRange}
          onIndicators={() => setPopup({ kind: "indicators" })}
          onCompare={() => setPopup({ kind: "compare" })}
          actions={(
            <>
              {about}
              {layoutMenu}
              {commonActions}
              <IconButton icon="list" label={t("Companies panel")} className="max-md:hidden" active={panels.sidebar} onClick={() => setPanels((p) => ({ ...p, sidebar: !p.sidebar }))} />
            </>
          )}
        />
      ) : <Market
        className={tab === "market" && !study ? "flex" : "hidden md:flex"}
        instruments={instruments} lens={lens} lenses={isBusiness ? BUSINESS_LENSES : LENSES} onlyCompanies={isBusiness} measures={measures} values={values.get(lens.id) ?? NO_VALUES} loading={!values.has(lens.id)} group={group} owned={owned} current={current}
        open={panels.market || tab === "market"} height={sizes.market}
        onOpen={(market) => setPanels((p) => ({ ...p, market }))}
        onLens={(id) => setPanels((p) => ({ ...p, [lensKey]: id }))}
        onMeasure={(measure, code) => setPopup({ kind: "measure", measure, code, from: "market" })}
        onPick={pickSymbol}
        actions={(
          <>
            {findButton}
            {commonActions}
          </>
        )}
      />}
      {!isClassic && (panels.market || tab === "market") && <Splitter label={t("Height of the market")} direction="y" target="before" min={120} minOther={bottomSize + 260} quiet gap
        className={tab === "market" && !study ? "" : "max-md:hidden"} onResize={(size) => setSize("market", size)} onReset={() => setSize("market", undefined)} />}

      {hasAi && panels.recap && <MarketRecap summary={marketRecap} open={panels.recapFolded === null || panels.recapFolded !== recapDate}
        onOpen={(open) => setPanels((p) => ({ ...p, recapFolded: open ? null : recapDate }))} className={tab === "market" && !study ? "flex" : "hidden md:flex"} />}

      <div className="flex min-h-0 flex-1">
        {isClassic && !isBusiness && <DrawingColumn tool={tool} disabled={!item} count={itemDrawings.length} width={sizes.tools} onTool={setTool} onClear={clearDrawings} />}
        {isClassic && !isBusiness && <Splitter label={t("Width of the drawing tools")} direction="x" target="before" min={TOOLS_WIDTH} max={200} className="max-md:hidden"
          onResize={(size) => setSize("tools", toolsWidth(size, sizes.tools))} onReset={() => setSize("tools", undefined)} />}
        {(!isBusiness || study) && <aside aria-label={t("Companies")} style={{ "--width": `${sizes.companies ?? 320}px` } as CSSProperties}
          className={`min-h-0 w-full flex-col md:w-[var(--width)] md:max-w-[55vw] md:shrink-0 ${tab === "market" && !isBusiness ? "flex" : "hidden"} ${isClassic ? `md:order-2 ${panels.sidebar ? "md:flex" : "md:hidden"}` : "md:flex"}`}>
          <Watchlist
            {...listTools} current={current}
            lenses={listLenses} columns={columns.length > 0 || isBusiness} values={values} stats={stats}
            onPick={pickSymbol} onColumns={() => setPopup({ kind: "columns" })}
          />
          {instrument && !isBusiness && <Splitter label={t("Height of the company details")} gap direction="y" target="after" min={80} minOther={160} className="max-md:hidden"
            onResize={(size) => setSize("card", size)} onReset={() => setSize("card", undefined)} />}
          {instrument && !isBusiness && <div style={{ height: sizes.card }} className={`surface flex shrink-0 flex-col max-md:hidden ${sizes.card ? "max-h-[80%]" : "max-h-[48%]"}`}>{card}</div>}
        </aside>}
        {(!isBusiness || study) && (!isClassic || panels.sidebar) && <Splitter label={t("Width of the companies")} direction="x" target="before" reversed={isClassic} min={200} minOther={360} quiet={!isClassic} gap
          className={`max-md:hidden ${isClassic ? "md:order-1" : ""}`} onResize={(size) => setSize("companies", size)} onReset={() => setSize("companies", undefined)} />}

        <div className={`sheet min-w-0 flex-1 flex-col overflow-hidden bg-panel ${isClassic || (isBusiness && !study) ? "" : "md:rounded-tl-3xl"} ${tab === "market" && !isBusiness ? "hidden md:flex" : "flex"}`}>
          {isBusiness ? (
            <div className={`surface min-h-0 flex-1 flex-col ${tab === "market" ? "flex" : "hidden md:flex"} ${showsTest ? "md:hidden" : ""}`}>
              {study?.kind === "stock" ? business(study, true)
                : study ? <PricePage key={study.symbol} instrument={study} theme={theme} refresh={refresh} card={card} onBack={showCharts} />
                : <CompanyTable {...listTools} {...panels.table} current={current} refresh={refresh} isPhone={isPhone} onOpen={openCompany}
                onColumns={(columns) => setPanels((p) => ({ ...p, table: { ...p.table, columns } }))} onSort={(sort) => setPanels((p) => ({ ...p, table: { ...p.table, sort } }))} />}
            </div>
          ) : <section aria-label={t("Chart")} className={`surface min-h-0 flex-1 flex-col ${tab === "chart" ? "flex" : "hidden md:flex"} ${showsTest ? "md:hidden" : ""}`}>
            {!isClassic && <header className="flex shrink-0 items-start gap-2 px-3 pb-2 pt-3 max-md:flex-wrap max-md:items-center max-md:gap-x-1 max-md:gap-y-0.5 max-md:px-2 max-md:pb-1 max-md:pt-1 md:px-5">
              <Sentence
                config={config} isScript={!!script} name={instrument?.name ?? config.symbol} timeframe={timeframe} style={work.style}
                log={work.log} canLog={!model?.percent} range={work.range} zoom={zoom} hidden={hidden} theme={theme}
                onSymbol={() => setPopup({ kind: "symbol", initial: "" })}
                onTimeframe={setTimeframe}
                onStyle={(style) => setWork((w) => ({ ...w, style }))}
                onLog={() => setWork((w) => ({ ...w, log: !w.log }))}
                onRange={setRange}
                onScript={() => showPanel("script")}
                onAddIndicator={() => setPopup({ kind: "indicators" })}
                onAddCompare={() => setPopup({ kind: "compare" })}
                onToggle={toggle}
                onSettings={(indicator) => setPopup({ kind: "settings", indicator })}
                onRemoveIndicator={(id) => setConfig({ indicators: config.indicators.filter((i) => i.id !== id) })}
                onRemoveCompare={(symbol) => setConfig({ compare: config.compare.filter((c) => c !== symbol) })}
                onOpenSymbol={pickSymbol}
                nameOf={nameOf}
              />
              {about}
              {layoutMenu}
            </header>}
            <div className="relative min-h-0 flex-1">
              {model && model.lines.length > 0 && (
                <PriceChart
                  key={language}
                  model={model}
                  theme={theme}
                  glass={glass}
                  style={model.percent ? "line" : work.style}
                  log={work.log}
                  hidden={hidden}
                  highlighted={highlighted}
                  range={{ value: work.range, nonce: rangeNonce }}
                  tool={item ? tool : "cursor"}
                  drawingColor={drawingColor}
                  marks={marks} average={average ? average.cost / average.shares : null}
                  news={titles} onNews={(days) => openCompany(written!.symbol, "news", days)}
                  drawings={itemDrawings}
                  selected={selected}
                  onDrawings={changeDrawings}
                  onSelect={setSelected}
                  onToolDone={() => setTool("cursor")}
                  onZoom={(from, to) => setZoom({ from, to })}
                  stripHeight={sizes.strip} onStripHeight={(h) => setSize("strip", h)}
                  paneShares={panels.panes} onPaneShares={(panes) => setPanels((p) => ({ ...p, panes }))}
                  footer={isClassic ? (
                    <>
                      <div className="md:hidden">{drawingBar}</div>
                      <RangeButtons range={work.range} zoomed={zoom !== null} log={work.log} canLog={!model.percent}
                        onRange={setRange} onLog={() => setWork((w) => ({ ...w, log: !w.log }))} />
                    </>
                  ) : drawingBar}
                  legend={(pane, time) => (
                    <Legend
                      model={model} theme={theme} pane={pane} time={time} hidden={hidden} isScript={!!script}
                      controls={isClassic && !script ? { onSettings: (indicator) => setPopup({ kind: "settings", indicator }), onRemove: removeLine } : undefined}
                      onToggle={(id) => toggle(id.endsWith("_volume") ? "volume" : id)}
                      onHighlight={setHighlighted}
                    />
                  )}
                />
              )}
              {model && model.lines.length === 0 && !error && <p className="flex h-full items-center justify-center text-sm text-muted">{t("There are no prices to show.")}</p>}
              {chosen && <SelectedDrawing drawing={chosen} onDelete={deleteSelected}
                onChange={(d) => { setDrawingColor(d.color); changeDrawings(itemDrawings.map((x) => (x.id === d.id ? d : x))); }} />}
              {error && (
                <div role="alert" className={`absolute inset-x-3 bottom-16 z-20 mx-auto flex w-fit ${panels.bottom && bottomTab === "script" ? "md:hidden" : ""} max-w-[min(32rem,calc(100%-1.5rem))] items-center gap-2 rounded-xl border border-down/60 bg-panel py-1 pl-3 pr-1 text-sm shadow-xl`}>
                  <Mistake error={error} />
                  <IconButton icon="close" label={t("Close message")} onClick={() => setError(null)} />
                </div>
              )}
            </div>
          </section>}

          {/* Script and results */}
          <Splitter label={t("Height of the script and results")} gap direction="y" target="after" min={40} minOther={200} className={showsTest ? "hidden" : "max-md:hidden"}
            onResize={resizeBottom} onReset={() => setSize("bottom", undefined)} />
          <section aria-label={t("Script and results")} style={{ "--height": `${bottomSize}px` } as CSSProperties}
            className={`surface flex-col max-md:min-h-0 max-md:flex-1 ${showsTest ? "min-h-0 flex-1" : "shrink-0 md:h-[var(--height)] md:max-h-[75%]"} ${tab === (isBusiness ? "market" : "chart") ? "hidden md:flex" : "flex"}`}>
            <div className="hidden h-10 shrink-0 items-center gap-1 px-3 md:flex">
              {(["script", "results"] as const).map((x) => (
                <button key={x} type="button" aria-pressed={panels.bottom && bottomTab === x} onClick={() => showPanel(x)}
                  className={`flex h-10 shrink-0 items-center gap-1.5 border-b-2 px-2 text-sm ${panels.bottom && bottomTab === x ? "border-accent font-semibold text-ink" : "border-transparent text-muted hover:text-ink"}`}>
                  {x === "script" ? t("Script") : `${t("Results")}${results && !test ? ` (${results.length})` : ""}`}
                </button>
              ))}
              {/* The sentence above in the scripting language */}
              {!panels.bottom && <button type="button" aria-label={t("Edit the script")} title={t("Edit the script")} onClick={() => showPanel("script")} className="min-w-0 flex-1 truncate px-2 text-left font-mono text-xs text-muted hover:text-ink">{ownScript.replace(/\s+/g, " ")}</button>}
              {panels.bottom && <div className="flex-1" />}
              <Credit className="hidden shrink-0 lg:block" />
              {hasAi && <Button active={panels.bottom && panels.chat} onClick={() => (panels.bottom && panels.chat ? setPanels((p) => ({ ...p, chat: false })) : showChat())}><Icon name="chat" size={16} />{t("AI chat")}</Button>}
              {panels.bottom && <IconButton icon="down" label={t("Close panel")} onClick={() => setPanels((p) => ({ ...p, bottom: false }))} />}
            </div>
            <div className={`flex min-h-0 flex-1 ${panels.bottom ? "" : "md:hidden"}`}>
            <div className={`min-h-0 min-w-0 flex-1 flex-col ${tab === "chat" ? "hidden md:flex" : "flex"}`}>
              {bottomTab === "script"
                ? <ScriptEditor value={editor} known={known} scripts={scripts} onScripts={changeScripts} onIndicator={(code) => setPopup({ kind: "own", code })} only={only} symbol={current} running={running} error={error} notes={notes} helpWidth={sizes.help} onHelpWidth={(w) => setSize("help", w)} onChange={setEditor} onRun={runScript} onFix={ai?.state === "ready" ? () => { showChat(); chat.send(t("Fix the mistake in my script")); } : undefined} />
                : test ? <BacktestResult key={language} test={test.result} nameOf={nameOf} feesSet={fees !== null} onFees={() => setPopup({ kind: "preferences" })} onPick={pickSymbol} />
                : <ResultsTable items={results} current={current} onPick={pickSymbol} onNumbers={openCompany} />}
            </div>
            {hasAi && panels.chat && <Splitter label={t("Width of the chat")} direction="x" target="after" min={260} minOther={320} className="max-md:hidden"
              onResize={(size) => setSize("chat", size)} onReset={() => setSize("chat", undefined)} />}
            {hasAi && <section aria-label={t("AI chat")} style={{ "--chat": `${sizes.chat ?? CHAT}px` } as CSSProperties}
              className={`min-h-0 max-md:min-w-0 max-md:flex-1 md:w-[var(--chat)] md:max-w-[70%] md:shrink-0 ${tab === "chat" ? "flex" : "hidden"} ${panels.chat ? "md:flex" : "md:hidden"}`}>
              <AiChat ai={ai} chat={chat} known={known} {...entryTools} topic={instruments.find((i) => i.symbol === current)?.kind === "index" ? "" : current && nameOf(current)} hasResults={test !== null || results !== null} script={editor} hasMistake={mistake !== null} running={running} onInsert={insertScript} onRetryConnection={connectAi}
                onRun={(code) => { setEditor(code); runScript(code); }} onClose={() => setPanels((p) => ({ ...p, chat: false }))} />
            </section>}
            </div>
          </section>
        </div>
      </div>

      </>}

      {/* Phone navigation */}
      <nav className="surface flex h-14 shrink-0 border-t border-line bg-page md:hidden">
        {TABS.filter((x) => (hasAi || x.tab !== "chat") && !(isBusiness && x.tab === "chart")).map((x) => (
          <button key={x.tab} type="button" aria-current={page === "charts" && tab === x.tab ? "page" : undefined} onClick={() => { showCharts(); setTab(x.tab); }}
            className={`flex flex-1 flex-col items-center justify-center gap-0.5 text-xs max-[26rem]:text-[0.65rem] ${page === "charts" && tab === x.tab ? "font-semibold text-accent" : "text-muted"}`}>
            <Icon name={isBusiness && x.tab === "market" ? "ledger" : x.icon} />{t(isBusiness && x.tab === "market" ? "Companies" : x.label)}
          </button>
        ))}
        <button type="button" aria-current={page === "portfolio" ? "page" : undefined} onClick={showPortfolio}
          className={`flex flex-1 flex-col items-center justify-center gap-0.5 text-xs max-[26rem]:text-[0.65rem] ${page === "portfolio" ? "font-semibold text-accent" : "text-muted"}`}>
          <Icon name="portfolio" />{t("Portfolio")}
        </button>
        <button type="button" aria-current={page === "news" ? "page" : undefined} aria-label={articlesLabel} onClick={showNews}
          className={`flex flex-1 flex-col items-center justify-center gap-0.5 text-xs max-[26rem]:text-[0.65rem] ${page === "news" ? "font-semibold text-accent" : "text-muted"}`}>
          {articlesIcon}{t("News")}
        </button>
      </nav>

      {popup?.kind === "symbol" && <SymbolSearch title={t(isBusiness ? "Find a company" : "Change symbol")} instruments={instruments} initial={popup.initial} allowRatio={!isBusiness} onPick={pickSymbol} onClose={() => setPopup(null)} />}
      {popup?.kind === "preferences" && (
        <Settings focus={focus} onFocus={fixedFocus ? null : setFocus} goodValue={panels.goodValue} onGoodValue={(goodValue) => setPanels((p) => ({ ...p, goodValue }))} ai={hasAi ? ai : null} summary={panels.summary} onSummary={(on) => setPanels((p) => ({ ...p, summary: on }))} recap={panels.recap} onRecap={(on) => setPanels((p) => ({ ...p, recap: on }))} known={known} layout={layout} isPhone={isPhone} fees={fees} onFees={(next) => { setFees(next); save("fees", next); if (test) runScript(test.script, next); }} glass={panels.glass} onGlass={(on) => setPanels((p) => ({ ...p, glass: on }))} marks={panels.marks} onMarks={(on) => setPanels((p) => ({ ...p, marks: on }))} newsMarks={panels.newsMarks} onNewsMarks={(on) => setPanels((p) => ({ ...p, newsMarks: on }))} theme={themeChoice} onTheme={chooseTheme} language={language} onLanguage={changeLanguage} metalUnit={getMetalUnit()} onMetalUnit={changeMetalUnit}
          onResetSizes={Object.values(sizes).some((v) => v !== undefined) || Object.keys(panels.panes).length > 0 ? () => setPanels((p) => ({ ...p, sizes: {}, panes: {} })) : undefined}
          onClose={() => setPopup(null)}
          onLayout={(page) => { setPanels((p) => ({ ...p, [isPhone ? "phonePage" : "page"]: page })); setDrawing(false); setTool("cursor"); }} />
      )}
      {popup?.kind === "about" && instrument && <Dialog title={instrument.kind === "metal" ? t("Gold and silver") : t("Company")} onClose={() => setPopup(null)}>{card}</Dialog>}
      {popup?.kind === "company" && companyOf(popup.symbol) && business(companyOf(popup.symbol)!, false, popup.tab, popup.days)}
      {popup?.kind === "compare" && (
        <SymbolSearch title={t("Compare {name} with", { name: config.symbol })} onClose={() => setPopup(null)}
          instruments={instruments.filter((i) => i.symbol !== config.symbol && !config.compare.includes(i.symbol))}
          onPick={(s) => { setConfig({ compare: [...config.compare, s] }); setPopup(null); }} />
      )}
      {popup?.kind === "watch" && (
        <SymbolSearch title={t("Add to the list")} onClose={() => setPopup(null)}
          instruments={instruments.filter((i) => !lists.find((l) => l.id === panels.watchlist)?.symbols.includes(i.symbol))}
          onPick={(s) => changeLists(lists.map((l) => (l.id === panels.watchlist ? { ...l, symbols: [...l.symbols, s] } : l)))} />
      )}
      {popup?.kind === "indicators" && <IndicatorPicker isCompany={instruments.find((i) => i.symbol === config.symbol)?.kind === "stock"} onPick={addIndicator} onEdit={(indicator) => setPopup({ kind: "own", indicator: indicator ?? undefined })} onClose={() => setPopup(null)} />}
      {popup?.kind === "settings" && config.indicators.some((i) => i.id === popup.indicator) && (
        <IndicatorSettings onEdit={(indicator) => setPopup({ kind: "own", indicator })} indicator={config.indicators.find((i) => i.id === popup.indicator)!} onClose={() => setPopup(null)}
          onSave={(next) => { setConfig({ indicators: config.indicators.map((i) => (i.id === next.id ? next : i)) }); setPopup(null); }} />
      )}
      {popup?.kind === "news" && !isBusiness && <NewsDialog {...scriptNews} mine={{ items: myArticles.items, loading: myArticles.loading, isEmpty: !followed, unread: companyNews.unread, onRead: companyNews.markRead, sources: articles.overview?.sources ?? [], instruments, owned,
        onOpen: pickSymbol, onMark: markMine, onAll: () => { setPopup(null); showNews(); } }} onClose={() => setPopup(null)} />}
      {popup?.kind === "news" && isBusiness && (
        <CompanyNews news={companyNews} owned={owned} limit={panels.goodValue} scriptsUnread={news.unread} scripts={<ScriptNews {...scriptNews} />} sources={articles.overview?.sources ?? []} onArticle={(a) => markMine(a, { opened: true })}
          onOpen={(symbol, tab) => { setCompanyTab(tab); setJumps((n) => n + 1); openCompany(symbol); }} onSettings={() => setPopup({ kind: "preferences" })} onClose={() => setPopup(null)} />
      )}
      {popup?.kind === "columns" && <ColumnsDialog columns={columns.map((l) => l.id)} measures={measures} ready={isBusiness ? BUSINESS_LENSES : LENSES} isClassic={isClassic && !isBusiness} onClose={() => setPopup(null)}
        onColumns={(ids) => setPanels((p) => ({ ...p, [columnsKey]: ids }))} onEdit={(m) => setPopup({ kind: "measure", measure: m ?? undefined, from: "columns" })} />}
      {popup?.kind === "fill" && <ScriptPicker business={isBusiness} use="list" scripts={scripts} only={only} symbol={current} onScripts={changeScripts} onClose={() => setPopup(null)}
        onAdded={(s) => { setPanels((p) => ({ ...p, watchlist: scriptList(s) })); setPopup(null); }} onEditor={() => { setPopup(null); showPanel("script"); }} />}
      {popup?.kind === "measure" && (() => {
        const { measure, from } = popup;
        const back = () => setPopup(from === "columns" ? { kind: "columns" } : null);
        return (
          <MeasureDialog measure={measure} code={popup.code} known={known} others={measures.filter((m) => m.id !== measure?.id)} portfolio={owns} onClose={back}
            onSave={(next) => {
              changeMeasures(measure ? measures.map((m) => (m.id === next.id ? next : m)) : [...measures, next]);
              const { id } = measureLens(next);
              if (from === "market") setPanels((p) => ({ ...p, [lensKey]: id }));
              else if (!measure) setPanels((p) => (columns.length < MOST_COLUMNS ? { ...p, [columnsKey]: [...columns.map((l) => l.id), id] } : p));
              back();
            }}
            onDelete={() => {
              const before = measures;
              changeMeasures(measures.filter((m) => m.id !== measure?.id));
              setUndo({ text: t("Measure deleted"), run: () => changeMeasures(before) });
              back();
            }} />
        );
      })()}
      {popup?.kind === "own" && (
        <IndicatorEditor indicator={popup.indicator} code={popup.code} known={known} canAdd={!script} onClose={() => setPopup(null)}
          onSave={(next, add) => {
            changeOwn(next);
            if (add) addIndicator(`own:${add.id}`);
            else setNotice(t("Indicator saved"));
            setPopup(null);
          }}
          onDelete={() => {
            const before = own;
            changeOwn(own.filter((o) => o.id !== popup.indicator?.id));
            setUndo({ text: t("Indicator deleted"), run: () => changeOwn(before) });
            setPopup(null);
          }} />
      )}
      {(notice || undo) && (
        <div role="status" className="fixed bottom-16 left-1/2 z-50 flex max-w-[calc(100vw-1rem)] -translate-x-1/2 items-center gap-3 rounded-full bg-ink px-4 py-2 text-sm text-page shadow-xl md:bottom-12">
          {undo ? undo.text : notice}
          {undo && <button type="button" className="font-semibold underline" onClick={() => { setUndo(null); undo.run(); }}>{undo.label ?? t("Undo")}</button>}
        </div>
      )}
    </main>
    </ThemeContext.Provider>
    </Stats.Provider>
    </Logos.Provider>
  );
}
