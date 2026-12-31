import { Chart, Response } from "@/types/types";
import { ChartConfig, Indicator, indicatorType, itemId, seriesId } from "./script";

export const PALETTE = ["#338ced", "#e76624", "#9887ef", "#d28e05", "#e24d8b", "#0aac23"];
/** The main price, when it is not drawn as candles */
export const INK = "#d8dbe3";
export const UP = "#26a69a";
export const DOWN = "#ef5350";
const REST = "#5d6475"; // lines beyond the palette stay gray until they are pointed at

export interface Candle { time: string; open: number; high: number; low: number; close: number }

export interface ModelLine {
  id: string;
  label: string;
  /** "price" is the main item, drawn as candles or in the chosen style */
  kind: "price" | "line" | "thin" | "histogram" | "volume";
  pane: number;
  color: string;
  candles: Candle[];
  volumes?: { time: string; value: number; up: boolean }[];
  indicator?: string;
  compare?: string;
  guides?: number[];
}

export interface ChartModel {
  /** Changes when a different chart is shown, so the visible range starts over */
  key: string;
  title: string;
  /** Item that drawings belong to */
  item: string | null;
  percent: boolean;
  lines: ModelLine[];
}

const candles = (chart: Chart): Candle[] =>
  chart.data.map(({ date, value: [close, open, high, low] }) => ({
    time: date, open, close,
    // in a ratio of two items the high can end up below the close
    high: Math.max(high, open, close), low: Math.min(low, open, close),
  }));

const volumes = (chart: Chart) =>
  chart.data.map(({ date, value }) => ({ time: date, value: value[0], up: value[1] === 1 }));

export const indicatorLabel = (i: Indicator) => `${indicatorType(i.type).short} ${i.params.join(" ")}`;

/** Chart made with the toolbar: one main item with its indicators and comparisons */
export function configModel(config: ChartConfig, response: Response): ChartModel {
  const byId = new Map((response.charts ?? []).map((c) => [c.id, c]));
  const id = itemId(config.symbol);
  const lines: ModelLine[] = [];

  const main = byId.get(id);
  if (main) lines.push({ id, label: id, kind: "price", pane: 0, color: INK, candles: candles(main) });
  const volume = byId.get(`${id}_volume`);
  if (volume && config.compare.length === 0) {
    lines.push({ id: volume.id, label: "Volume", kind: "volume", pane: 0, color: UP, candles: [], volumes: volumes(volume) });
  }

  for (const indicator of config.indicators) {
    const type = indicatorType(indicator.type);
    for (const call of type.calls(indicator.params)) {
      const chart = byId.get(seriesId(call, config.symbol));
      if (!chart) continue;
      const color = PALETTE[(indicator.color + (call.second ? 1 : 0)) % PALETTE.length];
      lines.push({
        id: `${indicator.id}:${chart.id}`,
        label: indicatorLabel(indicator),
        kind: call.style ?? "line",
        pane: chart.panel_id,
        color,
        candles: candles(chart),
        indicator: indicator.id,
        guides: type.guides,
      });
    }
  }

  config.compare.forEach((symbol, i) => {
    const chart = byId.get(symbol);
    const color = PALETTE[PALETTE.length - 1 - (i % PALETTE.length)]; // indicators start at the other end
    if (chart) lines.push({ id: symbol, label: symbol, kind: "line", pane: 0, color, candles: candles(chart), compare: symbol });
  });

  return { key: `${id}|${config.timeframe}`, title: id, item: id, percent: config.compare.length > 0, lines };
}

/** Chart from any other script: possibly many items at once */
export function scriptModel(script: string, response: Response): ChartModel {
  const charts = response.charts ?? [];
  const prices = charts.filter((c) => c.chart_type === "Price");
  const single = prices.length === 1 ? prices[0].id : null;

  let used = 0;
  const lines = charts.flatMap((chart): ModelLine[] => {
    if (chart.chart_type === "Volume") {
      if (!single) return [];
      return [{ id: chart.id, label: "Volume", kind: "volume", pane: 0, color: UP, candles: [], volumes: volumes(chart) }];
    }
    const isPrice = chart.id === single;
    const isPanel = chart.panel_id > 0;
    const color = PALETTE[used] ?? REST;
    if (!isPrice && !chart.id.startsWith("MACDHIST")) used++;
    return [{
      id: chart.id,
      label: chart.id.replace(/^([A-Z]+)_([\d.,]*)_/, (_, fn, args) => `${fn} ${args.replaceAll(",", " ")} `),
      kind: isPrice ? "price" : chart.id.startsWith("MACDHIST") ? "histogram" : "line",
      pane: chart.panel_id,
      color: isPrice ? INK : color,
      candles: candles(chart),
      guides: isPanel && /^(RSI|BBWP|STOCH)/.test(chart.id) ? [80, 50, 20] : undefined,
    }];
  });

  return { key: script, title: single ?? "Script", item: single, percent: prices.length > 1, lines };
}
