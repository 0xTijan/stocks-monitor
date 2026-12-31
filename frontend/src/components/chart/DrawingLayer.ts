import { t } from "@/lib/language";
import type { IChartApi, IPrimitivePaneRenderer, IPrimitivePaneView, ISeriesApi, ISeriesPrimitive, ISeriesPrimitiveAxisView, Logical, SeriesAttachedParameter, SeriesType, Time } from "lightweight-charts";
import { Drawing, FIB_LEVELS, Grab, hitTest, Point, rayEnd, XY } from "@/lib/drawings";
import { formatPercent, formatPrice } from "@/lib/format";
import { drawingSlot, slotColor, Theme, THEMES } from "@/lib/theme";

const DAY = 24 * 60 * 60 * 1000;
const toDay = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / DAY;
const toIso = (day: number) => new Date(Math.round(day) * DAY).toISOString().slice(0, 10);

/** Draws lines, rectangles and so on over the main series */
export class DrawingLayer implements ISeriesPrimitive<Time> {
  drawings: Drawing[] = [];
  selected: string | null = null;
  theme: Theme = THEMES.light;

  private chart: IChartApi | null = null;
  private series: ISeriesApi<SeriesType> | null = null;
  private requestUpdate: (() => void) | null = null;
  private days: number[] = [];
  private spacing = 1;

  /** Dates of the time axis, oldest first */
  setTimes(times: string[]) {
    this.days = times.map(toDay);
    const n = this.days.length;
    this.spacing = n > 1 ? Math.max(1, (this.days[n - 1] - this.days[0]) / (n - 1)) : 1;
  }

  attached({ chart, series, requestUpdate }: SeriesAttachedParameter<Time>) {
    this.chart = chart as IChartApi;
    this.series = series;
    this.requestUpdate = requestUpdate;
  }

  detached() {
    this.chart = this.series = this.requestUpdate = null;
  }

  update(drawings: Drawing[], selected: string | null) {
    this.drawings = drawings;
    this.selected = selected;
    this.requestUpdate?.();
  }

  private toLogical(time: string): number {
    const day = toDay(time);
    const n = this.days.length;
    if (n === 0) return 0;
    if (day > this.days[n - 1] + this.spacing) return n - 1 + (day - this.days[n - 1]) / this.spacing;
    if (day < this.days[0]) return (day - this.days[0]) / this.spacing;
    // last candle that starts on or before the date
    let low = 0;
    let high = n - 1;
    while (low < high) {
      const mid = Math.ceil((low + high) / 2);
      if (this.days[mid] <= day) low = mid;
      else high = mid - 1;
    }
    return low;
  }

  toPoint({ x, y }: XY): Point | null {
    const logical = this.chart?.timeScale().coordinateToLogical(x);
    const price = this.series?.coordinateToPrice(y);
    const n = this.days.length;
    if (logical === null || logical === undefined || price === null || price === undefined || n === 0) return null;
    const i = Math.round(logical);
    const day =
      i < 0 ? this.days[0] + i * this.spacing
      : i >= n ? this.days[n - 1] + (i - n + 1) * this.spacing
      : this.days[i];
    return { time: toIso(day), price };
  }

  toXY(point: Point): XY | null {
    const x = this.chart?.timeScale().logicalToCoordinate(this.toLogical(point.time) as Logical);
    const y = this.series?.priceToCoordinate(point.price);
    return x === null || x === undefined || y === null || y === undefined ? null : { x, y };
  }

  private project(drawing: Drawing): XY[] | null {
    const pts = drawing.points.map((p) => this.toXY(p));
    return pts.every((p) => p !== null) ? pts : null;
  }

  /** Topmost drawing at a position */
  find(at: XY, width: number, slop: number): Grab | null {
    for (const d of [...this.drawings].reverse()) {
      const pts = this.project(d);
      const hit = pts && hitTest(at, d.id, d.type, pts, width, d.text ?? "", slop);
      if (hit) return hit;
    }
    return null;
  }

  paneViews(): readonly IPrimitivePaneView[] {
    const renderer: IPrimitivePaneRenderer = {
      draw: (target) =>
        target.useMediaCoordinateSpace(({ context, mediaSize }) => {
          for (const d of this.drawings) {
            const pts = this.project(d);
            if (!pts) continue;
            context.save();
            this.draw(context, d, pts, mediaSize.width, mediaSize.height);
            context.restore();
          }
        }),
    };
    return [{ zOrder: () => "top", renderer: () => renderer }];
  }

