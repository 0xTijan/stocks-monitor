"use client";

import { CSSProperties, useCallback, useEffect, useMemo, useRef, useState } from "react";
import PriceChart, { ChartStyle, Range, RANGES } from "@/components/chart/PriceChart";
import { downloadNewPrices, Instrument, loadInstruments, loadLogos, loadUserData, saveUserData } from "@/lib/api";
import { ChartModel, configModel, ModelLine, PALETTE, scriptModel } from "@/lib/chartModel";
import { Drawing, Tool } from "@/lib/drawings";
import { clearPriceCache, evaluate } from "@/lib/evaluator";
import {
  buildScript, ChartConfig, freeColor, indicatorType, newId, parseScript, scriptTimeframe, TIMEFRAMES, withTimeframe,
} from "@/lib/script";
import { Item } from "@/types/types";
import { DrawingBar, SelectedDrawing } from "./DrawingTools";
import { IndicatorPicker, IndicatorSettings } from "./IndicatorDialogs";
import LayoutMenu, { NamedLayout } from "./LayoutMenu";
import Legend from "./Legend";
import { Logos } from "./Logo";
import ResultsTable from "./ResultsTable";
import ScriptEditor from "./ScriptEditor";
import SymbolDetails from "./SymbolDetails";
import SymbolSearch from "./SymbolSearch";
import { Button, Icon, IconButton, IconName, Menu, MenuItem } from "./ui";
import Watchlist, { WatchlistData } from "./Watchlist";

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

interface Panels { sidebar: boolean; bottom: boolean; bottomHeight: number; watchlist: string; layout: string | null }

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

const STYLES: { value: ChartStyle; name: string }[] = [
  { value: "candles", name: "Candles" }, { value: "bars", name: "Bars" }, { value: "line", name: "Line" }, { value: "area", name: "Area" },
];

type Tab = "chart" | "watchlist" | "script" | "results";
const TABS: { tab: Tab; label: string; icon: IconName }[] = [
  { tab: "chart", label: "Chart", icon: "chart" },
  { tab: "watchlist", label: "Watchlist", icon: "list" },
  { tab: "script", label: "Script", icon: "code" },
  { tab: "results", label: "Results", icon: "table" },
];

type Popup =
  | { kind: "symbol"; initial: string } | { kind: "compare" } | { kind: "watch" } | { kind: "indicators" }
  | { kind: "settings"; indicator: string };

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Saves a value shortly after it stops changing */
function useSaveSoon(key: string, value: unknown, ready: boolean, save: (key: string, value: unknown) => void) {
  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => save(key, value), 400);
    return () => clearTimeout(timer);
  }, [key, value, ready, save]);
}

