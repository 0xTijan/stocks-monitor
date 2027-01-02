"use client";

import { useEffect, useMemo, useState } from "react";
import type { IChartApi, Logical } from "lightweight-charts";
import { dayOfArticle, NewsDays, NewsTitle } from "@/lib/articles";
import { formatDate } from "@/lib/format";
import { t } from "@/lib/language";

const SIZE = 16;
const GAP = 4;
const MOST_TITLES = 5;
interface Group { /** Candle */ at: number; news: NewsTitle[] }

/** What a mark says when it is pointed at */
export const titlesText = (news: NewsTitle[]) => [
  ...news.slice(0, MOST_TITLES).map((n) => `${formatDate(dayOfArticle(n))}: ${n.title}`), ...(news.length > MOST_TITLES ? [t("and {n} more", { n: news.length - MOST_TITLES })] : []),
].join("\n");
/** News are sorted from the newest */
export const daysOf = (news: NewsTitle[]): NewsDays => { const days = news.map(dayOfArticle).sort(); return { from: days[0], until: days.at(-1)! }; };

/** One row of marks at the bottom of the price. What is too close together becomes one mark. */
export default function NewsMarks({ chart, times, titles, bottom, isDrawing, onOpen }: {
  chart: IChartApi; /** Of the candles */ times: string[]; titles: NewsTitle[]; /** Height of the price panel */ bottom: number; /** Then the marks are not in the way */ isDrawing: boolean; onOpen: (days: NewsDays) => void;
}) {
  const [, setMoved] = useState(0);
  const [open, setOpen] = useState<number | null>(null);
  useEffect(() => {
    const scale = chart.timeScale();
    const move = () => setMoved((n) => n + 1);
    scale.subscribeVisibleLogicalRangeChange(move);
    scale.subscribeSizeChange(move);
    return () => { scale.unsubscribeVisibleLogicalRangeChange(move); scale.unsubscribeSizeChange(move); };
  }, [chart]);

  const candles = useMemo((): Group[] => {
    const byCandle = new Map<number, NewsTitle[]>();
    for (const title of titles) {
      const day = dayOfArticle(title);
      // the last candle that starts on this day or before it
      let [low, high] = [-1, times.length - 1];
      while (low < high) { const middle = Math.ceil((low + high) / 2); if (times[middle] <= day) low = middle; else high = middle - 1; }
      if (low >= 0) byCandle.set(low, [...(byCandle.get(low) ?? []), title]);
    }
    return [...byCandle].map(([at, news]) => ({ at, news })).sort((a, b) => b.at - a.at);
  }, [titles, times]);

  const scale = chart.timeScale();
  const width = scale.width();
  const groups: (Group & { x: number })[] = [];
  // all of them, also those outside, so that the groups stay the same while the chart is moved
  for (const { at, news } of candles) {
    const x = scale.logicalToCoordinate(at as unknown as Logical);
    if (x === null) continue;
    const last = groups.at(-1);
    if (last && last.x - x < SIZE + GAP) last.news = [...last.news, ...news];
    else groups.push({ at, news, x });
  }
  const top = bottom - SIZE - 4;
  const shown = groups.filter(({ x }) => x >= SIZE / 2 && x <= width - SIZE / 2);
  const pointed = shown.find((g) => g.at === open);
  if (bottom < 80) return null;
  return (
    <>
      {shown.map((g) => (
        <button key={g.at} type="button" aria-label={`${t("News")}: ${titlesText(g.news)}`} onClick={() => onOpen(daysOf(g.news))}
          onPointerEnter={() => setOpen(g.at)} onPointerLeave={() => setOpen(null)} onFocus={() => setOpen(g.at)} onBlur={() => setOpen(null)}
          className={`absolute z-10 flex items-center justify-center rounded-[3px]! border border-muted bg-panel text-[0.625rem] font-semibold leading-none text-muted hover:border-accent hover:text-accent ${isDrawing ? "pointer-events-none" : ""}`}
          style={{ left: g.x - SIZE / 2, top, width: SIZE, height: SIZE }}>{t("N")}</button>
      ))}
      {pointed && (
        <>
          <span aria-hidden className="pointer-events-none absolute z-[5] border-l border-dashed border-muted" style={{ left: pointed.x, top: 0, height: top }} />
          <div role="tooltip" className="pointer-events-none absolute z-20 w-max max-w-72 -translate-x-1/2 whitespace-pre-line break-words rounded-md bg-ink px-2.5 py-1.5 text-xs text-page"
            style={{ left: Math.max(150, Math.min(width - 150, pointed.x)), bottom: `calc(100% - ${top - 6}px)` }}>{titlesText(pointed.news)}</div>
        </>
      )}
    </>
  );
}
