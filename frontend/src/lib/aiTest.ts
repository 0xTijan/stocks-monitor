import type { Instrument } from "./api";
import { ask, lookupsIn, parts, isScript, rules, question } from "./ai";
import { check, evaluate } from "./evaluator";
import type { Position } from "./portfolio";
import type { Country } from "./script";
import type { Response } from "@/types/types";

// Compares models: each one answers the same requests, and its scripts have to find the same as ours

interface Question { request: string; /** Ours */ code?: string; /** For a question about facts, or an entry: what has to be looked up or written */ looks?: RegExp; /** Open in the editor while it is asked */ editor?: string }

/** {index} and {company} depend on the country that is shown */
const QUESTIONS: Question[] = [
  { request: "Companies with an RSI below 40, lowest first", code: "FILTER(items=[stocks], conditions=[RSI(14) < 40]) & SORT(property=RSI(14), dir=asc)" },
  { request: "Which companies have a dividend yield above 4%?", code: "FILTER(items=[stocks], conditions=[dividend_yield > 4])" },
  { request: "The five companies that gained the most in the last 20 days", code: "SORT(items=[stocks], property=CHANGE(close, 20), dir=desc, limit=5)" },
  { request: "Price above the 200-day average and P/E under 12", code: "FILTER(items=[stocks], conditions=[close > MA(200) AND pe < 12])" },
  { request: "Companies worth more than one billion euros", code: "FILTER(items=[stocks], conditions=[market_cap > 1000000000])" },
  { request: "Companies less than 5% below their highest price of the last 252 days", code: "FILTER(items=[stocks], conditions=[close > HIGHEST(high, 252) * 0.95])" },
  { request: "The close was higher than the day before on at least 7 of the last 10 days", code: "FILTER(items=[stocks], conditions=[COUNT(close > close[1], 10) >= 7])" },
  { request: "The 50-day average crossed above the 200-day average in the last 60 days", code: "FILTER(items=[stocks], conditions=[SINCE(CROSSES_ABOVE(MA(50), MA(200))) <= 60])" },
  { request: "RSI either under 35 or over 65, and a P/E below 15", code: "FILTER(items=[stocks], conditions=[(RSI(14) < 35 OR RSI(14) > 65) AND pe < 15])" },
  { request: "The ten largest companies, and of those only the ones whose price is below the 50-day average", code: "SORT(items=[stocks], property=market_cap, dir=desc, limit=10) & FILTER(conditions=[close < MA(50)])" },
  { request: "Draw {company} with its 50-day and 200-day averages since the start of 2023", code: "CHART(items=[{company}, MA(50), MA(200)], from=2023-01-01)" },
  { request: "Chart {company} divided by {index} with weekly candles since 2020", code: "CHART(items=[{company} / {index}], from=2020-01-01, timeframe=1w)" },
  { request: "Test this: every month own the 3 companies with the highest RSI, since 2019, compared with {index}", code: "BACKTEST(items=[stocks], rank=RSI(14), hold=3, every=1m, from=2019-01-01, against={index})" },
  { request: "Also keep only those with a P/E below 15", editor: "FILTER(items=[stocks], conditions=[MA(50) > MA(200)])\n  & SORT(property=market_cap, dir=desc)", code: "FILTER(items=[stocks], conditions=[MA(50) > MA(200) AND pe < 15]) & SORT(property=market_cap, dir=desc)" },
  { request: "Fix the mistake", editor: "FILTER(items=[stocks], conditions=[dividend_yeld > 3 AND close > MA(100)]", code: "FILTER(items=[stocks], conditions=[dividend_yield > 3 AND close > MA(100)])" },
  { request: "Podjetja z RSI nad 55, od najvišjega navzdol", code: "FILTER(items=[stocks], conditions=[RSI(14) > 55]) & SORT(property=RSI(14), dir=desc)" },
  { request: "Katera podjetja imajo P/E pod 10 in dividendni donos nad 3 %?", code: "FILTER(items=[stocks], conditions=[pe < 10 AND dividend_yield > 3])" },
  { request: "Pet najcenejših podjetij po P/E", code: "SORT(items=[stocks], property=pe, dir=asc, limit=5)" },
  { request: "Cena je pod 50-dnevnim povprečjem, to pa je nad 200-dnevnim", code: "FILTER(items=[stocks], conditions=[close < MA(50) AND MA(50) > MA(200)])" },
  { request: "Podjetja, ki so v zadnjih 20 dneh padla za več kot 3 %", code: "FILTER(items=[stocks], conditions=[CHANGE(close, 20) < -3])" },
  { request: "Današnji promet v številu delnic je vsaj dvakrat večji od povprečja zadnjih 20 dni", code: "FILTER(items=[stocks], conditions=[volume >= 2 * AVG(volume, 20)])" },
  { request: "Podjetja, ki so več kot 10 % nad najnižjo ceno zadnjih 252 dni", code: "FILTER(items=[stocks], conditions=[close > LOWEST(low, 252) * 1.1])" },
  { request: "Mirna podjetja: BBWP pod 30, najbolj mirna najprej", code: "FILTER(items=[stocks], conditions=[BBWP(13, 252) < 30]) & SORT(property=BBWP(13, 252), dir=asc)" },
  { request: "Kaj od tega, kar imam v portfelju, ima RSI pod 60?", code: "FILTER(items=[portfolio], conditions=[RSI(14) < 60])" },
  { request: "Nariši {company} in {index} od začetka leta 2022, oba naj začneta pri 100", code: "CHART(items=[{company}, {index}], from=2022-01-01, rebase=100)" },
  { request: "Nariši zlato od leta 2021 s tedenskimi svečami in povprečjem 20 tednov", code: "CHART(items=[GOLD, MA(20)], from=2021-01-01, timeframe=1w)" },
  { request: "Preizkusi: vsak mesec vložim 300 € v podjetje z najnižjim RSI, od leta 2021, primerjaj z {index}", code: "BACKTEST(items=[stocks], rank=RSI(14), dir=asc, add=300, every=1m, from=2021-01-01, against={index})" },
  { request: "Preizkusi strategijo od 2018: kupi, ko cena preseže 200-dnevno povprečje, prodaj, ko pade pod njega. Največ 5 podjetij, primerjaj z {index}.", code: "BACKTEST(items=[stocks], buy=[CROSSES_ABOVE(close, MA(200))], sell=[CROSSES_BELOW(close, MA(200))], hold=5, from=2018-01-01, against={index})" },
  { request: "Namesto RSI uporabi spremembo zadnjih 60 dni, nad 5 %", editor: "FILTER(items=[stocks], conditions=[RSI(14) > 50])", code: "FILTER(items=[stocks], conditions=[CHANGE(close, 60) > 5])" },
  { request: "Popravi napako", editor: "SORT(items=[stocks], property=MA(50) / MA(200, dir=desc, limit=5)", code: "SORT(items=[stocks], property=MA(50) / MA(200), dir=desc, limit=5)" },
  { request: "Companies with a return on equity above 15% and a P/B below 2", code: "FILTER(items=[stocks], conditions=[roe > 15 AND pb < 2])" },
  { request: "The five companies with the highest revenue", code: "SORT(items=[stocks], property=revenue, dir=desc, limit=5)" },
  { request: "Podjetja, ki jim je čisti dobiček v zadnjem letu zrasel za več kot 10 %", code: "FILTER(items=[stocks], conditions=[profit_growth > 10])" },
  { request: "Podjetja, ki izplačajo manj kot polovico dobička in imajo dividendni donos nad 2 %", code: "FILTER(items=[stocks], conditions=[payout < 50 AND dividend_yield > 2])" },
  { request: "How much debt does {company} have?", looks: /company {company}/ },
  { request: "How has {company} done this year?", looks: /company {company}|prices {company}.*from=/ },
  { request: "What was the price of GOLD on 3 March 2025?", looks: /prices GOLD.*from=2025-03-03/ },
  { request: "What happened on the market on the last trading day?", looks: /market/ },
  { request: "When did I buy {company}, and for how much?", looks: /entries {company}/ },
  { request: "What do the results on the page tell me?", looks: /results/ },
  { request: "Kaj govori za nakup delnic {company} in kaj proti?", looks: /company {company}/ },
  { request: "Kako gre mojemu portfelju v primerjavi z indeksom?", looks: /portfolio/ },
  { request: "Katero podjetje ima najvišji dividendni donos in kolikšen je?", looks: /SORT[\s\S]*dividend_yield/ },
  { request: "Koliko sta od začetka leta 2023 zrasla {company} in {index}?", looks: /prices (?={company}|{index}).*from=2023-01-01/ },
  { request: "Je {company} v tem letu izplačala dividendo?", looks: /company {company}/ },
  { request: "What are the biggest risks in my portfolio?", looks: /risks/ },
  { request: "I got 84 € of dividends from {company} on 5 May 2026", looks: /dividend {company} (?=.*amount=84\b)(?=.*date=2026-05-05)/ },
  { request: "Danes sem kupil 12 delnic {company} po 205,50 €, stroški so bili 3 €", looks: /buy {company} (?=.*shares=12\b)(?=.*price=205\.50?\b)(?=.*fees=3\b)/ },
];
export const QUESTION_COUNT = QUESTIONS.length;

