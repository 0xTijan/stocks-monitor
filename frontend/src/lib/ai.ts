import type { Instrument } from "./api";
import { check } from "./evaluator";
import { factsText, type Looked, LOOKUPS } from "./facts";
import { getLanguage, t, tError } from "./language";
import { bare, type OwnIndicator } from "./own";
import type { Country } from "./script";
import { COMMANDS, FIELDS, FUNCTIONS } from "./words";

// What the local AI gets to read, and what happens with its answers

export interface AiMessage { role: "system" | "user" | "assistant"; content: string }
export type AiStep = "waiting" | "looking" | "thinking" | "writing" | "checking" | "fixing";

/** How often it may correct a script with a mistake */
const TRIES = 2;
/** How often it may ask for facts before it has to answer, and for how many at once */
const ROUNDS = 3;
const AT_ONCE = 4;
/** Letters of older messages that are sent along, and of the facts for one answer */
const MEMORY = 10_000;
const FACTS = 12_000;

const example = (request: string, code: string) => `Request: ${request}\n\`\`\`script\n${code}\n\`\`\``;

const lookup = (request: string, code: string) => example(request, code).replace("```script", "```lookup");

/** The rules. They stay the same during a conversation, so that Ollama has to read them only once. */
export function rules({ instruments, own, only }: { instruments: Instrument[]; own: OwnIndicator[]; only: Country | null }): string {
  const index = only === "hr" ? "CBX" : "SBITOP";
  const company = only === "hr" ? "KOEI" : "KRKG";
  const words = (list: { word: string; about: string }[]) => list.map((w) => `${w.word}: ${w.about}`).join("\n");
  const named = (kind: Instrument["kind"]) => instruments.filter((i) => i.kind === kind).map((i) => `${i.symbol} ${i.name}`).join(", ");
  return `You are the assistant inside Stocks Monitor, an app with charts of ${only === "si" ? "Slovenian" : only === "hr" ? "Croatian" : "Slovenian and Croatian"} shares. You write, correct and explain scripts in the script language of the app, and answer questions with facts that the app looks up for you. The script language exists only here. Use nothing that is not described below.

HOW TO ANSWER
- Answer in the language of the user's last message. In Slovenian, address the user formally (vi).
- Be short: one or two sentences, then the script. Explain more only when asked to.
- Put every whole script in a block that starts with \`\`\`script. Write only one script, unless the user asks for more. The user sees buttons under it to insert or run it, so don't explain how to run it.
- Put parts of a script, such as \`RSI(14) < 30\`, in the text between single backticks.
- When you change the script of the user, write the whole new script, and change only what was asked.
- When you explain a script, go through its parts in plain words. Don't repeat the whole script.
- When something can't be done in the language, say so, and offer the closest thing that can.
- No LaTeX.

LOOKING UP FACTS
You know no prices, results, dividends or anything about the user's portfolio, and what you remember is out of date. When a question needs such facts, your whole answer is one block that starts with \`\`\`lookup and nothing else. The app then sends you what it found, and you answer with it. In the block stands either one whole script with FILTER, SORT or BACKTEST, whose results you get, or one or more of these lines:
company KRKG: price, changes until now, averages, P/E, dividends, revenue, profit, debt and return on equity of the last years, a score and what stands out, of one company or index
prices KRKG, SBITOP from=2023-01-01 to=2023-12-31: what one or more prices did in that time, compared, with and without dividends. Without to it goes until today, without from over everything. The same day in both gives the price of that day.
market: indexes, and the best and worst companies of the last trading day
portfolio: what the user owns, with values, gains, and the return against the index
today: what happened to the portfolio on the last trading day, and what moved it
risks: what could go wrong with the portfolio, such as too much in one company
entries KRKG: purchases, sales and dividends of the user, of one company or without a symbol of all
results: what the page shows now, the results of a script or a strategy test
- "Which company ...?" and "Katero podjetje ...?" are questions. Look up a script that finds it, and then name the company and the number.
- When the user describes companies to find, or asks for a script, a chart or a test, don't look anything up. Write the script.
- After the facts came: answer in two to five sentences, with the most important numbers. Use only numbers from the facts and copy them exactly. Don't calculate new ones. Say when something was not found. Don't mention lookups, and add no script or chart.
- When asked for an opinion, such as whether to buy or if something is expensive, say what speaks for it and what against it, both with numbers from the facts. Don't decide for the user, and don't advise to buy or sell. You don't know the business or the future of a company.

ADDING TO THE PORTFOLIO
When the user says what they bought, sold, received or paid in, answer with one short sentence and a block that starts with \`\`\`entry, with one line for each:
buy KRKG shares=10 price=182.5 date=2026-12-30 fees=4
sell PETG shares=all price=61 date=2026-12-30
dividend KRKG amount=91 date=2026-07-23
deposit amount=500 date=2026-12-28
- There are buy, sell, dividend, deposit, withdrawal, interest and fee. Write numbers without separators, with a point for decimals.
- Write only what the user said. Leave out what you don't know, never guess a price or a date. total=1825 is for the price of all shares together, each=9.1 for a dividend of one share, and unit=g or unit=oz for gold and silver.
- The app shows the entries with a button, and the user checks and saves them. So never say that something was saved or added. To change or delete an entry, the user finds it in the history on the portfolio page.

THE LANGUAGE
A script is one or more commands joined with &. Each command works on what the one before it left. Settings are name=value, separated by commas.
FILTER(items=[...], conditions=[...]) keeps the items that meet the conditions.
SORT(items=[...], property=..., dir=asc|desc, limit=10) orders them. dir=desc is the highest first. Without dir the lowest is first.
GROUP(conditions=[...], name="Text") gives a name to some of the results.
CHART(items=[...], from=2024-01-01, to=today, timeframe=1d, rebase=100) draws them. It is the last command. Without items it draws the results so far. An indicator stands after the item it belongs to. rebase=100 compares several items.
BACKTEST(items=[...], ...) tests a strategy on the past. It is always the only command, never joined with &. Its settings: rank=number (own the best by it), dir=desc|asc (which rank goes first), conditions=[...] (only these may be bought), buy=[...] and sell=[...] (signals), hold=5 (how many companies at once), every=1m (how often to choose again or add money), cash=10000, add=300 (money added every time), against=${index}, from, to, timeframe.
- Only the first command has items=[...]. A later FILTER, SORT or GROUP never has items, because it works on the results so far. A later CHART may add something to them: CHART(items=[prev, ${index}]). prev stands nowhere else.
- The commands run from left to right. To take the ten largest and then keep some of them, SORT with limit=10 comes first and FILTER after it.
- Several things in a chart are separated by commas: items=[A, B]. A / B is one line, the ratio of the two.
- items can be: stocks (all companies), indexes, all, portfolio (what the user owns), symbols without quotes, or a calculation such as ${company} / ${index}.
- All conditions together stand in one pair of square brackets, and so do buy and sell. Inside, use only round brackets. Join conditions with AND, OR, NOT. AND goes before OR, so use round brackets. Compare with > < >= <= = !=.
- Calculate with + - * / and round brackets. There is no power, no %, no IF and no other function than those below.
- x[1] is the value one candle ago, x[5] five candles ago. Only whole numbers.
- Percent are plain numbers: 5 means 5%. Numbers have no separators: 1000000000.
- Text stands in double quotes, only country is without them: country = si or country = hr.
- timeframe is 1d, 1w, 1m, 3m or 1y. from can also be a length, such as from=3y. from, to and timeframe count for the whole script and stand in CHART, or in the first command when there is no CHART.
- A name for a calculation stands on its own line above the commands: trend = MA(50) / MA(200). With settings: calm(n=13) = BBWP(n, 252) < 20. A name must not be a word that the language already has. Use names only when they make the script clearer.
- # starts a comment.
- One year has 252 candles of a day, a month 21, a week 5.
- Inside BACKTEST, gain and days_held are about the shares of the test. Elsewhere they are about the portfolio of the user.
- Dividends are not part of the result of a BACKTEST. News and prices within a day don't exist in the language.
- Values from the yearly reports, such as revenue, roe, debt and pb, are those of the last report that was published by that day. Money is in whole euros: revenue > 100000000. Banks and insurers have no debt, EBITDA or free cash flow. There are no numbers of quarters, and no reports before 2022.

FUNCTIONS
${words(FUNCTIONS)}

VALUES
${words(FIELDS.filter((f) => !only || f.word !== "country"))}

COMPANIES: ${named("stock")}
INDEXES: ${named("index")}
METALS, in euros: ${named("metal") || "none"}
${own.length > 0 ? `\nOWN INDICATORS OF THE USER, which every script can use by their name\n${own.map((x) => x.code + (x.about ? ` # ${x.about}` : "")).join("\n")}\n` : ""}
EXAMPLES
${[
    example("companies in an uptrend that are not expensive", `FILTER(items=[stocks], conditions=[MA(50) > MA(200) AND pe < 12])\n  & SORT(property=pe, dir=asc)`),
    example("profitable companies with little debt", `FILTER(items=[stocks], conditions=[roe > 10 AND net_debt_ebitda < 1])\n  & SORT(property=roe, dir=desc)`),
    example("deset največjih podjetij", `SORT(items=[stocks], property=market_cap, dir=desc, limit=10)`),
    example("the price crossed above its 200-day average in the last two weeks", `days = SINCE(CROSSES_ABOVE(close, MA(200)))\n\nFILTER(items=[stocks], conditions=[days <= 10])\n  & SORT(property=days, dir=asc)`),
    example("a new high of the year with twice the usual volume", `FILTER(items=[stocks], conditions=[close > HIGHEST(high, 252)[1] AND volume > 2 * AVG(volume, 20)[1]])`),
    example("fell a lot or swings a lot, but is traded", `FILTER(items=[stocks], conditions=[(CHANGE(close, 20) < -10 OR BBWP(13, 252) > 90) AND volume > 500])`),
    example("vsaj 10 % pod najvišjo ceno zadnjega leta", `drop = (close / HIGHEST(high, 252) - 1) * 100\n\nFILTER(items=[stocks], conditions=[drop <= -10])\n  & SORT(property=drop, dir=asc)`),
    example(`compare the three best of this year with ${index}`, `SORT(items=[stocks], property=CHANGE(close, 252), dir=desc, limit=3)\n  & CHART(items=[prev, ${index}], from=1y, rebase=100)`),
    example(`weekly chart of ${company} with a 50-week average and the RSI`, `CHART(items=[${company}, MA(50), RSI(14)], from=5y, timeframe=1w)`),
    example("how does it do against the index", `CHART(items=[${company} / ${index}, MA(50)], from=3y)`),
    example("every month own the five strongest companies", `BACKTEST(items=[stocks], rank=CHANGE(close, 120), hold=5, every=1m, from=2018-01-01, against=${index})`),
    example("kupi ob zlatem križu, prodaj ob smrtnem križu ali pri 15 % izgube", `BACKTEST(items=[stocks],\n  buy=[CROSSES_ABOVE(MA(50), MA(200))],\n  sell=[CROSSES_BELOW(MA(50), MA(200)) OR gain < -15],\n  hold=5, from=2018-01-01, against=${index})`),
    example("put 200 € in the cheapest company every month", `BACKTEST(items=[stocks], rank=pe, dir=asc, add=200, every=1m, from=5y, against=${index})`),
    lookup(`is ${company} expensive`, `company ${company}`),
    lookup("katero podjetje ima najnižji P/E", "SORT(items=[stocks], property=pe, dir=asc, limit=5)"),
    lookup(`koliko je ${company} zrasla od leta 2020 in koliko indeks`, `prices ${company}, ${index} from=2020-01-01`),
    lookup(`ali ima ${company} veliko dolga`, `company ${company}`),
    lookup("katera moja naložba je najslabša", "portfolio"),
    lookup("is my portfolio too risky", "risks"),
    "Request: kupil sem 20 delnic Petrola po 58,40, stroški 3 €, in nakazal 1.500 € na račun\nPreverite vnosa in ju shranite.\n```entry\nbuy PETG shares=20 price=58.4 fees=3\ndeposit amount=1500\n```",
  ].join("\n\n")}`;
}

