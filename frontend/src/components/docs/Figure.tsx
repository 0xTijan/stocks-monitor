import { ReactNode } from "react";
import { Language, t, Text } from "@/lib/language";
import { INDICATOR_FIGURES, Line, Panel, SHOWN } from "./figures";

const W = 600;
const H = 100;
const color = (c: Line["color"]) => (c === "ink" ? "var(--color-ink)" : `var(--series-${c})`);

function Plot({ panel, tall }: { panel: Panel; tall: boolean }) {
  const all = panel.lines.flatMap((l) => l.values);
  const [low, high] = panel.scale ?? [Math.min(...all), Math.max(...all)];
  const y = (v: number) => H - 4 - ((v - low) / (high - low)) * (H - 8);
  const x = (i: number) => (i / (SHOWN - 1)) * W;
  return (
    <div className={`relative border-t border-line first:border-0 ${tall ? "h-40" : "h-24"}`}>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-y-0 left-0 h-full w-[calc(100%-2rem)]">
        {panel.guides?.map((g) => <line key={g} x1={0} x2={W} y1={y(g)} y2={y(g)} stroke="var(--color-muted)" strokeDasharray="2 4" vectorEffect="non-scaling-stroke" opacity={0.7} />)}
        {panel.lines.map((l) => l.bars
          ? l.values.map((v, i) => <line key={`${l.name} ${i}`} x1={x(i)} x2={x(i)} y1={y(0)} y2={y(v)} stroke={color(l.color)} strokeWidth={2} vectorEffect="non-scaling-stroke" opacity={0.55} />)
          : <polyline key={l.name} points={l.values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ")} fill="none" stroke={color(l.color)} strokeWidth={l.color === "ink" && panel.lines.length > 1 ? 1.25 : 2} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />)}
      </svg>
      {panel.guides?.map((g) => <span key={g} className="absolute right-0 w-7 -translate-y-1/2 text-[0.6875rem] tabular-nums text-muted" style={{ top: `${y(g)}%` }}>{g}</span>)}
    </div>
  );
}

const Box = ({ label, children, note }: { label: string; children: ReactNode; note?: ReactNode }) => (
  <figure className="mt-4 rounded-xl border border-line p-4">
    <div role="img" aria-label={label}>{children}</div>
    {note && <figcaption className="mt-3 text-sm text-muted">{note}</figcaption>}
  </figure>
);

const DOTS = [3, 9, 1, 7, 4, 8, 2, 6, 5, 3, 7, 1, 8, 4, 6, 2, 9, 5, 3, 7];
const KEPT = [1, 3, 5, 10, 12, 16];
const ORDER = [9, 9, 8, 8, 7, 7];

/** Four small pictures: everything, what a filter leaves, in order, on a chart */
function Pipeline({ say }: { say: (text: Text) => string }) {
  const steps: [string, Text, ReactNode][] = [
    ["items=[stocks]", "Start with a list", DOTS.map((_, i) => <circle key={i} cx={12 + (i % 5) * 19} cy={10 + Math.floor(i / 5) * 17} r={6} fill="var(--color-muted)" />)],
    ["FILTER", "Keep what fits", DOTS.map((_, i) => <circle key={i} cx={12 + (i % 5) * 19} cy={10 + Math.floor(i / 5) * 17} r={6} fill={KEPT.includes(i) ? "var(--color-accent)" : "var(--color-line)"} />)],
    ["SORT", "Put it in order", ORDER.slice(0, 4).map((v, i) => <g key={i}><circle cx={9} cy={10 + i * 17} r={6} fill="var(--color-accent)" /><rect x={22} y={6 + i * 17} width={74 - i * 15} height={8} rx={3} fill="var(--color-accent)" opacity={v ? 0.45 : 0} /></g>)],
    ["CHART", "Draw it", [[1, "M3 58L24 46L44 50L66 24L97 8"], [2, "M3 58L26 60L46 40L70 42L97 27"], [3, "M3 58L24 52L50 58L72 56L97 47"]].map(([c, d]) => <path key={c} d={d as string} fill="none" stroke={`var(--series-${c})`} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />)],
  ];
  return (
    <Box label={say("A script goes step by step: start with a list, filter it, sort it, draw it")}>
      <div className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-4">
        {steps.map(([code, name, picture], i) => (
          <div key={code} className="relative">
            <svg viewBox="0 0 100 72" className="w-full max-w-36">{picture}</svg>
            <p className="mt-2 font-mono text-xs font-semibold text-accent">{code}</p>
            <p className="text-sm">{say(name)}</p>
            {i < 3 && <span aria-hidden className={`absolute -right-4 top-[26%] text-lg text-muted ${i === 1 ? "max-sm:hidden" : ""}`}>›</span>}
          </div>
        ))}
      </div>
    </Box>
  );
}

const place = (n: number, x: number, y: number) => (
  <g key={n}><circle cx={x} cy={y} r={7.5} fill="var(--color-accent)" /><text x={x} y={y + 3.4} textAnchor="middle" fontSize={9.5} fontWeight={700} fill="var(--solid-panel)">{n}</text></g>
);

/** Both page layouts with the same numbers on the same parts */
function Layouts({ say }: { say: (text: Text) => string }) {
  const part = { fill: "var(--color-raised)", stroke: "var(--color-line)", rx: 3 };
  const chart = (d: string) => <path d={d} fill="none" stroke="var(--color-muted)" strokeWidth={1.5} strokeLinejoin="round" />;
  const names: Text[] = ["The market line", "Your lists", "The chart", "Company details", "Script and results", "Search, portfolio and settings"];
  return (
    <Box label={say("The parts of the page in both layouts")} note={(
      <ol className="grid grid-cols-1 gap-x-6 gap-y-1 text-ink sm:grid-cols-3">
        {names.map((n, i) => <li key={n}><span className="mr-2 inline-flex size-5 items-center justify-center rounded-full bg-accent text-xs font-bold text-[var(--solid-panel)]">{i + 1}</span>{say(n)}</li>)}
      </ol>
    )}>
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <p className="mb-1.5 text-sm font-semibold">{say("Market")}</p>
          <svg viewBox="0 0 240 150" className="w-full">
            <rect x={1} y={1} width={238} height={40} {...part} /><rect x={1} y={45} width={62} height={50} {...part} /><rect x={1} y={99} width={62} height={50} {...part} />
            <rect x={67} y={45} width={172} height={84} {...part} /><rect x={67} y={133} width={172} height={16} {...part} />
            {[18, 40, 71, 88, 130, 150, 178].map((x, i) => <circle key={x} cx={x} cy={[20, 27, 18, 28, 19, 27, 21][i]} r={4.5} fill="var(--color-muted)" opacity={0.6} />)}
            {chart("M78 115L100 98L120 105L145 78L170 88L200 62L228 70")}
            {[place(1, 108, 22), place(2, 32, 70), place(3, 153, 104), place(4, 32, 124), place(5, 153, 141), place(6, 222, 14)]}
          </svg>
        </div>
        <div>
          <p className="mb-1.5 text-sm font-semibold">{say("Classic")}</p>
          <svg viewBox="0 0 240 150" className="w-full">
            <rect x={1} y={1} width={238} height={18} {...part} /><rect x={1} y={23} width={14} height={126} {...part} /><rect x={19} y={23} width={152} height={106} {...part} /><rect x={19} y={133} width={152} height={16} {...part} />
            <rect x={175} y={23} width={64} height={70} {...part} /><rect x={175} y={97} width={64} height={52} {...part} />
            {chart("M28 112L50 90L68 98L92 62L116 74L140 42L164 52")}
            {[place(2, 207, 58), place(3, 95, 100), place(4, 207, 123), place(5, 95, 141), place(6, 222, 10)]}
          </svg>
        </div>
      </div>
    </Box>
  );
}

function Candles({ say }: { say: (text: Text) => string }) {
  const label = (x: number, y: number, text: Text, end = false) => <text x={x} y={y} fontSize={12} textAnchor={end ? "end" : "start"} fill="var(--color-ink)">{say(text)}</text>;
  const rise = "var(--color-up)", fall = "var(--color-down)";
  const ends = [[18, "Highest price"], [42, "Closing price"], [104, "Opening price"], [132, "Lowest price"]] as const;
  const fallEnds = [[18, "Highest price"], [42, "Opening price"], [104, "Closing price"], [132, "Lowest price"]] as const;
  return (
    <Box label={say("How to read a candle")}>
      <div className="mx-auto grid max-w-lg grid-cols-2 gap-4">
        {([["Rising", rise, ends, "none"], ["Falling", fall, fallEnds, fall]] as const).map(([name, c, marks, fill]) => (
          <div key={name}>
            <svg viewBox="0 0 190 146" className="w-full">
              <path d="M40 14V38M40 108V136" stroke={c} strokeWidth={2.5} /><rect x={24} y={38} width={32} height={70} rx={2} fill={fill} stroke={c} strokeWidth={2.5} />
              {marks.map(([y, text]) => <g key={text}><path d={`M${y === 18 || y === 132 ? 44 : 60} ${y}H84`} stroke="var(--color-muted)" strokeDasharray="2 3" />{label(90, y + 4, text)}</g>)}
            </svg>
            <p className="text-sm font-semibold" style={{ color: c }}>{say(name)}</p>
          </div>
        ))}
      </div>
    </Box>
  );
}

function MarketLine({ say }: { say: (text: Text) => string }) {
  const dots = [[8, 30], [15, 52], [24, 30], [31, 52], [33, 22], [42, 44], [57, 30], [60, 54], [68, 36], [79, 50], [90, 32]];
  return (
    <Box label={say("The market line: falling companies on the left, rising ones on the right")}>
      <div className="relative h-32">
        {dots.map(([x, y]) => <span key={x} className="absolute size-5 -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ left: `${x}%`, top: `${y}%`, background: x < 50 ? "var(--color-down)" : "var(--color-up)", opacity: 0.3 + Math.abs(x - 50) / 65 }} />)}
        <span className="absolute left-0 top-[74%] h-0.5 w-1/2 bg-down" /><span className="absolute left-1/2 top-[74%] h-0.5 w-1/2 bg-up" />
        <span className="absolute left-1/2 top-0 h-[74%] w-px bg-line" />
        <span className="absolute left-[64%] top-[70%] h-2.5 w-0.5 bg-ink" /><span className="absolute left-[64%] top-[82%] -translate-x-1/2 text-xs font-semibold">SBITOP</span>
        <span className="absolute left-1/2 top-[82%] -translate-x-1/2 text-xs text-muted">0%</span>
        <span className="absolute left-0 top-[82%] text-xs text-down">← {say("falling")}</span><span className="absolute right-0 top-[82%] text-xs text-up">{say("rising")} →</span>
      </div>
    </Box>
  );
}

const Arrow = ({ label }: { label: string }) => (
  <div className="flex items-center justify-center gap-2 py-1 text-center text-xs text-muted"><span aria-hidden className="text-base leading-none">↕</span>{label}</div>
);

/** The programs of the app, and what goes between them */
function Architecture({ say }: { say: (text: Text) => string }) {
  const part = (name: string, where: string, about: Text, inside?: ReactNode) => (
    <div className="rounded-lg border border-line bg-raised p-3">
      <p className="flex flex-wrap items-baseline justify-between gap-x-3"><span className="font-semibold">{name}</span><span className="font-mono text-xs text-muted">{where}</span></p>
      <p className="text-sm text-muted">{say(about)}</p>{inside}
    </div>
  );
  const small = (name: string, about: Text) => <div className="rounded-md border border-line bg-panel px-2.5 py-1.5"><p className="text-sm font-semibold">{name}</p><p className="text-xs text-muted">{say(about)}</p></div>;
  return (
    <Box label={say("The browser talks to the website, the website to the backend, and the backend to the database and the sources of prices")}>
      {part(say("Browser"), say("computer or phone"), "Shows and calculates", (
        <div className="mt-2 grid gap-2 sm:grid-cols-3">
          {small("React", "Page, chart and drawings")}{small("Web Worker + WASM", "Script engine")}{small("portfolio.ts", "Returns and gains")}
        </div>
      ))}
      <Arrow label="HTTP, JSON" />
      {part("Next.js", ":3000", "Sends the page, and passes on /api")}
      <Arrow label="/api/*" />
      {part("Express", "127.0.0.1:3001", "Downloads, cleans and saves")}
      <div className="grid gap-x-3 sm:grid-cols-2">
        <div><Arrow label="SQL" />{part("PostgreSQL", ":5432", "Prices, entries and settings")}</div>
        <div><Arrow label="HTTPS" />{part(say("Sources"), say("internet"), "Exchanges, Yahoo Finance and logos")}</div>
      </div>
    </Box>
  );
}

/** What each step of the script engine makes out of the one before */
function Engine({ say }: { say: (text: Text) => string }) {
  const steps: [Text, string, Text][] = [
    ["Read", "Program", "a tree of the script"], ["Check", "Plan", "what every word means, and what to load"], ["Load", "Market", "candles of every item"],
    ["Calculate", "Value", "one number for every candle"], ["Run the commands", "Response", "results, lines and notes"],
  ];
  return (
    <Box label={say("The five steps of the script engine")}>
      <ol className="grid gap-2 sm:grid-cols-5">
        {steps.map(([name, type, about], i) => (
          <li key={name} className="!mt-0 rounded-lg border border-line bg-raised p-2.5">
            <p className="text-sm font-semibold"><span className="mr-1.5 text-accent">{i + 1}</span>{say(name)}</p>
            <p className="mt-1 font-mono text-xs text-accent">→ {type}</p><p className="mt-0.5 text-xs text-muted">{say(about)}</p>
          </li>
        ))}
      </ol>
    </Box>
  );
}

/** A drawing that a Markdown file asks for with <!-- figure: name --> */
export default function Figure({ name, language }: { name: string; language: Language }) {
  const say = (text: Text) => t(text, undefined, language);
  if (name === "pipeline") return <Pipeline say={say} />;
  if (name === "layouts") return <Layouts say={say} />;
  if (name === "architecture") return <Architecture say={say} />;
  if (name === "engine") return <Engine say={say} />;
  if (name === "candles") return <Candles say={say} />;
  if (name === "market-line") return <MarketLine say={say} />;
  const panels = INDICATOR_FIGURES[name];
  if (!panels) throw new Error(`The documentation asks for an unknown drawing: ${name}`);
  const lines = panels.flatMap((p) => p.lines);
  return (
    <Box label={`${say("Example with invented prices")}: ${lines.map((l) => l.name || say("Price")).join(", ")}`} note={(
      <span className="flex flex-wrap gap-x-5 gap-y-1">
        {lines.map((l) => <span key={l.name} className="flex items-center gap-2"><span className={`w-4 rounded ${l.bars ? "h-2.5 opacity-55" : "h-0.5"}`} style={{ background: color(l.color) }} />{l.name ? <code>{l.name}</code> : say("Price")}</span>)}
        <span className="sm:ml-auto">{say("Invented prices")}</span>
      </span>
    )}>
      {panels.map((p, i) => <Plot key={i} panel={p} tall={panels.length === 1} />)}
    </Box>
  );
}
