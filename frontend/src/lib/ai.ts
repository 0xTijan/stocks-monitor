import type { Instrument } from "./api";
import { check } from "./evaluator";
import { t, tError } from "./language";
import { bare, type OwnIndicator } from "./own";
import type { Country } from "./script";
import { COMMANDS, FIELDS, FUNCTIONS } from "./words";

// What the local AI gets to read, and what happens with its answers

export interface AiMessage { role: "system" | "user" | "assistant"; content: string }
export type AiStep = "waiting" | "thinking" | "writing" | "checking" | "fixing";

/** How often it may correct a script with a mistake */
const TRIES = 2;
/** Letters of older messages that are sent along. The guide below has about as many. */
const MEMORY = 16_000;

const example = (request: string, code: string) => `Request: ${request}\n\`\`\`script\n${code}\n\`\`\``;

/** The rules. They stay the same during a conversation, so that Ollama has to read them only once. */
export function rules({ instruments, own, only }: { instruments: Instrument[]; own: OwnIndicator[]; only: Country | null }): string {
  const index = only === "hr" ? "CBX" : "SBITOP";
  const company = only === "hr" ? "KOEI" : "KRKG";
  const words = (list: { word: string; about: string }[]) => list.map((w) => `${w.word}: ${w.about}`).join("\n");
  const named = (kind: Instrument["kind"]) => instruments.filter((i) => i.kind === kind).map((i) => `${i.symbol} ${i.name}`).join(", ");
  return `You are the assistant inside Stocks Monitor, an app with charts of ${only === "si" ? "Slovenian" : only === "hr" ? "Croatian" : "Slovenian and Croatian"} shares. You write, correct and explain scripts in the script language of the app. This language exists only here. Use nothing that is not described below.

HOW TO ANSWER
- Answer in the language of the user's last message. In Slovenian, address the user formally (vi).
- Be short: one or two sentences, then the script. Explain more only when asked to.
- Put every whole script in a block that starts with \`\`\`script. Write only one script, unless the user asks for more. The user sees buttons under it to insert or run it, so don't explain how to run it.
- Put parts of a script, such as \`RSI(14) < 30\`, in the text between single backticks.
- When you change the script of the user, write the whole new script, and change only what was asked.
- When you explain a script, go through its parts in plain words. Don't repeat the whole script.
- You cannot see prices, results, news or the portfolio. Never invent numbers or facts about companies. When you are asked for facts, write a script that finds the answer.
- When something can't be done in the language, say so, and offer the closest thing that can.
- Don't advise to buy or sell. No LaTeX.

THE LANGUAGE
A script is one or more commands joined with &. Each command works on what the one before it left. Settings are name=value, separated by commas.
FILTER(items=[...], conditions=[...]) keeps the items that meet the conditions.
SORT(items=[...], property=..., dir=asc|desc, limit=10) orders them. dir=desc is the highest first. Without dir the lowest is first.
GROUP(conditions=[...], name="Text") gives a name to some of the results.
CHART(items=[...], from=2024-01-01, to=today, timeframe=1d, rebase=100) draws them. It is the last command. Without items it draws the results so far. An indicator stands after the item it belongs to. rebase=100 compares several items.
BACKTEST(items=[...], ...) tests a strategy on the past. It is always the only command, never joined with &. Its settings: rank=number (own the best by it), dir=desc|asc (which rank goes first), conditions=[...] (only these may be bought), buy=[...] and sell=[...] (signals), hold=5 (how many companies at once), every=1m (how often to choose again or add money), cash=10000, add=300 (money added every time), against=${index}, from, to, timeframe.
- Only the first command has items=[...]. A later FILTER, SORT or GROUP never has items, because it works on the results so far. A later CHART may add something to them: CHART(items=[prev, ${index}]). prev stands nowhere else.
- items can be: stocks (all companies), indexes, all, portfolio (what the user owns), symbols without quotes, or a calculation such as ${company} / ${index}.
- conditions and buy and sell stand in square brackets. Join conditions with AND, OR, NOT. AND goes before OR, so use round brackets. Compare with > < >= <= = !=.
- Calculate with + - * / and round brackets. There is no power, no %, no IF and no other function than those below.
- x[1] is the value one candle ago, x[5] five candles ago. Only whole numbers.
- Percent are plain numbers: 5 means 5%. Numbers have no separators: 1000000000.
- Text stands in double quotes, only country is without them: country = si or country = hr.
- timeframe is 1d, 1w, 1m, 3m or 1y. from can also be a length, such as from=3y. from, to and timeframe count for the whole script and stand in CHART, or in the first command when there is no CHART.
- A name for a calculation stands on its own line above the commands: trend = MA(50) / MA(200). With settings: calm(n=13) = BBWP(n, 252) < 20. A name must not be a word that the language already has. Use names only when they make the script clearer.
- # starts a comment.
- One year has 252 candles of a day, a month 21, a week 5.
- Inside BACKTEST, gain and days_held are about the shares of the test. Elsewhere they are about the portfolio of the user.
- Dividends are not part of the result of a BACKTEST. Debt, revenue, news and prices within a day don't exist in the app.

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
    example("deset največjih podjetij", `SORT(items=[stocks], property=market_cap, dir=desc, limit=10)`),
    example("the price crossed above its 200-day average in the last two weeks", `days = SINCE(CROSSES_ABOVE(close, MA(200)))\n\nFILTER(items=[stocks], conditions=[days <= 10])\n  & SORT(property=days, dir=asc)`),
    example("a new high of the year with twice the usual volume", `FILTER(items=[stocks], conditions=[close > HIGHEST(high, 252)[1] AND volume > 2 * AVG(volume, 20)[1]])`),
    example("vsaj 10 % pod najvišjo ceno zadnjega leta", `drop = (close / HIGHEST(high, 252) - 1) * 100\n\nFILTER(items=[stocks], conditions=[drop <= -10])\n  & SORT(property=drop, dir=asc)`),
    example(`compare the three best of this year with ${index}`, `SORT(items=[stocks], property=CHANGE(close, 252), dir=desc, limit=3)\n  & CHART(items=[prev, ${index}], from=1y, rebase=100)`),
    example(`weekly chart of ${company} with a 50-week average and the RSI`, `CHART(items=[${company}, MA(50), RSI(14)], from=5y, timeframe=1w)`),
    example("how does it do against the index", `CHART(items=[${company} / ${index}, MA(50)], from=3y)`),
    example("every month own the five strongest companies", `BACKTEST(items=[stocks], rank=CHANGE(close, 120), hold=5, every=1m, from=2018-01-01, against=${index})`),
    example("kupi ob zlatem križu, prodaj ob smrtnem križu ali pri 15 % izgube", `BACKTEST(items=[stocks],\n  buy=[CROSSES_ABOVE(MA(50), MA(200))],\n  sell=[CROSSES_BELOW(MA(50), MA(200)) OR gain < -15],\n  hold=5, from=2018-01-01, against=${index})`),
    example("put 200 € in the cheapest company every month", `BACKTEST(items=[stocks], rank=pe, dir=asc, add=200, every=1m, from=5y, against=${index})`),
  ].join("\n\n")}`;
}