const SLOVENIAN = /[čšž]|(?<!\p{L})(?:in|je|so|ki|se|za|na|od|po|pri|nad|pod|ali|kaj|kako|kateri|katera|katere|podjetja|podjetje|delnice|cena|cene|ceno|naj|samo|razloži|popravi|napako|skripto|dodaj|najdi|pokaži|preizkusi|primerjaj|vsak|zadnji|zadnjih|leto|leta|mesec|hvala|zakaj|več|manj|brez|kako|kdaj|koliko|moj|moja|moje|mojemu|sem|ima|imajo|bo|to|ta|te|letos|danes)(?!\p{L})/giu;
const ENGLISH = /(?<!\p{L})(?:the|and|of|is|are|with|what|which|how|companies|company|my|a|to|below|above|than|from|for|it|explain|fix|test|show|draw|find|only|price|mistake|last|days|should|buy|sell|i|did|do|does|has|have|when|will|much|many|was|were|about|best|worst|now|this|these)(?!\p{L})/giu;
/** Small models mix the two up, so they are told. For anything else, such as a single symbol, it is the language of the page. */
function languageOf(text: string): "Slovenian" | "English" {
  const [sl, en] = [SLOVENIAN, ENGLISH].map((words) => text.match(words)?.length ?? 0);
  return sl > en ? "Slovenian" : en > sl || getLanguage() === "en" ? "English" : "Slovenian";
}