export default function Terminal() {
  const [ready, setReady] = useState(false);
  const [work, setWork] = useState<Workspace>(START);
  const [panels, setPanels] = useState<Panels>({ sidebar: true, bottom: false, bottomHeight: 280, watchlist: "all", layout: null });
  const [lists, setLists] = useState<WatchlistData[]>([]);
  const [layouts, setLayouts] = useState<Layout[]>([]);
  const [drawings, setDrawings] = useState<Record<string, Drawing[]>>({});

  const [instruments, setInstruments] = useState<Instrument[]>([]);
  const [model, setModel] = useState<ChartModel | null>(null);
  const [results, setResults] = useState<Item[] | null>(null);
  const [editor, setEditor] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [rangeNonce, setRangeNonce] = useState(0);

  const [tab, setPhoneTab] = useState<Tab>("chart"); // which part a phone shows
  const [bottomTab, setBottomTab] = useState<"script" | "results">("script");
  const setTab = (t: Tab) => {
    setPhoneTab(t);
    if (t === "script" || t === "results") setBottomTab(t);
  };
  const [popup, setPopup] = useState<Popup | null>(null);
  const [tool, setTool] = useState<Tool>("cursor");
  const [drawingColor, setDrawingColor] = useState(PALETTE[0]);
  const [mobileTools, setMobileTools] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [highlighted, setHighlighted] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [updating, setUpdating] = useState(false);

  const { config, script } = work;

  // ---- loading and saving
  const reloadInstruments = useCallback(
    () => loadInstruments().then(setInstruments).catch(() => setNotice("Could not load the stocks. Is the backend running?")),
    []
  );

  const updatePrices = useCallback(async (announce: boolean) => {
    setUpdating(true);
    try {
      const { updated, failed } = await downloadNewPrices();
      if (updated > 0) {
        clearPriceCache();
        await reloadInstruments();
        setRefresh((n) => n + 1);
      }
      if (failed.length > 0) setNotice(`No new prices for ${failed.length} symbols. Check your internet connection.`);
      else if (announce) setNotice(updated > 0 ? "Prices are up to date" : "You already have the latest prices");
    } catch {
      if (announce) setNotice("Could not check for new prices. Is the backend running?");
    } finally {
      setUpdating(false);
    }
  }, [reloadInstruments]);

  useEffect(() => {
    (async () => {
      const [saved, all] = await Promise.all([
        loadUserData().catch(() => null),
        loadInstruments().catch(() => [] as Instrument[]),
      ]);
      setInstruments(all);
      if (!saved) setNotice("Could not reach the backend. Start the app again and reload this page.");
      let next: Workspace = { ...START, ...(saved?.workspace as Workspace | undefined) };
      if (saved) {
        setPanels((p) => ({ ...p, ...(saved.panels as Panels | undefined) }));
        setLists((saved.watchlists as WatchlistData[] | undefined) ?? []);
        setLayouts((saved.layouts as Layout[] | undefined) ?? []);
        setDrawings(Object.fromEntries(
          Object.entries(saved).filter(([k]) => k.startsWith("drawings:")).map(([k, v]) => [k.slice(9), v as Drawing[]])
        ));
      }

      // Links: /?symbol=KRKG, /?isin=SI0031102120, /?script=...
      const url = new URLSearchParams(window.location.search);
      const linked = url.get("symbol") ?? all.find((i) => i.isin === url.get("isin"))?.symbol;
      if (linked) next = { ...next, script: null, config: { ...next.config, symbol: linked, compare: [] } };
      const linkedScript = url.get("script");
      if (linkedScript) {
        const parsed = parseScript(linkedScript, PALETTE.length);
        next = parsed ? { ...next, script: null, config: parsed } : { ...next, script: /\bCHART\b/.test(linkedScript) ? linkedScript : null };
        if (!parsed) setEditor(linkedScript);
      }
      if (window.location.search) window.history.replaceState(null, "", "/");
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

  const canSave = useRef(false);
  const save = useCallback((key: string, value: unknown) => {
    if (canSave.current) saveUserData(key, value).catch(() => setNotice("Your last change could not be saved. Is the backend running?"));
  }, []);
  useSaveSoon("workspace", work, ready, save);
  useSaveSoon("panels", panels, ready, save);

  const changeLists = (next: WatchlistData[]) => { setLists(next); save("watchlists", next); };
  const changeLayouts = (next: Layout[]) => { setLayouts(next); save("layouts", next); };

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 5000);
    return () => clearTimeout(timer);
  }, [notice]);

  // ---- running scripts
  const chartScript = useMemo(() => script ?? buildScript(config), [script, config]);
  const run = useRef(0);

  // The chart always shows the result of `chartScript`
  useEffect(() => {
    if (!ready) return;
    const id = ++run.current;
    setRunning(true);
    evaluate(chartScript)
      .then((response) => {
        if (id !== run.current) return;
        setModel(script ? scriptModel(script, response) : configModel(config, response));
        if (script) setResults(response.matching_items ?? []);
        setError(null);
      })
      .catch((e) => id === run.current && setError(message(e)))
      .finally(() => id === run.current && setRunning(false));
    // colors change without a new script
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, chartScript, config, refresh]);

  // Keep the editor in step with the toolbar, unless it holds something else
  const synced = useRef("");
  useEffect(() => {
    if (!ready) return;
    const before = synced.current;
    synced.current = chartScript;
    setEditor((text) => (text.trim() === "" || text === before ? chartScript : text));
  }, [ready, chartScript]);

  const showPanel = (t: "script" | "results") => {
    setTab(t);
    setPanels((p) => ({ ...p, bottom: true }));
  };

  const runScript = async (text: string) => {
    const id = ++run.current;
    setRunning(true);
    try {
      const response = await evaluate(text);
      if (id !== run.current) return;
      setError(null);
      synced.current = text; // the toolbar may take over from here
      const parsed = parseScript(text, PALETTE.length);
      if (parsed) setWork((w) => ({ ...w, config: parsed, script: null, hidden: [] }));
      else if (/\bCHART\b/.test(text)) setWork((w) => ({ ...w, script: text, hidden: [] }));
      else {
        setResults(response.matching_items ?? []);
        showPanel("results");
        return;
      }
      setTab("chart");
    } catch (e) {
      if (id === run.current) setError(message(e));
    } finally {
      if (id === run.current) setRunning(false);
    }
  };

  // ---- changing the chart
  const setConfig = (change: Partial<ChartConfig>) => setWork((w) => ({ ...w, script: null, config: { ...w.config, ...change } }));

  const pickSymbol = (symbol: string) => {
    setConfig({ symbol, compare: [] });
    setSelected(null);
    setPopup(null);
    setTab("chart");
  };

  const addIndicator = (key: string) =>
    setConfig({
      indicators: [...config.indicators, {
        id: newId(), type: key, params: indicatorType(key).params.map((p) => p.value), color: freeColor(config.indicators, PALETTE.length),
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
  const clearDrawings = () => {
    const before = itemDrawings;
    changeDrawings([]);
    setSelected(null);
    setUndo(() => () => changeDrawings(before));
  };
  const [undo, setUndo] = useState<(() => void) | null>(null);
  useEffect(() => {
    if (!undo) return;
    const timer = setTimeout(() => setUndo(null), 8000);
    return () => clearTimeout(timer);
  }, [undo]);
  useEffect(() => setUndo(null), [item]);

  // ---- keyboard: type a symbol, Delete, Escape
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (popup || e.ctrlKey || e.metaKey || e.altKey || target.closest("input, textarea, dialog, [role=menu]")) return;
      if (e.key === "Escape") { setTool("cursor"); setSelected(null); }
      else if ((e.key === "Delete" || e.key === "Backspace") && chosen) deleteSelected();
      else if (/^[a-zA-Z]$/.test(e.key)) { e.preventDefault(); setPopup({ kind: "symbol", initial: e.key.toUpperCase() }); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [popup, chosen, deleteSelected]);

  // ---- layouts
  const openLayout = (id: string) => {
    const layout = layouts.find((l) => l.id === id);
    if (!layout) return;
    setWork({ ...START, ...layout.workspace });
    setRangeNonce((n) => n + 1);
    setPanels((p) => ({ ...p, layout: id }));
  };

  const instrument = instruments.find((i) => i.symbol === config.symbol && !script);
  const current = script ? "" : config.symbol;
  const styleName = STYLES.find((s) => s.value === work.style)!;
  const fixedReason = script ? "Not available for a script chart. Pick a symbol first." : undefined;

  const resize = (height: number) =>
    setPanels((p) => ({ ...p, bottomHeight: Math.round(Math.max(120, Math.min(window.innerHeight - 260, height))) }));

  if (!ready) return <main className="flex h-dvh items-center justify-center text-muted">Loading…</main>;

  return (
    <Logos.Provider value={logos}>
    <main className="flex h-dvh flex-col overflow-hidden bg-line text-ink">
      {/* Toolbar */}
      <header className={`h-11 shrink-0 items-center gap-0.5 overflow-x-auto border-b border-line bg-panel px-1.5 ${tab === "chart" ? "flex" : "hidden md:flex"}`}>
        <Button aria-label="Change symbol" title="Change symbol (or just start typing)" className="font-semibold" onClick={() => setPopup({ kind: "symbol", initial: "" })}>
          <Icon name="search" size={16} />{script ? "Script" : config.symbol}
        </Button>
        <Divider />
        <div role="group" aria-label="Timeframe" className="flex shrink-0">
          {TIMEFRAMES.map((t) => (
            <Button key={t.value} active={timeframe === t.value} title={t.name} aria-label={t.name} className="min-w-8" onClick={() => setTimeframe(t.value)}>{t.label}</Button>
          ))}
        </div>
        <Divider />
        <Menu label={`Chart style: ${styleName.name}`} button={<><Icon name={styleName.value} /><Icon name="down" size={16} /></>}>
          {(close) => STYLES.map((s) => (
            <MenuItem key={s.value} active={s.value === work.style} onClick={() => { setWork((w) => ({ ...w, style: s.value })); close(); }}>
              <Icon name={s.value} />{s.name}
            </MenuItem>
          ))}
        </Menu>
        <Button disabled={!!script} title={fixedReason ?? "Add an indicator"} onClick={() => setPopup({ kind: "indicators" })}><Icon name="indicator" />Indicators</Button>
        <Button disabled={!!script} title={fixedReason ?? "Compare with another symbol"} onClick={() => setPopup({ kind: "compare" })}><Icon name="compare" />Compare</Button>
        <IconButton icon="pencil" label="Drawing tools" className="md:hidden" active={mobileTools} onClick={() => { setMobileTools(!mobileTools); setTool("cursor"); }} />
        <div className="flex-1" />
        <LayoutMenu
          layouts={layouts}
          current={panels.layout}
          onOpen={openLayout}
          onSave={() => { changeLayouts(layouts.map((l) => (l.id === panels.layout ? { ...l, workspace: work } : l))); setNotice("Layout saved"); }}
          onSaveAs={(name) => {
            const layout = { id: newId(), name, workspace: work };
            changeLayouts([...layouts, layout]);
            setPanels((p) => ({ ...p, layout: layout.id }));
          }}
          onDelete={(id) => { changeLayouts(layouts.filter((l) => l.id !== id)); setPanels((p) => ({ ...p, layout: null })); }}
        />
        <span className={updating ? "animate-pulse" : ""}>
          <IconButton icon="refresh" label={updating ? "Downloading prices" : "Check for new prices"} disabled={updating} onClick={() => updatePrices(true)} />
        </span>
        <IconButton icon="list" label="Watchlist panel" className="hidden md:flex" active={panels.sidebar} onClick={() => setPanels((p) => ({ ...p, sidebar: !p.sidebar }))} />
      </header>

      <div className="flex min-h-0 flex-1">
        <DrawingBar tool={tool} disabled={!item} count={itemDrawings.length} onTool={setTool} onClear={clearDrawings} className="hidden flex-col overflow-y-auto border-r md:flex" />

        <div className={`min-w-0 flex-1 flex-col ${tab === "watchlist" ? "hidden md:flex" : "flex"}`}>
          {/* Chart */}
          <section aria-label="Chart" className={`min-h-0 flex-1 flex-col ${tab === "chart" ? "flex" : "hidden md:flex"}`}>
            {mobileTools && <DrawingBar tool={tool} disabled={!item} count={itemDrawings.length} onTool={setTool} onClear={clearDrawings} className="flex overflow-x-auto border-b md:hidden" />}
            <div className="relative min-h-0 flex-1 bg-panel">
              {model && model.lines.length > 0 && (
                <PriceChart
                  model={model}
                  style={work.style}
                  log={work.log}
                  hidden={hidden}
                  highlighted={highlighted}
                  range={{ value: work.range, nonce: rangeNonce }}
                  tool={item ? tool : "cursor"}
                  drawingColor={drawingColor}
                  drawings={itemDrawings}
                  selected={selected}
                  onDrawings={changeDrawings}
                  onSelect={setSelected}
                  onToolDone={() => setTool("cursor")}
                  legend={(pane, time) => (
                    <Legend
                      model={model} pane={pane} time={time} hidden={hidden}
                      name={instruments.find((i) => i.symbol === model.item)?.name}
                      onToggle={(id) => toggle(id.endsWith("_volume") ? "volume" : id)}
                      onHighlight={setHighlighted}
                      onSettings={(indicator) => setPopup({ kind: "settings", indicator })}
                      onRemove={removeLine}
                    />
                  )}
                />
              )}
              {model && model.lines.length === 0 && !error && <p className="flex h-full items-center justify-center text-sm text-muted">There are no prices to show.</p>}
              {chosen && <SelectedDrawing drawing={chosen} onDelete={deleteSelected}
                onChange={(d) => { setDrawingColor(d.color); changeDrawings(itemDrawings.map((x) => (x.id === d.id ? d : x))); }} />}
              {error && (
                <div role="alert" className={`absolute inset-x-3 bottom-10 z-20 mx-auto flex w-fit ${panels.bottom && bottomTab === "script" ? "md:hidden" : ""} max-w-lg items-center gap-2 rounded-md border border-down/60 bg-raised py-1 pl-3 pr-1 text-sm shadow-xl`}>
                  <span>{error}</span>
                  <IconButton icon="close" label="Close message" onClick={() => setError(null)} />
                </div>
              )}
            </div>
            <div className="flex h-9 shrink-0 items-center overflow-x-auto border-t border-line bg-panel px-1.5 text-xs">
              {RANGES.map((r) => (
                <button key={r} type="button" aria-pressed={work.range === r} onClick={() => { setWork((w) => ({ ...w, range: r })); setRangeNonce((n) => n + 1); }}
                  className={`h-7 shrink-0 rounded px-2 hover:bg-raised ${work.range === r ? "text-accent" : ""}`}>{r}</button>
              ))}
              <div className="flex-1" />
              {model?.percent
                ? <span className="shrink-0 px-2 text-muted">Change in %</span>
                : <button type="button" aria-pressed={work.log} title="Logarithmic price scale" onClick={() => setWork((w) => ({ ...w, log: !w.log }))}
                    className={`h-7 shrink-0 rounded px-2 hover:bg-raised ${work.log ? "text-accent" : ""}`}>Log</button>}
            </div>
          </section>

          {/* Script and results */}
          <section aria-label="Script and results" style={{ "--height": `${panels.bottomHeight}px` } as CSSProperties}
            className={`shrink-0 flex-col bg-panel max-md:min-h-0 max-md:flex-1 ${tab === "chart" ? "hidden md:flex" : "flex"} ${panels.bottom ? "md:h-[var(--height)]" : ""}`}>
            {panels.bottom && (
              <div role="separator" aria-label="Resize panel" aria-orientation="horizontal" tabIndex={0}
                className="hidden h-1.5 shrink-0 cursor-row-resize touch-none bg-line hover:bg-accent md:block"
                onKeyDown={(e) => { if (e.key === "ArrowUp" || e.key === "ArrowDown") resize(panels.bottomHeight + (e.key === "ArrowUp" ? 20 : -20)); }}
                onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
                onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) resize(window.innerHeight - e.clientY); }} />
            )}
            <div className="hidden h-9 shrink-0 items-center border-t border-line px-1.5 md:flex">
              {(["script", "results"] as const).map((t) => (
                <button key={t} type="button" aria-pressed={panels.bottom && bottomTab === t} onClick={() => showPanel(t)}
                  className={`flex h-9 items-center gap-1.5 px-3 text-sm ${panels.bottom && bottomTab === t ? "border-b-2 border-accent text-ink" : "text-muted hover:text-ink"}`}>
                  <Icon name={t === "script" ? "code" : "table"} size={16} />
                  {t === "script" ? "Script" : `Results${results ? ` (${results.length})` : ""}`}
                </button>
              ))}
              <div className="flex-1" />
              {panels.bottom && <IconButton icon="down" label="Close panel" onClick={() => setPanels((p) => ({ ...p, bottom: false }))} />}
            </div>
            <div className={`min-h-0 flex-1 flex-col ${panels.bottom ? "flex" : "flex md:hidden"}`}>
              {bottomTab === "script"
                ? <ScriptEditor value={editor} running={running} error={error} onChange={setEditor} onRun={runScript} />
                : <ResultsTable items={results} current={current} onPick={pickSymbol} />}
            </div>
          </section>
        </div>

        {/* Watchlist and details */}
        <aside aria-label="Watchlist" className={`w-full flex-col border-line bg-panel md:w-80 md:shrink-0 md:border-l ${tab === "watchlist" ? "flex" : "hidden"} ${panels.sidebar ? "md:flex" : "md:hidden"}`}>
          <Watchlist
            instruments={instruments} lists={lists} active={panels.watchlist} current={current}
            onActive={(watchlist) => setPanels((p) => ({ ...p, watchlist }))}
            onLists={changeLists} onPick={pickSymbol} onAdd={() => setPopup({ kind: "watch" })}
          />
          {instrument && <SymbolDetails key={instrument.symbol} instrument={instrument} refresh={refresh} />}
        </aside>
      </div>

      {/* Phone navigation */}
      <nav className="flex h-14 shrink-0 border-t border-line bg-panel md:hidden">
        {TABS.map((t) => (
          <button key={t.tab} type="button" aria-current={tab === t.tab ? "page" : undefined} onClick={() => setTab(t.tab)}
            className={`flex flex-1 flex-col items-center justify-center gap-0.5 text-xs ${tab === t.tab ? "text-accent" : "text-muted"}`}>
            <Icon name={t.icon} />{t.label}
          </button>
        ))}
      </nav>

      {popup?.kind === "symbol" && <SymbolSearch title="Change symbol" instruments={instruments} initial={popup.initial} allowRatio onPick={pickSymbol} onClose={() => setPopup(null)} />}
      {popup?.kind === "compare" && (
        <SymbolSearch title={`Compare ${config.symbol} with`} onClose={() => setPopup(null)}
          instruments={instruments.filter((i) => i.symbol !== config.symbol && !config.compare.includes(i.symbol))}
          onPick={(s) => { setConfig({ compare: [...config.compare, s] }); setPopup(null); }} />
      )}
      {popup?.kind === "watch" && (
        <SymbolSearch title="Add to watchlist" onClose={() => setPopup(null)}
          instruments={instruments.filter((i) => !lists.find((l) => l.id === panels.watchlist)?.symbols.includes(i.symbol))}
          onPick={(s) => changeLists(lists.map((l) => (l.id === panels.watchlist ? { ...l, symbols: [...l.symbols, s] } : l)))} />
      )}
      {popup?.kind === "indicators" && <IndicatorPicker onPick={addIndicator} onClose={() => setPopup(null)} />}
      {popup?.kind === "settings" && config.indicators.some((i) => i.id === popup.indicator) && (
        <IndicatorSettings indicator={config.indicators.find((i) => i.id === popup.indicator)!} onClose={() => setPopup(null)}
          onSave={(next) => { setConfig({ indicators: config.indicators.map((i) => (i.id === next.id ? next : i)) }); setPopup(null); }} />
      )}
      {(notice || undo) && (
        <div role="status" className="fixed bottom-16 left-1/2 z-50 flex max-w-[calc(100vw-1rem)] -translate-x-1/2 items-center gap-3 rounded-md border border-line bg-raised px-4 py-2 text-sm shadow-xl md:bottom-12">
          {undo ? "Drawings removed" : notice}
          {undo && <button type="button" className="font-semibold text-accent" onClick={() => { undo(); setUndo(null); }}>Undo</button>}
        </div>
      )}
    </main>
    </Logos.Provider>
  );
}

const Divider = () => <span className="mx-1 h-5 w-px shrink-0 bg-line" />;