/** With only today, two different screens could find the same by chance */
const DAYS = [undefined, "2025-11-14", "2024-06-28", "2022-10-03"];

/** What a script finds, in a form that can be compared */
function findings({ backtest, charts, matching_items }: Response, sorted: boolean): string {
  if (backtest) return `${Math.round(backtest.values.at(-1) ?? 0)} ${backtest.trades.length} ${backtest.dates[0]} ${backtest.against.symbol}`;
  if (charts?.length) {
    // the same lines, in any order
    return charts.map((c) => [c.item, c.data.length, c.data.at(-1)?.date, c.data.at(-1)?.value.map((v) => v.toPrecision(5)).join()].join(" ")).sort().join("; ");
  }
  const names = (matching_items ?? []).map(({ item }) => ("Stock" in item ? item.Stock.symbol : "Index" in item ? item.Index.symbol : item.Derived.id));
  return (sorted ? names : names.sort()).join(" ");
}

async function isRight(code: string, ours: string, portfolio: Position[]): Promise<boolean> {
  const sorted = /\bSORT\b/.test(ours);
  for (const day of /\b(CHART|BACKTEST)\b/.test(ours) ? [undefined] : DAYS) {
    const [a, b] = await Promise.all([ours, code].map((script) => evaluate(script, portfolio, undefined, day)));
    if (findings(a, sorted) !== findings(b, sorted)) return false;
  }
  return true;
}