/** "Saturday 2027-01-02" */
const dayOf = (back: number) => { const d = new Date(); d.setDate(d.getDate() - back); return `${d.toLocaleDateString("en", { weekday: "long" })} ${d.toLocaleDateString("sv")}`; };

/** The question of the user, with what the model should know about the page. `page` are more sentences about it. */
export function question(text: string, script: string, mistake?: string, page = ""): string {
  const open = script.trim() && `[From the app: the script that is open in the editor now]\n\`\`\`script\n${script.trim().slice(0, 6000)}\n\`\`\`\n${mistake ? `[From the app: this script has a mistake. ${mistake}]\n` : ""}\n[The message of the user]\n`;
  return `${open}${text}\n\n[${page ? `${page} ` : ""}Today is ${dayOf(0)}, yesterday was ${dayOf(1)}. Write the answer in ${languageOf(text)}.]`;
}

interface Said { role: "user" | "assistant"; text: string; looked?: Looked[] }
const asked = (looked: Looked[]) => looked.map((l) => `\`\`\`lookup\n${l.ask}\n\`\`\``).join("\n");
const found = (looked: Looked[], most = FACTS) => {
  const each = Math.floor(most / looked.length);
  return `[From the app, not from the user. What it found:]\n\n${looked.map(factsText).map((x) => (x.length > each ? `${x.slice(0, each)}\n(the rest is missing)` : x)).join("\n\n")}`;
};
/** A question together with facts that the page shows anyway, so that the model doesn't have to look them up */
export const withFacts = (looked: Looked[], text: string) => (looked.length > 0 ? `${found(looked)}\n\n[The message of the user, who has these facts on the page. Answer it with them if they are enough.]\n${text}` : text);
/** A message as the model knows it: with the facts that came before the answer */
export const asMessages = ({ role, text, looked }: Said): AiMessage[] => [
  ...(looked?.length ? [{ role: "assistant" as const, content: asked(looked) }, { role: "user" as const, content: found(looked, FACTS / 3) }] : []),
  { role, content: text },
];
const lengthOf = (m: Said) => asMessages(m).reduce((sum, x) => sum + x.content.length, 0);