  priceAxisViews(): readonly ISeriesPrimitiveAxisView[] {
    return this.drawings.filter((d) => d.type === "hline").map((d) => ({
      coordinate: () => this.toXY(d.points[0])?.y ?? -100,
      text: () => formatPrice(d.points[0].price),
      textColor: () => this.theme.panel,
      backColor: () => this.color(d),
    }));
  }

  private color = (d: Drawing) => slotColor(drawingSlot(d.color), this.theme);

  private draw(c: CanvasRenderingContext2D, d: Drawing, pts: XY[], width: number, height: number) {
    const [a, b] = pts;
    const line = (p: XY, q: XY) => {
      c.beginPath();
      c.moveTo(p.x, p.y);
      c.lineTo(q.x, q.y);
      c.stroke();
    };
    c.strokeStyle = c.fillStyle = this.color(d);
    c.lineWidth = d.id === this.selected ? 3 : 2;
    c.font = "12px 'Geist Variable', system-ui, sans-serif";
    c.textBaseline = "middle";

    if (d.type === "trend") line(a, b);
    if (d.type === "ray") line(a, rayEnd(a, b, width));
    if (d.type === "hline") line({ x: 0, y: a.y }, { x: width, y: a.y });
    if (d.type === "vline") line({ x: a.x, y: 0 }, { x: a.x, y: height });
    if (d.type === "rect") {
      c.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y);
      c.globalAlpha = 0.12;
      c.fillRect(a.x, a.y, b.x - a.x, b.y - a.y);
    }
    if (d.type === "text") {
      c.font = "600 14px 'Geist Variable', system-ui, sans-serif";
      c.fillText(d.text || t("Text"), a.x, a.y);
    }
    if (d.type === "fib") {
      const left = Math.min(a.x, b.x);
      const right = Math.max(a.x, b.x);
      c.lineWidth = 1;
      for (const level of FIB_LEVELS) {
        const y = b.y + (a.y - b.y) * level;
        const price = this.series?.coordinateToPrice(y);
        line({ x: left, y }, { x: right, y });
        c.fillText(`${level}${price ? `  ${formatPrice(price)}` : ""}`, left + 4, y - 8);
      }
      c.globalAlpha = 0.5;
      c.setLineDash([4, 4]);
      line(a, b);
    }
    if (d.type === "measure") this.drawMeasure(c, d, a, b);

    if (d.id === this.selected && d.type !== "measure") {
      c.globalAlpha = 1;
      c.setLineDash([]);
      c.lineWidth = 2;
      for (const p of pts) {
        const x = d.type === "hline" ? width / 2 : p.x;
        const y = d.type === "vline" ? height / 2 : p.y;
        if (d.type === "text") continue;
        c.beginPath();
        c.arc(x, y, 5, 0, Math.PI * 2);
        c.fillStyle = this.theme.panel;
        c.fill();
        c.stroke();
      }
    }
  }

  private drawMeasure(c: CanvasRenderingContext2D, d: Drawing, a: XY, b: XY) {
    const [from, to] = d.points;
    const diff = to.price - from.price;
    const color = diff >= 0 ? this.theme.chart.up : this.theme.chart.down;
    c.fillStyle = c.strokeStyle = color;
    c.globalAlpha = 0.18;
    c.fillRect(a.x, a.y, b.x - a.x, b.y - a.y);
    c.globalAlpha = 1;
    const bars = Math.round(this.toLogical(to.time) - this.toLogical(from.time));
    const days = toDay(to.time) - toDay(from.time);
    const text = `${diff >= 0 ? "+" : "−"}${formatPrice(Math.abs(diff))} (${formatPercent((diff / from.price) * 100)})  ${t("{bars} bars, {days} days", { bars, days })}`;
    const w = c.measureText(text).width + 16;
    const x = (a.x + b.x) / 2 - w / 2;
    const y = b.y + (diff >= 0 ? -30 : 8);
    c.fillRect(x, y, w, 22);
    c.fillStyle = this.theme.panel;
    c.fillText(text, x + 8, y + 11);
  }
}
