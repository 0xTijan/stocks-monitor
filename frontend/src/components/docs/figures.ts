/** Invented prices and the indicators on them, only for the drawings of the documentation */

const ALL = 420;
export const SHOWN = 130;

// always the same "random" numbers
let seed = 11;
const noise = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647 - 0.5;
};

const closes: number[] = [];
for (let i = 0, drift = 0; i < ALL; i++) {
  drift = drift * 0.8 + noise() * (1.1 + Math.sin(i / 23) * 0.9);
  closes.push(100 + i * 0.03 + Math.sin(i / 17) * 7 + Math.sin(i / 7.3) * 1.8 + drift * 1.3);
}
const highs = closes.map((c, i) => Math.max(c, closes[i - 1] ?? c) + Math.abs(noise()) * 2);
const lows = closes.map((c, i) => Math.min(c, closes[i - 1] ?? c) - Math.abs(noise()) * 2);

const last = (values: number[], i: number, n: number) => values.slice(Math.max(0, i + 1 - n), i + 1);
const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;
const ma = (v: number[], n: number) => v.map((_, i) => mean(last(v, i, n)));
const smooth = (v: number[], weight: number) => {
  let value = v[0];
  return v.map((x) => (value += (x - value) * weight));
};
const ema = (v: number[], n: number) => smooth(v, 2 / (n + 1));
const wma = (v: number[], n: number) => v.map((_, i) => {
  const window = last(v, i, n);
  return window.reduce((s, x, k) => s + x * (k + 1), 0) / ((window.length * (window.length + 1)) / 2);
});
const deviation = (v: number[], n: number) => v.map((_, i) => {
  const window = last(v, i, n), m = mean(window);
  return Math.sqrt(mean(window.map((x) => (x - m) ** 2)));
});
const moves = closes.map((c, i) => c - (closes[i - 1] ?? c));
const rsi = (n: number) => {
  const up = smooth(moves.map((m) => Math.max(m, 0)), 1 / n), down = smooth(moves.map((m) => Math.max(-m, 0)), 1 / n);
  return up.map((u, i) => (u + down[i] === 0 ? 50 : (100 * u) / (u + down[i])));
};
const width = deviation(closes, 13).map((d, i) => d / ma(closes, 13)[i]);
const bbwp = width.map((w, i) => { const past = last(width, i, 252); return (past.filter((x) => x <= w).length / past.length) * 100; });
const line = ema(closes, 12).map((v, i) => v - ema(closes, 26)[i]);
const signal = ema(line, 9);
const k = ma(closes.map((c, i) => { const [h, l] = [Math.max(...last(highs, i, 14)), Math.min(...last(lows, i, 14))]; return ((c - l) / (h - l)) * 100; }), 3);
const range = highs.map((h, i) => Math.max(h, closes[i - 1] ?? h) - Math.min(lows[i], closes[i - 1] ?? lows[i]));
const middle = ma(closes, 20), spread = deviation(closes, 20);

export interface Line { name: string; values: number[]; color: "ink" | 1 | 2 | 3 | 4; bars?: boolean }
export interface Panel { lines: Line[]; scale?: [number, number]; guides?: number[] }

const recent = (values: number[]) => values.slice(-SHOWN);
const price: Line = { name: "", values: recent(closes), color: "ink" };
const own = (lines: [string, number[]][], percent = true): Panel[] => [
  { lines: [price] },
  { lines: lines.map(([name, v], i) => ({ name, values: recent(v), color: (i + 1) as 1 | 2 })), ...(percent ? { scale: [0, 100], guides: [80, 50, 20] } : {}) },
];

export const INDICATOR_FIGURES: Record<string, Panel[]> = {
  averages: [{ lines: [price, { name: "MA(20)", values: recent(ma(closes, 20)), color: 1 }, { name: "EMA(20)", values: recent(ema(closes, 20)), color: 2 }, { name: "WMA(20)", values: recent(wma(closes, 20)), color: 3 }] }],
  bollinger: [{ lines: [price, { name: "BBUP(20, 2)", values: recent(middle.map((m, i) => m + 2 * spread[i])), color: 2 }, { name: "BBMID(20, 2)", values: recent(middle), color: 1 }, { name: "BBLOW(20, 2)", values: recent(middle.map((m, i) => m - 2 * spread[i])), color: 2 }] }],
  rsi: own([["RSI(14)", rsi(14)], ["RSIMA(14, 14)", ma(rsi(14), 14)]]),
  macd: [{ lines: [price] }, { lines: [{ name: "MACDHIST(12, 26, 9)", values: recent(line.map((v, i) => v - signal[i])), color: 4, bars: true }, { name: "MACD(12, 26)", values: recent(line), color: 1 }, { name: "MACDSIGNAL(12, 26, 9)", values: recent(signal), color: 2 }], guides: [0] }],
  stochastic: own([["STOCHK(14, 3)", k], ["STOCHD(14, 3, 3)", ma(k, 3)]]),
  bbwp: own([["BBWP(13, 252)", bbwp], ["BBWPMA(13, 252, 5)", ma(bbwp, 5)]]),
  atr: own([["ATR(14)", smooth(range, 1 / 14)]], false),
};