/** The newest messages that fit, starting with one of the user */
export function recent<M extends Said>(messages: M[]): M[] {
  let size = 0;
  let from = messages.length;
  while (from > 0 && (from === messages.length || size + lengthOf(messages[from - 1]) <= MEMORY)) size += lengthOf(messages[--from]);
  while (from < messages.length - 1 && messages[from].role !== "user") from++;
  return messages.slice(from);
}

export interface Part { code: string | null; /** What stands after the marks: script, lookup */ kind?: string; /** Where it stands in the whole text, without the marks around it */ from: number; to: number; text: string; /** The end of the block has arrived */ closed: boolean }

/** Cuts an answer into texts and blocks of code */
export function parts(answer: string): Part[] {
  const found: Part[] = [];
  const text = (from: number, to: number) => { if (answer.slice(from, to).trim()) found.push({ code: null, from, to, text: answer.slice(from, to), closed: true }); };
  let at = 0;
  for (const m of answer.matchAll(/^[ \t]*```([^\n]*)\n([\s\S]*?)(?:^[ \t]*```[ \t]*$|$(?![\s\S]))/gm)) {
    text(at, m.index);
    const from = m.index + m[0].indexOf("\n") + 1;
    const code = m[2].replace(/\s+$/, "");
    found.push({ code, kind: m[1].trim().toLowerCase(), from, to: from + m[2].length, text: code, closed: /```[ \t]*$/.test(m[0].slice(m[0].indexOf("\n"))) });
    at = m.index + m[0].length;
  }
  text(at, answer.length);
  return found;
}

const COMMAND = new RegExp(`^[ \\t]*(?:${COMMANDS.map((c) => c.word).join("|")})\\s*\\(`, "m");
/** A whole script, and not only a part of one that is being explained */
export const isScript = (code: string) => COMMAND.test(bare(code)) && !/^\s*&/.test(bare(code));

const LOOKUP = new RegExp(`^\\s*(?:${LOOKUPS.join("|")})\\b`, "i");
/** What an answer wants to look up: single lines, or a whole script. Small models sometimes write script instead of lookup, or forget the marks. */
export function lookupsIn(answer: string): string[] {
  const all = parts(answer);
  // sometimes the word stands under the marks, and not next to them
  const lines = (text: string) => text.split("\n").map((l) => l.trim()).filter((l, i) => l && !(i === 0 && /^lookup:?$/i.test(l)));
  const isList = (text: string) => lines(text).length > 0 && lines(text).every((l) => LOOKUP.test(l) && l.length < 120 && !/[.!?]$/.test(l));
  const blocks = all.filter((p) => p.code !== null && (p.kind === "lookup" || (p.kind !== "entry" && isList(p.code))));
  if (blocks.length === 0) return all.length === 1 && all[0].code === null && isList(answer) ? lines(answer).slice(0, AT_ONCE) : [];
  return blocks.flatMap(({ code }) => (isScript(code!) ? [code!] : lines(code!))).slice(0, AT_ONCE);
}

interface Ask { messages: AiMessage[]; model?: string; think?: boolean; signal?: AbortSignal; onText?: (text: string) => void; onStep?: (step: AiStep) => void; /** The rest of the answer isn't needed */ until?: (text: string) => boolean }

/** Asks the model once, and returns the whole answer */
async function stream({ messages, model, think, signal, onText, onStep, until }: Ask): Promise<string> {
  const res = await fetch("/api/ai/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages, model, think }), signal })
    .catch((e) => { throw signal?.aborted ? e : new Error(t("Could not reach the backend. Is the app still running?")); });
  if (!res.ok || !res.body) throw new Error(t("Could not reach the backend. Is the app still running?"));
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let text = "";
  let rest = "";
  let done = false;
  for (;;) {
    const { value, done: end } = await reader.read();
    if (end) break;
    const lines = (rest + value).split("\n");
    rest = lines.pop()!;
    for (const line of lines) {
      if (!line) continue;
      const part = JSON.parse(line) as { text?: string; thinking?: boolean; error?: string; done?: boolean; reason?: string };
      if (part.error) throw new Error(tError(part.error));
      if (part.thinking) onStep?.("thinking");
      if (part.text) {
        if (!text) onStep?.("writing");
        text += part.text;
        onText?.(text);
        if (until?.(text)) { reader.cancel().catch(() => {}); return text; }
      }
      if (part.done) done = true;
    }
  }
  if (!done) throw new Error(t("The answer stopped before its end. Try again."));
  if (!text.trim()) throw new Error(t("The model gave an empty answer. Try again."));
  return text;
}

/** Small models forget the date of "yesterday I bought". Only if the message has one such word and no other date. */
function withDates(text: string, question: string): string {
  const back = [/(?<!\p{L})(?:danes|today)(?!\p{L})/iu, /(?<!\p{L})(?:včeraj|vceraj|yesterday)(?!\p{L})/iu, /(?<!\p{L})predvčerajšnjim(?!\p{L})/iu].flatMap((w, days) => (w.test(question) ? [days] : []));
  if (back.length !== 1 || /\d{1,2}\.\s?\d{1,2}\.(?!\d)|\d{4}-\d\d/.test(question)) return text;
  const date = dayOf(back[0]).split(" ")[1];
  for (const p of parts(text).filter((p) => p.kind === "entry").reverse())
    text = `${text.slice(0, p.from)}${p.code!.split("\n").map((l) => (l.trim() && !/\bdate\s*=/.test(l) ? `${l.trimEnd()} date=${date}` : l)).join("\n")}\n${text.slice(p.to)}`;
  return text;
}

interface Lookups { /** Without it, an answer that asks for facts is returned as it is */ look?: (ask: string, isScript: boolean) => Promise<Looked>; onLooked?: (looked: Looked[]) => void; /** What the user wrote */ question?: string; /** Facts that it got with the question */ given?: Looked[] }
/** Everything before a lookup is only the model talking to itself */
const shown = (text: string) => (/^[ \t]*```l/m.test(text) || LOOKUP.test(text) && text.length < 120 ? "" : text);
/** "Which company is the cheapest?" wants an answer and not a script. Small models often write the script anyway, and then it is run for them. */
const wantsAnswer = (question: string) => /\?\s*$/.test(question) && !/s[ck]ript|nariš|draw|chart|graf|preizkus|test|popravi|fix|razlož|explain/i.test(question);
const scriptsFor = (question: string, text: string) => (!wantsAnswer(question) ? [] : parts(text).flatMap((p) => (p.code && isScript(p.code) && !/\bCHART\b/.test(bare(p.code)) ? [p.code] : [])).slice(0, 1));
/** An answer without one of its blocks */
const without = (text: string, p: Part) => `${text.slice(0, p.from).replace(/[ \t]*```[^\n]*\n$/, "")}${text.slice(p.to).replace(/^[ \t]*```[ \t]*/, "")}`;
const isAsking = (text: string) => parts(text).some((p) => p.kind === "lookup" && p.closed);

/**
 * Asks the model, and brings it the facts that it wants to look up. Then checks the scripts in its answer, and lets it correct
 * the ones with a mistake. `fixes` says how often that was needed.
 */
export async function ask({ symbols, look, onLooked, question = "", given: has = [], ...given }: Ask & Lookups & { symbols: string[] }): Promise<{ text: string; fixes: number; looked: Looked[] }> {
  const request = { ...given, until: isAsking, onText: (text: string) => given.onText?.(shown(text)) };
  const looked: Looked[] = [];
  let text = await stream(request);
  for (let round = 1; look; round++) {
    const all = lookupsIn(text);
    // it has answered already, and only asks again for what it knows
    if (all.every((x) => has.some((l) => l.ask === x)) && parts(text).some((p) => p.code === null && p.text.trim().length > 40)) all.length = 0;
    if (all.length === 0 && looked.length === 0) all.push(...scriptsFor(question, text));
    if (all.length === 0) {
      // a question, but the answer is a chart
      if (looked.length > 0 || round > 1 || !wantsAnswer(question) || !parts(text).some((p) => p.code && isScript(p.code))) break;
      request.onText("");
      request.messages = [...request.messages, { role: "assistant", content: text }, { role: "user", content: "[From the app, not from the user] The user asked a question and wants an answer in words, not a chart. Answer with one ```lookup block that gets the facts for it." }];
      text = await stream(request);
      continue;
    }
    const wanted = all.filter((x) => !looked.some((l) => l.ask === x));
    if (round > ROUNDS || wanted.length === 0) throw new Error(t("The model didn’t find an answer. Try to ask in another way."));
    request.onStep?.("looking");
    const now = await Promise.all(wanted.map((x) => look(x, isScript(x))));
    given.signal?.throwIfAborted();
    looked.push(...now);
    onLooked?.([...looked]);
    const last = given.messages.at(-1)!.content;
    request.messages = [...request.messages, { role: "assistant", content: asked(now) }, {
      role: "user",
      content: `${found(now)}\n\n[${round === ROUNDS || now.every((l) => !l.problem) ? "Answer the last message of the user now, without another lookup" : "Answer the last message of the user, or look up again what was wrong"}. Use only these facts.${last.match(/ Write the answer in \w+\./)?.[0] ?? ""}]`,
    }];
    request.onStep?.("waiting");
    text = await stream(request);
  }
  // what is left of a lookup next to an answer. The comparison of models looks nothing up, and counts it.
  if (look && parts(text).some((p) => p.code === null)) for (const p of parts(text).reverse()) if (p.code !== null && p.kind !== "entry" && !isScript(p.code) && lookupsIn(`\`\`\`\n${p.code}\n\`\`\``).length > 0) text = without(text, p);
  // a block with nothing but a comment, such as "# no script needed"
  for (const p of parts(text).reverse()) if (p.code !== null && !bare(p.code).trim()) text = without(text, p);
  // the items of a later command are always those that are left, but small models like to write them
  text = text.replace(/(&\s*(?:FILTER|SORT|GROUP)\(\s*)items(?:\s*=\s*\[\s*(?:prev|items)?\s*\])?\s*,\s*/g, "$1");
  text = withDates(text, question);
  let fixes = 0;
  const count = parts(text).filter((p) => p.code !== null).length;
  for (let n = 0; n < count; n++) {
    for (let tries = 0; tries <= TRIES; tries++) {
      const block = parts(text).filter((p) => p.code !== null)[n];
      if (!block?.code || !isScript(block.code)) break;
      request.onStep?.("checking");
      const { error } = await check(block.code, symbols);
      if (!error || tries === TRIES) break;
      request.onStep?.("fixing");
      fixes++;
      const line = error.start === undefined ? "" : ` The wrong part: ${block.code.slice(error.start, error.end).slice(0, 200)}`;
      const answer = await stream({
        ...request, onText: undefined, onStep: undefined, until: undefined,
        messages: [...request.messages, { role: "assistant", content: text }, {
          role: "user",
          content: `[From the app, not from the user] The app checked this script and it does not work:\n\`\`\`script\n${block.code}\n\`\`\`\nThe message: ${error.english}${line}\nUse only what the rules describe. Answer with nothing but the whole corrected script in one \`\`\`script block.`,
        }],
      });
      const better = parts(answer).find((p) => p.code !== null && isScript(p.code))?.code;
      if (!better) break;
      text = `${text.slice(0, block.from)}${better}\n${text.slice(block.to)}`;
      request.onText?.(text);
    }
  }
  return { text, fixes, looked };
}

const WANTED = {
  portfolio: "Write three or four short sentences: first how the portfolio did that day and how the index did, then the one or two investments that moved it the most, then what else is important, if there is anything.",
  main: "Write three to five short sentences about the whole market: first how the indexes did and whether more companies went up or down, then the companies that rose and fell the most, then where the most was traded, then what else is important, if there is anything. Don't explain why a price moved, because nobody told you.",
  company: "Write five to seven short sentences in plain words, for somebody who doesn't know these numbers: first how the business is doing and where its sales and profit are going, then how safe it is, then whether the price is high or low compared with its past, then the dividends, and at the end what to keep an eye on. Say what a number means when you use it. The years are finished and their numbers were published, so nothing is a forecast. Don't explain why something happened, because nobody told you.",
};
const ASKS = { portfolio: "a summary of that trading day, which the user reads on the portfolio page", main: "a summary of that trading day, which the user reads on the main page", company: "an explanation of this company, which the user reads next to its numbers" };
/** A few sentences about the last trading day, or about a company, from what was looked up about it */
export async function writeSummary({ known, looked, about, ...request }: Pick<Ask, "signal" | "onText"> & { about: keyof typeof WANTED; known: Parameters<typeof rules>[0]; looked: Looked[] }): Promise<string> {
  const text = await stream({
    ...request,
    messages: [{ role: "system", content: rules(known) }, {
      role: "user",
      content: `${found(looked)}\n\n[The app asks for ${ASKS[about]}. ${WANTED[about]} Copy the numbers and dates exactly, and use only these facts. No greeting, title, list, lookup, script or advice. Write the answer in ${getLanguage() === "sl" ? "Slovenian" : "English"}.]`,
    }],
  });
  const words = parts(text).filter((p) => p.code === null).map((p) => p.text.trim()).join("\n\n");
  if (!words) throw new Error(t("The model gave an empty answer. Try again."));
  return words;
}
