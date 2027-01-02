import { Chart, Response } from "@/types/types";
import { t } from "./language";
import { INK, REST, SLOTS } from "./theme";
import { ChartConfig, Indicator, indicatorType, itemId, readable, seriesId } from "./script";

export interface Candle { time: string; open: number; high: number; low: number; close: number }

export interface ModelLine {
  id: string;
  label: string;
  /** "price" is the main item, drawn as candles or in the chosen style */
  kind: "price" | "line" | "thin" | "histogram" | "volume";
  pane: number;
  /** See theme.ts */
  slot: number;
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

/** Gold, silver and some indexes have no volume */
const hasVolume = (chart: Chart) => chart.data.some(({ value }) => value[0] > 0);

export const indicatorLabel = (i: Indicator) => {
  const type = indicatorType(i.type);
  return type.group ? t(type.name) : `${type.short} ${i.params.join(" ")}`.trim();
};

/** A comparison shows only the companies. The indicators stay in the settings and return after it. */
export const shownConfig = (config: ChartConfig): ChartConfig => (config.compare.length > 0 ? { ...config, indicators: [] } : config);

/** Indicators start at one end of the solid colors, comparisons at the other */
export const compareSlot = (i: number) => (i < 4 ? 3 - i : (11 - i) % SLOTS);

/** Chart made with the menus: one main item with its indicators, or compared with others. `config` is what `shownConfig` returns. */
export function configModel(config: ChartConfig, response: Response): ChartModel {
  const byId = new Map((response.charts ?? []).map((c) => [c.id, c]));
  const id = itemId(config.symbol);
  const lines: ModelLine[] = [];

  const main = byId.get(id);
  if (main) lines.push({ id, label: id, kind: "price", pane: 0, slot: INK, candles: candles(main) });
  const volume = byId.get(`${id}_volume`);
  if (volume && hasVolume(volume) && config.compare.length === 0) {
    lines.push({ id: volume.id, label: "Volume", kind: "volume", pane: 0, slot: REST, candles: [], volumes: volumes(volume) });
  }

  for (const indicator of config.indicators) {
    const type = indicatorType(indicator.type);
    for (const call of type.calls(indicator.params)) {
      const chart = byId.get(seriesId(call, config.symbol));
      if (!chart) continue;
      const slot = (indicator.color + (call.second ? 1 : 0)) % SLOTS;
      lines.push({
        id: `${indicator.id}:${chart.id}`,
        label: indicatorLabel(indicator),
        kind: call.style ?? "line",
        pane: chart.panel_id,
        slot,
        candles: candles(chart),
        indicator: indicator.id,
        guides: type.guides,
      });
    }
  }

  config.compare.forEach((symbol, i) => {
    const chart = byId.get(symbol);
    const slot = compareSlot(i);
    if (chart) lines.push({ id: symbol, label: symbol, kind: "line", pane: 0, slot, candles: candles(chart), compare: symbol });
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
      if (!single || !hasVolume(chart)) return [];
      return [{ id: chart.id, label: "Volume", kind: "volume", pane: 0, slot: REST, candles: [], volumes: volumes(chart) }];
    }
    const isPrice = chart.id === single;
    const isPanel = chart.panel_id > 0;
    const slot = used < SLOTS ? used : REST;
    if (!isPrice && !chart.id.startsWith("MACDHIST")) used++;
    return [{
      id: chart.id,
      label: chart.id === chart.item ? chart.id : `${readable(chart.id.slice(0, -chart.item.length - 1))} ${chart.item}`,
      kind: isPrice ? "price" : chart.id.startsWith("MACDHIST") ? "histogram" : "line",
      pane: chart.panel_id,
      slot: isPrice ? INK : slot,
      candles: candles(chart),
      guides: isPanel && /^(RSI|BBWP|STOCH)/.test(chart.id) ? [80, 50, 20] : undefined,
    }];
  });

  return { key: script, title: single ?? "Script", item: single, percent: prices.length > 1, lines };
}