const SLOVENIAN = /[čšž]|(?<!\p{L})(?:in|je|so|ki|se|za|na|od|po|pri|nad|pod|ali|kaj|kako|kateri|katera|katere|podjetja|podjetje|delnice|cena|cene|ceno|naj|samo|razloži|popravi|napako|skripto|dodaj|najdi|pokaži|preizkusi|primerjaj|vsak|zadnji|zadnjih|leto|leta|mesec|hvala|zakaj|več|manj|brez)(?!\p{L})/giu;
const ENGLISH = /(?<!\p{L})(?:the|and|of|is|are|with|what|which|how|companies|company|my|a|to|below|above|than|from|for|it|explain|fix|test|show|draw|find|only|price|mistake|last|days)(?!\p{L})/giu;
/** Small models mix the two up, so they are told. Null for anything else, such as a single symbol. */
function languageOf(text: string): "Slovenian" | "English" | null {
  const [sl, en] = [SLOVENIAN, ENGLISH].map((words) => text.match(words)?.length ?? 0);
  return sl > en ? "Slovenian" : en > sl ? "English" : null;
}

/** The question of the user, with what the model should know about the page */
export function question(text: string, script: string, mistake?: string): string {
  const language = languageOf(text);
  const open = script.trim() && `[From the app: the script that is open in the editor now]\n\`\`\`script\n${script.trim().slice(0, 6000)}\n\`\`\`\n${mistake ? `[From the app: this script has a mistake. ${mistake}]\n` : ""}\n[The message of the user]\n`;
  return `${open}${text}${language ? `\n\n[Write the answer in ${language}]` : ""}`;
}

/** The newest messages that fit, starting with one of the user */
export function recent<M extends { role: string; text: string }>(messages: M[]): M[] {
  let size = 0;
  let from = messages.length;
  while (from > 0 && (from === messages.length || size + messages[from - 1].text.length <= MEMORY)) size += messages[--from].text.length;
  while (from < messages.length - 1 && messages[from].role !== "user") from++;
  return messages.slice(from);
}

export interface Part { code: string | null; /** Where it stands in the whole text, without the marks around it */ from: number; to: number; text: string; /** The end of the block has arrived */ closed: boolean }

/** Cuts an answer into texts and blocks of code */
export function parts(answer: string): Part[] {
  const found: Part[] = [];
  const text = (from: number, to: number) => { if (answer.slice(from, to).trim()) found.push({ code: null, from, to, text: answer.slice(from, to), closed: true }); };
  let at = 0;
  for (const m of answer.matchAll(/^[ \t]*```[^\n]*\n([\s\S]*?)(?:^[ \t]*```[ \t]*$|$(?![\s\S]))/gm)) {
    text(at, m.index);
    const from = m.index + m[0].indexOf("\n") + 1;
    const code = m[1].replace(/\s+$/, "");
    found.push({ code, from, to: from + m[1].length, text: code, closed: /```[ \t]*$/.test(m[0].slice(m[0].indexOf("\n"))) });
    at = m.index + m[0].length;
  }
  text(at, answer.length);
  return found;
}

const COMMAND = new RegExp(`^[ \\t]*(?:${COMMANDS.map((c) => c.word).join("|")})\\s*\\(`, "m");
/** A whole script, and not only a part of one that is being explained */
export const isScript = (code: string) => COMMAND.test(bare(code)) && !/^\s*&/.test(bare(code));

interface Ask { messages: AiMessage[]; model?: string; think?: boolean; signal?: AbortSignal; onText?: (text: string) => void; onStep?: (step: AiStep) => void }

/** Asks the model once, and returns the whole answer */
async function stream({ messages, model, think, signal, onText, onStep }: Ask): Promise<string> {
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
      }
      if (part.done) done = true;
    }
  }
  if (!done) throw new Error(t("The answer stopped before its end. Try again."));
  if (!text.trim()) throw new Error(t("The model gave an empty answer. Try again."));
  return text;
}

/** Asks the model, checks the scripts in its answer, and lets it correct the ones with a mistake. `fixes` says how often that was needed. */
export async function ask({ symbols, ...request }: Ask & { symbols: string[] }): Promise<{ text: string; fixes: number }> {
  let text = await stream(request);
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
        ...request, onText: undefined, onStep: undefined,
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
  return { text, fixes };
}
