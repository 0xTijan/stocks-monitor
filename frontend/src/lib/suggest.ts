import type { Instrument } from "./api";
import { bare, type OwnIndicator } from "./own";
import type { Country } from "./script";
import { REPORT_WORDS } from "./reportWords";
import { COMMANDS, COUNTRIES, DIRECTIONS, DURATIONS, FIELDS, FUNCTIONS, ITEMS, JOINTS, SETTINGS, TODAY, type Word } from "./words";

// What could stand at the cursor of a script, and what the word there means

export interface Known { own: OwnIndicator[]; instruments: Instrument[]; only: Country | null; /** Words about the business come first */ business?: boolean }

export interface Suggestion {
  label: string;
  /** Explanation in English, to be translated */
  word?: Word;
  /** Explanation as it is, such as the name of a company */
  text?: string;
  /** What is written, and which part of it is selected then */
  put: string;
  select: [number, number];
}

export interface Suggestions { from: number; to: number; list: Suggestion[]; /** Nothing is typed yet, so Enter still means a new line */ quiet: boolean }

const isReportWord = (w: Word) => w.word === "market_cap" || REPORT_WORDS.some((r) => r.word === w.word);

const LETTER = /[\p{L}\p{N}_]/u;
const MOST = 30;

interface Bracket { sign: string; /** The function or command before it */ name: string; /** The setting after the last comma */ setting: string }