export interface Answer { request: string; /** What the model wrote */ code: string | null; /** It is a question about facts, and this is what the model wanted to look up */ isLookup: boolean; works: boolean; right: boolean; fixes: number; seconds: number; error?: string }

/** Goes through all the questions. Without a mistake of the connection, every one of them gets an answer. */
export async function testModel({ model, think, instruments, only, signal, onAnswer }: {
  model: string; think: boolean; instruments: Instrument[]; only: Country | null; signal: AbortSignal; onAnswer: (a: Answer) => void;
}) {
  const symbols = instruments.map((i) => i.symbol);
  // as in the chat, but without indicators of the user, so that everybody gets the same
  const system = rules({ instruments, own: [], only });
  const fill = (text: string) => text.replaceAll("{index}", only === "hr" ? "CBX" : "SBITOP").replaceAll("{company}", only === "hr" ? "KOEI" : "KRKG");
  const portfolio = instruments.filter((i) => i.kind === "stock").slice(0, 6).map((i): Position => ({ symbol: i.symbol, owned: 10, average_price: 10, gain: 0, share: 15, days_held: 100 }));
  for (const { request, code: ours, looks, editor = "" } of QUESTIONS) {
    const start = Date.now();
    const answer: Answer = { request: fill(request), code: null, isLookup: !!looks, works: false, right: false, fixes: 0, seconds: 0 };
    try {
      const mistake = editor && (await mistakeIn(editor, symbols));
      const { text, fixes } = await ask({ messages: [{ role: "system", content: system }, { role: "user", content: question(answer.request, editor, mistake, "The chart shows LKPG. The results of a script are on the page.".replace("LKPG", symbols[0])) }], model, think, signal, symbols });
      answer.fixes = fixes;
      answer.seconds = (Date.now() - start) / 1000;
      if (looks) {
        // a script for a question is run too, see ask()
        answer.code = lookupsIn(text).join("\n") || parts(text).find((p) => p.kind === "entry")?.code || parts(text).find((p) => p.code !== null && isScript(p.code))?.code || null;
        answer.works = answer.code !== null;
        answer.right = new RegExp(fill(looks.source), "i").test(answer.code ?? "");
      } else answer.code = parts(text).find((p) => p.code !== null && isScript(p.code))?.code ?? null;
      if (answer.code && ours) {
        answer.works = !(await mistakeIn(answer.code, symbols));
        answer.right = answer.works && (await isRight(answer.code, fill(ours), portfolio).catch(() => answer.works = false));
      }
    } catch (e) {
      if (signal.aborted) return;
      answer.error = e instanceof Error ? e.message : String(e);
      answer.seconds = (Date.now() - start) / 1000;
    }
    onAnswer(answer);
    if (answer.error) return; // the next one would fail too
  }
}

async function mistakeIn(code: string, symbols: string[]) {
  return (await check(code, symbols)).error?.english;
}