/** Brackets that are open at the end of a text */
function openBrackets(text: string): Bracket[] {
  const open: Bracket[] = [];
  for (const [part] of text.matchAll(/[\p{L}\p{N}_]+\s*[([]|[\p{L}\p{N}_]+\s*=(?!=)|[()[\],]/gu)) {
    const sign = part.at(-1)!;
    const top = open.at(-1);
    if (sign === "=") { if (top?.sign === "(") top.setting = part.slice(0, -1).trim(); }
    else if (sign === ",") { if (top?.sign === "(") top.setting = ""; }
    else if (sign === ")" || sign === "]") open.pop();
    else open.push({ sign, name: part.slice(0, -1).trim(), setting: "" });
  }
  return open;
}

/** Names with their settings that a text defines */
const definitions = (text: string) =>
  [...text.matchAll(/^[ \t]*([\p{L}_][\p{L}\p{N}_]*)[ \t]*(?:\(([^()]*)\))?[ \t]*=(?!=)/gmu)].filter((m) => openBrackets(text.slice(0, m.index)).length === 0).map((m) => ({
    name: m[1], line: text.slice(0, m.index + m[0].length).split("\n").length, params: (m[2] ?? "").split(",").map((p) => p.split("=")[0].trim()).filter(Boolean),
  }));

/** Selects what is in the brackets, or puts the cursor at | */
function written(put: string): Pick<Suggestion, "put" | "select"> {
  const mark = put.indexOf("|");
  if (mark >= 0) return { put: put.replace("|", ""), select: [mark, mark] };
  const open = put.indexOf("(");
  return { put, select: open < 0 ? [put.length, put.length] : [open + 1, put.length - 1] };
}

const fromWord = (word: Word, put = word.word): Suggestion => ({ label: word.word, word, ...written(put) });

const ownText = (x: OwnIndicator) => (x.params.length > 0 ? `${x.name}(${x.params.map((p) => p.value ?? p.name).join(", ")})` : x.name);

/** `asked` is true when the user wants suggestions without typing */
export function suggest(script: string, at: number, known: Known, asked = false): Suggestions | null {
  const text = bare(script);
  const before = text.slice(0, at);
  if (before !== bare(script.slice(0, at)) || LETTER.test(text[at] ?? "")) return null; // in a comment or a text, or within a word
  if (/"[^"]*$/.test(before) || bare(`${script.slice(0, at)}x`).endsWith(" ")) return null;
  const typed = before.match(/[\p{L}\p{N}_]*$/u)![0];
  const from = at - typed.length;
  const start = before.slice(0, from);
  const open = openBrackets(start);
  const top = open.at(-1);
  // every bracket inside the one of a command belongs to one of its settings
  const command = COMMANDS.find((c) => open[0]?.sign === "(" && open[0].name === c.word);
  const setting = command && open[0].setting;

  const own = known.own.map((x): Suggestion => ({ label: ownText(x), text: x.about || x.code.slice(x.code.indexOf("=", x.code.indexOf(")") + 1) + 1).trim(), ...written(ownText(x)) }));
  const line = start.split("\n").length;
  const local = definitions(text).filter((d) => d.line !== line || !start.slice(start.lastIndexOf("\n") + 1).trim())
    .map((d): Suggestion => ({ label: d.name, text: "", ...written(d.params.length > 0 ? `${d.name}(${d.params.join(", ")})` : d.name) }));
  const params = (definitions(text).find((d) => d.line === line)?.params ?? []).map((p): Suggestion => ({ label: p, text: "", ...written(p) }));
  const symbols = known.instruments.map((i): Suggestion => ({ label: i.symbol, text: i.name, ...written(i.symbol) }));
  const simple = (words: Word[]) => words.map((w) => fromWord(w));
  const visible = (words: Word[]) => simple(known.only ? words.filter((w) => w.word !== "country") : words);
  const calculations = () => {
    const named = [...params, ...local, ...own];
    const fields = known.business ? [...FIELDS.filter(isReportWord), ...FIELDS.filter((f) => !isReportWord(f))] : FIELDS;
    // a name of the script or of the user goes before a word such as debt
    return [...named, ...visible(fields).filter((f) => !named.some((n) => n.word === f.word)), ...simple(FUNCTIONS)];
  };

  let list: Suggestion[];
  let show = false; // also before anything is typed
  if (top?.sign === "[" && top.name) return null; // close[5]
  if (/(?<![\p{L}\p{N}_])country\s*!?=\s*$/u.test(start)) {
    list = known.only ? [] : simple(COUNTRIES);
    show = true;
  } else if (command && open.length === 1 && !setting) {
    // a setting, unless it is already there
    const inside = start.slice(start.lastIndexOf(command.word));
    list = command.settings.filter((s) => !new RegExp(`\\b${s}\\s*=`).test(inside)).map((name) => {
      const found = SETTINGS.find((s) => s.word === name)!;
      return fromWord(found, found.put);
    });
    show = true;
  } else if (command && open.length === 1 && ["from", "to", "timeframe", "every", "dir", "against", "name", "limit", "hold", "cash", "add", "rebase"].includes(setting!)) {
    if (setting === "dir") list = simple(DIRECTIONS);
    else if (setting === "against") list = known.instruments.filter((i) => i.kind !== "stock").map((i) => ({ label: i.symbol, text: i.name, ...written(i.symbol) }));
    else if (setting === "to") list = simple([TODAY]);
    else if (["from", "timeframe", "every"].includes(setting!)) list = simple(DURATIONS);
    else return null;
    show = true;
  } else if (command && setting === "items" && open.length === 2) {
    const inner = start.slice(0, from).includes("&") ? ITEMS : ITEMS.filter((i) => i.word !== "prev");
    list = [...simple(inner), ...symbols, ...calculations()];
    show = true;
  } else if (open.length === 0 && /(^|\n|&)[ \t]*$/.test(start)) {
    const later = start.includes("&");
    list = [...COMMANDS.filter((c) => !later || c.then).map((c) => fromWord(c, later ? c.then : c.first))];
  } else {
    list = [...calculations(), ...simple(JOINTS), ...symbols];
  }

  if (!typed) return list.length > 0 && (asked || (show && /[([,=]\s*$/.test(start))) ? { from, to: at, list: list.slice(0, MOST), quiet: !asked } : null;
  if (/^\d/.test(typed) && !list.some((s) => s.label.startsWith(typed))) return null;
  const wanted = typed.toLowerCase();
  const bareName = text.slice(at).trimStart().startsWith("(");
  const begins = list.filter((s) => s.label.toLowerCase().startsWith(wanted));
  const named = wanted.length > 1 ? list.filter((s) => !begins.includes(s) && s.text?.toLowerCase().split(/\s+/).some((w) => w.startsWith(wanted)) && symbols.some((x) => x.label === s.label)) : [];
  const found = [...begins, ...named]
    .filter((s, i, all) => all.findIndex((x) => x.label === s.label) === i)
    .map((s) => { if (!bareName) return s; const name = s.put.split("(")[0]; return { ...s, put: name, select: [name.length, name.length] as [number, number] }; });
  // what is typed may already be complete
  if (found.length === 0 || found.some((s) => s.put === typed)) return null;
  return { from, to: at, list: found.slice(0, MOST), quiet: false };
}

/** What the word at the cursor means, or the function that the cursor is in */
export function explain(script: string, at: number, known: Known): { code: string; word?: Word; text?: string } | null {
  const text = bare(script);
  const before = text.slice(0, at);
  const word = before.match(/[\p{L}\p{N}_]*$/u)![0] + text.slice(at).match(/^[\p{L}\p{N}_]*/u)![0];
  const open = openBrackets(before);
  const setting = open.length === 1 && /^\s*=(?!=)/.test(text.slice(at).replace(/^[\p{L}\p{N}_]*/u, "")) ? word : null;
  const look = (name: string) => {
    const own = known.own.find((x) => x.name === name);
    if (own) return { code: own.code, text: own.about };
    const found = setting === name ? SETTINGS.find((s) => s.word === name)
      : FUNCTIONS.find((f) => f.word.split("(")[0] === name.toUpperCase()) ?? [...COMMANDS, ...FIELDS, ...ITEMS, ...JOINTS, ...DIRECTIONS].find((w) => w.word === name);
    if (found) return { code: found.word, word: found };
    const instrument = /^[A-Z\d]+$/.test(name) && known.instruments.find((i) => i.symbol === name);
    return instrument ? { code: name, text: instrument.name } : null;
  };
  if (word) {
    const found = look(word);
    if (found) return found;
  }
  for (const bracket of open.reverse()) {
    const setting = bracket.setting && COMMANDS.some((c) => c.word === bracket.name) && SETTINGS.find((s) => s.word === bracket.setting);
    if (setting) return { code: setting.word, word: setting };
    const found = bracket.name && look(bracket.name);
    if (found) return found;
  }
  return null;
}
